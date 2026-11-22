# test-reproducibility Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: Deterministic unit tests

Unit tests SHALL be offline and deterministic: no live network, no wall-clock dependency, no unseeded randomness, and no shared mutable state between tests.

#### Scenario: Offline run

- **WHEN** the full test suite runs with the network disabled
- **THEN** every unit test passes without a fetch, timeout or credential

#### Scenario: Fixed clock

- **WHEN** a test asserts time-dependent behaviour
- **THEN** it injects a fixed clock or fake timer instead of reading the system time

### Requirement: Committed fixtures

Test inputs SHALL be committed — inline in the test, in that package's `src/__fixtures__/`, or read from a committed local source file — and SHALL NOT be generated at runtime from live services.

#### Scenario: Fixture source

- **WHEN** a test needs a Spotify track, a schema row or an UnoCSS theme sample
- **THEN** it reads committed data rather than calling an API

#### Scenario: Fixture drift

- **WHEN** a production shape changes
- **THEN** the fixture changes in the same commit and its consumer test fails first

### Requirement: One gate command

The workspace SHALL expose `pnpm turbo run typecheck test build` as the single verification gate, green from a clean install using the committed lockfile.

#### Scenario: Clean install gate

- **WHEN** a fresh clone installs from the lockfile and runs the gate
- **THEN** it exits 0 with the same test counts recorded in the change's journal entry

#### Scenario: Red-first proof

- **WHEN** a bug fix lands
- **THEN** the journal records the failing repro before the fix and the same repro green after it

### Requirement: Recorded evidence

Every shipping slice SHALL record the exact command and its exit code in `JOURNAL.md`, and visual changes SHALL carry a real screenshot from the surface.

#### Scenario: Command evidence

- **WHEN** a slice is committed
- **THEN** its journal entry names the command, the exit code and the test counts

#### Scenario: Baseline separation

- **WHEN** a known pre-existing failure is still present
- **THEN** the entry names it as baseline and the regression verdict uses the delta, not the absolute count

