# optional-turso-sync Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: Dormant without credentials

The sync module SHALL make no network call, start no scheduler and perform no startup side effect when `TURSO_DATABASE_URL` or `TURSO_AUTH_TOKEN` is absent.

#### Scenario: Missing environment

- **WHEN** the app boots with no Turso environment variables
- **THEN** zero outbound requests are made and local reads and writes continue normally

### Requirement: Explicit push and pull

The system SHALL expose `pushSnapshot(local, replica)` and `pullSnapshot(replica, local)` that run only when called by an explicit caller.

#### Scenario: Explicit push

- **WHEN** `pushSnapshot` is called with a local database and a reachable replica
- **THEN** local rows are written to the replica and the function returns a completion result

#### Scenario: No implicit schedule

- **WHEN** the process runs for any length of time without an explicit call
- **THEN** no push or pull starts on its own

### Requirement: Owner-gated provisioning

The agent SHALL NOT create a Turso database, request credentials or publish data without explicit owner authorisation.

#### Scenario: Credential boundary

- **WHEN** the sync slice is implemented
- **THEN** credentials remain external input and no provisioning command runs

