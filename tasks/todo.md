# earworm — Trainer build ledger

Owner asks (2026-11-16, newest first). Horizon: long-term build, done in
verified slices. Anything marked (needs phone) is blocked until the phone is
back on the Mac's Wi-Fi — it is currently `unavailable`.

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
- Cross-device sync / Turso (local-first until the owner asks)
- FSRS rework (packages/core already implements it)
