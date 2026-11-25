# Interactivity, musical-nerd decks, and multiplayer (2026-11-25)

Owner ask, verbatim in `JOURNAL.md` under this date: filters do not work, make
every interaction work and feel native, waveform scrub more responsive, reliable
segment choice and custom decks, "musical nerd criteria", then a multiplayer
quiz/battle mode (both local hot-seat and online), and apply the Scandinavian
design skill from `ericzakariasson/scandinavian-design`.

Mode: **Student** for slices 0–2 (root causes are known; the spec is closed).
Creative/visual slices gate on owner review of a mock before production code.

```mermaid
mindmap
  root((Earworm interactivity))
    Slice 0 — truth
      genreMatch in dueForDeck
      genre cache invalidation
      numeric setup values
      one queue limit
    Slice 1 — feel
      gesture-handler scrub
      UI-thread progress
      haptics and a11y actions
      one audio start owner
    Slice 2 — nerd decks
      album and year range
      segment picker
      editable decks
      due counts that match the queue
    Slice 3 — Scandinavian pass
      mock first
      owner yes
      token-level application
    Slice 4 — local duel
      deterministic quiz
      hot-seat scoring
      maestro flow
    Slice 5 — online duel
      Hono transport
      local-first fallback
      no new hosting without owner yes
```

## Slice 0 — make the filters true (logic only)

Evidence from read-only trace, 2026-11-25:

- `apps/mobile/src/lib/decks.ts:31-37` calls `getDueCards(..., { filter })`
  without `genreMatch`; `apps/mobile/src/lib/db.ts:594-597` returns false for
  every genre filter in that case. Genre decks show `0 due` in
  `decks.tsx` and `index.tsx`, while `/session` shows the real count.
- `apps/mobile/src/lib/genres.ts:12-24` only invalidates its memo when the
  artist-genre row **count** changes; `INSERT OR REPLACE` by artist id keeps the
  count equal, so a re-sync serves stale genre facets.
- `apps/mobile/src/app/session.tsx:70-79` uses `Number("10s")` and
  `Number("2 lines")` → `NaN`; the setting written is rejected by
  `db.ts:273-285`, so snippet and lyric-line choices never reach review.
- `session.tsx:58` counts with limit 5000; `review.tsx` builds with the default
  limit 100. The advertised session size is not the session.

Exit: red tests for each, then green, `pnpm verify` green.

## Slice 1 — waveform and review feel

- Replace RN core responder in `Waveform.tsx` with `Gesture.Pan()` +
  `useSharedValue` + `useAnimatedStyle`; no `setState` per frame.
- Throttle seek commits, memoize the bar layer, cancel `pendingStart` on a user
  seek, and give the no-audio state an honest `progressbar` role.
- One owner of "start playing" on load; remove the double-start blip.
- Haptics at detents/commit only, paired with a visual state; add
  `onAccessibilityAction` for the scrub role.
- Same demo-tone seed on track and review screens.

Exit: gesture + player unit tests, iOS and Android export green, device
feel-check named but not claimed (phone is not on this Wi-Fi).

## Slice 2 — musical-nerd deck criteria

DeckFilter already declares decade, release range, genre, weak, playlist; the
builder writes only four of them. Add album, year range, source and per-segment
selection; add an edit path (`updateDeckRow`); make due counts use the same
queue as the session; make reset clear filter tables.

"Musical nerd criteria" is taken to mean: artist, album, decade, release-year
range, genre, weak-only, playlist, and a chosen segment of the song.

Exit: pure filter tests in `packages/core`, maestro deck-create/edit flow.

## Slice 3 — Scandinavian design pass

Mock first at `docs/mocks/2026-11-25-<slug>/` (`mock.html` + `shot.png`), on the
app's real tokens; production code waits for the owner's yes against the shot.
Apply the skill's neutralization order: hierarchy → structure → ornament →
spacing → typography → tokens → states → motion. Keep semantic state colors,
the 44pt touch targets, and the app's existing token names.

## Slice 4 — local hot-seat duel

Deterministic quiz core in `packages/core`: same prompt order for both players,
scoring by grade and response time, no wall clock in tests. One device passes
between players; results are reversible (rematch / exit). Route lives in
`apps/mobile/src/app/duel.tsx` after the mock is approved.

## Slice 5 — online duel

A transport interface in `packages/core` with a local implementation first.
`packages/api` (Hono) gains create/join/answer endpoints backed by an in-memory
store; no account, no hosting provision, no credit spend without explicit owner
yes. Mobile falls back to local hot-seat when the endpoint is unreachable.

## Gates

- Every slice: red test → smallest fix → green test → `pnpm verify`.
- Visual slices: before/after captures from the real surface, owner yes on the
  mock before production edits, and a named device check that stays unclaimed
  until the phone is reachable.
- No push, PR, or reviewer reply without explicit owner authorization.
