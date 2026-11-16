# earworm — interaction states

Role: the single written record of how the review loop behaves — states,
transitions, and where the queue decisions live. Updated with the code that
implements them; a doc that silently invalidates is a defect (§8).

Scope: every screen that starts, shapes, or grades a review session, plus the
queue builder behind them.

## 1. The session state machine

```mermaid
stateDiagram-v2
    [*] --> Today
    Today --> Listening: START REVIEW
    Listening --> Revealing: REVEAL SONG / REVEAL LINE
    Revealing --> Listening: (never — the grade is the only exit)
    Revealing --> Grading: tap AGAIN · HARD · GOOD · EASY
    Grading --> Listening: more due cards
    Grading --> Done: queue exhausted
    Done --> Today: Back to deck
    Done --> Stamps: STAMPS
    Today --> Decks: DECKS ›
    Decks --> Listening: START REVIEW (deck preset applies)
    Today --> Settings: settings
    Settings --> Today: back

    state Listening {
        [*] --> IdPrompt
        IdPrompt --> LyricsPrompt: MODE pill · toggle
        LyricsPrompt --> IdPrompt: MODE pill · toggle
        LyricsPrompt --> IdPrompt: LRCLIB miss/instrumental (auto)
    }

    state Revealing {
        Cover --> Cover: SHOW LYRICS ⇄ HIDE LYRICS · toggle
    }

    state Grading {
        Preview --> Committed: applyGrade → review_log + fsrs_cards
    }
```

Rules that hold in every state:

- The card is the atom. One `fsrs_cards` row per (track_id, segment_index);
  SONG ID and LYRICS are two prompts over the same row — grading is identical.
- Reveal never rewinds to listen. Every path out of REVEAL applies one grade.
- A miss never dead-ends a card: lyrics failure falls back to SONG ID, Deezer
  failure falls back to a generated demo tone, audio_match flag forces demo.
- The queue is rebuilt from persisted state on every session mount —
  `review.order` (due | random | hardest | newest) and `activeDeckId`.
- Mid-session, the ORDER pill rebuilds the queue and resets index/phase —
  the deck, mode, and order are observable, never implicit.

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
queue). Order applies after the filter. A named preset ALSO applies its saved
`orderMode` and `defaultMode` (SONG ID | LYRICS) on selection; a playlist deck
keeps the user's current order and mode.

## 3. Screens and their jobs

| Screen | Job | Owns |
|---|---|---|
| / (Today) | launch surface; due count, streak, library size; up-next shown only when `review.mode` is LYRICS — blind (SONG ID) hides the answer list | session entry |
| /library | browse 2,028 tracks: search, artists, albums, A–Z rail, date toggle | metadata read |
| /track/[id] | one song: audio (preview), lyrics (SYNCED karaoke w/ per-track excerpt OFFSET persisted on device, or FULL text), credits, history, SIMILAR | detail read |
| /review | the loop (§1) | grading writes |
| /decks | named presets + SPOTIFY PLAYLISTS (mirror of the account's playlists; one tap starts the playlist as a deck) | decks + playlists tables |
| /stats | retention 30d, coverage, streak, decade/genre bars, weakest 10 | read-only |
| /settings | appearance, sync (tracks, genres, playlists), account, strategy, goal | meta + accounts |
| /streak | month stamps | streak reads |

## 4. HIG pass — code-checked, device-unverified

- Touch targets: every control routes through `A11yPressable` — 44pt minimum
  with hitSlop 8; icon-only buttons carry `accessibilityLabel`.
- Images are decorative except track art (announced); controls announce role +
  label via Pressable's `accessibilityRole="button"`.
- Safe areas: manual `paddingTop: 56pt` — large-title pattern with 44pt-ish
  rows, matching the 11/13/30px chrome type on the sleeve/stage token scales.
- Dynamic Type: not clamped anywhere; mono rows (FSRS captions, timestamped
  lyric rows) will clip below xxl sizes — documented debt, not silently
  swallowed.
- Color: monochrome carries the surface; colour marks state only (lyrics
  timestamps + genre accents are accent-colored; errors use the `again` red).

## 5. Verification

- Typecheck (all packages) clean; vitest 46 core + 20 spotify green.
- Tab IA moved to an expo-router `(tabs)` group (Today/Decks/Library/Stats);
  pushed screens stay on the root stack without a tab bar.
- **Unverified on device** — owner runs it (device went `unavailable`
  mid-verification; CoreDevice 1011 while Mullvad owned the route, since stopped).
