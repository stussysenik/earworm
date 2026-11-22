# monorepo-pipeline Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: One orchestration gate

The workspace SHALL expose `typecheck`, `test`, `lint` and `build` through Turborepo with topological dependencies and cached outputs, plus a non-cached `dev` task.

#### Scenario: Fresh clone gate

- **WHEN** `pnpm turbo run typecheck test` runs from the repo root
- **THEN** every workspace package completes with no missing-script or unresolved-workspace error

#### Scenario: Cached repeat

- **WHEN** `build` declares outputs in `turbo.json` and the same inputs are run twice
- **THEN** the second run reports a cache hit

### Requirement: Shared strict TypeScript base

The workspace SHALL provide `@earworm/config` with a strict `tsconfig.base.json` and an ESLint preset that packages extend.

#### Scenario: Strict by default

- **WHEN** a package extends the shared tsconfig
- **THEN** `strict` is enabled and an implicit `any` fails typecheck

