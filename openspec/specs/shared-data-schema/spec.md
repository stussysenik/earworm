# shared-data-schema Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: Canonical Drizzle schema

`packages/db` SHALL export Drizzle table definitions whose table and column names match the DDL in `apps/mobile/src/lib/db.ts` exactly. The mobile `src/lib/schema.ts` becomes a re-export view of that canonical module.

#### Scenario: Column parity

- **WHEN** the exported table definitions are compared with the mobile DDL
- **THEN** every table name and column name matches in both directions and no column is added or removed

#### Scenario: Mobile behaviour unchanged

- **WHEN** the change ships
- **THEN** no mobile query, migration or screen is rewritten to use the new definitions

### Requirement: Local and remote client factories

`packages/db` SHALL export `createLocalClient(path)` for a local SQLite file and `createRemoteClient(url, authToken)` for a libSQL/Turso replica.

#### Scenario: Local client

- **WHEN** `createLocalClient` is called with a file path
- **THEN** it returns a Drizzle database exposing `select`

#### Scenario: Remote client

- **WHEN** `createRemoteClient` is called with a `libsql://` URL and auth token
- **THEN** it returns a Drizzle database bound to that authenticated replica

