# earworm — Trainer build ledger

Owner asks (2026-11-16, newest first). Horizon: long-term build, done in
verified slices. Anything marked (needs phone) is blocked until the phone is
back on the Mac's Wi-Fi — it is currently `unavailable`.

## Slice 1 — Release metadata sync (schema v3)
- [ ] `packages/spotify/src/library.ts`: map `album.release_date`,
      `release_date_precision`, `album.album_type`, `track_number`, `disc_number`
- [ ] `apps/mobile/src/lib/db.ts`: columns + upsert mapping; `lib/schema.ts` mirror
- [ ] One re-sync to backfill 2,028 tracks

## Slice 2 — Review queue under user control
- [ ] Order modes: due (default) · random · hardest (lowest stability) · newest
- [ ] Random never plays the same song twice in a row
      (`interleaveQueue`: swap adjacent equal trackIds; accept if none differ)
- [ ] Filters: artist · album · release year/decade · genre (Slice 4) · hardest
- [ ] DECKS screen: named saved decks (new `decks` table: id, name, filter_json,
      created_at); a deck = review engine with a preset filter

## Slice 3 — Reveal screen, album-first
- [ ] Tap reveal: large cover (reuse TrackArtwork at 240px), title, artist,
      album, release year, duration, added date, FSRS stats
      (stability / difficulty / lapses / reps / due) from the fsrs_cards row

## Slice 4 — Accounts separation + data science
- [ ] `accounts` table (provider, account_id, display_name, tokens, linked_at,
      last_sync_at) replacing spotify keys in `meta` — user management out of
      the song path
- [ ] Genre fetch: `/v1/artists?ids=` batches (50/call) → `artist_genres`
      (artist_name, genre); cached forever
- [ ] Stats card: retention % (30d), library coverage % reviewed, streak days,
      weakest 10 cards, counts per decade/genre, retention per artist
- [ ] "Similar" on track screen: same-album + same-artist + same-decade (pure SQL)

## Slice 5 — Apple HIG / IxDF interaction slice
- [ ] docs/interaction-states.md: state diagram of the review loop
      (idle → listen → reveal → grade → next) and the queue states
- [ ] Screen-by-screen pass against HIG: 44pt targets, safe areas, large-title
      pattern, Dynamic Type, VoiceOver labels
- [ ] Verify on device (needs phone)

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
