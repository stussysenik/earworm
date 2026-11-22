## 1. Records and contracts

- [x] 1.1 Commit the planning record: OpenSpec artifacts, spec, plan, prototype audit, journal entry and ledger section
- [x] 1.2 Write `docs/file-structure.md` and `docs/interaction-foundation.md` from their capability specs
- [x] 1.3 Add `scripts/check-structure.mjs` checking folder roles, kebab-case names, export-only barrels and duplicate fact files
- [x] 1.4 Run the structure check green and commit `chore(structure): enforce layout contract`

## 2. Turborepo pipeline

- [x] 2.1 Add `turbo.json` v2 tasks: typecheck, test, lint, build, structure, dev (non-cached)
- [x] 2.2 Add `packages/config` with a strict tsconfig base and shared ESLint preset, then point packages at it
- [x] 2.3 Add `turbo` as a root devDependency and delegate root scripts to it
- [x] 2.4 Run the full gate green and commit `chore(monorepo): add turbo pipeline`

## 3. Shared data schema

- [x] 3.1 Read the existing mobile schema and write a failing column-parity test in `packages/db`
- [x] 3.2 Define Drizzle tables matching those columns with no mobile query rewritten
- [x] 3.3 Add `createLocalClient` and `createRemoteClient` factories with tests
- [x] 3.4 Run the gate green and commit `feat(db): share drizzle schema`

## 4. Hono API

- [x] 4.1 Write a failing in-process test for `GET /health` with the exact JSON body
- [x] 4.2 Implement the Hono app and health route and export the single `app` instance
- [x] 4.3 Assert an unknown path returns 404 with no fabricated success payload
- [x] 4.4 Run the gate green and commit `feat(api): add hono health route`

## 5. Next.js web surface

- [x] 5.1 Scaffold `apps/web` with Next App Router, React 19 and workspace dependencies
- [x] 5.2 Wire UnoCSS through `@unocss/postcss` with `uno.config.ts` scanning `./app/**/*.{ts,tsx}`
- [x] 5.3 Mount the Hono app at `app/api/[[...route]]/route.ts` using `handle` from `@hono/vercel`
- [x] 5.4 Build green and curl `/api/health` from the running app to prove the mount
- [x] 5.5 Apply the interaction foundation to the first page: visible focus, keyboard reach, 44px targets, reduced motion and honest loading/empty/error states
- [x] 5.6 Capture a real browser screenshot and commit `feat(web): scaffold next app with uno and hono`

## 6. Cross-platform tokens

- [x] 6.1 Write a failing test asserting `unoTheme` equals the token roles in both appearances
- [x] 6.2 Create `tamagui.config.ts` from `defaultConfig` with token overrides and `TamaguiCustomConfig`
- [x] 6.3 Create `src/uno-theme.ts` from the same roles and wrap `apps/web` in `TamaguiProvider`
- [x] 6.4 Prove no mobile screen changed, run the gate green and commit `feat(ui): share tamagui and uno tokens`

## 7. Reproducibility

- [x] 7.1 Document the fixture policy and give each package one committed fixtures directory
- [x] 7.2 Make new tests offline and deterministic with injected clocks and no live endpoints
- [x] 7.3 Record the gate command, exit code and test counts in the journal and commit `test(monorepo): pin reproducible gate`

## 8. Opt-in Turso sync (gated on owner credentials)

- [x] 8.1 Write a failing test proving no network call when `TURSO_*` is absent
- [x] 8.2 Implement explicit `pushSnapshot` and `pullSnapshot` with no scheduler
- [x] 8.3 Add Hono sync routes behind the environment-presence check
- [x] 8.4 Run the gate green and commit `feat(db): add opt-in turso sync` without provisioning

## 9. Close and verify

- [ ] 9.1 Update `README.md` and mark superseded lines in `CAPABILITY-MAP.md` and the ledger
- [ ] 9.2 Run the full gate plus structure check plus visual proof and write a numbered verdict
- [ ] 9.3 Commit `docs(record): platform v2 layout`; push only with explicit owner yes
- [ ] 9.4 Validate the OpenSpec change and archive it after implementation is complete
