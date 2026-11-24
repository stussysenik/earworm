# earworm mobile

The Expo app. Hear a 15-second window, guess the song, grade recall; FSRS keeps
the schedule. Local-first — the library, reviews and preferences live in
`expo-sqlite` on the device, not on a server.

Expo SDK 58 / React Native 0.88 / expo-router / React 19, inside the `pnpm`
workspace at the repo root.

## Where things live

```
src/app/                  every file is a route (Expo Router file-based routing)
  (tabs)/                 the four-tab group: index (Today), decks, library, stats
  _layout.tsx             root stack; pushed screens have no tab bar
  arrange.tsx             tab order screen
  session.tsx             setup: deck, prompt mode, lyric-bar length, snippet, order
  review.tsx              the locked review loop (reads session config at mount)
  track/[id].tsx          track detail + synced lyric view
  login.tsx settings.tsx streak.tsx artist.tsx album.tsx
src/components/           shared UI (A11yPressable, TrackArtwork, TrackRow, Waveform)
  ui/                     token-driven primitives: Numeral, Hairline, Row, Button, Segments
src/lib/                  device-side glue: db, player, audio resolution, lyrics, auth, sync
theme.tsx                 useTokens() — the bridge from @earworm/ui tokens to the app
app.json                  native config; ios/ and android/ are generated (CNG), never edit
```

Route names matter: the preference key `today` maps to the `index.tsx` route.
Adding a native capability means editing `app.json` or a config plugin, not the
generated `ios/` or `android/` directories.

## Commands

From the repo root (see the root `README.md` for device install and OTA):

```bash
pnpm dev              # Metro, plain — scan the QR code in Expo Go
pnpm dev:go           # Metro forced to Expo Go (--go)
pnpm dev:web          # Next.js web app on localhost:3000 (apps/web)
pnpm dev:mcp          # Metro + local MCP bridge (device automation tools need this)
pnpm typecheck        # strict tsc, all four packages
pnpm test             # 89 vitest tests: core 53, spotify 22, ui 14
pnpm device           # Debug build → device named "senik" (Metro serves the JS)
pnpm device:release   # Release build with bundled JS and the OTA config
```

Inside `apps/mobile`:

```bash
npx expo lint         # currently reports 25 pre-existing hook errors — recorded debt
npx expo-doctor       # after dependency changes
npx expo export --platform ios   # bundle check (green)
npx expo export --platform web   # currently fails on expo-sqlite wasm — recorded debt
```

Install Expo packages with `npx expo install`, never a raw package-manager add.

## The tab bar

Four routes, fixed; only their display order is a preference. `lib/tabOrder.ts`
stores `tabs.order` in `meta`, normalized so unknown or duplicate names are
dropped and missing defaults are appended. Long-press any tab opens
`/arrange` (also reachable from Settings → arrange tabs); up/down moves a tab,
reset restores `today, decks, library, stats`.

A save applies after one JS reload. Expo Router keeps the navigator's screen
order from first mount, so re-rendering the bar cannot reorder it —
`arrange.tsx` calls `reloadAppAsync` when the order changed. The bar uses the
native tab bar with a `tabBarButton` long-press; there is no custom tab-bar
component.

## Audio and lyrics

One shared player in `lib/player.ts` — the review and track screens can never
sound at once. The audio session sets `playsInSilentMode`, so the iPhone ring /
silent switch does not mute a review. Elapsed time and progress come from the
audio clock inside the card's window, not a wall-clock timer.

A real Spotify track gets a real recording: Spotify's own 30-second excerpt,
then Deezer's exact-ISRC endpoint, then a text search, then an explicit
`REAL AUDIO UNAVAILABLE` state with an OPEN IN SPOTIFY link. Demo fixtures keep
generated tones. Signed Deezer URLs expire in about 15 minutes, so the cache
TTL is 10 minutes.

Lyrics are synced or nothing: a plain-text block is never shown as a timed bar.
No timed lines means `SYNCED LYRICS UNAVAILABLE · SONG ID`. A per-track OFFSET
recorded in `enrichment.offset_ms` calibrates the 30-second excerpt; the control
lives in the review loop and on the track page.

## Design system

All visual values come from `packages/ui/src/tokens.ts`; `useTokens()` exposes
them. No raw hex, no Menlo, no section cards — hairlines and space separate
things, and colour marks state rather than carrying the surface. Chromium type
is 11/12/14px, rows 60pt, touch targets 44pt, numerals 56pt tabular with
Dynamic Type allowed to grow them.

The 16-screen mock this build implements is in
`docs/mocks/2026-11-16-deck-first-ia/`.

## Native-only testing exception

Spotify sign-in uses the `earworm://` redirect and `expo-secure-store`, which
have no web equivalent; OTA updates are native too. Web is demo-UI only. Verify
auth and OTA on a device build — a store release is native, so real users sign
in through the scheme and keychain normally.

## More

Root `README.md` — install, devices, OTA, daily gates. `AGENTS.md` — repo law.
`JOURNAL.md` — why every decision was made. `docs/interaction-states.md` — the
review state machine. `docs/ios-device-build.md` — device and signing triage.
