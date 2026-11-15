# iOS device run — deterministic checklist

A device run is a chain of eight requirements. Each depends on the one above
it, so **run the gates in order and stop at the first FAIL**. A later gate
failing is almost always an earlier gate lying.

Every gate states: what must be true, the one command that proves it, the PASS
line, and the exact fix when it fails.

Set these once per shell:

```bash
UDID=00008130-000A60513AD1001C      # xcrun devicectl list devices
DEVICE=senik
APP_ID=app.earworm.mobile
```

## G0 — The host network is not hijacked

**Requirement:** no VPN owns the default route or blocks local traffic.
CoreDevice tunnels over the local link; a VPN severs it and mDNS.

```bash
netstat -rn -f inet | head -3; mullvad status; scutil --nc list
```

PASS: `default … en0`/`en1` (not `utun*`), and every VPN reports Disconnected.
FAIL: `mullvad disconnect` — or Mullvad → Settings → **Local network sharing**.
Then unplug/replug. Do not continue until this passes; everything below fails
in confusing ways while a VPN is up.

## G1 — CoreDevice sees the device

**Requirement:** the device is reachable by Xcode's transport, not just by USB.

```bash
ioreg -p IOUSB -w0 | grep -i iphone      # a node must exist before anything else
xcrun devicectl list devices | grep "$DEVICE"
xcrun xcdevice list | grep -A3 "$UDID"   # want interface "usb"
```

PASS: `State = connected`.
FAIL: **no `ioreg` node** → the link is power-only, and no trust prompt can ever
appear: charging proves the power pins and nothing else. Swap to the data cable
that worked before and plug into the Mac or the Studio Display's back ports
(both enumerate here; a charge-only dock port does not), keep the phone
unlocked, re-run. Still nothing → System Settings →
Privacy & Security → *Allow accessories to connect* → "Ask for new accessories".
FAIL: `available (pairing)` → tap Trust on the unlocked phone.
`unavailable` → G0 first, then unlock and replug; then reboot the phone;
then `sudo pkill -f usbmuxd` and replug.

## G2 — The signing team is one we own

**Requirement:** `app.json → ios.appleTeamId` equals the `OU=` of a valid
signing identity in the keychain. The 10 characters inside the certificate's
CN (`… (Q7M42X7722)`) are a certificate id, **not** a team id.

```bash
security find-identity -v -p codesigning
security find-certificate -c "Apple Development" -p | openssl x509 -noout -subject
grep appleTeamId apps/mobile/app.json
```

PASS: one valid identity, and its `OU=` matches `appleTeamId` (`95MF6RX2GK`).
FAIL: read the team from `OU=` and set it in `app.json`; never hand-edit `ios/`
as the fix — it is gitignored CNG output.

## G3 — Automatic signing is enabled in the project

**Requirement:** the target has `CODE_SIGN_STYLE = Automatic`. Without it
Xcode refuses to provision — even when `-allowProvisioningUpdates` is passed —
with "Automatic signing is disabled and unable to generate a profile".

```bash
xcodebuild -workspace apps/mobile/ios/earworm.xcworkspace -scheme earworm \
  -configuration Debug -destination 'generic/platform=iOS' -showBuildSettings \
  | grep -E '^\s+(CODE_SIGN_STYLE|DEVELOPMENT_TEAM) '
```

PASS: `CODE_SIGN_STYLE = Automatic` and the expected `DEVELOPMENT_TEAM`.
FAIL: `apps/mobile/plugins/withAutomaticSigning.js` re-asserts it on every
prebuild. For an already-generated project: `npx expo prebuild -p ios`.

## G4 — A profile exists that contains a certificate we can sign with

**Requirement:** the cached profile's `DeveloperCertificates` includes the
SHA-1 of an identity in the keychain, and the profile lists the device.
A wildcard profile from months ago will not contain a certificate issued since.

```bash
python3 - <<'PY'
import glob, hashlib, plistlib, subprocess, os
ids = {l.split()[1] for l in subprocess.run(
    ["security", "find-identity", "-v", "-p", "codesigning"],
    capture_output=True, text=True).stdout.splitlines() if len(l.split()) > 1}
for f in glob.glob(os.path.expanduser(
        "~/Library/Developer/Xcode/UserData/Provisioning Profiles/*.mobileprovision")):
    p = plistlib.loads(subprocess.run(["security", "cms", "-D", "-i", f],
                                      capture_output=True).stdout)
    own = {hashlib.sha1(c).hexdigest().upper() for c in p["DeveloperCertificates"]} & ids
    print(("MATCH " if own else "  -   ") + p["Name"])
PY
```

PASS: a `MATCH` line for `app.earworm.mobile` (or `*`), with an expiry in the
future.
FAIL: delete the stale profile and rebuild with provisioning updates — Xcode
mints a fresh one:
`rm ~/Library/Developer/Xcode/UserData/Provisioning\ Profiles/<stale>.mobileprovision`.

## G5 — The build produces a signed .app

**Requirement:** compile + sign + embed the profile, with provisioning allowed.

```bash
xcodebuild -workspace apps/mobile/ios/earworm.xcworkspace -scheme earworm \
  -configuration Debug -destination "id=$UDID" DEVELOPMENT_TEAM=95MF6RX2GK \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration build \
  | tail -5
```

PASS: `** BUILD SUCCEEDED **`, and
`~/Library/Developer/Xcode/DerivedData/earworm-*/Build/Products/Debug-iphoneos/earworm.app`
exists.
FAIL: the error names the gate — `doesn't include signing certificate` → G4;
`No profiles … were found` → G3 then G4.

## G6 — Install

```bash
xcrun devicectl device install app --device "$UDID" \
  ~/Library/Developer/Xcode/DerivedData/earworm-*/Build/Products/Debug-iphoneos/earworm.app
```

PASS: `App installed`.
FAIL: `ApplicationVerificationFailed` → the profile does not cover this device
or cert → G4. First install on a free team: trust the developer certificate in
Settings → General → VPN & Device Management, or the icon opens to
"Untrusted Developer".

## G7 — The device can reach Metro

**Rule: the phone must be on the same Wi-Fi network as the Mac.** A Debug build
carries no JS — it downloads it from Metro at the Mac's LAN address. A phone on
cellular, a guest network, another VLAN, or behind a VPN exit cannot load the
app, and nothing in Xcode, signing or reinstalling changes that; only the route
does.

**Requirement:** the Debug app loads JS from the dev server at the Mac's LAN
address. `ip.txt` inside the built bundle records that address.

```bash
lsof -nP -iTCP:8081 -sTCP:LISTEN          # Metro up
cat ~/Library/Developer/Xcode/DerivedData/earworm-*/Build/Products/Debug-iphoneos/earworm.app/ip.txt
tail -5 /tmp/metro.log                     # or the terminal running expo start
```

PASS: Metro listening, `ip.txt` equals the Mac's current LAN IP, and Metro logs
`iOS Bundled … (1616 modules)` when the app opens.
FAIL: no bundle request at all → the phone cannot route to that IP (G0, or the
Mac changed networks and `ip.txt` is stale: rebuild). Never debug JS resolution
before this gate passes.

## G8 — First frame

**Requirement:** the JS app actually mounted.

PASS: the deck renders; no red screen; Metro shows no runtime error.
FAIL: red screen names the failing module — that is a JS defect, unrelated to
G0–G6.

## One-shot path

When G0–G4 hold, the whole run is one command:

```bash
cd apps/mobile && npx expo run:ios --device "$DEVICE"
```

It rebuilds from scratch every time (the slow part). Once `earworm.app` exists,
install + launch directly — seconds, not minutes:

```bash
xcrun devicectl device install app --device "$UDID" ~/Library/Developer/Xcode/DerivedData/earworm-*/Build/Products/Debug-iphoneos/earworm.app
xcrun devicectl device process launch --device "$UDID" --terminate-existing app.earworm.mobile
```

## Free-team facts (this repo)

Profile expires every **7 days**, max 3 apps, 10 App IDs per rolling week (do
not churn the bundle ID), no push, associated domains, App Groups or
TestFlight. None are needed here: `earworm.entitlements` is an empty dict,
background audio is a plist key, and Spotify uses the `earworm://` scheme.
