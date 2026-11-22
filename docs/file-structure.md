# File structure — earworm

Opinionated layout contract enforced by `scripts/check-structure.mjs`, run through `pnpm structure`. A failure is a structural defect, not a style nit.

## Folder roles

| path | holds | never holds |
| --- | --- | --- |
| `apps/*/app` or `apps/*/src/app` | framework route files only | components, utilities, tests, barrels |
| `src/components/` | rendered pieces | business logic, network calls |
| `src/lib/` | pure logic and adapters | JSX |
| `src/__tests__/` | that package's tests | fixtures from another package |
| `src/__fixtures__/` | committed test inputs | runtime-generated data |
| `packages/config/` | tsconfig and eslint presets | runtime code |

Route groups `(name)` and dynamic segments `[param]` are the only allowed subdirectories inside an `app/` tree.

## Naming and exports

- Source filenames are kebab-case: `review-card.tsx`, `create-client.ts`.
- Component symbols are PascalCase; functions and values are camelCase.
- Modules use named exports. A default export is allowed only where the framework requires it (`page.tsx`, `layout.tsx`, `route.ts`, config files).
- An `index.ts` barrel contains export statements only — no constants, functions or side effects.
- Tests are named after their source: `queue.ts` → `src/__tests__/queue.test.ts`.

## One fact, one home

| fact | canonical file |
| --- | --- |
| colour and spacing tokens | `packages/ui/src/tokens.ts` |
| Tamagui config | `packages/ui/tamagui.config.ts` |
| UnoCSS theme | `packages/ui/src/uno-theme.ts` |
| shared table definitions | `packages/db/src/schema.ts` |
| DDL creation authority | `apps/mobile/src/lib/db.ts` |
| mobile schema import path | `apps/mobile/src/lib/schema.ts` (re-export view) |
| interaction contract | `docs/interaction-foundation.md` |
| requirement contract | `openspec/changes/platform-v2-monorepo/` |

A second definition file for any of these fails the check. Views may point at a fact; they may not restate it.

## Legacy exception

`apps/mobile` keeps its existing PascalCase component filenames and its existing `src/app` routes. The check does not rename them in this change; new files follow this contract. This is a recorded exception, not a precedent for new workspaces.

## Forbidden dependencies

No workspace manifest may add `tailwindcss`, `zustand`, `@sveltejs/*` or `pusher*`. Those belong to the prototype repos documented in `docs/research/2026-11-22-old-repos-audit.md`, not here.
