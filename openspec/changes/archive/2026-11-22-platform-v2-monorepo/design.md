## Context

`~/Desktop/earworm` is a pnpm workspace with one working app (`apps/mobile`, Expo SDK 58) and three pure packages (`core`, `spotify`, `ui`). There is no web target, no API, no build orchestration and no shared schema module. The expo-web bundle currently fails on the `expo-sqlite` wasm module. Three prototype repos live outside the workspace; two are unique and both are thin prototypes of the same product. The owner asked to centralise on Next.js, Expo, Tamagui, Hono, Turborepo, Drizzle, Turso and UnoCSS.

## Goals / Non-Goals

**Goals:**

- One workspace command for typecheck, test, lint and build, cached across packages.
- One schema and one token definition shared by every target.
- A working web surface with an API that the mobile app can also call.
- Turso as an opt-in replica, never an automatic write path.
- A fixed file layout that makes the right placement obvious and the wrong placement fail a check.
- One IXDF-derived interaction contract so web and mobile share states, feedback and recovery rules.
- Deterministic tests that a second machine can rerun unchanged from the lockfile.

**Non-Goals:**

- Restyling the shipped mobile screens or changing FSRS/queue/Spotify behaviour.
- Migrating code from the prototype repos.
- Provisioning a Turso database or requesting credentials.
- EAS build, submit or any credit-spending cloud job.

## Decisions

**1. Turborepo wraps, not replaces, pnpm scripts.** `turbo.json` v2 declares `typecheck`, `test`, `lint`, `build` and a non-cached `dev` task; pnpm scripts delegate to turbo. Alternative: plain `pnpm -r` recursion — rejected because it has no cache and no topological dependency graph.

**2. Separate Next.js app instead of fixing expo-web.** `apps/web` is a browser-only Next App Router app. The expo-web failure is recorded debt, not a target to repair. Alternative: patch the expo-sqlite wasm resolution — rejected because it keeps one bundler serving two very different platforms.

**3. One Drizzle schema, two drivers.** `packages/db` exports table definitions plus `createLocalClient(path)` (device, expo-sqlite today) and `createRemoteClient(url, token)` (libSQL/Turso). Mobile keeps its raw migrations this slice; the Drizzle definitions are a typed mirror, not a migration engine. Alternative: generate migrations from Drizzle immediately — rejected as a schema-behaviour change with no owner request.

**4. Hono mounted once.** `packages/api` exports one Hono `app`; Next mounts it at `app/api/[[...route]]/route.ts` using `handle` from `@hono/vercel`. Mobile calls the same routes over HTTP when configured. Alternative: Next route handlers per endpoint — rejected because it duplicates routing logic between web and mobile.

**5. Tokens one way out.** `packages/ui/src/tokens.ts` stays canonical. `tamagui.config.ts` and `src/uno-theme.ts` derive from it, and a test asserts colour parity in both appearances. Alternative: let UnoCSS use its own preset palette — rejected because it creates a second source of truth for colour.

**6. Sync is explicit.** No scheduler, no startup side effect, no network call when `TURSO_*` is absent. A test pins the dormant case. Alternative: background sync on app open — rejected because the product promises local-first, no server holds user data.

**7. Structure is a contract, not a convention.** Fixed folder roles: `app/` holds only framework route files, `src/components/` holds rendered pieces, `src/lib/` holds pure logic, tests sit beside source, one export per file, named exports only, and barrels contain exports only. `scripts/check-structure.mjs` fails on forbidden folders, PascalCase filenames, logic in barrels and duplicate fact files. Alternative: document conventions in a README and rely on review — rejected because it drifts silently across a growing workspace.

**8. IXDF foundation as testable requirements.** Translate the interaction-design principles into concrete, checkable rules: visibility of system status (honest idle/loading/empty/error/success states), match with the user's language, user control (every action reversible), consistency (one token and component contract), error prevention (invalid states unrepresentable in types), recognition over recall (labels with icons), minimalist density, recoverable errors with a stated cause, and accessibility (visible focus, keyboard reach, 44px targets, reduced motion). The rules land in `docs/interaction-foundation.md` and enforce through component tests and the web build, not a poster on the wall. Alternative: adopt a component library's defaults — rejected because it hides the rules and fights the constrained-token visual system.

**9. Reproducibility is a test property, not a hope.** Unit tests use committed fixtures, injected clocks and no network; integration checks use the real Hono app in-process. `pnpm turbo run typecheck test build` is the one gate, and each slice records the command and its exit code in the journal. Pre-existing failures (25 lint errors, expo-web wasm) are a baseline, not a regression signal; the signal is the delta. Alternative: snapshot-heavy tests and ad-hoc commands — rejected because they pass on the machine that wrote them and hide real drift.

```mermaid
flowchart LR
    T[tokens.ts] --> TC[tamagui.config.ts]
    T --> UT[uno-theme.ts]
    S[schema.ts] --> LC[createLocalClient]
    S --> RC[createRemoteClient]
    LC --> M[apps/mobile]
    RC --> SY[opt-in sync]
    SY --> A[packages/api Hono]
    A --> W[apps/web Next /api catch-all]
    TC --> W
    UT --> W
    TU[Turborepo] --> M
    TU --> W
```

## Risks / Trade-offs

- **Drizzle definitions drift from the live SQLite tables** → a parity test reads column names from both sources and fails on mismatch; no mobile queries are rewritten in this slice.
- **Tamagui / React 19 / Next version friction** → install versions from docs first, keep the web Tamagui surface minimal, and do not touch mobile rendering until the web build is green.
- **UnoCSS PostCSS plugin is experimental** → pin the version already used by the prototype (`^66`) and keep config in one file so a breaking change is isolated.
- **`@hono/vercel` catch-all returns a Next 404** → curl `/api/health` as a verification step, not a build-only check.
- **Turso credentials become an accidental default** → absence of env vars is a tested state; no code path provisions a database.
- **Prototype code re-enters through a dependency** → repository gate checks for Tailwind, Zustand, Svelte and Pusher in all workspace manifests.
- **Structure rules become busywork** → the check script covers only invariants (folder roles, naming, barrels, duplicate facts); style stays with the formatter.
- **IXDF rules stay aspirational** → each rule maps to a component test or a build assertion in `specs/interaction-foundation/spec.md`; untested rules are not written.
- **Tests pass here and fail elsewhere** → no wall clock, no random seed, no live endpoint; fixtures are committed and the lockfile is honoured.

## Migration Plan

1. Commit the planning artifacts and OpenSpec init first, so the ledger is authoritative before code.
2. Land infrastructure in order: pipeline → schema → API → web → tokens → dormant sync. Each slice ends with its own green gate and commit.
3. Update the README, capability map and ledger in the same commit as the slice that invalidates them.
4. Rollback is per commit; no data migration exists in this change, so reverting a slice cannot lose user data.

## Open Questions

- Which Next.js major is current for the workspace Node 24 / React 19 baseline? Resolve from docs at install time, not from memory.
- Does Tamagui compile cleanly through `@tamagui/next-plugin` on that Next major, or should the web app use the runtime-only provider first? Decide after the first build.
- Turso database and credentials: owner-provided; the sync slice stays dormant until then.
