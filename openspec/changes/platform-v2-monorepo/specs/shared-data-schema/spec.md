## ADDED Requirements

### Requirement: Canonical Drizzle schema

`packages/db` SHALL export Drizzle table definitions whose table and column names match the existing `apps/mobile/src/lib/schema.ts` exactly.

#### Scenario: Column parity

- **WHEN** the exported table definitions are compared with the existing mobile schema
- **THEN** every table name and column name matches and no column is added or removed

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
