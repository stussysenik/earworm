# earworm — Trainer build ledger

Owner asks (2026-11-16, newest first). Horizon: long-term build, done in
verified slices. Anything marked (needs phone) is blocked until the phone is
back on the Mac's Wi-Fi — it is currently `unavailable`.

## Interactivity + multiplayer (2026-11-25) — plan: docs/superpowers/plans/2026-11-25-interactivity-multiplayer.md

Owner asked for working filters, reliable segment choice and custom decks,
responsive waveform scrub, a more fun/native feel, then both a local and an
online multiplayer quiz mode, plus the Scandinavian design skill. Owner chose
"both" for the multiplayer shape.

- [x] 0.1 — red tests for genreMatch, genre cache, numeric setup values, queue limit
- [x] 0.2 — smallest fixes for all four; `pnpm verify` green
- [ ] 1.1 — gesture-driven waveform, throttled seek, single audio start owner
- [ ] 1.2 — haptics, a11y scrub actions, honest no-audio state
- [ ] 2.1 — album / year-range / segment / source criteria in the deck builder
- [ ] 2.2 — deck edit path and due counts that match the session queue
- [x] 3.1 — Scandinavian mock + screenshots ready; owner yes still gates production UI
- [ ] 3.2 — token-level application and before/after proof
- [x] 4.0 — duel core, deterministic deal, local transport, Hono room API
- [ ] 4.1 — local hot-seat duel screen
- [x] 5.0 — remote HTTP transport with polling fallback
- [ ] 5.1 — online duel screen + local-first fallback UI
- [ ] 6 — full gate, visual proof, journal close-out

## Platform v2 — scalable monorepo (2026-11-22) — plan: docs/superpowers/plans/2026-11-22-scalable-monorepo.md

Owner directive: centralise everything in earworm with Next.js, Expo, Tamagui,
Hono, Turborepo, Drizzle, Turso and UnoCSS. Spec:
`docs/specs/SPEC-platform-v2.md`. Audit:
`docs/research/2026-11-22-old-repos-audit.md`. Nothing implemented yet — this
is the check-in gate before code.

- [x] 1 — Turborepo pipeline + `@earworm/config` (typecheck/test/lint/build/dev tasks)
- [x] 2 — `packages/db`: shared Drizzle schema + local and remote libSQL clients
- [x] 3 — `packages/api`: Hono app with a real `GET /health` route
- [x] 4 — `apps/web`: Next.js + UnoCSS + Tamagui + Hono mount at `/api/[[...route]]`
- [x] 5 — `packages/ui`: Tamagui config + UnoCSS theme derived from the same tokens
- [x] 6 — opt-in Turso push/pull — shipped dormant, no credentials, no auto-sync
- [x] 7 — docs, supersession marks, full gate + visual proof, commits local — push still needs owner yes

Explicitly out for this slice: restyling existing mobile screens, migrating code
from the old repos, provisioning Turso, EAS build/submit.

## Deck-first production build (2026-11-16) — plan: docs/superpowers/plans/2026-11-16-deck-first-production.md

Owner approved the 16-screen mock and said "build this to production". Seven slices, each verified before the next:

- [x] 1 — token layer rewritten in place (`packages/ui/src/tokens.ts`, `theme.tsx` unchanged — same export names)
- [x] 2 — shared primitives (numeral, hairline, row, button, segments)
- [x] 3 — Today + decks `source` derived from existing data
- [x] 4 — Session + lyrics ladder (`promptRung`)
- [x] 5 — remaining 11 screens onto the token system (cards removed; Menlo/hex zero)
- [x] 6 — reorderable tabs (stored order + arrange screen); simulator-verified: long-press, live move/reset via one JS reload on save
- [x] 7 — typecheck green, tests 89/89, iOS bundle green; lint FAIL (25 pre-existing hook errors), web bundle FAIL (expo-sqlite wasm). Simulator visual pass done 2026-11-16: safe areas, 13pt floor, arrows, lyrics fallback, live tab order + reset. Physical-device pass still owed. Docs updated.

No schema migration: deck source and lyric rung are derived from existing rows. No commit while the owner's `index.tsx` / `review.tsx` edits are uncommitted.

## Slice 5e — Real audio, synced-only bar, replay (2026-11-16)
- [x] Real songs never get a generated tone: Spotify import keeps `preview_url`,
      `external_urls.spotify`, `external_ids.isrc` (schema v4); resolution
      prefers Spotify excerpt → Deezer ISRC → text search → explicit
      `REAL AUDIO UNAVAILABLE` with OPEN IN SPOTIFY. Tones remain for demo cards
- [x] Signed Deezer URLs expire in ~15 min: cache TTL cut from 60 days to 10 min
- [x] Synced-only lyric prompt: plain-text bar and `pickPromptBlock` deleted;
      no timed lines → `SYNCED LYRICS UNAVAILABLE · SONG ID`; LRCLIB search now
      prefers timed candidates and retries plain-only rows weekly
- [x] Replay restart: stale audio clock no longer stops a restarted snippet;
      native status log confirmed seek to window offset, advance, and pause at
      window end
- [x] Simulator pass: /session → /review, real ISRC preview, advancing synced
      bar, offset nudge, unavailable state; `pnpm typecheck` clean,
      53 core + 22 spotify + 14 ui green
- [ ] Device pass (needs phone): real Spotify library, karaoke feel, silent switch

## Slice 5d — Session split, playback truth, lyric bars (2026-11-16)
- [x] **Setup vs loop split**: new `/session` screen owns deck, prompt mode,
      lyric-bar length (1/2/4), snippet (10/15/20/30s) and order; `/review`
      reads the config once at mount and renders it as a locked fact line with
      a lock glyph — MODE/ORDER/DECK toggles removed from the loop
- [x] **Graded work is guarded**: `usePreventRemove` confirms on back once a
      card is graded; a zero-grade session exits freely
- [x] **Playback truth**: elapsed/progress/countdown derive from
      `playback.currentTime` inside the card window (wall-clock timer deleted);
      pause keeps position, resume continues, a source swap restarts the window
- [x] **Preview failure is honest**: an errored preview is deleted from the
      cache and the demo tone stands in for the card; "wrong song?" now flags
      `previews.flagged` as well as the audio match
- [x] **Lyric bar**: synced LRCLIB block starting at the sung line while a
      preview plays; deterministic contiguous plain block otherwise; first
      line emphasised; in-loop SYNC −5/−1/+1/+5s controls persist
      `enrichment.offset_ms` and the track view explains the calibration
- [x] **Easier decks**: name optional (filter names it), WEAK SPOTS preset,
      ORDER/PROMPT fields removed from the builder, CREATE & START →
      `/session`; Today no longer leaks UP NEXT in any mode
- [x] `docs/interaction-states.md` rewritten for the new state machine
- [x] Simulator pass: session setup, locked loop, demo playback progress,
      lyric bar, offset nudge, locked fact line (replay + real audio in 5e)
- [ ] Device pass (needs phone): real Deezer preview, karaoke feel of the
      in-loop SYNC controls, wrong-song flag

## Slice 5c — Sound fixes after owner testing (2026-11-16)
- [x] Silent switch mutes the app → `setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' })` in `lib/player.ts`
- [x] Singleton deadlock: playSource never called because it gated on isLoaded — now waits for load (`pendingStart` + seek in the status listener); card mount sets `setPlaying(true)` (auto-play snippet, both modes)
- [x] Demo→preview swap mid-card never restarted playback → `currentUri` reset re-arms it; track screen already reset
- [x] READ chip: full lyrics peek in SONG ID and LYRICS modes; enrichment fetch consolidated (single LRCLIB call); READ view shows Loading/Not-in-LRCLIB honestly
- [ ] Verify on device (blocked: Mullvad held utun11 → CoreData 1011; owner builds + tests)
- [ ] Karaoke feel of the offset calibrator in real playback

## Slice 5b — Device fixes, playlist decks, README (2026-11-16)
- [x] Preview scoring rewritten in `lib/deezer.ts`: title-token overlap + artist
      gate; same-artist-wrong-song ("Vampire Hour" for "CAP") now rejects to
      demo tone instead of teaching wrong audio
- [x] Lyrics robustness: `ensureEnrichment` contains per-source failures —
      LRCLIB throws no longer hang the panel on "Looking up lyrics…";
      explicit `lyrics_source = 'error'` state labeled as such
- [x] Karaoke sync: synced lyrics panel highlights the active line against
      playback + per-track excerpt OFFSET (`enrichment.offset_ms`, guarded
      ALTER; −5/−1/+1/+5 controls, persisted per song) — the 30s Deezer
      excerpt starts at an unknown offset; calibration is the honest bridge
- [x] Shared player: one `createAudioPlayer` for the app (`lib/player.ts`) —
      review/track screens can never sound at once; play control inert until
      the source resolves (no silent no-op taps)
- [x] Replay + waveform scrub: review and track screens have refresh chips
      and a draggable Waveform (`onSeek`) for precision seeking inside the
      snippet window
- [x] UP NEXT hidden in blind mode (`review.mode === 'id'`) on Today —
      active-recall no longer leaks the next answer
- [x] Spotify playlists as decks: `playlist-read-private` scope;
      `fetchPlaylists`/`fetchPlaylistTracks` + `playlists`/`playlist_tracks`
      tables; decks screen lists SPOTIFY PLAYLISTS (tap starts the playlist
      as a deck); Settings → Sync playlists; library staleness never flags
      playlist-only tracks
- [x] `README.md` — dev-loop commands (Metro, `expo run:ios --device senik`,
      typecheck/test) written for the owner to run it
- [ ] Owner phone actions: reconnect Spotify (new playlist-read-private scope),
      Settings → Sync playlists, then verify review/audio/lyrics on device
- [ ] Device pass: preview honesty, karaoke feel, waveform scrub, playlist
      deck start, replay, UP NEXT hidden
- [ ] Maestro suite (full-app flow in `.maestro/`) still pending — needs a
      device maestro can see; `.maestro/smoke.yaml` is a connectivity stub

## Slice 1 — Release metadata sync (schema v3) — code shipped 2026-11-16
- [x] `packages/spotify/src/library.ts`: maps release_date, precision, album_type,
      track_number, disc_number, artist_ids (15/15 tests follow the fixture)
- [x] `apps/mobile/src/lib/db.ts`: columns + guarded ALTERs; upsert mapping;
      `lib/schema.ts` mirror
- [ ] One re-sync to backfill 2,028 tracks (PHONE ACTION — owner, on device)

## Slice 2 — Review queue under user control — shipped 2026-11-16
- [x] Order modes: due (default) · random · hardest · newest (ORDER pill,
      mount-persisted, mid-session rebuild)
- [x] Random never plays the same song twice in a row — optimal interleave in
      packages/core/src/queue.ts (formula: max − other − 1 adjacency floor;
      zero when feasible); 46/46 core tests
- [x] Filters: artist · album · decade · release-year range · genre — via deck
      filter (JS predicate shared with queue)
- [x] DECKS screen (`decks` table): named presets; match-count preview;
      applies order + prompt mode on selection; Today header routes to it

## Slice 3 — Reveal screen, album-first — shipped 2026-11-16
- [x] 208px cover; title, artist, album, DURATION · RELEASE YEAR · ADDED row;
      FSRS mono panel (stability / difficulty / reps / lapses / due)

## Slice 4 — Accounts separation + data science
- [ ] `accounts` table (provider, account_id, display_name, tokens, linked_at,
      last_sync_at) replacing spotify keys in `meta` — user management out of
      the song path
- [ ] `accounts` table (provider, account_id, display_name, tokens, linked_at,
      last_sync_at) replacing spotify keys in `meta` — PHONE-ADJACENT MIGRATION
- [x] Genre fetch: `/v1/artists?ids=` batches (50/call, 429-backoff) →
      `artist_genres` (artist_id, artist_name, genres JSON); SYNC GENRES in
      Settings; cached forever
- [x] Stats screen /stats: retention 30d, coverage %, streak, weakest 10
      (lowest stability), PER DECADE + PER GENRE bars (no per-artist retention yet)
- [x] "Similar" on track screen: same-album + same-artist + same-decade (pure SQL)

## Slice 5 — Apple HIG / IxDF interaction slice
- [x] docs/interaction-states.md: M05 state diagram (review loop + queue +
      deck rules) + screen inventory
- [x] HIG pass by code read: 44pt targets via A11yPressable, decorative images
      unannounced, manual 56pt safe-area padding, Dynamic Type rows unclamped
      (logged debt), monochrome-carries-surface respected
- [ ] Verify on device (blocked — Mullvad; CoreDevice 1011)

## Started / shipped
- 2026-11-16 YouTube iframe embed removed (error 152-4, global late-2026
  refusal); video deep-links to YouTube app; embeddable Data API search deleted
- 2026-11-16 artists tab: cover tiles repeated (shared album across feature
  artist rows); now deterministic initials; correlated artwork subquery deleted
- 2026-11-16 lyrics mode (track + reveal) and Genius credits, LRCLIB backend,
      `enrichment` cache table — shipped, unseen on screen (phone offline)
- 2026-11-16 A–Z jump rail on songs tab (title sort, COLLATE NOCASE)
- 2026-11-16 reveal shows the real album cover + album name + SHOW LYRICS
- 2026-11-16 reveal screen, order control, decks not started — see slices above

## Explicitly out
- In-app YouTube embed (impossible for this client class; see JOURNAL 2026-11-16)
- Cross-device sync / Turso (local-first until the owner asks) — SUPERSEDED 2026-11-22: owner asked; opt-in replica in platform v2, see top section
- FSRS rework (packages/core already implements it)
