# Agent corrections — earworm

Append-only. One dated line per owner correction. Reviewed at session start.

- 2026-11-16 — Always tell the owner before running `eas build`, `eas submit`, or any EAS workflow that runs a build job. Those spend build credits and, for submit, need the paid Apple account. Read-only EAS commands and `eas update` do not need a heads-up.
- 2026-11-16 — "publish" in this repo means `eas update` only. There is no `dev:release` script; `pnpm device` / `pnpm device:release` are local Xcode builds and spend no credits.
- 2026-11-16 — OTA carries JS and bundled assets. Native config (`app.json` plugins, ios/android blocks, splash, icons, `extra`, `runtimeVersion`), native modules, and config plugins need a build. `runtimeVersion.policy` is `appVersion` (0.1.0): a native change without a version bump still receives OTA updates, so bump the version and build when native changes.
