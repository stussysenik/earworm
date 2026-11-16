# Deck-first production build Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the approved 16-screen mock (`docs/mocks/2026-11-16-deck-first-ia/`) into `apps/mobile` production code on the real constrained-todo token system.

**Architecture:** One token source of truth is rewritten in place — `packages/ui/src/tokens.ts` — and every screen consumes existing export names, so the visual swap lands globally without a parallel theme. Feature behaviour is derived from data already on disk (deck `source` from preset shape, lyric rung from `lyricStatus`), so no schema migration is needed. Tab order is the one new stored preference.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, pnpm workspace, TypeScript strict, vitest.

**Spec:** `docs/mocks/2026-11-16-deck-first-ia/design.md` and `mock.html`.

## Context

The mock was approved by the owner with "build this to production". Production means the real app passing gates and bundling — not store submission, which needs the paid Apple account and is an owner-only one-way door. The app already has all 16 screens; this is a token swap plus four derived behaviours, not a rebuild.

```mermaid
flowchart TD
    A[Approved mock] --> B[Token layer in place]
    B --> C[Shared primitives]
    C --> D[Today + decks source]
    C --> E[Session + lyrics ladder]
    C --> F[Remaining 11 screens]
    D --> G[Tab order]
    E --> G
    F --> G
    G --> H[typecheck + test + bundle + visual check]
```

## Global Constraints

- Every visual value comes from `packages/ui/src/tokens.ts`. No new hex, no `fontFamily: 'Menlo'`, no raw padding outside the token layer.
- `target = 44`; rows are 60pt; hairlines are 1px; numerals are 56pt tabular.
- No cards: no surface + border + radius containers. Hairlines and space separate things.
- Copy is calm lowercase, no exclamation marks, no second person, no instructions.
- `JOURNAL.md` is append-only; a dated entry ships with each slice that changes the repo.
- Do not commit while the owner's uncommitted edits to `(tabs)/index.tsx` and `review.tsx` are in the tree.
- Expo docs are SDK-pinned (58). Docs first for version-sensitive APIs.

## Review Focus

- **Deck source derivation** — a weak-pots preset must show `weak`, a `playlistId` filter must show `playlist`, everything else `filter`; nothing becomes three types again. Test: pure function table in `lib/decks.ts`.
- **Lyrics ladder with no loud audio** — plain lyrics must never shown as a timed bar; demo audio and instrumentals drop to song id without dead-ending. Test: existing lyrics vitest plus a rung-derivation test.
- **Tab order persistence** — order survives reload; a missing stored value falls back to the default four; an unknown route name is ignored. Test: pure order-normalisation function.
- **Dynamic type** — 56pt numerals and 60pt rows must grow, never clamp. Check on a large-text simulator pass.
- **Uncommitted owner edits** — the commented-out fact lines in `index.tsx` and `review.tsx` are the owner's current working state; the rewrite supersedes them deliberately and says so in the journal.

---

### Task 1: Token layer, rewritten in place

**Files:**
- Modify: `packages/ui/src/tokens.ts`
- Modify: `packages/ui/src/index.ts`
- Modify: `packages/ui/src/contrast.ts`
- Test: `packages/ui/src/__tests__/contrast.test.ts`
- Modify: `apps/mobile/src/theme.tsx`
- Modify: `apps/mobile/app.json` (native splash hex only)

**Interfaces:**
- Consumes: nothing new.
- Produces: same export names (`sleeve`, `stage`, `palettes`, `spacing`, `radius`, `target`, `typeScale`, `fontFamily`) with constrained values, plus `NEUTRALS`, `TYPE`, `LAYOUT`, `MOTION`, `RADII`, `SPACING_STEPS`. `spacing.lg` becomes 24, `spacing.xl` 32, `spacing.xxl` 48, `target` 44.

- [ ] **Step 1: write the failing contrast test for the new palettes**

Pin `text` on `canvas`/`surface` and `onInverse` on `inverse` at AA in both appearances, and `textMuted` at 3:1. Exact values from `tokens.ts` in the spec.

- [ ] **Step 2: run `pnpm --filter @earworm/ui test` and see it fail**

Expected: FAIL — new roles undefined.

- [ ] **Step 3: rewrite `packages/ui/src/tokens.ts`**

Keep every export name. Palette roles: `bg/canvas`, `panel/surface`, `panel2/surface2`, `line/border`, `ink/text`, `muted/textMuted`, `faint/textSubtle`, `borderStrong`, `inverse`, `onInverse`, `accent`, `onAccent`, plus the four state roles. `fontFamily.mono` becomes the system stack.

- [ ] **Step 4: update `contrast.ts`, `index.ts`, `theme.tsx`, `app.json`**

Expose the new roles through `useTokens()`. Native splash stays on the same light/dark hexes.

- [ ] **Step 5: run `pnpm typecheck && pnpm test`**

Expected: PASS, all package tests green.

- [ ] **Step 6: append journal entry**

---

### Task 2: Shared primitives

**Files:**
- Create: `apps/mobile/src/components/ui/numeral.tsx`
- Create: `apps/mobile/src/components/ui/hairline.tsx`
- Create: `apps/mobile/src/components/ui/row.tsx`
- Create: `apps/mobile/src/components/ui/button.tsx`
- Create: `apps/mobile/src/components/ui/segments.tsx`
- Create: `apps/mobile/src/components/ui/index.ts`
- Modify: `apps/mobile/src/components/TrackArtwork.tsx` (remove hardcoded HSL/hex)

**Interfaces:**
- Consumes: token roles from Task 1.
- Produces: `Numeral({value,label})`, `Hairline`, `Row({glyph,title,subtitle,value,onPress})`, `Button({variant:'solid'|'outline'|'quiet',title,onPress,disabled})`, `Segments({options,value,onChange})`.

- [ ] **Step 1: implement the six primitives with pressed/disabled states and 44pt targets**

Each exposes `accessibilityRole` and label; `Button` blocks `onPress` when disabled.

- [ ] **Step 2: run `pnpm typecheck`**

Expected: PASS.

- [ ] **Step 3: append journal entry**

---

### Task 3: Today and decks source

**Files:**
- Modify: `apps/mobile/src/app/(tabs)/index.tsx`
- Modify: `apps/mobile/src/lib/decks.ts`
- Modify: `apps/mobile/src/app/(tabs)/decks.tsx`

**Interfaces:**
- Consumes: primitives from Task 2, `listDecks`, `listPlaylistDecks`.
- Produces: `deckSource(deck: Deck): 'filter' | 'playlist' | 'weak'` — pure, exported from `lib/decks.ts`.

- [ ] **Step 1: write the rung table test for `deckSource`**

Three cases: `filter.weak` → `weak`; `filter.playlistId` → `playlist`; otherwise `filter`.

- [ ] **Step 2: run the test, see it fail, implement `deckSource`, see it pass**

No schema change — derive from the existing filter object.

- [ ] **Step 3: rewrite Today as one numeral + one verb + deck rows**

Supersedes the owner's commented-out lines; journal says so.

- [ ] **Step 4: rewrite Decks with a source segment and uniform rows**

New-deck builder stays in the same screen; its chips gain the three sources.

- [ ] **Step 5: run `pnpm typecheck && pnpm test`**

Expected: PASS.

---

### Task 4: Session and the lyrics ladder

**Files:**
- Modify: `apps/mobile/src/app/session.tsx`
- Modify: `apps/mobile/src/lib/session.ts`
- Modify: `apps/mobile/src/app/review.tsx`

**Interfaces:**
- Consumes: `PromptMode`, `lyricStatus`, primitives.
- Produces: `promptRung(input: {mode, syncedReady, plainAvailable}): 'synced'|'plain'|'song'` — pure, exported from `lib/session.ts`.

- [ ] **Step 1: write the rung table test**

`syncedReady` wins; plain without sync → `plain`; neither or non-lyrics mode → `song`. Plain must never render a timed bar.

- [ ] **Step 2: run red, implement `promptRung`, run green**

- [ ] **Step 3: restyle Session with the new primitives; keep every rule and the exact due count**

- [ ] **Step 4: render the three-rung ladder in Review and keep the locked fact line**

The rung says why it is active. Existing fallback behaviour is unchanged.

- [ ] **Step 5: run `pnpm typecheck && pnpm test`**

Expected: PASS.

---

### Task 5: Remaining screens onto the token system

**Files:** modify `library.tsx`, `stats.tsx`, `artist.tsx`, `album.tsx`, `track/[id].tsx`, `settings.tsx`, `streak.tsx`, `login.tsx`.

**Interfaces:**
- Consumes: all primitives; no new data contracts.

- [ ] **Step 1: convert one screen completely as the reference pattern** — `stats.tsx`: numeral hero, hairline bars, no tiles.
- [ ] **Step 2: convert library, artist, album, track** — shared lyrics panel stays verbatim in both track and reveal.
- [ ] **Step 3: convert settings, streak, login**
- [ ] **Step 4: run the design-system greps** — zero hardcoded hex, zero `Menlo`, zero raw font sizes outside tokens.
- [ ] **Step 5: run `pnpm typecheck && pnpm test`**

---

### Task 6: Reorderable tabs

**Files:**
- Modify: `apps/mobile/src/lib/db.ts`
- Create: `apps/mobile/src/lib/tabOrder.ts`
- Modify: `apps/mobile/src/app/(tabs)/_layout.tsx`
- Create: `apps/mobile/src/app/arrange.tsx`
- Modify: `apps/mobile/src/app/_layout.tsx`

**Interfaces:**
- Consumes: `getSetting`/`setSetting`, default four routes.
- Produces: `readTabOrder(): string[]`, `saveTabOrder(next: string[]): void`, `normalizeTabOrder(value: unknown): string[]` — pure, exported from `lib/tabOrder.ts`.

- [ ] **Step 1: write the normalisation test** — default fallback, unknown names dropped, no duplicates.
- [ ] **Step 2: run red, implement, run green**
- [ ] **Step 3: render `<Tabs.Screen>` children from the stored order**
- [ ] **Step 4: add the arrange screen with up/down/reset and a visible entry point**
- [ ] **Step 5: verify on a web build that moving a tab changes the rendered bar**

If the rendered order does not follow children order, keep the stored preference for the arrange screen's shortcut order and report the limitation instead of faking it.

---

### Task 7: Verification and handoff

**Files:** `docs/interaction-states.md`, `docs/mocks/.../design.md` (update verification section), `JOURNAL.md`, `tasks/todo.md`.

- [ ] **Step 1: `pnpm typecheck && pnpm test`** — expected PASS.
- [ ] **Step 2: `cd apps/mobile && npx expo lint`** — expected clean.
- [ ] **Step 3: bundle check** — `npx expo export --platform web` or device bundle; expected success.
- [ ] **Step 4: visual pass** — screenshot 4 screens against the mock; name each difference.
- [ ] **Step 5: update docs in the same change** — state machine, design record, journal, ledger.
- [ ] **Step 6: report the numbered verdict**

No commit while the owner's edits are in the tree; offer the commit as the fork.
