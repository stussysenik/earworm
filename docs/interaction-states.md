# earworm — interaction states

Role: the single written record of how a session is set up, locked, played and
graded — states, transitions, and where the queue decisions live. Updated with
the code that implements them; a doc that silently invalidates is a defect (§8).

Scope: every screen that starts, shapes, or grades a review session, plus the
queue builder and lyric-prompt rules behind them.

## 1. The session state machine

```mermaid
stateDiagram-v2
    [*] --> Today
    Today --> Setup: START SESSION
    Decks --> Setup: START / CREATE & START
    Setup --> Decks: + NEW DECK
    Setup --> Listening: START · queue built from the locked config
    Listening --> Revealing: SHOW WHAT IT IS
    Revealing --> Grading: tap AGAIN · HARD · GOOD · EASY
    Grading --> Listening: more due cards
    Grading --> Done: queue exhausted
    Done --> Today: Back to deck
    Done --> Stamps: STAMPS
    Listening --> Setup: back (confirm after a grade)
    Revealing --> Setup: back (confirm after a grade)

    state Setup {
        [*] --> PickDeck
        PickDeck --> PickPrompt
        PickPrompt --> PickLyricBar
        PickLyricBar --> PickSnippet
        PickSnippet --> PickOrder
    }

    state Listening {
        [*] --> IdPrompt
        IdPrompt --> LyricsPrompt: config.mode = lyrics
        LyricsPrompt --> IdPrompt: LRCLIB miss / instrumental (auto)
    }

    state Revealing {
        Cover --> Cover: SHOW LYRICS ⇄ HIDE LYRICS · toggle
    }

    state Grading {
        Preview --> Committed: applyGrade → review_log + fsrs_cards
    }
```

Rules that hold in every state:

- **Setup owns every rule; the loop only obeys.** `/session` writes deck,
  prompt mode, lyric-bar length, snippet seconds and order. `/review` reads
  them once at mount (`readConfig`) and renders them as a locked fact line —
  no MODE/ORDER/DECK toggles exist inside an active session.
- The card is the atom. One `fsrs_cards` row per (track_id, segment_index);
  SONG ID and LYRICS are two prompts over the same row — grading is identical.
- Reveal never rewinds to listen. Every path out of REVEAL applies one grade.
- **Graded work is guarded.** `usePreventRemove` confirms before leaving once
  at least one card is graded; a session with no grades exits freely.
- A miss never dead-ends a card: lyrics failure falls back to SONG ID, a
  preview that errors is deleted from the cache, and "wrong song?" flags both
  the audio match and the preview row. A generated tone stands in only for the
  fictional demo library; a real song with no recording reports
  `REAL AUDIO UNAVAILABLE` and offers an OPEN IN SPOTIFY link.
- The loop's clock is the audio clock. Elapsed/progress are derived from
  `playback.currentTime` inside the card's window; the countdown cannot run
  while the file is still loading.
- Pause keeps the position; resume continues it. A demo → preview source swap
  restarts at the card's window start.
- The queue is built once per session from the locked config —
  `activeDeckId`, `review.order`, `snippetSeconds`, `review.mode`,
  `lyrics.lines`.

## 2. The queue states

| Order | Rule | Tie-break |
|---|---|---|
| DUE (default) | `due ASC` | — |
| RANDOM | Fisher–Yates, then optimal adjacent-track interleave (reorg-by-frequency; adjacency floor = max − other − 1; zero when feasible) | — |
| HARDEST | null stability first (unproven), then `stability ASC` | `difficulty DESC` |
| NEWEST | `added_at DESC` | — |

Deck filter: artist/album substring (case-insensitive), decade, release-year
range, genre (per-artist; a card matches if any artist carries the genre), weak
(stability < 7 days), or playlistId (a `playlist_tracks` id set built once per
queue). Order applies after the filter. A named preset also applies its saved
`orderMode` and `defaultMode` when selected; `/session` reads the persisted
values back so its chips always show what the session will use. A playlist deck
keeps the user's current order and mode.

## 3. The lyric prompt

- **Synced only.** The lyric bar exists only when a real preview is playing
  and LRCLIB returned timed lines:
  `pickSyncedBlock(lrc, previewTimeMs + offset_ms, lines)`. The first line is
  emphasised; the bar advances with the audio clock. The `OFFSET` control
  (−5/−1/+1/+5s) calibrates the song position at preview 0:00 and persists per
  track via `enrichment.offset_ms`. A plain-only cache is retried weekly for
  timed lines; it is never rendered as a bar because it cannot be synced.
- **Length.** 1 / 2 / 4 adjacent lines, chosen at setup (default 2). One line
  is a coin flip; four is most of a verse.
- **Miss.** No timed lyrics, demo audio, instrumental, or unavailable preview →
  the card drops to the SONG ID prompt and says `SYNCED LYRICS UNAVAILABLE`.
  It never blocks grading and never fakes sync with a static block.

## 4. Screens and their jobs

| Screen | Job | Owns |
|---|---|---|
| / (Today) | launch surface; due count, streak, library size, saved session preset | session entry |
| /session | set the rules (deck, prompt, lyric bar, snippet, order) and show the exact due count; START pushes the locked loop | session config in meta |
| /library | browse 2,028 tracks: search, artists, albums, A–Z rail, date toggle | metadata read |
| /track/[id] | VIEW: one song's audio (preview), lyrics (SYNCED karaoke or FULL text), per-track OFFSET calibration, credits, history, SIMILAR | detail read + calibration |
| /review | the locked loop (§1) | grading writes |
| /decks | filter-only deck builder (name optional, WEAK SPOTS preset) + SPOTIFY PLAYLISTS; CREATE & START routes through /session | decks + playlists tables |
| /stats | retention 30d, coverage, streak, decade/genre bars, weakest 10 | read-only |
| /settings | appearance, sync (tracks, genres, playlists), account, strategy, goal | meta + accounts |
| /streak | month stamps | streak reads |

Today no longer lists UP NEXT in any mode — the queue names answers, and a
session's prompt mode is chosen later on /session.

## 5. HIG pass — code-checked, device-unverified

- Touch targets: every control routes through `A11yPressable` — 44pt minimum
  with hitSlop 8; icon-only buttons carry `accessibilityLabel`.
- Images are decorative except track art (announced); controls announce role +
  label via Pressable's `accessibilityRole="button"`.
- Safe areas: manual `paddingTop: 56pt` — large-title pattern with 44pt-ish
  rows, matching the 11/13/30px chrome type on the sleeve/stage token scales.
- Dynamic Type: not clamped anywhere; mono rows (FSRS captions, timestamped
  lyric rows, the locked fact line) will clip below xxl sizes — documented
  debt, not silently swallowed.
- Color: monochrome carries the surface; colour marks state only (lyrics
  timestamps + genre accents are accent-colored; errors use the `again` red;
  the lock glyph is faint and never decorative-loud).

## 6. Verification

- Typecheck (all packages) clean; vitest 53 core + 22 spotify + 14 ui green.
- Real-audio resolution: Spotify import keeps `preview_url`, `external_urls.spotify`
  and `external_ids.isrc`; resolution prefers Spotify's excerpt, then Deezer's
  exact ISRC endpoint, then the text search. Signed Deezer URLs expire in
  ~15 minutes, so the cache TTL is 10 minutes. A real song with no match shows
  `REAL AUDIO UNAVAILABLE` and an OPEN IN SPOTIFY link.
- Tab IA: expo-router `(tabs)` group (Today/Decks/Library/Stats); pushed
  screens (session, review, track, artist, album, settings, streak) stay on
  the root stack without a tab bar.
- Herd path: Today → /session → /review; decks → CREATE & START → /session;
  track view is browsing only and never edits session rules.
- **Simulator verified**: session setup → locked loop, demo tone and a real
  Deezer preview resolved by ISRC, audio-clock countdown, synced bar advancing
  with the preview, offset nudge, replay from the window start, and the
  explicit unavailable state for a real song with no recording.
- **Device still unverified**: karaoke feel, silent-switch behaviour and a real
  Spotify-synced library need the owner's phone.

## 7. Deck-first additions (2026-11-16)

- **Deck source is derived, not stored.** `deckSource(filter)` returns `weak`
  for a weak filter, `playlist` for a `playlistId`, else `filter`. One deck
  model, three sources; no migration.
- **The lyric prompt is a ladder.** `promptRung({mode, syncedReady,
  plainAvailable})` returns `synced → plain → song`. The active rung and its
  reason are visible on the card. Plain text stays on its own rung and is never
  timed to audio; grading is identical on every rung.
- **Tab order is a preference.** `tabs.order` in `meta` holds a JSON array;
  `normalizeTabOrder` drops unknown and duplicate routes and appends missing
  defaults. The four route files never move. `/arrange` is pushed as a form
  sheet; long-press any tab or use Settings → arrange tabs to reach it. The
  bar renders from the stored order on every render, so returning from the
  sheet is enough to show the change.
- **Today opens on one numeral and one verb.** "In rotation" and "weakest"
  were removed: they duplicated Decks and Stats.
