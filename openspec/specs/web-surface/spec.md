# web-surface Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: Buildable Next.js app

`apps/web` SHALL be a Next.js App Router application that builds cleanly with the workspace toolchain.

#### Scenario: Production build

- **WHEN** `pnpm --filter @earworm/web build` runs
- **THEN** it exits 0 and emits the Next build output

### Requirement: API catch-all mount

`apps/web` SHALL mount the Hono app at `app/api/[[...route]]/route.ts` using `@hono/vercel`.

#### Scenario: Health through Next

- **WHEN** `GET /api/health` is requested from the running web app
- **THEN** the body is the Hono health JSON and not a Next.js 404 page

### Requirement: UnoCSS pipeline

The web app SHALL generate utilities with `@unocss/postcss` scanning `./app/**/*.{ts,tsx}` from a single `uno.config.ts`.

#### Scenario: Utility emitted

- **WHEN** a page uses a utility class from the config
- **THEN** the built CSS contains the matching rule

### Requirement: No expo-web dependency

The web app SHALL NOT depend on `expo-sqlite` or the expo-web bundle.

#### Scenario: Manifest check

- **WHEN** `apps/web/package.json` is inspected
- **THEN** no `expo-*` dependency is present

