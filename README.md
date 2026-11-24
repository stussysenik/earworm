# earworm

Spotify-based aural memory trainer. Hear a 15-second window, guess the song,
grade recall (FSRS keeps the schedule), review daily. Songs only — no account
holds your password, no server holds your data. Everything lives on the device.

Turborepo + pnpm monorepo. Everything lives here; the old prototype repos are
reference material only (`docs/research/2026-11-22-old-repos-audit.md`).

| workspace | role |
| --- | --- |
| `apps/mobile` | Expo SDK 58 / RN 0.88 / expo-router — iOS and Android |
| `apps/web` | Next.js App Router — web surface, UnoCSS + Tamagui, Hono mounted at `/api` |
| `packages/core` | FSRS, queue rules, zod schemas — pure TS |
| `packages/spotify` | PKCE OAuth and Web API |
| `packages/ui` | canonical tokens, Tamagui config, UnoCSS theme |
| `packages/db` | Drizzle schema shared with the mobile DDL, libSQL clients, dormant Turso sync |
| `packages/api` | one Hono app — `/health`, credential-gated `/sync/push` |
| `packages/config` | shared strict tsconfig and ESLint preset |

The workspace contract lives in `docs/file-structure.md`, the interaction rules
in `docs/interaction-foundation.md`, and the reproducibility rules in
`docs/test-policy.md`. Requirements and task ledger:
`openspec/specs/` (nine capabilities; the decision trail is in
`openspec/changes/archive/2026-11-22-platform-v2-monorepo/`).

## Run commands

From the repo root, after `pnpm install`:

| command | what it starts |
| --- | --- |
| `pnpm dev` | Metro on `localhost:8081` — scan the QR code in Expo Go |
| `pnpm dev:go` | Same Metro, forced to Expo Go with `--go` |
| `pnpm dev:web` | Next.js web app on `localhost:3000` from `apps/web` |
| `pnpm dev:mcp` | Metro plus the local MCP bridge for device automation |
| `pnpm device` | Debug build → iPhone named `senik`; Metro serves the JS |
| `pnpm device:release` | Release build → `senik`; bundle embedded, OTA config included |
| `pnpm -C apps/mobile exec expo run:ios` | Development build in the iOS Simulator |
| `pnpm -C apps/mobile exec expo run:android` | Development build in the Android emulator |

"Web" means `apps/web` (Next.js). Expo's own web export still fails on the
`expo-sqlite` wasm module — see Known debt. Sign-in and OTA are native-only, so
Expo Go and web are demo surfaces.

## The shortest path to the thing on your phone

Your iPhone, on the same Wi-Fi as this Mac. Mullvad / VPN **off** — it kills
the CoreDevice tunnel (`Unable to find a destination matching …`).

```bash
pnpm device
```

One command: starts Metro (or reuses one on 8081), builds the native app,
signs it with your free personal team, installs it on the device **name**
`senik`, and launches it. The UDID never worked — hence the name. Only the
first run is slow (native compile); after that it rebuilds only when native
code or signing changed. If it errors with `No device … matching`, the phone
is not reachable (`xcrun devicectl list devices` must say `available (paired)`).

## Standalone build (phone, no Metro)

```bash
pnpm device:release
```

Builds the Release configuration, embeds the JS bundle, signs with your
personal Apple team and installs on `senik`. Once installed, the app never
touches this Mac — no Metro, no dev server, normal app behavior forever.
JS changes ship over the air — see **Over-the-air updates** below.

Limits set by the free personal Apple team (not solvable in code):
- the app **expires about 7 days** after signing — re-run `pnpm device:release`
  weekly and it is back
- runs only on **your own** iPhone; TestFlight / App Store / sharing with
  anyone needs the $99/yr Apple Developer Program
- `ios/` is generated — never edit it; signing bugs live in
  `docs/ios-device-build.md` (Mullvad owns the route, stale
  `.mobileprovision` in `~/Library/Developer/Xcode/UserData/Provisioning Profiles/`,
  charge-only cable)

Untested on this machine so far — the device was `unavailable` when this
shipped. The Release compile itself is stock Expo; what has never been seen
is the install on your phone.

## Over-the-air updates (EAS Update)

Configured 2026-11-16: the Release build embeds an `updates.url` and the
`production` channel (`apps/mobile/app.json` → `updates`). EAS project
`@senik456/earworm` (Free plan, 1,000 MAU/mo; you are 1) hosts the bundles.
No EAS Build involved — builds stay local via `pnpm device:release`.

The one-time cost is the first build that embeds the update config:
`pnpm device:release`. After it installs, JS-only changes ship without a
rebuild:

```bash
cd apps/mobile
npx eas-cli@latest update --channel production --message "what changed" --environment production
```

The installed app downloads the new bundle on launch; fully quit and reopen
**twice** to see it (one launch fetches, the next runs it). Native changes —
new or bumped native packages, plugins, `app.json` native keys, SDK upgrades —
still need `pnpm device:release`. Re-signing (~7-day free-team expiry) also
needs the rebuild. Nothing is code-signed to you by default; the manifest
and assets are verified by hash only.

### Why the app sometimes looks frozen

Dev builds cold-reload on every JS change — during that window the app ignores
touches, and if Metro dies or restarts, the screen freezes behind
(swipe it away and reopen, or shake → Reload). That is dev-harness behavior,
not app behavior: it can never happen in a release build. When in doubt,
reopen the app; it fetches the current bundle on launch.

## Daily gates

```bash
pnpm verify                     # single gate: typecheck + test + build + structure + test policy
pnpm typecheck                  # strict tsc everywhere
pnpm test                       # vitest: core, spotify, ui, db, api, web
pnpm dev:web                    # Next.js on localhost:3000
pnpm structure                  # folder roles, naming, barrels, fact homes
pnpm test:policy                # no live I/O, wall clock or randomness in tests
```

Turso sync is dormant. It does nothing without `TURSO_DATABASE_URL`,
`TURSO_AUTH_TOKEN` and `EARWORM_DB_PATH`; no database is provisioned by this
repo and no data leaves the device unless a sync is explicitly called.

`cd apps/mobile && npx expo-doctor` after dependency changes.

## What's in the app

Four tabs: **Today** (due count, streak, session) · **Decks** (named FSRS
presets + your Spotify playlists as decks) · **Library** (saves, artists,
albums; A–Z rail) · **Stats** (retention, coverage, per-decade/per-genre).
Long-press a tab to arrange the order; up/down moves it, reset restores the
default, and a saved order applies after one reload.

A session is configured once on **/session** — deck, prompt mode, lyric-bar
length (1/2/4 lines), snippet length (10/15/20/30s), queue order. **/review**
reads that config as a locked fact and runs the loop without drifting.

Two review modes: **Song ID** (blind recall) · **Lyrics** (prompt line →
recall; synced karaoke view on track pages with a per-song OFFSET calibration).
Plain lyrics are never shown as a timed bar: with no synced lines the app says
`SYNCED LYRICS UNAVAILABLE · SONG ID`.

A real Spotify track plays a real recording: Spotify's excerpt → Deezer's exact
ISRC → text search → an explicit `REAL AUDIO UNAVAILABLE` state with an OPEN IN
SPOTIFY link. Demo cards keep generated tones. One shared player means only one
thing sounds at a time, and the ring / silent switch does not mute it.

## Spotify consent

`.env.example` lists both keys. Spotify Developer dashboard → the app is in
*development mode* (owner only): add your account under *User Management* or
every call 403s. Scopes granted: `user-library-read` and
`playlist-read-private` — playlists only appear after a reconnect that grants
the second scope (*Settings → Sync playlists* says so on a 403).

First run on a new build: **Settings → Sync now** (release-year backfill),
**Sync genres** (needs `artist_genres` for decade/genre decks), **Sync
playlists**.

## Docs

- `AGENTS.md` — repo law (workspace, MCP, guardrails, `ios/` is generated).
- `apps/mobile/README.md` — the app itself: routes, tab order, audio, tokens.
- `JOURNAL.md` — every decision with its reasoning. Append-only.
- `docs/interaction-states.md` — the review state machine and screen inventory.
- `docs/ios-device-build.md` — device + signing triage (VPN, cable, profiles).
- `docs/specs/CAPABILITY-MAP.md` — what the app can do and where it lives.
- `docs/mocks/2026-11-16-deck-first-ia/` — the approved 16-screen mock, with
  screenshots, that this build implements.
- `docs/superpowers/plans/2026-11-16-deck-first-production.md` — the seven-slice
  production plan.
- `tasks/todo.md` — the ledger. A tick is a claim; verify with the gates above.
- `tasks/lessons.md` — corrections from owner feedback, re-read each session.

## Known debt (not claimed green)

- `expo lint` reports 25 pre-existing React-hook errors in older files.
- Web export cannot resolve the `expo-sqlite` wasm module. Web is demo-only
  anyway (auth and OTA are native-only).
- Physical-device pass is owed: simulator verification covered layout,
  navigation, real-audio resolution, the synced bar and live tab order; karaoke
  feel, the silent switch and a real Spotify-synced library still need the phone.
