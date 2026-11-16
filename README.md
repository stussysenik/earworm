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
pnpm install
pnpm dev                       # terminal 1 — Metro; the app pulls JS from here
cd apps/mobile && npx expo run:ios --device senik   # terminal 2 — build/install/launch
```

`--device senik` matches by device **name** (the UDID does not). After the
first build, reloads are enough — `npx expo start` + Press R in Metro. Rebuild
only when native code changed. Keep the phone awake; first load is slow.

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
