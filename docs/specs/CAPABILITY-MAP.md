# Capability Map: ear·worm V1 (personal, local-first)
<!-- approved 2026-11-15 · governing prompt: implicit state machines, elevate UX/DX/AX, without breaking anything · status: APPROVED BY OWNER (2026-11-15) -->

Monorepo: pnpm workspaces (Turborepo deferred until builds hurt — **SUPERSEDED 2026-11-22**: Turborepo now orchestrates the workspace; web target and a Tamagui/UnoCSS token layer are also in scope, see `openspec/changes/platform-v2-monorepo/`). Private repo, nothing published. V2+ (multiplayer, game mode, accounts) arrive as new apps — never a refactor of V1.

| id | Where | Responsibility | Depends on |
|---|---|---|---|
| `scaffold` | apps/mobile | workspace, Expo Router skeleton, SLEEVE/STAGE tokens wiring, a11y wrapper | — |
| `core` | packages/core | FSRS scheduler, streak reducer, segment math, review-log zod schema — pure TS, zero RN/Expo imports | — |
| `spotify` | packages/spotify | PKCE OAuth, token storage, `user-library-read` only | scaffold |
| `library` | apps/mobile/lib | SQLite schema + migrations, import, sync cursor | spotify, core |
| `audio` | apps/mobile/lib | YouTube resolve, confidence, fallback, wrong-song flag | library |
| `review` | apps/mobile/app | Session machine (M1), Skia waveform, reveal/grade UI | core, audio |
| `deck` | apps/mobile/app | Due counts, virtualized list, segment strategy | core, library |
| `streak` | apps/mobile/app | Stamp-card projection from graded days | core |
| `settings` | apps/mobile/app | Segments, goal, appearance, sync now | library, core |

Build order: scaffold → core ∥ spotify → library → audio → review → deck ∥ streak → settings.

Module specs live in `docs/specs/SPEC-<id>.md` (same content contract as the skill's `SPEC-<id>.md` convention: objective / commands / structure / style / testing / boundaries / success criteria / deferred / open questions).

Deferred to V2+: push notifications, widgets, multiplayer, game mode, accounts, leaderboards, publishing anything outside this repo.
