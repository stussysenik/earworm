# interaction-foundation Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: Honest system status

Every async surface SHALL render one of five explicit states — idle, loading, empty, error, success — and SHALL NOT show success while work is pending or failed.

#### Scenario: Pending work

- **WHEN** a request is in flight
- **THEN** the surface shows a loading state and no success value

#### Scenario: Empty and error differ

- **WHEN** a query returns no rows versus failing
- **THEN** the surface shows an empty message versus a stated error with a recovery action

### Requirement: User control and recovery

Every destructive or state-changing action SHALL be reversible or confirmed, and every error SHALL state its cause and a next action.

#### Scenario: Reversible change

- **WHEN** a user changes an order or setting
- **THEN** a reset or undo path restores the previous state

#### Scenario: Error with cause

- **WHEN** an operation fails
- **THEN** the message names the failed operation and offers one recovery command

### Requirement: Recognition over recall

Every icon-only control SHALL carry its noun as an accessible label, and every control SHALL show the value it holds.

#### Scenario: Labeled icon

- **WHEN** an icon button renders
- **THEN** it exposes a non-empty accessible label with the concrete noun

#### Scenario: Value visible

- **WHEN** a setting control renders
- **THEN** its current value is visible next to its name

### Requirement: Keyboard, focus and targets

All interactive web elements SHALL be keyboard reachable with a visible focus ring, meet a 44px minimum target, and respect reduced-motion preferences.

#### Scenario: Keyboard reach

- **WHEN** a user tabs through a page
- **THEN** every interactive element receives focus in DOM order with a visible ring

#### Scenario: Reduced motion

- **WHEN** `prefers-reduced-motion: reduce` is set
- **THEN** decorative transitions are disabled and state changes remain perceivable

### Requirement: Shared language

Interface copy SHALL use the product's nouns and calm lowercase commands, with no second person, exclamation, apology or roadmap state.

#### Scenario: Copy contract

- **WHEN** new web copy is reviewed against `docs/interaction-foundation.md`
- **THEN** every string is a noun, a value or a command of at most two words

