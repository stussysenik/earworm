# ear·worm — full app, drawn on constrained-todo

Companion to `mock.html`, `shot-overview.png` and the `shot-*.png` screens.
Throwaway. Nothing production imports it. No file under `apps/mobile` changed.
Owner yes against these pixels gates any code.

## The system, corrected

`constrained-todo` is a private repo, `github.com/stussysenik/constrained-todo`
(read 2026-11-16 through `gh api`). My first read of it was a guess and used
cards. The real system forbids cards, so that draft was overwritten.

From `docs/design-system.md` and `packages/design/src/tokens.ts`:

- Scandinavian, editorial, monochrome. Ink on paper. No gradients or shadows.
- **No cards.** Space and hairlines separate things.
- Numbers are the hero: 56pt tabular numeral with a quiet label.
- 11 spacing steps on a 4pt grid; 8 type sizes from 11 to 56.
- 12 neutral steps, semantic roles only, raw hex confined to tokens.
- 44pt control, 60pt row, 560pt reading column, 2px focus ring.
- Five interaction states per control; reduced motion swaps durations to instant.
- Calm lowercase writing, no exclamation marks, never nags or celebrates.

earworm's blue is the single accent. Everything else is the system.

## The four decisions, applied to every screen

1. **Main page** — one due numeral, one sub-line, one verb. "In rotation"
   (duplicated Decks) and "Weakest" (duplicated Stats) are gone.
2. **Decks** — one model, sources `filter` / `playlist` / `weak`. Source is a
   glyph on the same row, not a separate screen. The new-deck sheet uses those
   same three sources.
3. **Tabs** — order is a stored array; the bar renders from it. Long-press to
   arrange; up, down and reset undo any change. Routes never move.
4. **Lyrics mode** — a ladder: synced → plain → song id. The card shows the rung
   and why. A plain line never fakes a clock. All three prompts grade one card.

Propagation: Session owns the rules and states them once; Review shows them as
a locked line and never edits them. Track and Reveal share the same lyrics panel.
Library feeds decks but never edits session rules. Stats reads the review log.
Settings owns global changes. Login is a gate, not a tab.

## Screen inventory — 16

| Group | Screens |
|---|---|
| tabs | today · decks · library · stats · arrange tabs |
| loop | session · review song-id · review lyrics · reveal + grade |
| browse | artist · album · track |
| system | new deck · settings · streak · login |

`shot-overview.png` shows all sixteen in one image. Arrow keys cycle them in
`mock.html`; the left rail jumps directly.

## Verification

- All 16 pages activate; each fills its inspector note; zero failures.
- Zero `.card` nodes anywhere in the mock — the system rule holds in markup.
- Chrome console clean: no errors, no issues.
- Both appearances render from the same tokens through the header switch.

Not proven: Expo Router can reorder rendered `Tabs.Screen` children without
moving route files. Docs check first — Expo changes every SDK.

### Production status, 2026-11-16

Implemented in `apps/mobile` in seven slices; see
`docs/superpowers/plans/2026-11-16-deck-first-production.md` and `JOURNAL.md`.
- Green: `pnpm typecheck` in all four packages, `pnpm test` 89/89, iOS bundle
  (`npx expo export --platform ios`).
- Not green: `expo lint` was newly configured and surfaces 25 pre-existing
  React-hook errors plus 36 warnings in older files. No claim of a clean lint.
- Proven 2026-11-16: rendered tab order in a running app. A simulator pass
  confirmed the four tabs, long-press → arrange, and move/reset. A save applies
  through one JS reload: Expo Router keeps the navigator's first-mount screen
  order, so re-rendering the bar cannot change it. The pass also found and
  fixed a missing fourth tab (`index.tsx` route name) and a header that sat
  under the status bar; the type floor moved to 13pt for legibility.
- Not proven: physical-device pixels and the full lyric ladder (demo tracks
  have no synced lines, so Review shows the honest SONG ID fallback). Web
  export still fails on the existing `expo-sqlite` wasm resolution problem.

## Open for owner

- Does the 56pt numeral belong on Decks, Library and Stats too, or only Today?
- Keep the blue accent, or use the system default (ink) and reserve colour for state?
- Is long-press enough to reach arrange, or does it need a visible entry point?
- Should Review keep a locked fact line, or is it noise in a calm interface?

Undo: delete `docs/mocks/2026-11-16-deck-first-ia/`.
