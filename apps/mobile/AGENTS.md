This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Physical device builds

**The phone must be on the same Wi-Fi as the Mac.** A Debug build carries no JS
— it downloads it from Metro at the Mac's LAN address recorded in `ip.txt` when
the app was built. Cellular, a guest network, another VLAN or a VPN exit all
produce a black screen with `No script URL provided`; the fix is the route (or a
rebuild after a network change), never signing or reinstalling.

If `npx expo run:ios --device` reports no matching destination, check for an
active VPN before touching Xcode or signing. Full triage ladder, signing facts
and the free-team limits: `docs/ios-device-build.md`.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- OTA carries JS and bundled assets only (`apps/mobile/src/**`, `packages/**`). It cannot change `app.json` native config (plugins, ios/android, splash, icons, `extra`, `runtimeVersion`), config plugins, native modules or SDK versions — those need a build. `runtimeVersion.policy` is `appVersion` (0.1.0): a native change without a version bump still receives OTA updates, so bump `version` in the same change that touches native code.
- Announce before any credit-spending cloud job (`eas build`, `eas submit`, or a workflow that queues a build). Name the command and why, then wait. `eas update`, read-only EAS queries and local `expo run:ios|android` need no announcement.
