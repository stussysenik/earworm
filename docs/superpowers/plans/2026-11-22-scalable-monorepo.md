# Scalable monorepo (platform-v2) Implementation Plan

> Historical trace only. The canonical, executable record is the OpenSpec
> archived change `openspec/changes/archive/2026-11-22-platform-v2-monorepo/`
> (proposal, design, nine
> capability specs, tasks). Keep this file for the decision trail; implement
> from OpenSpec.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-center earworm as one Turborepo monorepo with a Next.js web app, a Hono API, a shared Drizzle/libSQL data layer and one token source feeding Tamagui and UnoCSS.

**Architecture:** Add infrastructure around the existing packages rather than rewriting them. `packages/db` owns the schema, `packages/api` owns HTTP, `packages/ui` owns tokens, and both new apps consume those. Mobile screens stay untouched in this slice, so no visual gate is forced.

**Tech Stack:** Turborepo 2, pnpm 12, Next.js App Router, Expo SDK 58, Tamagui, Hono + `@hono/vercel`, Drizzle + libSQL/Turso, UnoCSS + `@unocss/postcss`, TypeScript strict, vitest.

**Spec:** `docs/specs/SPEC-platform-v2.md`

## Context

The owner asked to centralise three scattered prototypes into earworm with a specific stack. Two URLs are unique; the audit is in `docs/research/2026-11-22-old-repos-audit.md`. earworm already implements the product on mobile, so the old code stays outside the workspace. Three earlier "deferred / explicitly out" lines in the ledger and capability map are superseded by this ask; the supersession is dated in the journal.

The current web bundle fails on the `expo-sqlite` wasm module. A separate Next.js app replaces that target instead of trying to fix Expo web.

```mermaid
flowchart TD
    A[packages: core + spotify + ui] --> B[packages/config: tsconfig + eslint]
    A --> C[packages/db: Drizzle schema + libSQL clients]
    C --> D[packages/api: Hono app]
    B --> E[Turborepo root pipeline]
    D --> F[apps/web: Next.js + UnoCSS + Tamagui + Hono mount]
    A --> F
    C --> G[apps/mobile: Expo SDK 58 - screens unchanged]
    E --> F
    E --> G
    F --> H[verify: typecheck + test + build + health]
    G --> H
```

## Global Constraints

- Strict TypeScript everywhere; no `any`; packages stay free of RN/Expo imports except `apps/mobile`.
- No commit without `pnpm turbo run typecheck test` green.
- Mobile UI is not restyled in this slice; any later visual change needs a mock at `docs/mocks/<date>-<slug>/` and owner yes.
- Tokens: `packages/ui/src/tokens.ts` is canonical. Schema: `apps/mobile/src/lib/schema.ts` columns are canonical for V2.
- Expo APIs are SDK-pinned (58); docs first via `npx --yes @expo/agent-cli@latest docs:search`.
- `JOURNAL.md` and `tasks/todo.md` updated in the same change; no push without owner yes.

## Review Focus

- **Token drift** — UnoCSS theme and Tamagui tokens must resolve to the same role values; test in Task 5.
- **Schema drift** — Drizzle table columns must match the live SQLite tables exactly; test in Task 2.
- **Local-first regression** — adding Turso must not turn on background sync; test in Task 6.
- **API mount** — the Next catch-all must reach Hono, not return the Next 404 page; curl in Task 4.
- **Prototype code creeping in** — no Tailwind, Zustand, Svelte or Pusher dependency in any workspace package; gate in Task 7.

---

### Task 1: Turborepo pipeline and shared config

**Files:**
- Create: `turbo.json`
- Create: `packages/config/package.json`, `packages/config/tsconfig.base.json`, `packages/config/eslint-preset.js`
- Modify: `package.json`, `pnpm-workspace.yaml`

**Interfaces:**
- Consumes: existing package scripts (`typecheck`, `test`, `lint`).
- Produces: `pnpm turbo run typecheck|test|lint|build`, workspace package `@earworm/config`.

- [ ] **Step 1: Write `turbo.json`** with v2 tasks: `typecheck` (`dependsOn: ["^typecheck"]`), `test` (`dependsOn: ["^build"]`), `lint`, `build` (`outputs: ["dist/**", ".next/**", "!.next/cache/**"]`), and `dev` (`cache: false`, `persistent: true`).
- [ ] **Step 2: Add `turbo` as a root devDependency** with `pnpm add -Dw turbo`; add `packages/config` to the workspace `packages` list.
- [ ] **Step 3: Run `pnpm turbo run typecheck test`** and confirm every existing package is green (baseline: 89 tests).
- [ ] **Step 4: Append a dated journal entry and commit** `chore(monorepo): add turbo pipeline`.

### Task 2: Shared Drizzle schema and libSQL clients

**Files:**
- Create: `packages/db/package.json`, `src/schema.ts`, `src/client.ts`, `src/index.ts`, `src/schema.test.ts`
- Modify: `apps/mobile/package.json` (workspace dep only)

**Interfaces:**
- Consumes: column names from `apps/mobile/src/lib/schema.ts`.
- Produces: `tables`, `createLocalClient(path)`, `createRemoteClient(url, authToken)`.

- [ ] **Step 1: Write a failing test** asserting the exported table names and that `createRemoteClient` returns a Drizzle database with a `select` method.
- [ ] **Step 2: Run `pnpm --filter @earworm/db test`** — expected FAIL, module missing.
- [ ] **Step 3: Define Drizzle tables** mirroring the existing tables (`tracks`, `previews`, `enrichment`, `decks`, `playlists`, `playlist_tracks`, `artist_genres`, `accounts`, `meta`, `review_log` — final list from the existing schema file). Add `drizzle-orm` and `@libsql/client` as dependencies.
- [ ] **Step 4: Implement both client factories** — local file path for device, `libsql://` URL plus auth token for remote. Export through `src/index.ts`.
- [ ] **Step 5: Run `pnpm turbo run typecheck test`** — expected PASS, mobile behaviour unchanged; commit `feat(db): share drizzle schema`.

### Task 3: Hono API package

**Files:**
- Create: `packages/api/package.json`, `src/app.ts`, `src/routes/health.ts`, `src/index.ts`, `src/app.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `app` (Hono instance) with `GET /health → { status: 'ok', service: 'earworm' }`.

- [ ] **Step 1: Write a failing test** using `app.request('/health')`, expecting status 200 and the exact JSON body.
- [ ] **Step 2: Run `pnpm --filter @earworm/api test`** — expected FAIL.
- [ ] **Step 3: Implement the Hono app** and health route. No stub endpoints that return fake data.
- [ ] **Step 4: Run `pnpm turbo run typecheck test`** — expected PASS; commit `feat(api): add hono health route`.

### Task 4: Next.js web app

**Files:**
- Create: `apps/web/package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `uno.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/api/[[...route]]/route.ts`

**Interfaces:**
- Consumes: `@earworm/api` `app`, `@earworm/ui` tokens.
- Produces: a buildable web app; `GET /api/health` served by Hono.

- [ ] **Step 1: Scaffold the minimal app** with Next App Router, React 19, `unocss` + `@unocss/postcss`, `@hono/vercel`, `tamagui` + `@tamagui/next-plugin`, and workspace deps on core/spotify/ui/api/db.
- [ ] **Step 2: Wire UnoCSS** — `postcss.config.mjs` with `@unocss/postcss` scanning `./app/**/*.{ts,tsx}`, `uno.config.ts` with `presetWind3` + `presetAttributify`, `@unocss;` in `globals.css`.
- [ ] **Step 3: Mount Hono** in `app/api/[[...route]]/route.ts` using `handle` from `@hono/vercel` (not the deprecated `hono/vercel`), exported for all methods.
- [ ] **Step 4: Verify** `pnpm --filter @earworm/web build` green, then start it and `curl -s localhost:3000/api/health` returns the exact health JSON — not a Next 404.
- [ ] **Step 5: Commit** `feat(web): scaffold next app with uno and hono`.

### Task 5: Tamagui config and UnoCSS theme

**Files:**
- Create: `packages/ui/tamagui.config.ts`, `packages/ui/src/uno-theme.ts`, `packages/ui/src/uno-theme.test.ts`
- Modify: `packages/ui/src/index.ts`, `apps/web/app/layout.tsx`

**Interfaces:**
- Consumes: `sleeve` / `stage` token roles from `packages/ui/src/tokens.ts`.
- Produces: default-export `tamaguiConfig` (typed via `createTamagui` + `@tamagui/config/v6`), `unoTheme` with colour roles matching the tokens.

- [ ] **Step 1: Write a failing test** asserting every `unoTheme` colour equals the corresponding token role in both appearances.
- [ ] **Step 2: Run `pnpm --filter @earworm/ui test`** — expected FAIL.
- [ ] **Step 3: Create `tamagui.config.ts`** from `defaultConfig` with token overrides; export and augment `TamaguiCustomConfig`.
- [ ] **Step 4: Create `uno-theme.ts`** deriving web colours from the same roles; wrap `apps/web` in `TamaguiProvider` using the shared config.
- [ ] **Step 5: Run `pnpm turbo run typecheck test`** — expected PASS; mobile screens unchanged; commit `feat(ui): share tamagui and uno tokens`.

### Task 6: Opt-in Turso sync (gated)

**Files:**
- Create: `packages/db/src/sync.ts`, `packages/db/src/sync.test.ts`, `packages/api/src/routes/sync.ts`

**Interfaces:**
- Consumes: `createLocalClient`, `createRemoteClient` from Task 2.
- Produces: `pushSnapshot(db, replica)`, `pullSnapshot(replica, db)` and Hono routes behind a `TURSO_*` presence check.

- [ ] **Step 1: Write a failing test** proving no network call happens when the replica env vars are absent.
- [ ] **Step 2: Implement explicit push/pull** with no scheduler and no startup side effect.
- [ ] **Step 3: Run `pnpm turbo run typecheck test`** — expected PASS; commit `feat(db): add opt-in turso sync`.
- [ ] **Step 4: Gate** — do not provision a Turso database or request credentials without the owner's yes; leave the feature dormant until then.

### Task 7: Docs, gates and record

**Files:**
- Modify: `README.md`, `CAPABILITY-MAP.md`, `tasks/todo.md`, `JOURNAL.md`

- [ ] **Step 1: Update README** with the new layout and commands; keep the device guide intact.
- [ ] **Step 2: Mark superseded lines** in `CAPABILITY-MAP.md` and the ledger; do not delete checked history.
- [ ] **Step 3: Full gate** `pnpm turbo run typecheck test build` plus a real browser screenshot of the web app; the visual proof ships with the change.
- [ ] **Step 4: Confirm no forbidden dependency** — `rg 'tailwind|zustand|@sveltejs|pusher' package.json apps/*/package.json packages/*/package.json` returns nothing.
- [ ] **Step 5: Commit** `docs(record): platform v2 layout`; push only with owner yes.

## Execution handoff

Plan saved. Recommended: native execution in this session — the tasks are sequential and interface-bound, and a wrong schema or token contract is cheap to catch with the checks above. Alternative: subagent-driven, which buys a fresh reviewer per task at the cost of a fresh context each time.
