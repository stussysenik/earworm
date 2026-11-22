## Why

The product exists in one working mobile app while its prototypes sit in three separate GitHub repos, and the repo has no web target, no API layer and no build orchestration. The owner asked to centralise everything in `~/Desktop/earworm` on one scalable stack so the next features land once instead of being re-prototyped elsewhere.

## What Changes

- Add Turborepo orchestration and a shared TypeScript/ESLint config package to the existing pnpm workspace.
- Add `apps/web`, a Next.js App Router surface styled with UnoCSS and Tamagui, replacing the broken expo-web bundle.
- Add `packages/db`: one Drizzle schema plus local-file and remote libSQL client factories. Existing SQLite tables and mobile behaviour are unchanged.
- Add `packages/api`: one Hono app mounted in Next at `/api/[[...route]]` and callable from mobile.
- Derive both Tamagui tokens and the UnoCSS theme from the single canonical token module in `packages/ui`.
- Add opt-in Turso push/pull; local SQLite stays the source of truth and no background sync runs.
- Enforce an opinionated file-structure contract: fixed folder roles, kebab-case files, named exports, colocated tests and one home per fact, checked by a script.
- Establish an IXDF-derived interaction foundation: honest async states, visible focus, keyboard operation, 44px targets, reduced motion and recoverable errors, shared by web and mobile.
- Make verification reproducible: deterministic fixtures, no network or wall clock in unit tests, one gate command, and recorded commands with exit codes in the journal.
- Supersede four earlier deferred decisions (Turborepo, web target, no UI kit, Turso "until owner asks"), dated in `JOURNAL.md`.
- Record the two unique prototype repos as external references in `docs/research/`; migrate no prototype code.

**BREAKING**: none at runtime. The workspace gains apps and packages; existing mobile routes, schema and FSRS behaviour stay intact.

## Capabilities

### New Capabilities

- `monorepo-pipeline`: Turborepo tasks and shared config give one cached gate for typecheck, test, lint and build.
- `shared-data-schema`: one Drizzle schema and libSQL clients shared by web, API and mobile.
- `http-api`: one Hono app with an honest health route, mounted once in Next.
- `web-surface`: a Next.js browser app that builds and serves the API catch-all.
- `cross-platform-tokens`: one token source that feeds Tamagui and the UnoCSS theme without drift.
- `optional-turso-sync`: explicit push/pull to a Turso replica, dormant until credentials exist.
- `disciplined-structure`: opinionated workspace layout, naming and export rules with an automated structural check.
- `interaction-foundation`: IXDF-derived interaction contract for states, focus, keyboard, targets, motion and error recovery.
- `test-reproducibility`: deterministic fixtures, offline unit tests, one gate command and evidence recorded with every slice.

### Modified Capabilities

None. No OpenSpec baseline specs exist yet; the superseded items lived in `CAPABILITY-MAP.md`, `SPEC-scaffold.md` and `tasks/todo.md` and are marked there in this change.

## Impact

- Root: new `turbo.json`, new `turbo` devDependency, new `packages/config`.
- New workspaces: `apps/web`, `packages/db`, `packages/api`.
- Modified workspaces: `packages/ui` (new exports), `apps/mobile` (workspace dependency on `packages/db` only, no screen changes).
- New dependencies: `turbo`, `next`, `react`, `unocss`, `@unocss/postcss`, `tamagui`, `@tamagui/next-plugin`, `hono`, `@hono/vercel`, `drizzle-orm`, `@libsql/client`.
- Docs: `README.md`, `CAPABILITY-MAP.md`, `JOURNAL.md`, `tasks/todo.md`, `docs/specs/SPEC-platform-v2.md`, `docs/research/2026-11-22-old-repos-audit.md`, `docs/interaction-foundation.md`, `docs/file-structure.md`.
- Tooling: `scripts/check-structure.mjs` and a `structure` task in `turbo.json`.
- Out of scope: mobile visual restyle, prototype code migration, Turso provisioning, EAS build or submit.
