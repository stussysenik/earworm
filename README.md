# earworm

Spotify-based aural memory trainer. Hear a 15-second window, guess the song,
grade recall (FSRS keeps the schedule), review daily. Songs only — no account
holds your password, no server holds your data. Everything lives on the device.

Monorepo (`pnpm`): `apps/mobile` (Expo SDK 58 / RN 0.88 / expo-router),
`packages/core` (FSRS + queue rules), `packages/spotify` (PKCE Web API),
`packages/ui` (shared tokens).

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
JS changes need a rebuild (that's the price of going Metro-free).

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

### Why the app sometimes looks frozen

Dev builds cold-reload on every JS change — during that window the app ignores
touches, and if Metro dies or restarts, the screen freezes behind
(swipe it away and reopen, or shake → Reload). That is dev-harness behavior,
not app behavior: it can never happen in a release build. When in doubt,
reopen the app; it fetches the current bundle on launch.

## Daily gates

```bash
pnpm typecheck                  # strict tsc everywhere — required before you call anything done
pnpm test                       # vitest: core (FSRS/queue/lyrics) + spotify
```

`cd apps/mobile && npx expo-doctor` after dependency changes.

## What's in the app

Four tabs: **Today** (due count, streak, session) · **Decks** (named FSRS
presets + your Spotify playlists as decks) · **Library** (saves, artists,
albums; A–Z rail) · **Stats** (retention, coverage, per-decade/per-genre).

Two review modes: **Song ID** (blind recall) · **Lyrics** (prompt line →
recall; synced karaoke view on track pages with a per-song OFFSET calibration).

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
- `JOURNAL.md` — every decision with its reasoning. Append-only.
- `docs/interaction-states.md` — the state machines behind the review loop.
- `docs/mocks/2026-11-16-trainer-ia/` — approved IA (the 4-tab design).
- `tasks/todo.md` — the ledger. A tick is a claim; verify with the gates above.
