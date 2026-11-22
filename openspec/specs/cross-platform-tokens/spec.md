# cross-platform-tokens Specification

## Purpose
TBD - created by archiving change platform-v2-monorepo. Update Purpose after archive.
## Requirements
### Requirement: Single token source

`packages/ui/src/tokens.ts` SHALL be the only definition of colour roles; the Tamagui config and the UnoCSS theme SHALL derive from it.

#### Scenario: Theme parity

- **WHEN** `unoTheme` colours are compared with the token roles in both appearances
- **THEN** every value is equal and no theme defines an independent palette

#### Scenario: Typed Tamagui config

- **WHEN** `tamagui.config.ts` is imported
- **THEN** it exports a `createTamagui` config and augments `TamaguiCustomConfig`

### Requirement: Mobile screens unchanged

The change SHALL NOT restyle or restructure existing mobile screens.

#### Scenario: Visual scope

- **WHEN** the change's file list is reviewed
- **THEN** no existing mobile screen component is modified for styling

#### Scenario: No mock gate forced

- **WHEN** the change ships
- **THEN** the shipped mobile UI is pixel-identical to its pre-change state

