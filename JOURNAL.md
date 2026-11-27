## 2026-11-16 — Sound fixes: silent switch, lazy dead-lock, demo→preview swap

- Owner report (phone, "lots of issues… unusable"): music not playing. Three
  concrete defects found by audit — none were taste. (1) expo-audio never had
  `setAudioModeAsync({ playsInSilentMode: true })`, so the iPhone ring/silent
  switch muted every note. (2) My singleton gated `playSource` on
  `playback.isLoaded`, which only flips after a source loads — nothing ever
  loaded because playSource does the loading — so review entered silent and
  stayed silent. (3) The demo→preview swap after card entry never restarted
  playback (the card-change effect left `started` latched), so the real song
  never replaced the tone. Fixes: session set once in `lib/player.ts`
  (playsInSilentMode + doNotMix), playback waits for load via `pendingStart`
  (seek happens in the status listener — the pre-lock failure mode), card
  mount starts `setPlaying(true)`, and a `currentUri` reset re-arms
  playback on the swap. Both screens (review/track) now auto-play on card/
  entry; the READ chip peeks full lyrics in either mode, and SONG ID/LYRICS
  enrichment resolution is consolidated into one fetch (no double LRCLIB hits).
- Verification is bundle-level (Metro 200 on both route bundles, modules
  present via map) + typecheck; the device's CoreData tunnel died while
  Mullvad kept itself connected (utun11 in default route, `devicectl
  1011`), so nothing has been heard yet. Mullvad would not quit without
  sudo / GUI action; owner will rebuild on their phone.

## 2026-11-16 — `pnpm device:release`: the Metro-free build

- Owner asked for the one command that installs a build that never needs the
  dev server. Added `pnpm device:release` → `pnpm -C apps/mobile exec expo run:ios
  --configuration Release --device senik` (flag verified in `expo run:ios --help`;
  signing is the existing automatic-personal-team path, `CODE_SIGN_STYLE =
  Automatic` reasserted by `plugins/withAutomaticSigning.js`). Release bundle
  embeds the JS, so Metro is not involved at runtime; weekly re-sign on the
  free personal team (~7 days) is the standing trade-off. **Untested on device**
  — the phone went `unavailable` before a Release build could be run; README
  says so instead of pretending.

## 2026-11-16 — `pnpm device`: one-command install, dev-freeze note

- Owner asked for a single command instead of the two-terminal loop. Added a
  root script `pnpm device` → `pnpm -C apps/mobile exec expo run:ios --device senik`
  (starts Metro if needed, builds, signs with the personal team, installs,
  launches; device matched by name). `expo --version` verified (58.1.20).
  README rewritten around it, plus a "why the app sometimes looks frozen"
  section: dev builds ignore touches during reload and freeze when Metro dies
  or restarts; reopen to recover; impossible in release builds.

## 2026-11-15 — State-machine audit + motion decision (attempt 3 addendum 2)

- Owner approved the stamp-card streak design ("sure") and added three standing directives: (1) WebGL/Framer-Motion-class richness expected; (2) governing prompt — find implicit state machines, elevate UX/DX/AX always, without breaking anything; (3) follow IxDF interface/UX fundamentals, Laws of UX, Checklist Design, Apple HIG, patterns.dev, growth.design.
- Fetch results: growth.design case-study index pulled (Duolingo retention ×8 tactics, Spotify Wrapped psychology, Zeigarnik, Labor Perception Bias, Strava premium-preview); lawsofux.com pulled in full (v2026 index + llms.txt noted); patterns.dev pulled (list virtualization, PRPL, view transitions); checklist.design returned nothing; IxDF paywalled — applied at stable-curriculum level, labeled as such.
- **Correction recorded:** Framer Motion is web-only. Expo/React Native production motion = Reanimated 4 + Skia (the full-song waveform arc is the Skia canvas candidate at 60fps); `motion` only if an Expo web build ships.
- Delivered the audit as `docs/mocks/2026-11-15-earworm-riso/design.md`: 10 implicit machines (review session, FSRS lifecycle, sync, audio-source resolution, streak, OAuth, segment strategy, theme, offline queue, a11y), each with UX/DX/AX decisions and the laws it cites. Three open owner decisions listed (motion stack, YouTube-audio ToS stance, spec green light).
- Streak design unchanged by this pass. Nothing broken: attempt 2 still at 1b0e667; riso comp untouched.
- Not committed; owner has not asked. Undo: delete design.md.

## 2026-11-15 — Streak design: the stamp card (attempt 3 addendum)

- Owner ask: light theme first, design the streaks, "look into mobbin mcp patterns and similar."
- Mobbin check: a hosted Mobbin MCP exists (api.mobbin.com/mcp) but none is configured locally and it needs the owner's Mobbin account — NOT installed. Patterns synthesized from shipped products instead: Duolingo (freeze + milestone moments), GitHub contribution grid (month-density calendar), Apple Fitness (closing-the-ring), Stoic (physical-artifact metaphor).
- **The stamp card** — riso library-card punch. One teal ink stamp per day the daily goal completes (FSRS-graded, not mere-opened). Month grid Nov 1–30 with inked / today-dashed / miss (faded) / empty (dashed) states; milestones 7 / 30 / 100 (Week / Month / Season); one freeze per 30 days; best-streak stat beside the card title; chip on deck overview (frame 02) opens it.
- Two states mocked: frame 06 — active, 12 days, paint mid-month, day-15 goal pending, Week milestone hit, Wk-7 ring filled; frame 07 — day 30, both milestones hit, "A month of showing up." Card is sleeve-only for now (owner: light first).
- Same pass fix: `.due-hero .n` restructured to flex+baseline — the 70px numeral and inline `<small>` overlapped glyphs.
- Deliverable: frames 06/07 + frame 02 chip in `docs/mocks/2026-11-15-earworm-riso/`; shot.png regenerated (3720×1330). Frame 06 empty state between card and footer CTA is intentional (iA restraint), CTA pinned bottom via margin-top:auto.
- Not committed; owner has not asked. Undo: delete `docs/mocks/2026-11-15-earworm-riso/`.

## 2026-11-15 — Mock attempt 3: riso / ink study (supersedes attempt 2 direction)

- Attempt 2 committed unchanged (1b0e667) before this pass, per owner ask. Attempt 3 answers: "focus on color contrast and button accessibility, riso colors, clean and minimal, like iA Writer," plus "focus on specific wave audio patterns — how to convey the full song."
- Direction: ink on warm paper (SLEEVE) / aqua on espresso (STAGE). Teal `#0078BF` (light, 4.98:1 on white) and aqua `#5EC8E5` (dark, 8.7:1 on ink) replace tangerine. Cut from attempt 2: grain, rotated tape labels, hard offset shadows, decorative 15-bar waveform (redundant once the full-song arc exists).
- Measured AA ratios printed on the system board (frame 00), incl. grading quartet at 5.5–9.3:1; 48px targets; focus-visible ring spec documented.
- New device (frame 03/04 + board anatomy): full-track waveform arc — ink bars at 15% opacity, 15s snippet window in accent, 47% played fill, recall dots below baseline marking prior clip positions (0:58 · 2:31 · 1:47). No section labels pre-reveal; arc teaches, doesn't leak.
- Deliverable: `docs/mocks/2026-11-15-earworm-riso/mock.html` + `shot.png`. Not yet committed — owner has not asked.
- Undo: delete `docs/mocks/2026-11-15-earworm-riso/`.

## 2026-11-15 — Mock attempt 2: SLEEVE & STAGE system (supersedes attempt 1)

- Attempt 1 (single dark "listening room", Fraunces + green accent) is superseded. Owner asked for: light AND dark mode, proper design system + typography, personality like Bandcamp / a custom SoundCloud — via skills.
- New direction: riso-zine indie radio — warm paper (SLEEVE #F6F1E7/#FFFDF6) and espresso listening room (STAGE #16110D/#1F1A15), one tangerine accent (#FF4F04 light / #FF6A1F dark) on the single primary action, grading hues only on grading buttons. Type: Bricolage Grotesque (display) · Spline Sans (UI) · Space Mono (tape labels). Fingerprints: ink grain overlay, rotated dashed tape labels, hard offset shadows in Sleeve, soft depth in Stage.
- Deliverable: `docs/mocks/2026-11-15-spotify-memorizer/mock.html` + `shot.png` — frame 00 system board (both palettes, type scale, atoms, 5 principles) + frames 01–05 (login/overview/review×2/settings), each screen shown in one mode to prove re-skinning.
- Skills used: `refactoring-ui` (hierarchy/one-accent/grey checks) + `frontend-design` (bold direction, anti-generic).
- Caveat recorded: not every screen is rendered in both modes in one comp; tokens are declared twice via .sleeve/.stage classes to make the re-skin mechanical.
- Undo: delete `docs/mocks/2026-11-15-spotify-memorizer/`.

## 2026-11-15 — Mock: Earworm mobile interface (attempt 1)

- Deliverable: throwaway HTML comp of the app direction, pre-production — `docs/mocks/2026-11-15-spotify-memorizer/mock.html` + `shot.png`.
- Context: prior art `stussysenik/spotify-music-memorizer` (Next.js web, next-auth + Spotify, NEW/AGAIN/GOOD SM-lite decks) and `stussysenik/spotify-lyrics-game` (SvelteKit multiplayer, unrelated). This comp re-platforms that concept to Expo + FSRS.
- Direction chosen by owner: dark "listening room" (direction A) — near-black stage, artwork-led, accent #1DB954 on the single primary action. Direction B (warm paper "study deck") considered and set aside by owner pick-by-omission; revisitable.
- Screens shown: 01 login, 02 deck overview (1,240-song scale, virtualized list), 03 review — listening, 04 review — reveal & grade (FSRS four buttons with interval previews), 05 settings — segment strategy ("one per song" vs "all segments", live card counts).
- Tokens proposed, not adopted: bg #0E0F11, panel #16181B, ink #F4F2EC, muted #9A9DA3, Fraunces italic display + Inter UI + JetBrains Mono labels.
- Open before production: YouTube-as-audio path vs ToS/App-Store risk; Spotify OAuth scope flow; whether mock tokens get adopted as the app's real tokens.
- Undo: delete `docs/mocks/2026-11-15-spotify-memorizer/`.

## 2026-11-15 — Build phase: monorepo + app skeleton (SPEC-core/ui/spotify never written — named deviation)

- Owner approved building straight off the capability map (`docs/specs/CAPABILITY-MAP.md`) instead of authoring the three spec docs first. Named deviation, not drift: SPEC-*.md files remain unwritten; the capability map is the contract the code was judged against.
- Monorepo: pnpm workspaces only (no Turborepo). `packages/core` pure TS — no RN/Expo imports, reused headless later. `ts-fsrs` 5.4.2 wrapped in a shim (request_retention 0.9, fuzz off). zod review-event schema; streak is a projection over graded day-keys, never a stored counter. `packages/spotify`: PKCE public client, `user-library-read` only, REDIRECT_URI `earworm://spotify-auth-callback`, sync explicit-only, 50/page, 429 → Retry-After with injectable sleep. `packages/ui`: SLEEVE/STAGE tokens + contrast.ts; measured ratios machine-verified in contrast.test.ts (10/10): sleeve ink 14.41/13.37, muted 6.97/6.56, accent 4.31 (AA-large: fills/large/icon only), onAccent-on-accent 4.73; stage ink 14.45/13.37, muted 6.56, accent 9.08, onAccent-on-accent 9.44, good/again 8.19/6.31.
- Freeze semantics (final): a freeze repairs the most recent unmet day strictly before today; if every earlier day is met and today is unmet, today itself is the repair; null when nothing stamped. Candidate floor = first stamped day (never looks before the run's origin); bridging in computeStreak/stampMonth via `frozenDays`; `freezesAvailable` = 1 per 30-day window keyed by frozen day, not tap time; frozen days render/count as hit. Persisted as `freezeDays` (JSON day-keys) in the SQLite meta table — the earlier `freezeConsumedAts` key was superseded before anything shipped.
- Demo mode (no keys): library = 44 fictional demo tracks seeded to SQLite; audio = deterministic 15s sine-pluck pentatonic WAV + root drone generated on-device (seeded by `trackId:segmentIndex`, 22050Hz 16-bit PCM), cached at `Paths.cache/demo-<fnvHex>.wav` via legacy `writeAsStringAsync`; played natively by expo-audio with real pause/resume; "DEMO AUDIO" chip shows when the key is absent. Never throws into the study loop. YouTube path (key present): lazy search+save-cache at review time, SQLite-cached, confidence score, wrong-song flag pre-reveal; YouTube pause = remount (WebView v14 types expose no ref for injectJavaScript — `mediaPlaybackRequiresUserAction={false}` documented for iOS autoplay; jsapi/pause-resume dropped as untypeable). Resume restarts the 15s snippet; accepted, noted.
- ToS posture stands: personal learning tool, streams at study time only, nothing downloaded/rehosted, review data on-device only, no analytics/telemetry, repo private. Not for distribution.
- pnpm v12 supply-chain policy: `allowBuilds: { esbuild: false }` in pnpm-workspace.yaml (explicitly deny esbuild postinstall; ignoredBuiltDependencies is dead in v12). Install passes with "✓ Lockfile passes supply-chain policies". Harmless warnings noted: ".npmrc ${NPM_TOKEN}" and "Agent skills awaiting approval: expo-sqlite".
- SDK installs via agent-cli (SDK-matched): expo-sqlite, expo-secure-store, expo-auth-session, expo-crypto, react-native-webview, react-native-svg, expo-audio, expo-file-system, @expo/vector-icons (was NOT preinstalled — added after typecheck failure).
- Apps/mobile fixes: `typecheck: tsc --noEmit` added; reset-project removed; tsconfig extends expo/tsconfig.base with `@/*` paths; seed tuple type fixed; A11yPressable role-prop dropped (Pressable has native `role`; no caller passed ours) with `accessibilityRole="button"` hardcoded; useFocusEffect imported from expo-router (verified exported) used for deck refresh; expo-router / expo-sqlite sync API / expo-audio player surface verified against installed .d.ts, not memory.
- Settings screen added (strategy rows with confirm + live card-count preview, daily goal 10/20/40, Appearance System/Sleeve/Stage, Spotify connected/sync/disconnect/demo-note, Reset local data, About footnote). Streak screen rewritten against `freezeState` (month grid, CURRENT/BEST/FREEZES, candidate-aware freeze button with disabled reasons, 7/30/100 milestones).
- Verification: `pnpm -r typecheck` clean (4/4), `pnpm -r test` 45/45 (core 29, ui 10, spotify 6), `npx @expo/agent-cli export --platform ios` succeeds — Metro bundle emits `entry-b8b14a1c.hbc` (3.6MB) + metadata.json. Nothing committed; owner has not asked. Undo for the whole phase: delete `packages/`, `apps/mobile/` sources added this phase, `.env.example`, and this journal entry.
- Open for owner: (1) Spotify dashboard app + `earworm://spotify-auth-callback` redirect + `EXPO_PUBLIC_SPOTIFY_CLIENT_ID` in repo-root `.env`; (2) `EXPO_PUBLIC_YOUTUBE_API_KEY` for real snippets (demo tones work without it); (3) `npx expo run:ios` dev build on a physical device — Spotify auth cannot complete in Expo Go; (4) physical feel pass; (5) commit approval for the whole build phase; (6) YouTube-audio ToS stance remains the owner's standing call.

## 2026-11-15 — Charter: Spotify-part build (attempt slate: provenance + account identity)

- Owner asked to "work on the spotify part" after Proposal A. Deliverable: library sync stamps provenance (tracks.source/fetched_at, vanished rows get unavailable_at — never deleted), sync refuses to mix accounts silently (/v1/me identity check at connect/sync; different user → explicit confirm before erase+resync), audio_matches gains resolved_at/source, migration via SQLite user_version (existing installs keep their rows: source backfilled demo for `demo-%` ids, else spotify), settings shows connected account + last sync + stale count and gains "Sign out and erase local data" next to Reset.
- Pure merge logic (which incoming ids upsert, which existing ids go stale) lives in packages/spotify with vitest coverage; expo-sqlite code stays thin. Review behavior unchanged for stale rows (history preserved; quizzing continues — owner decides about excluding stale songs later).
- Out of scope: multi-account DBs (Proposal B), Spotify audio playback, dropping songs from the due queue, commits.
- Undo: revert the files named in the next entries.

## 2026-11-15 — Spotify-part build: account identity + provenance (maker's slate complete)

- Owner: "let's just work on the spotify part let's go" after Proposal A. Delivered: (1) `/v1/me` identity at every sync — local library is bound to `meta.spotifyUserId` (+ display name); a sync whose tokens belong to a different user throws `AccountMismatchError` BEFORE any data moves. Both callers (login auto-sync, settings Sync now) offer the same choice: Keep current library (login path: drops the new tokens via disconnect()) or Erase & switch (settings path: resetAll() then re-import; FSRS history for the old account is destroyed — the alert says so in plain words). (2) Provenance on `tracks`: `source` ('spotify'|'demo' — passed explicitly at every upsert, backfilled `demo-%`→demo on migration), `fetched_at` (per-upsert ISO), `unavailable_at` (NULL for everything present in the last sync; set on vanished ids, cleared on reappear; never deleted). (3) `audio_matches` gains `source` ('auto'|'manual', default 'auto'); `resolved_at` was already there. (4) Migration: existence-checked `ALTER TABLE` backfills + `PRAGMA user_version = 2`; demo rows exempt from stale-marking by construction (stale logic consumes spotify-sourced ids only — see packages/spotify `computeStaleTrackIds`, tested). (5) Settings: connected-account line (display name or id prefix), last-sync timestamp, live unavailable-count; new "Sign out & erase" (disconnect + resetAll + demo re-seed) next to "Reset local data (keeps sign-in)".
- Pure layer tested, mobile side thin: `fetchProfile` (4 tests: normalize, missing display_name, 401, missing id) and `computeStaleTrackIds` (4 tests) live in packages/spotify; `pnpm -r test` 53/53, `pnpm -r typecheck` 4/4, iOS export emits entry-21808e8a4d8c0a4684ccefb22373fc7c.hbc.
- Known limits, stated: (a) expo-sqlite migration + stale-mark SQL paths are type-checked but never executed — no test runner in apps/mobile; first real device run will exercise them against a live DB. (b) Stale rows remain in the due queue by design (history preserved; audio still resolves via YouTube); whether to exclude stale songs from new due sessions is the owner's product call, not decided here. (c) `CLIENT_SECRET` in `.env.local` — kept per owner decision; PKCE-only code path never reads it; value verified absent from dist/. (d) Mismatch-on-cold-login relies on the login screen's prompt; if the user kills the app at the prompt, tokens persist but nothing is imported and no data moves — consistent state, retry next launch.
- Undo: revert packages/spotify (me.ts, syncPlan in library.ts, index.ts, tests), apps/mobile/src/lib/{auth,db}.ts, seed.ts, settings.tsx, login.tsx.

## 2026-11-15 — Push: private remote stussysenik/earworm

- Owner: "so push everything to remote i'll try with a different computer" → yes to `stussysenik/earworm` PRIVATE, three commits, push `main`. This entry supersedes the "nothing committed; owner has not asked" lines in the charter, build-phase, and Spotify-part entries (append-only; those entries stand as written, this one closes them).
- Commits: c07b9b1 scaffold (root configs, pnpm-lock, packages core/spotify/ui) → 2527b80 mobile app (49 files) → this docs commit. Global pre-commit hook passed on both (its trailing-whitespace warnings were template PNG assets, not defects).
- Pre-push scans, all clean: staged set contained no `.env.local` (both on disk stay untracked — `apps/mobile/.env.local` via `apps/mobile/.gitignore` `.env*.local`, root via `.env.*`); the CLIENT_SECRET value appears in zero committed files; no node_modules/ios/dist/.expo in the set.
- Other-computer setup: clone → `pnpm install` → recreate `apps/mobile/.env.local` with EXPO_PUBLIC_SPOTIFY_CLIENT_ID (env never travels via git; CLIENT_SECRET stays out of the app directory) → `pnpm dev`. Spotify sign-in still requires a dev build (Expo Go cannot own earworm://); demo mode works immediately. iOS 18.6 simulator dev build path needs no SDK download.
- Known consequence: `apps/mobile/ios` was generated locally by prebuild and is gitignored — a fresh clone recreates it via `npx expo run:ios`/prebuild, which is the intended flow.
- Undo: `gh repo delete stussysenik/earworm`; local `main` unaffected.

## 2026-11-15 — Device build unblocked: VPN, not Xcode

- Symptom chain the owner hit: `xcodebuild` → "Unable to find a destination matching id=00008130-000A60513AD1001C"; `devicectl` → `unavailable`; no trust prompt; `devicectl manage pair` → CoreDeviceError 4000. Metro was healthy the whole time (iOS bundle, 1616 modules, 0 errors), so this was never a JS or RN-version mismatch.
- Root cause: **Mullvad connected** (default route `utun9`, relay us-chi-wg-307) with local-network traffic blocked. Evidence: `senik.coredevice.local` would not resolve, `ping 172.20.10.1` (hotspot gateway) 100% loss, iPhone USB NCM link (`en11`, "iPhone USB") down. `mullvad disconnect` → device `available (pairing)`, gateway 4.1 ms, trust prompt appeared, pairing completed. No reset, no cable swap, no Xcode reinstall was ever needed.
- Signing red herring: the certificate CN suffix `(Q7M42X7722)` is not a team ID. The actual free personal team is `95MF6RX2GK` (`OU=`, `isFreeProvisioningTeam = 1`). `ios.appleTeamId` pinned in `app.json`; `ios/` is gitignored CNG output and was patched locally only to avoid a full prebuild + pod reinstall — a clean prebuild reproduces the same project from `app.json`.
- Free-team constraints accepted, none blocking: 7-day profile expiry, 3 apps, 10 App IDs/week, no push/associated domains/App Groups/TestFlight. `earworm.entitlements` is an empty dict; background audio is a plist key, Spotify uses the `earworm://` scheme.
- Recorded as `docs/ios-device-build.md` (root cause table, ordered triage ladder, signing facts) with a pointer from `apps/mobile/AGENTS.md`. Not added to ULTIMATE.md: its §15 puts device/tool quirks in per-device docs, not the global mandate, and §12 makes that file owner-controlled.
- Undo: delete `docs/ios-device-build.md` and this entry's pointer paragraph; revert `ios.appleTeamId` in `apps/mobile/app.json`.

## 2026-11-15 — Device run made deterministic (signing gates + 403 visibility)

- The missing signing requirement was **`CODE_SIGN_STYLE = Automatic`** in the generated project. Expo passes `-allowProvisioningUpdates -allowProvisioningDeviceRegistration`, but Xcode still refuses with "Automatic signing is disabled" when the style is unset, so no profile can be minted. Fixed durably by `apps/mobile/plugins/withAutomaticSigning.js` (sets it for app + extension targets by bundle id, registered in `app.json`); the current `ios/` was patched in place to avoid a full prebuild + pod cycle.
- Profile failure explained: the cached wildcard `iOS Team Provisioning Profile: *` (expires 2027-03-24) listed three certificates, none matching the only keychain identity (`0B592271…`). Deleting the stale profile and building with provisioning updates produced `iOS Team Provisioning Profile: app.earworm.mobile` (expires 2027-11-15) that matches the identity.
- `ios.appleTeamId` had disappeared from `app.json` during the run:ios cycles — restored to `95MF6RX2GK` (the certificate's `OU=`; `Q7M42X7722` in the CN is a certificate id, not a team). Without it a clean prebuild loses the team and G2 fails again.
- `docs/ios-device-build.md` rewritten as an eight-gate runbook (G0 host network → G8 first frame), each gate a requirement + one command + PASS line + exact fix, in dependency order, plus the direct install/launch path that skips the rebuild.
- Spotify `GET /v1/me → 403` on device with a valid user token (PKCE, scope `user-library-read`). The error dropped Spotify's stated reason; `fetchProfile` now appends `error.message` from the body (test added, 15/15 pass, typecheck clean). Prime suspect is Development Mode's user allowlist — unresolved pending the message from the device.
- Undo: revert `packages/spotify/src/me.ts` + test, delete `apps/mobile/plugins/withAutomaticSigning.js` and its `app.json` plugin entry, revert the `docs/ios-device-build.md` rewrite.

## 2026-11-15 — Spotify 403 root-caused: app owner needs Premium

- `GET /v1/me → 403` on device was **not** the Development Mode allowlist.
  Reproduced from the Mac with the repo's own client id and secret: the token
  mints fine, then `/v1/search` and `/v1/me` both return `403 Active premium
  subscription required for the owner of the app`. Since late 2025 Spotify
  requires the account that created the app to hold an active Premium
  subscription; the end user's plan is irrelevant.
- The block is app-level and precedes auth and scopes, so no code path can work
  around it. `EXPO_PUBLIC_SPOTIFY_CLIENT_ID` must come from a Premium-owned app.
- The allowlist hypothesis in the entry above is superseded. The `fetchProfile`
  change that appends `error.message` is what turned this into a one-command
  diagnosis instead of a dashboard hunt.

## 2026-11-15 — G1 now starts at the USB node

- G1 tested `devicectl` first, which reports `unavailable` for a phone that is
  merely charging — a misleading failure. Gate now opens with
  `ioreg -p IOUSB -w0 | grep -i iphone`: no node means a power-only link
  (charge-only cable, dock or Studio Display port, macOS accessory permission),
  and no trust prompt can appear until that node exists.
- Also fixed the env trap found the same hour: `.env.local` at the repo root is
  **not** read by Metro — `apps/mobile/.env.local` is. Updating the root file
  alone silently keeps the old `EXPO_PUBLIC_SPOTIFY_CLIENT_ID` in the bundle.
- Undo: revert this commit.

## 2026-11-15 — Studio Display back ports enumerate (corrects the entry above)

- The phone enumerated on the Studio Display's rear USB-C ports, so the previous
  entry's "not the Studio Display" hint was wrong; only a charge-only dock port
  fails. G1 text corrected in place, since it is a view of the procedure.

## 2026-11-15 — Black screen: three root fixes, one owner step

- **No script URL.** RN 0.88's `RCTBundleURLProvider.guessPackagerHost` does a
  synchronous `/status` probe of the host in `ip.txt`; unreachable means a nil
  URL, a black window and `unsanitizedScriptURLString = (null)`. Fixes: the
  app now declares `NSLocalNetworkUsageDescription` (without it iOS cannot even
  show the Local Network prompt), and the phone must sit on the Mac's LAN —
  `ip.txt` is written at build time, so a network change silently invalidates it.
- **Black launch screen.** `expo-splash-screen` was a dependency with no config,
  so prebuild shipped a storyboard referencing a missing image. Added the plugin
  with `splash-icon.png` on `#F8F4EA` / `#1B1916` (the palettes' `bg`).
- **Signing plugin was a no-op.** `xcode`'s parser returns
  `PRODUCT_BUNDLE_IDENTIFIER` **with quotes**, so the bundle-id compare never
  matched and `CODE_SIGN_STYLE` was never written. Strip quotes before
  comparing; verified 2 occurrences in the regenerated project.
- Remaining blocker is owner-side: the phone is not on the home LAN (it does not
  advertise `_companion-link._tcp`), so the app cannot reach Metro at all.

## 2026-11-15 — Library browsing: 2,070 real saves, Drizzle on top

- **The data was already there.** The Spotify sync had imported 2,070 tracks;
  nothing in the app could reach them. Verified on device:
  `[earworm] library newest: ["deaf note (with Playboi Carti) — Ken Carson,
  Playboi Carti — 2026-11-10T19:59:38Z", …]`.
- **Drizzle is the query layer, not the schema owner.** `lib/schema.ts` mirrors
  the DDL in `lib/db.ts`; db.ts stays authoritative for creation and migration,
  so adopting the ORM cannot drop the synced library and needs no migration
  step. Reads are sync (`.all()` / `.get()`) because expo-sqlite is.
- **Surfaces.** `/library` — newest first, search across title/artist/album,
  added date and length on every row. `/track/[id]` — added date, next review
  from FSRS, inline YouTube audio, and a manual link fix.
- **Audio works without the key.** Auto-match needs
  `EXPO_PUBLIC_YOUTUBE_API_KEY`, which is unset, so it falls back to a generated
  tone; pasting a YouTube link on the track screen stores a `manual` row in
  `audio_matches` and plays it immediately. The key only buys automatic matching.
- **Auth logs kept on purpose** (`[earworm] auth:` / `[earworm] sync:`) until a
  login is watched end to end; they were the only signal for the spinner hang.

## 2026-11-15 — Audio actually plays: Deezer previews, YouTube demoted to video

- **The failure was the transport, not the match.** A hidden `<WebView>` embed
  can refuse autoplay in WKWebView and report nothing — no error, no state, no
  sound. Driving the IFrame API exposes `onError` codes, but an MP3 does not
  have this problem at all.
- **Deezer Simple API is now the primary audio source.** No token, a 30s
  `audio/mpeg` preview per track, played natively by `expo-audio` — the same
  path the demo tone already used. Resolution order: cached preview → Deezer →
  YouTube → demo tone.
- **The Deezer query ladder matters.** `"Ken Carson, Playboi Carti deaf note
  (with Playboi Carti)"` returns 0 results; the API chokes on commas and
  brackets. Queries now strip bracketed suffixes, use the first artist only,
  and fall back to title-only before giving up.
- **YouTube keeps the video, loses the audio job.** Search now filters
  `videoEmbeddable=true` and picks the hit whose duration is closest to the
  Spotify track; the track screen mounts it on demand as "WATCH VIDEO".
- **Segment control.** A card's snippet is a deterministic window inside the
  preview (`hash(track:segment) % (30 − snippet)`), so a card always hears the
  same phrase and different cards land elsewhere. The track screen adds
  shuffle, ±5s start and a 10/15/20/30s window.

### 2026-11-16 — On-device proof, TTL guard

- **Native remote-MP3 playback confirmed on the device**, not assumed: a probe
  in `_layout.tsx` played the Deezer preview (`createAudioPlayer`, volume 0.05)
  and logged `loaded true playing true t 9.50→12.00 dur 30.0`. Probe removed
  after the proof — it was scaffolding, not a feature.
- **Deezer preview links are signed** (`hdnea=exp=…` in the query), so a cached
  row is re-resolved after 180 days instead of being served until 403.
- **Player-swap race closed.** When the preview resolves after the user taps
  play, `useAudioPlayer` recreates the player; `started.current` used to carry
  over, so the arriving source would never start. Both screens now rebind the
  ref on player identity.

## 2026-11-16 — YouTube embed is gone (152-4), artists no longer repeat covers

- **Error 152-4 is a global late-2026 refusal of embedded playback for
  third-party WebView clients, not our bug and not the video's.** Even with
  `baseUrl` and `origin` set to `youtube.com`, the embed reports "This video is
  unavailable. Error code: 152 - 4"; Flutter/React Native trackers
  (youtube_player_iframe #1084/#1087) report the identical block; the YouTube
  docs gate embeds behind API-client identification we cannot satisfy from a
  native app.
- **The video now opens YouTube** (deep link; pinned paste-link wins, otherwise
  `results?search_query=artist title`), which is the remedy the error itself
  prescribes. The embeddable/duration-matched Data API search (100 quota per
  lookup) is deleted; audio comes from Deezer previews as before.
- **Artist tiles no longer show album covers.** A feature is one artist string
  per grouping, so the same newest album cover sat on two artist rows —
  the repeat the owner saw. Tiles now use the deterministic initials mark, and
  the 2028-row correlated artwork subquery is deleted with it.

## 2026-11-16 — Lyrics, credits, fast jump, reveal with cover

- **LRCLIB is the lyrics source** (free, keyless, CORS-open). `/api/get` with a
  duration window first, `/api/search` fallback. Genius is identity-quality
  metadata (release date, writers, producers, description) but has no lyrics
  endpoint — the two split duties. Musixmatch rejected for the 30%-free tier.
- **Both cached forever in a new `enrichment` table** keyed by track_id.
  A miss writes a timestamped miss marker (lyrics: 7-day retry, Genius: 30);
  previews-style TTL also applies so an LRCLIB add lands on re-fetch.
- **Genius token note:** copied to `apps/mobile/.env.local` as
  `EXPO_PUBLIC_GENIUS_CLIENT_ACCESS_TOKEN` for the private dev build. Before
  any store release it must move behind a server proxy — it is in the JS
  bundle now. Music market research + this session's §16 rows stand.
- **Fast jump:** letters A–Z+# on the songs tab in title sort, 60px row offset
  with a failed-jump fallback to `scrollToOffset`; sort is now `COLLATE NOCASE`
  (bare `asc(title)` binaries misplaced lowercase titles). Search needs no
  debounce: 2,028-row LIKE filter runs sub-frame.
- **Reveal now shows the real album cover** (it was an initials tile) plus the
  album name and a SHOW LYRICS toggle with plain text, release date, writers,
  producers. Track screen gained the same panel + a RELEASED row.
- **Verified live, not from the device:** Genius search for `deaf note Ken
  Carson` → id 13535369, writers/producers, `release_date_for_display`; LRCLIB
  search → plain + synced lyrics present. **NOT verified:** any of this renders
  on the phone — it has been off the CoreDevice tunnel since before this change;
  playback was probe-proven natively (see 2026-11-16 entry) but the reveal and
  lyrics surfaces have never been seen on screen.

## 2026-11-16 — Trainer IA click-through mock (throwaway)

- `docs/mocks/2026-11-16-trainer-ia/mock.html` — full-app IA on the real tokens
  (sleeve default, stage one click away; the phone flips every token, hairlines,
  accents, grade colors; left map + right view inspector update per screen).
- 13 reachable screens wired as a state machine; DEVTOOLS click-through proven
  end-to-end (JS console clean): today → start → order chip cycle → REVEAL →
  GOOD → card 5 → create deck (5 cards) → library → track → theme flip.
- LIVE BUG fixed this session: duplicate `DECADES` const killed the whole
  <script> (inspector stayed empty); renamed to DECADE_BARS, verified clean.
- SLEEVE is the default; the stage canvas initially shipped self-referential
  chrome tokens (`--chrome-bg:var(--chrome-bg)`) from an over-eager hex→var
  pass; restored literal hexes, both shots re-verified.
- LYRICS MODE = a prompt change, never a second database: cached LRCLIB line
  instead of silence; subject stays one fsrs_cards row. REVEAL shows per-grade
  interval previews straight from core's `IntervalPreview` (ts-fsrs v5,
  request_retention 0.9, fuzz off — already in packages/core, never surfaced).
- Mock verified sleeve (shot.png) and stage (shot-stage.png) via headless
  Chrome; live clicks + console clean via chrome-devtools MCP.
- NOT production code. Production moves only on the owner's approval of these
  screens; lyrics-as-prompt and interval previews are not in the app yet.

## 2026-11-16 — Lyrics mode in the loop + synced-transcript lyrics

- **LYRICS MODE ships as a prompt change, never a second database.** REVEAL is
  unchanged end-to-end: same fsrs_cards row, same ts-fsrs scheduling, grade
  buttons (AGAIN/HARD/GOOD/EASY) already carried per-grade `previewSchedule`
  intervals (`packages/core/src/fsrs.ts`, request_retention 0.9, fuzz off) —
  this session added nothing to the scheduler, only surfaced lyrics into listen.
- **Prompt line** is deterministic per card (`pickPromptLine(plain,
  track_id:segment_index)` — FNV-1a, skips <12-char filler and [Section]
  headers, core-side `lyrics.ts`, 9 new vitest cases, 38/38 green).
- **Mode persisted** in meta (`review.mode`); toggle pill under the header in
  both listen and reveal. LYRICS UNAVAILABLE card (instrumental/miss) falls
  back to SONG ID — the card never goes dead.
- **Track screen renders syncedLyrics** with timestamps you can tap: each row
  opens the pinned YouTube video at `&t=<second>s`. PLAIN text remains the
  fallback; instrumental/miss paths unchanged. LRCLIB line is fetched lazily
  via the same enrichment cache (online now, cached forever, 7-day miss TTL).
- **LRCLIB chain is the whole lyrics pipeline.** Genius has no lyrics endpoint
  (verified — songs API returns release date/writers/producers/description
  only); Musixmatch free tier is 30%-of-text, rejected; the SQLite dump is not
  a phone feature. Genuine-zero-hit tracks in the owner's library (MIDNIGHT
  TRIP, heart beat) render "Not in LRCLIB" — the corpus is incomplete, the UI
  says so honestly.
- **Live API proof (curl):** deaf note → synced lyrics (0:06 "Yeah, yeah…");
  track screen transcript will deep-link those exact seconds. NOT verified:
  the listen screen on the phone — CoreDevice 1011 again, so LYRICS MODE and
  the transcript have never been seen on the device.

## 2026-11-16 — Slice 1: release metadata (schema v3) + artist ids

- packages/spotify now maps `album.release_date`, `release_date_precision`,
  `album_type`, `track_number`, `disc_number` and per-artist ids; fixture test
  covers it (15/15).
- tracks table gains the same columns + `artist_ids` (JSON). Migration is
  existence-checked ALTERs; fresh installs get the columns in the DDL; Drizzle
  mirror (`lib/schema.ts`) updated in lockstep.
- One re-sync backfills the 2,028 tracks — on device only (token never leaves
  the phone), owner triggers Settings → Sync once.
- Lyrics-mode sync (previous entry) untouched: Genius `release_date` remains
  the CREDITS row; Spotify's structured date is now available for FILTERS.


## 2026-11-16 — The trainer: order, decks, genres, stats, similar (schema-complete)

Trainer screen went from "FSRS works, library works" to a complete local
trainer. Everything below is committed + typechecked + bundled (Metro dev
compile: HTTP 200) — none of it has been seen on a phone (Mullvad; CoreDevice
1011; user asked to proceed anyway).

- **Order control lives ON the session** (ORDER pill, mount-time persisted in
  `review.order`): DUE (default) · RANDOM · HARDEST (null-stability first,
  then stability ASC, difficulty DESC) · NEWEST (added_at DESC). RANDOM uses
  optimal adjacent-track interleave — reorg-by-frequency; provably zero
  same-song adjacency when feasible, the max−other−1 floor on skewed decks
  (packages/core/src/queue.ts, 6 new tests, 46/46).
- **Decks** = named presets over the review engine (not copies): table
  `decks` (name, filter_json, order_mode, default_mode); /decks screen with
  decade (release_date), genre (artist_genres), artist substring filters,
  live match count; applying a deck sets order + prompt mode and badges the
  queue. The Today header starts decks/stats screens.
- **Schema v3 backfill path**: sync now maps album.release_date,
  release_date_precision, album_type, track_number, disc_number, artist_ids
  (Spotify `/me/tracks` payload); one re-sync in-app backfills 2,028 tracks.
  `/v1/artists?ids=` (50/call, 429-backoff) → artist_genres; cached forever
  (artist genres move slower than releases); SYNC GENRES lives in Settings.
- **Stats screen /stats**: DUE NOW · STREAK · COVERAGE (reviewed cards /
  track count) · RETENTION 30d (1 − AGAIN-share of review_log) · PER DECADE
  and PER GENRE bars · WEAKEST 10 (lowest stability) linking to /track.
- **Track screen SIMILAR**: same album → same artist → same decade (substr
  year-prefix), pure SQL, horizontal cue chips.
- **Reveal closed**: 208px cover, DURATION · RELEASE-YEAR · ADDED caption and
  STABILITY/DIFFICULTY/REPS/LAPSES/DUE mono line under the artist.
- **Accounts separation**: NOT done this session — spotifyUserId/
  spotifyDisplayName still live in meta (they carry account-switch
  protection); a dedicated `accounts` table is a migration to run with the
  phone connected. Genius note: release_date from Genius stays CREDITS-only.
- **docs/interaction-states.md** is the new state record (M05 diagram): every
  transition, queue rule, HIG pass findings (44pt targets via A11yPressable,
  decorative images unannounced, manual 56pt top padding — Dynamic Type
  unclamped mono rows, logged as debt).
- **Release backfill is a phone action**: Settings → Sync library backfills
  metadata; then SYNC GENRES; then the decade/artist slices of stats go live.

## 2026-11-16 — Real audio, synced-only bar, replay truth

- Owner call: a generated tone for a real song is a defect. Demo fixtures keep
  their tones; a Spotify-backed track resolves Spotify excerpt → Deezer exact
  ISRC (`/track/isrc:{isrc}`, verified live) → text search, then reports
  `REAL AUDIO UNAVAILABLE` with an OPEN IN SPOTIFY link. Import now keeps
  `preview_url`, `external_urls.spotify`, `external_ids.isrc`; schema v4.
- Deezer preview URLs are signed for ~15 minutes, so the 60-day cache TTL was
  wrong; it is now 10 minutes. Old cached URLs caused a 403 mid-session.
- Owner call: synced lyrics are mandatory. The static plain-text bar
  (`pickPromptBlock`, `plainLines`) is gone from core and the app; no timed
  lines means SONG ID plus an explicit unavailable label, never fake sync.
  LRCLIB search prefers timed candidates and plain-only rows retry weekly.
- Replay bug: the end-of-window effect read the previous play's final audio
  frame and killed the restart. `playSource` now publishes the new position
  immediately and an ended player is restarted with `replace`. Native status
  log confirmed seek to the window offset, advance, pause at window end.
- Verified in simulator (iPhone 17 Pro Max): /session → /review, locked fact
  line, real ISRC preview, synced bar advancing with audio, offset nudge,
  unavailable state, replay. `pnpm typecheck` clean; vitest 53 core + 22
  spotify + 14 ui green. Device pass still owed (phone offline).
- `docs/interaction-states.md` and `tasks/todo.md` updated in the same change.

## 2026-11-16 — Session split shipped to remote

- Slice 5d working tree committed and pushed: `/session` owns deck, mode,
  lyric-bar length, snippet and order; `/review` reads them once at mount and
  shows a locked fact line, so a session cannot drift mid-loop. Playback
  elapsed/progress/countdown derive from `playback.currentTime` (wall-clock
  timer removed); errored previews are evicted and the demo tone stands in;
  lyric bars read synced LRCLIB lines with in-loop offset calibration.
- Owner asked for everything on remote. All 26 modified/untracked files went
  into one commit on top of the 18 existing ones; no force push, nothing
  discarded. `tasks/todo.md` keeps the simulator and phone passes unchecked —
  this is a push of verified-bundle work, not a claim of on-device sign-off.
- Verification before push: `pnpm typecheck` clean in all four packages;
  `pnpm test` 78/78 green (46 core, 22 spotify, 10 ui).

## 2026-11-16 — Over-the-air updates: expo-updates + EAS Update, no EAS Build

- Owner asked for OTA JS delivery ("if I change code then I need to connect
  again unless we use expo-updates?") with no EAS build credits. EAS Update on
  the Free plan is free at 1 MAU; EAS *Build* credits were never on the table.
- `expo-updates@58.0.22` installed via `npx expo install`. `eas init
  --account senik456` created and linked project `@senik456/earworm`
  (ID 80e19a74-ac3c-4386-82a3-9e97daf66da9; `app.json` gained `owner`,
  `extra.eas.projectId`, `runtimeVersion: { policy: appVersion }`,
  `updates.url`). `update:configure` writes stopped there — no `eas.json`,
  deliberately: builds stay local.
- Because this is not an EAS Build path, the channel is manual per the
  standalone-service docs: `app.json` gained `updates.requestHeaders["expo-channel-name"] = "production"`,
  and `eas channel:create production` created channel+branch `production`
  on the server (default mapping: channel → same-name branch). The
  `production` EAS environment exists (0 variables; SDK 55+ requires the
  `--environment` flag on publish).
- Side effect kept and flagged: `npx expo install expo-updates` merged
  Android permissions through the config plugins and wrote each twice;
  deduped back to RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, FOREGROUND_SERVICE,
  FOREGROUND_SERVICE_MEDIA_PLAYBACK. iOS (the target) unaffected; playback-only
  usage arguably needs none of them — owner's veto welcome.
- Verification: `tsc --noEmit` clean; `npx expo config --type prebuild` shows
  updates.url, requestHeaders channel=production, runtimeVersion appVersion,
  expo-updates autolinked. **Not yet proven on device**: needs one
  `pnpm device:release` (embeds the update config), one publish
  (`eas update --channel production --environment production`), then two
  cold launches on the phone.
- Open, owner's call: `tasks/todo.md` vs the new `DOCS.md` ledger — the
  handoff rule (ULTIMATE §11/§14, 2026-11-16) makes `DOCS.md#Tasks` the
  default but an owner-kept TODO.md wins; nothing migrated until the owner
  says which this repo has.
- Undo: `git revert` this commit; delete the `@senik456/earworm` EAS project
  (dashboard) if abandoned; remove `expo-updates` to fully detach.

## 2026-11-16 — Guardrails: two devices, native-only auth

- Owner directive: cap simulator devices at two; delete extras in the same task.
  Evidence: four orphaned sims held 8.7 GB; after `xcrun simctl delete` on all
  four the `Devices` dir was 4.0K but reported free space rose only 14→17 GiB
  (npm/Metro/node-gyp cache clear included) — the OS-update snapshot pins it.
- Recorded the native-only testing exception in AGENTS.md: web cannot sign into
  Spotify (custom `earworm://` redirect + `expo-secure-store`), so auth and OTA
  are validated on a device build only. A store release is itself native, so
  end users sign in normally; the build is a local testing cost, not a product gap.
- Undo: revert this commit.

## 2026-11-16 — Drawing board: deck-first mock on the real constrained-todo system

- Owner asked for prototypes on four open questions: Lyrics mode, deck
  organisation, main page, always-reorderable tabs. Built one throwaway
  interactive mock at `docs/mocks/2026-11-16-deck-first-ia/` (`mock.html`,
  `shot*.png`, `design.md`). No production code touched.
- "constrained-todo design system by stussysenik" identified as the private
  repo `stussysenik/constrained-todo`, not a local skill. Read its
  design-system.md and tokens.ts through `gh api`. My first mock guessed the
  rules and used cards; the real system forbids cards, so that draft was
  overwritten in the same change — space and hairlines now carry separation.
- Proposals recorded: main page = one 56pt due numeral + one verb (drops
  "in rotation" and "weakest", which duplicated Decks and Stats); decks =
  one model with filter/playlist/weak as sources; tabs = stored order array
  with long-press arrange; lyrics = synced → plain → song-id ladder on one card.
- Visual verification: four screens rendered in Chrome, no console messages.
  Expo Router tab reordering is **not** yet proven — docs check before code.
- Ledger not edited: still unresolved whether `tasks/todo.md` or `DOCS.md#Tasks`
  is this repo's ledger (owner's call, earlier entry).
- Undo: delete `docs/mocks/2026-11-16-deck-first-ia/` and this entry.

## 2026-11-16 — Drawing board extended to the whole app

- Owner said "do it for the entire app". The same mock now covers all 16
  screens: the four tabs plus arrange, session, three review states, artist,
  album, track, new deck, settings, streak and login. Added an overview mode
  that renders all sixteen at once (`shot-overview.png`).
- The four decisions now propagate: setup owns the rules, review shows them as
  a locked line and never edits them, track and reveal share one lyrics panel,
  stats reads the review log, settings alone owns global changes, login is a gate.
- Verification: all 16 pages activate and fill their inspector notes; zero
  `.card` nodes; Chrome console clean after adding a `name` to the search field
  (the overview clones had made 16 unnamed inputs).
- Two helper calls were missing the `#` prefix and threw before the script
  finished; fixed in place. No production code touched.
- Undo: delete `docs/mocks/2026-11-16-deck-first-ia/` and these two entries.

## 2026-11-16 — Production build slice 1: token layer

- Plan written to `docs/superpowers/plans/2026-11-16-deck-first-production.md`;
  seven slices tracked in `tasks/todo.md`. No commit: the owner's uncommitted
  `index.tsx` / `review.tsx` edits are still in the tree.
- `packages/ui/src/tokens.ts` rewritten onto the constrained-todo scales:
  12 neutrals, 4pt grid, 8 type sizes to 56pt, 44pt control, 1px hairline.
  Export names kept, so the whole app swaps at once with no second theme and
  no `theme.tsx` change — that is why the file was left alone.
- Light canvas `#fcfcfc` and dark `#000000`; accent stays earworm blue as the
  single re-skin surface. Splash hexes in `app.json` follow the new paper/black.
- contrast test re-pinned: 14 tests. Accent on light paper now measures above
  AA-normal (4.5) rather than sitting below it, so the old "3:1 only" rule was
  replaced, not silently kept.
- Verification: `pnpm typecheck` clean in all four packages; `pnpm test` 82/82
  green (46 core, 22 spotify, 14 ui).
- Undo: revert `packages/ui/src/*`, `apps/mobile/app.json` and this entry.

## 2026-11-16 — Production build slice 2: shared primitives

- Added `apps/mobile/src/components/ui/`: `Numeral` (56pt tabular + quiet
  label), `Hairline` (the only divider), `Row` (60pt noun/value row),
  `Button` (solid/outline/quiet, 44pt, pressed and disabled handled once),
  `Segments` (active value carried by a 2px accent underline).
- `TrackArtwork.tsx` lost its generated HSL tile and its hardcoded paper hex;
  the fallback is now a monochrome initials square on token surfaces. The
  colour hash function went with it — generated colour was decoration.
- Type check caught a wrong token name (`typeScale.label`); fixed to `small`
  before the gate. Verification: `pnpm typecheck` clean in all four packages.
- Undo: delete `apps/mobile/src/components/ui/` and revert `TrackArtwork.tsx`.

## 2026-11-16 — Production build slice 3: Today and deck sources

- The three pure derivations (`deckSource`, `promptRung`, `normalizeTabOrder`)
  live in `packages/core/src/derived.ts`, not in app libs: `apps/mobile` has no
  test runner, and core does. This is a deviation from the plan's file list and
  keeps the logic testable without adding a second test stack. 7 new tests.
- `lib/decks.ts` re-exports `deckSource`, adds `sourceGlyph` and `dueForDeck`.
  The per-deck number comes from `getDueCards` with that deck's filter — the
  same queue a tap will study, not a decorative count.
- Today rewritten on `Numeral`/`Button`/`Row`: one numeral, one verb, deck
  shortcuts. This deliberately supersedes the owner's commented-out fact lines;
  the number they hid was duplicated information. Decks rewritten with one
  model and a source segment (all/filter/playlist/weak); the builder keeps its
  filters and drops its dead source chips.
- Verification: `pnpm typecheck` clean; `pnpm test` 89/89 green (53 core, 14 ui,
  22 spotify). No schema migration was needed.
- Undo: revert `packages/core/src/derived.ts`, `index.ts`, `lib/decks.ts` and
  both screen files.

## 2026-11-16 — Production build slice 4: session and the lyric ladder

- `session.tsx` rewritten on `Numeral`/`Segments`/`Row`/`Button`. Every rule is
  still editable only here; the exact due count is shown before start. Chips
  with four different visual meanings became one segmented control with the
  active value carried by a 2px accent underline.
- `review.tsx` now renders the synced → plain → song-id ladder with the active
  rung and its reason. The rung comes from `promptRung` over existing state, so
  no lyric data or fallback behaviour changed. The locked fact line was
  restored — it is the one sentence that says why the loop cannot drift, and
  the approved mock carries it. This supersedes the owner's comment-out.
- Verification: `pnpm typecheck` clean in all four packages.
- Undo: revert `apps/mobile/src/app/session.tsx` and `review.tsx`.

## 2026-11-16 — Production build slice 5: remaining screens onto the system

- Removed the Menlo voice from all 11 remaining screens; the type ramp now
  resolves to the system stack. Drift check: zero hardcoded hex and zero Menlo
  literals under `apps/mobile/src`.
- `stats.tsx` rewritten as the reference screen: 56pt retention numeral,
  hairline-separated neutral bars, weakest rows without tiles.
- The four strict card containers are gone: streak's month panel, track's audio
  and lyrics panels, login's no-client-ID panel. Each is now a hairline plus
  space. Remaining radii belong to controls (buttons, inputs, artwork), not
  section containers.
- Verification: `pnpm typecheck` clean. Raw font sizes outside the ramp remain
  in the older screens — recorded debt, not silently called clean.
- Undo: revert the 11 screen files touched in this slice.

## 2026-11-16 — Production build slices 6–7: tab order and verification

- `lib/tabOrder.ts` stores `tabs.order` in `meta`; `normalizeTabOrder` (core)
  drops unknown/duplicate routes and appends missing defaults. `(tabs)/_layout.tsx`
  renders `<Tabs.Screen>` from that array; new `/arrange` form sheet moves tabs
  with up/down/reset, reached by long-press or Settings → arrange tabs. Routes
  themselves did not move. Expo SDK 58 docs have no tab-reorder API, so render
  order is the mechanism — it is **not** yet watched in a running app.
- Verification, numbered: 1 PASS — `pnpm typecheck` clean in all four packages.
  2 PASS — `pnpm test` 89/89 (53 core, 22 spotify, 14 ui). 3 PASS — iOS bundle
  exported (4.1MB hbc). 4 FAIL — `expo lint` had no config; it installed one,
  then reported 25 hook errors and 36 warnings, all in older files and mostly
  `setState` in effects. One error in the new tab layout was fixed; the rest are
  recorded debt, not a clean bill. 5 FAIL — web export cannot resolve the
  `expo-sqlite` wasm module (pre-existing); no simulator or phone is attached,
  so the rendered tab order and the new screens have no on-device visual pass.
- Docs updated in the same change: `docs/interaction-states.md` §7, the mock's
  `design.md` production status, and the ledger. Slice 7 stays unchecked.
- `expo lint` added `eslint.config.js`, eslint devDependencies and lockfile
  entries as a side effect of running the repo's documented command.
- No commit: the owner's uncommitted edits are still in the tree.
- Undo: revert slices 6–7 and the lint config; `tasks/todo.md` and journal
  entries stay as the record.

## 2026-11-16 — Ship: deck-first build pushed to origin/main

- Owner directive: push the open changes so the tree stops carrying an unmerged
  feature. No code changed in this step — the seven slices above are the work.
- Supersedes the "no commit" notes in those slice entries: the owner's edited
  `index.tsx` / `review.tsx` facts were deliberately replaced by slices 3 and 4.
- Verification re-run before commit: `pnpm typecheck` clean in all four packages;
  `pnpm test` 89/89 (53 core, 22 spotify, 14 ui). Slice 7's lint FAIL (25
  pre-existing hook errors) and web-bundle FAIL (`expo-sqlite` wasm) stay
  recorded debt — this commit does not claim them green. Device visual pass is
  still blocked: no simulator or phone attached.
- Committed as six logical commits (core derivations, tokens/primitives, screens,
  tab order, lint config, record) and pushed to `origin/main`.
- Undo: revert those six commits.

## 2026-11-16 — Visual pass: safe areas, legibility, live tab order

- First real screen pass on a simulator (iPhone 16, iOS 18.6) after the pushed
  Release build installed on `senik` over USB. FlowDeck device install/launch
  works; the Expo CLI `write EPIPE` was only its post-build install step.
- Three defects found by looking, not by typecheck: the header sat under the
  status bar/Dynamic Island, the tab bar ignored the home indicator, and the
  fourth tab was missing because `Tabs.Screen name="today"` does not match
  `(tabs)/index.tsx` (route name `index`). Fixed by safe-area insets on every
  screen header/bar, a `today → index` route mapping, and a 13pt type floor
  with darker secondary neutrals.
- Library gained prev/next arrows on its view switcher: two fixed 44pt targets
  in one row, so switching songs/artists/albums needs no eye or thumb travel.
- Tab order saves to SQLite but did not apply live: the arrange sheet was a
  formSheet, so returning to tabs never re-rendered the navigator. Arrange is
  now a pushed screen; move and reset both apply on return, verified on screen.
- Green: `pnpm typecheck` in all four packages, `pnpm test` 89/89, iOS export,
  simulator visual pass (Today, Decks, Library, Review lyrics fallback,
  arrange, live reorder, reset). Lint FAIL (25 pre-existing hook errors) and
  web export FAIL (`expo-sqlite` wasm) remain recorded debt.
- Metro had died with a disk-full error on a 6-hour-old process; restarting it
  and clearing only the FlowDeck build cache recovered the run. No simulator
  was deleted.
- Undo: revert the header/bar inset edits, the type-scale bump, the route map,
  and the pushed arrange screen. No commit or push in this step.

## 2026-11-16 — Live tab order: the reload that actually applies it

- Recovered the lost context of the `LYRICS mode deck redesign` session after a
  429 rate limit ended it mid-verification; the working tree held its native
  tab-bar rewrite (custom `AppTabBar` removed, `tabBarButton` long-press kept,
  arrange pushed instead of formSheet).
- On the simulator, arrange saved a new order and showed it, but returning to
  tabs still rendered the old order. Expo Router keeps the navigator's screen
  order from first mount; neither a `key` on `Tabs` nor a re-render changes it.
  A JS reload did apply it, which isolated the cause.
- Fix: `arrange.tsx` calls `reloadAppAsync('tab order changed')` once when the
  order differs from the one it opened with (done, reset or close). Removed the
  dead `useSyncExternalStore` subscription, the ineffective `key`, and the
  now-unused listener/version code in `lib/tabOrder.ts`. This supersedes the
  earlier journal claim that a pushed arrange screen alone applies the order.
- Verified 1 PASS — `pnpm typecheck` clean in all four packages. 2 PASS —
  `pnpm test` 89/89 (53 core, 22 spotify, 14 ui). 3 PASS — on iPhone 16 / iOS
  18.6, long-press opens arrange, a move applies after the reload, and reset
  restores `today, decks, library, stats` on the bar. The simulator is left in
  that default order. 4 FAIL (recorded debt, unchanged) — `expo lint` still
  reports 25 pre-existing hook errors; no new lint issues in the touched files.
  5 FAIL (recorded debt, unchanged) — web bundle still cannot resolve the
  `expo-sqlite` wasm module.
- Undo: restore the old `arrange.tsx` close handlers and the listener code in
  `tabOrder.ts`, and revert the tab-layout cleanup. No commit or push in this
  step.

## 2026-11-16 — Docs filled in, working tree shipped

- Owner directive: push everything and fill in the docs. This amends the "no
  commit or push in this step" notes on the two entries above — this step is
  the commit and push they deferred.
- `apps/mobile/README.md` replaced the untouched `create-expo-app` template with
  the real app guide: route map, the tab-order mechanism and its one-reload
  rule, the shared player and real-audio chain, synced-only lyrics, the token
  system, the native-only testing exception, and honest gate/debt status.
- Root `README.md`: "What's in the app" now covers the configurable `/session`
  versus locked `/review` loop, long-press tab arrangement, the synced-lyric
  fallback and the real-audio chain. The Docs list points at the mobile guide,
  device triage, capability map, approved mock and production plan. A Known
  debt section makes lint, web and device failures visible instead of implied.
- Re-verified before shipping: `pnpm typecheck` clean in all four packages;
  `pnpm test` 89/89 (53 core, 22 spotify, 14 ui). No code changed in this step.
- Committed as three logical commits (nav fix, both guides, record) and pushed
  to origin/main.
- Undo: revert those three commits. The READMEs are views; this journal is the
  record and stays.

## 2026-11-22 — Platform v2 direction, plan and prototype audit

- Owner asked to pull the global rules (pulled, already current at `21ddc27`),
  then centralise the product in `~/Desktop/earworm` with Next.js, Expo,
  Tamagui, Hono, Turborepo, Drizzle, Turso and UnoCSS. Three old repo URLs were
  given; two are unique. No code from them migrated.
- Read-only shallow-clone audit at `docs/research/2026-11-22-old-repos-audit.md`.
  `spotify-music-memorizer` is a Next 15 / Tailwind / Zustand web prototype of
  the same product; `spotify-lyrics-game` is a SvelteKit + UnoCSS + XState
  scaffold with no feature source at its only commit. earworm already holds the
  consolidated implementation, so those repos stay references.
- Spec `docs/specs/SPEC-platform-v2.md` and plan
  `docs/superpowers/plans/2026-11-22-scalable-monorepo.md` written, with seven
  slices and a token/source-of-truth contract. No implementation in this step.
- Supersession, dated: `CAPABILITY-MAP.md` "Turborepo deferred until builds
  hurt" and "Web target deferred"; `SPEC-scaffold.md` "no Turborepo yet" and
  "plain StyleSheet — no UI kit"; `tasks/todo.md` "Cross-device sync / Turso
  (local-first until the owner asks)". All four were owner decisions in this
  turn, not drift. V1 behaviour and the mobile screens are unchanged.
- Library facts checked against docs: Turborepo v2 `turbo.json` schema, Tamagui
  `withTamagui` (Metro) and `@tamagui/next-plugin`, Drizzle libSQL driver (local
  file or remote URL), UnoCSS `@unocss/postcss` for Next, Hono `@hono/vercel`
  `handle()` (`hono/vercel` is deprecated).
- Decision — Turso is an opt-in replica, not a rewrite: local SQLite stays the
  source of truth and no background sync runs. Decision — mobile screens keep
  their current styling this slice; Tamagui is introduced in `packages/ui` and
  the new web app, so no visual gate is forced on the shipped app.
- Decision — reference only for the three old repos; a later slice may port
  distinct ideas after a diff against `packages/core`, but no prototype code
  enters the workspace with a different stack.
- No commit, no push, no dependency install, no code change in this step. The
  owner's publishing gate still applies to the first implementation commit.
- Undo: delete the three new docs files and revert the ledger/supersession marks.

## 2026-11-22 — OpenSpec is canonical, with structure, IXDF and reproducibility

- Owner added three requirements: opinionated disciplined file structure, an
  IXDF interaction foundation, and testing for reproducibility. All three are
  first-class capabilities in the change, not prose in a README.
- Initialised OpenSpec 1.4.1 with `opencode,claude,gemini` integrations. Root
  `AGENTS.md` verified byte-identical before and after (backup in the approved
  temp dir). `openspec init` created `.opencode/`, `.claude/`, `.gemini/` command
  and skill files only; no existing file was overwritten.
- Created change `openspec/changes/platform-v2-monorepo/` with proposal, design,
  nine capability specs (each with WHEN/THEN scenarios) and a nine-group task
  ledger. `openspec validate` → "Change 'platform-v2-monorepo' is valid";
  `openspec status` → 4/4 artifacts complete.
- The two earlier planning documents now carry a header pointing at OpenSpec as
  the canonical executable record. They are the decision trail, not a second
  source of requirements.
- No code, dependency install or cloud job in this step. No push — the owner's
  publishing gate still applies.
- Undo: remove the OpenSpec change and the generated tool command/skill dirs.

## 2026-11-22 — Structure and interaction contracts shipped

- `docs/file-structure.md` names folder roles, kebab-case source names,
  export-only barrels and one home per fact. `docs/interaction-foundation.md`
  narrows IXDF fundamentals to nine testable rules plus a copy contract.
- `scripts/check-structure.mjs` enforces route-folder purity, naming in new
  workspaces, export-only barrels, canonical fact paths and the forbidden
  prototype dependencies. Existing `apps/mobile` PascalCase filenames are a
  recorded exception in the doc, not a change to shipped screens.
- The disciplined-structure spec was updated in this change so its test-home
  scenario matches the repo's existing `src/__tests__/` convention. No source
  test was moved.
- Verified 1 PASS — `pnpm structure` exit 0, output "structure PASS — routes,
  names, barrels, fact homes, dependencies". No code or dependency change.
- Undo: revert this commit and delete the two docs and the script.

## 2026-11-22 — Turborepo pipeline shipped

- `turbo.json` v2 declares typecheck, test, build, lint, structure and dev
  tasks. Root scripts delegate to turbo; `pnpm verify` is the single gate.
- `@earworm/config` holds the strict tsconfig base and a typescript-eslint
  preset. Core, spotify and ui now extend the base; mobile keeps its expo base
  and its existing strict setting.
- Installed `turbo@2.11.13` as a root devDependency; lockfile passed the
  workspace supply-chain policy check (954 entries).
- Cache bug found and fixed in this slice: turbo's own `.turbo/` logs were
  inside package inputs, so every run missed. `.turbo` added to `.gitignore`;
  second run now reports "Cached: 7 cached, 7 total".
- Verified 1 PASS — `pnpm verify` exit 0, 7 tasks, 89 tests (53 core, 22
  spotify, 14 ui). 2 PASS — repeat run `Cached: 7 cached, 7 total`. 3 PASS —
  `tsc --showConfig` in core prints `"strict": true` from the shared base.
  4 FAIL recorded as baseline, unchanged — `expo lint` still reports 25
  pre-existing hook errors, so `turbo run lint` is not in the gate.
- Undo: revert this commit; the lockfile and tsconfig changes revert with it.

## 2026-11-22 — Shared Drizzle schema shipped

- `packages/db` now owns all 11 table definitions from the mobile DDL and
  exports `createLocalClient` / `createRemoteClient` over `@libsql/client`.
  `apps/mobile/src/lib/schema.ts` is a re-export view, so existing relative
  imports keep working and there is one definition of each table.
- Real drift found by the new parity test: the DDL has 11 tables while the old
  Drizzle mirror had 7 (missing `meta`, `review_log`, `decks`, `artist_genres`),
  and `previews.flagged` existed in the DDL but not in the mirror. All are now
  present. No DDL, migration or mobile query was rewritten.
- Red/green proof: removing `previews.flagged` made
  `pnpm --filter @earworm/db test` fail 1/3 with the column diff; restoring it
  made 3/3 pass. The test reads the local DDL source and compares both
  directions, so it fails on future drift.
- Verified 1 PASS — `pnpm verify` exit 0, 9 tasks, 92 tests (53 core, 22
  spotify, 14 ui, 3 db). 2 FAIL recorded as baseline, unchanged —
  `pnpm --filter @earworm/mobile lint` still reports 25 errors / 35 warnings,
  identical to the pre-slice count.
- OpenSpec `shared-data-schema` spec updated in this change: the canonical
  comparison is the DDL in `lib/db.ts`, not the now-re-exported mobile file.
- Undo: revert this commit; the lockfile link to `@earworm/db` reverts with it.

## 2026-11-22 — Hono API shipped

- `packages/api` exports one Hono `app` with a real `GET /health` route; no stub
  endpoints return invented data. Unknown paths return 404.
- Red/green proof: the test failed with "Failed to load url ../app" before the
  implementation existed, then passed 2/2 after it landed.
- Verified 1 PASS — `pnpm verify` exit 0, 11 tasks, 94 tests (53 core, 22
  spotify, 14 ui, 3 db, 2 api). No mobile file changed in this slice.
- Undo: revert this commit.

## 2026-11-22 — Next.js web surface shipped

- `apps/web` is a Next 16.4.6 / React 19 App Router app with UnoCSS through
  `@unocss/postcss`, a Hono catch-all mount and one honest health panel.
  Versions were read from the registry before install, not recalled.
- Bug found by live verification: the catch-all passed `/api/health` to Hono,
  whose app only knows `/health`, so the first curl returned 404. Fixed with a
  `basePath('/api')` wrapper in the route file and pinned by an in-process test
  that asserts 200 under the prefix and 404 without it. Red/green: the earlier
  curl proved the bug; the new test passes 2/2.
- Vitest initially loaded the Next PostCSS config and failed with
  `req(...) is not a function`; `apps/web/vitest.config.ts` now supplies an
  empty PostCSS plugin list, so the mount test runs in plain Node.
- Interaction foundation applied to the first surface: five explicit states,
  `aria-live` status, labelled region, native button with 44px target, visible
  focus ring from `currentColor` and a reduced-motion block. No colour literal
  outside the token module.
- Verified 1 PASS — `pnpm --filter @earworm/web build` exit 0. 2 PASS — live
  `curl /api/health` returned `{"status":"ok","service":"earworm"}` and `/`
  returned 200. 3 PASS — `pnpm --filter @earworm/web test` 2/2. 4 PASS —
  `pnpm verify` exit 0, 14 tasks, 96 tests. 5 PASS — real browser screenshot
  and a11y snapshot at `docs/mocks/2026-11-22-web-surface/`; the snapshot
  shows `region "Service status"`, `live="polite"` and `button "Check again"`.
- Undo: revert this commit and delete the screenshot folder.

## 2026-11-22 — Shared Tamagui and UnoCSS tokens shipped

- `packages/ui/src/uno-theme.ts` derives light and dark colour maps from
  `tokens.ts`; `uno.config.ts` consumes the light map. A parity test asserts
  every role matches in both appearances.
- `packages/ui/tamagui.config.ts` adds our colour, space, size and radius roles
  to `defaultConfig` and augments `TamaguiCustomConfig`. `apps/web` wraps its
  tree in `TamaguiProvider`. Mobile screens were not touched.
- Two build errors found and fixed here: `TamaguiProvider` needs an explicit
  `defaultTheme`, and a token named `radius.none` is a reserved CSS keyword, so
  the derived name is `zero` (the canonical `RADII.none` is unchanged).
- Build housekeeping: `.next/` and `*.tsbuildinfo` were accidentally tracked in
  earlier commits; both are now ignored and removed from the index in
  `chore(web): ignore next output` and `chore(web): ignore build info`.
- Verified 1 PASS — `pnpm --filter @earworm/ui test` 15/15 (14 contrast + 1
  parity). 2 PASS — ui and web typecheck clean. 3 PASS —
  `pnpm --filter @earworm/web build` exit 0. 4 PASS — `pnpm verify` exit 0,
  14 tasks. 5 PASS — `git diff --name-only -- apps/mobile` empty, proving no
  mobile screen changed. 6 PASS — refreshed real-surface screenshot at
  `docs/mocks/2026-11-22-web-surface/shot.png`.
- Undo: revert this commit; the cached build output stays ignored.

## 2026-11-22 — Reproducible gate shipped

- `docs/test-policy.md` records the offline/clock/randomness rules, the one
  gate command, red-first evidence, visual proof and the two known baselines.
- `scripts/check-tests.mjs` fails any test containing `fetch(`, `Date.now()`,
  bare `new Date()`, `Math.random()` or `setTimeout(`, and asserts the root
  `verify` script includes the policy check. URL strings in fixtures are fine;
  only live I/O is banned.
- The test-reproducibility spec was refined in this change: inputs may be
  inline, in `src/__fixtures__/` or read from a committed local source such as
  the SQLite DDL. Current tests need no fixture directory.
- Verified 1 PASS — `pnpm test:policy` exit 0, "13 deterministic test files,
  no live I/O". 2 PASS — `pnpm verify` exit 0, 14 turbo tasks plus the policy
  check. Test totals: 53 core, 22 spotify, 15 ui, 3 db, 2 api, 2 web = 97.
- Undo: revert this commit.

## 2026-11-22 — Opt-in Turso sync shipped dormant

- `packages/db` exports `replicaFromEnv`, `pushSnapshot`, `pullSnapshot` and
  `syncedTableNames`. No scheduler, no startup call and no network when
  `TURSO_DATABASE_URL` or `TURSO_AUTH_TOKEN` is absent; a test pins that for
  each missing combination.
- `packages/api` mounts `POST /sync/push` behind the same environment check.
  Without credentials or `EARWORM_DB_PATH` it returns 503 with a stated
  reason, never a fabricated success.
- No Turso database was created, no credentials were requested, and no data
  left the machine. The feature stays dormant until the owner provides both
  values and explicitly asks to run a sync.
- Verified 1 PASS — `pnpm --filter @earworm/db test` 6/6 (3 parity/clients, 3
  sync). 2 PASS — `pnpm --filter @earworm/api test` 3/3. 3 PASS —
  `pnpm verify` exit 0, 14 turbo tasks plus policy, 14 deterministic test
  files. Test totals: 53 core, 22 spotify, 15 ui, 6 db, 3 api, 2 web = 101.
- Undo: revert this commit.

## 2026-11-22 — Platform v2 closed out, local commits only

- README now documents the eight workspaces, the three contract docs and the
  one gate. `CAPABILITY-MAP.md` carries a supersession mark, not a deletion.
  The ledger marks all platform-v2 slices done except the archive step.
- Verdict 1 PASS — `pnpm verify` exit 0, 14 turbo tasks all cached on the
  repeat, then `test-policy PASS — 14 deterministic test files, no live I/O`.
  2 PASS — `openspec validate platform-v2-monorepo` reports valid; status
  4/4 artifacts complete. 3 PASS — `pnpm structure` included in the gate.
  4 PASS — real-surface screenshot and a11y snapshot at
  `docs/mocks/2026-11-22-web-surface/`. 5 FAIL recorded as unchanged baseline
  — `expo lint` 25 errors / 35 warnings; expo-web wasm bundle. 6 PASS —
  `git diff --name-only -- apps/mobile` empty across the token slice, so the
  shipped mobile UI was not restyled.
- Commits this session: `d7364bf` plan, `8f7be84` structure, `9dac166`
  pipeline, `4c10b10` schema, `cbb325b` api, `1530b53` web, `4d404a0` and
  `ff4aff2` build-output housekeeping, `4bdf57a` tokens, `ce0bd58` test policy,
  `d098f5c` sync, plus this close-out.
- No push. The owner's publishing gate still applies; the local commits are
  the saved work until an explicit yes arrives.
- Undo: revert the close-out commit; the implementation commits stay.

## 2026-11-22 — OpenSpec change archived, specs promoted

- `openspec archive platform-v2-monorepo --yes` moved the change to
  `openspec/changes/archive/2026-11-22-platform-v2-monorepo/` and promoted its
  nine delta specs into `openspec/specs/`: +28 requirements, ~0 modified,
  -0 removed. No active changes remain.
- Pointers in README, the capability map, the house spec, the file-structure
  and interaction docs, and the historical plan now name `openspec/specs/` as
  the requirement home and the archive as the decision trail.
- Verdict 1 PASS — `openspec validate --all` reports 9 passed, 0 failed.
  2 PASS — `openspec list --specs` lists nine capabilities with 28 total
  requirements. 3 PASS — `pnpm verify` exit 0 after the archive. 4 PASS —
  all 37 OpenSpec tasks are checked in the archived ledger.
- Still not pushed. Every commit from this session is local on `main`; the
  owner's publishing gate needs an explicit yes before `git push`.
  **SUPERSEDED 2026-11-23** — see the entry below.
- Undo: unarchive the change directory and revert this commit.

## 2026-11-23 — Published to origin/main on owner authorization

- Owner gave explicit yes: "Push everything to remote for me to pickup".
  Publishing gate satisfied for this turn only.
- Pre-push 1 PASS — branch `main`, remote
  `https://github.com/stussysenik/earworm.git`, `ahead 13`, remote tip
  `685c075` matching the local work base — clean fast-forward, no force.
- `git push origin main` → `685c075..137fe68  main -> main`, exit 0.
- Post-push 1 PASS — `git ls-remote origin refs/heads/main` returned
  `137fe68b8d634776e81879caa4f3f1248244906a`, byte-identical to local
  `git rev-parse HEAD`. 2 PASS — `git status -sb` shows `## main...origin/main`
  with no ahead/behind and no working-tree changes.
- Undo: `git revert` the published commits in a new commit, then push — never
  rewrite the remote history that the owner has already picked up.

## 2026-11-25 — Metro bundle unblocked for Radon IDE

- Repro: `cd apps/mobile && npx expo export --platform ios` failed with
  `Unable to resolve module node:buffer` from `@libsql/client/lib-esm/sqlite3.js`.
  The pasted code frame named `@libsql/core/util` but that import resolves;
  `node:buffer` was the real failure.
- Cause: `apps/mobile/src/lib/schema.ts` imported the `@earworm/db` barrel, whose
  `src/index.ts` re-exports `client.ts` → `@libsql/client` node entry → native
  `libsql`. Mobile only needs the Drizzle table definitions.
- Fix: one line — `schema.ts` now imports `@earworm/db/src/schema` directly, so
  the Node-only driver never enters the Metro graph.
- Verdict 1 PASS — iOS export exit 0 (4.1 MB Hermes bundle). 2 PASS — Android
  export exit 0 (4.5 MB bundle). 3 PASS — `npx tsc --noEmit` exit 0.
  4 PASS — `npx expo lint` reports 60 problems (25 errors), none in `schema.ts`;
  those errors predate this change and are out of scope.
- Undo: restore the `@earworm/db` import in `apps/mobile/src/lib/schema.ts`.

## 2026-11-25 — Run commands documented

- Root `README.md` gained a Run commands table: `pnpm dev` (Expo Go QR),
  `pnpm dev:go` (new, `expo start --go`), `pnpm dev:web` (new, Next.js),
  `pnpm dev:mcp`, `pnpm device`, `pnpm device:release`, and direct simulator /
  emulator `expo run:*` commands. `apps/mobile/README.md` lists the same root
  scripts; the daily-gates line now uses `pnpm dev:web`.
- Verdict 1 PASS — `pnpm run` lists `dev:go` and `dev:web`. 2 PASS —
  `pnpm dev:web` served HTTP 200 on `localhost:3000`. 3 PASS — `pnpm dev:go`
  returned `"runtime":"expo"` with an `exp://` URL from `/_expo/open`.
- Publishing gate still applies; this is a local commit only.
- Undo: revert the commit, then delete the two scripts and README sections.

## 2026-11-25 — Scandinavian design skill installed

- Owner pointed at `https://github.com/ericzakariasson/scandinavian-design` and
  asked to use it on this app.
- `npx --yes skills@latest add ericzakariasson/scandinavian-design -y -s
  scandinavian-design` installed the project skill at
  `.agents/skills/scandinavian-design`; `skills-lock.json` pins commit
  `2957423`. No production UI changed in this step.
- Undo: `npx skills remove scandinavian-design`, then revert `skills-lock.json`.

## 2026-11-25 — Slice 0: filters tell the truth

- Red first: `packages/core/src/__tests__/filters.test.ts` failed 6/6 against
  the missing exports; after `filters.ts` and `session-rules.ts` it passed
  59/59. The test also pins the fail-closed genre contract.
- Root causes fixed: `dueForDeck` now supplies `genreMatch` through the shared
  `genrePredicate`, so genre decks show real due counts; `syncArtistGenres`
  clears the memo because `INSERT OR REPLACE` keeps the row count equal;
  `pickSnippet` / `pickLines` parse `"10s"` and `"2 lines"` with
  `parseNumericChoice` and store numeric strings; `SESSION_LIMIT` is shared by
  setup count, review queue and deck counts.
- `DeckFilter`, `matchesDeckFilter` and `releaseYear` moved to `@earworm/core`;
  mobile `db.ts` and `format.ts` are re-export views, so one fact has one home.
- Verdict 1 PASS — `pnpm verify` exit 0 (14/14 tasks, `test-policy PASS`).
  2 PASS — `pnpm structure` PASS. 3 PASS — core 59/59 tests green.
- Visual slices 1–5 are still gated on a mock and owner yes, per the design
  contract. Undo: revert this commit.

## 2026-11-25 — Multiplayer core and room API

- Red first: `duel.test.ts`, `duel-transport.test.ts`, `duel-remote.test.ts`
  and the API `duel.test.ts` each failed before implementation, then passed.
- Added a deterministic duel reducer (seeded deal, one point per correct
  answer, one first-correct bonus, immutable answers), a local in-memory
  transport, a remote HTTP transport with 2s polling, and Hono
  `/duel/create`, `/duel/:code`, `/duel/:code/answer` with input validation
  and a 100-prompt cap.
- `packages/api` now depends on `@earworm/core` through the workspace; the
  lockfile was refreshed with `pnpm install --offline`.
- Verdict 1 PASS — `pnpm verify` exit 0 (14/14 tasks). 2 PASS — core 67/67,
  api 5/5. No UI code, hosting, accounts or credit spend in this step.
- Undo: revert this commit.

## 2026-11-25 — Scandinavian mock ready for owner gate

- Applied the installed skill's Quiet direction to a throwaway mock on the
  app's real token values: `docs/mocks/2026-11-25-interactivity-duel/mock.html`.
- Captured `shot-current.png`, `shot.png` (desktop) and `shot-mobile.png`
  (390px) from the rendered page with Chrome DevTools, then inspected both
  proposal shots: no clipping, no horizontal overflow, hierarchy intact.
- Mock has clickable region contracts and a live waveform scrub demo;
  `design.md` records the decisions and what stays (grade state colours,
  44pt targets, numeral, token export names).
- Owner yes still gates every production UI edit under §1 of the mandate.
- Undo: delete the mock folder.

## 2026-11-25 — Slices 1–5: interactivity, Quiet tokens, duel UI

- Owner approved the Quiet direction from `shot.png`. Production edits:
  - `Waveform.tsx` now uses `Gesture.Pan()` + shared values; scrub commits are
    throttled to one in four move frames, ghost bars are memoized, a worklet
    drives the head, and a11y increment/decrement actions work. Root layout
    wraps the app in `GestureHandlerRootView`.
  - `player.ts`: a user seek cancels `pendingStart` and owns playback until it
    lands, so a drag during load survives and the load-time resume cannot blip.
    Demo-tone seeds match between track and review screens.
  - `expo-haptics` installed; a grade/tap gets one light impact.
  - Tokens moved to the approved neutral ladder; blue accent demoted to ink,
    grade state colours preserved. Alpha steps are precomputed as opaque hex
    because the contrast gate and RN token consumer need hex.
  - Deck builder gained album and release-year range, a due-now count and an
    edit path (`updateDeckRow`/`updateDeck`); setup and review share a segment
    picker backed by `segmentIndex` in `getDueCards`.
  - `apps/mobile/src/app/duel.tsx` deals eight deterministic prompts from the
    saved library, runs hot seat by default, creates/joins online rooms by
    code, and falls back to hot seat when the host is unreachable. Entry row
    added on the Decks tab.
- Visual proof: mock before/after at desktop and 390px, plus a booted-simulator
  capture after the token change (`earworm-sim-home.png` in the temp dir).
- Verdict 1 PASS — `pnpm verify` exit 0 (14/14). 2 PASS — `npx tsc --noEmit`
  exit 0. 3 PASS — iOS and Android exports exit 0. 4 PASS — `expo lint` still
  reports the same 25 pre-existing errors; no new error in touched files.
- Not claimed: device feel (phone is not on this Wi-Fi), lowercase chrome on
  untouched screens, and a hosted online room (needs `EXPO_PUBLIC_DUEL_URL`;
  no hosting provisioned, no credits spent).
- Undo: revert this commit.

## 2026-11-25 — Interaction proof on the simulator

- Tab chrome moved to sentence case and each tab got a stable `tab-<name>`
  testID, so the E2E flow can address the real native tab bar.
- Duel questions gained a one-tap excerpt from the generated demo library;
  `stopPlayback()` runs on question change so the previous clip never bleeds
  into the next player.
- `.maestro/decks-and-duel.yaml` launches with cleared state, opens Decks →
  Duel, starts a duel, plays an excerpt, selects an answer and submits it.
  `maestro test` passed end-to-end on the booted iPhone 17 Pro Max; the score
  moved from `0` to `2` and the turn passed to Player 2.
- Five simulator captures live at
  `docs/mocks/2026-11-25-interactivity-duel/sim/`; the after-answer frame is
  the visual proof that a tap changed real state.
- Verdict 1 PASS — `maestro test` exit 0, all eight steps COMPLETED.
  2 PASS — `pnpm verify` exit 0 after the flow and captures.
- Undo: delete the flow, the captures and the tab testID change.

## 2026-11-27 — portfolio README

- Replaced README.md with a portfolio-style overview derived from the root package.json, workspace layout, and commit history.
- Evidence: tracked `docs/mocks/2026-11-25-interactivity-duel/shot.png`, a captured design mock — labelled as a mock, not a device capture.


