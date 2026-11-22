## ADDED Requirements

### Requirement: Fixed folder roles

Every workspace SHALL follow fixed folder roles: `app/` contains only framework route files, `src/components/` contains rendered pieces, `src/lib/` contains pure logic, and tests sit beside the file they test.

#### Scenario: Route folder stays pure

- **WHEN** `scripts/check-structure.mjs` scans `apps/*/app`
- **THEN** every file is a framework route file (`page`, `layout`, `loading`, `error`, `route`, `template`, `default`) and no component or utility file is present

#### Scenario: Colocated tests

- **WHEN** a source file has a test
- **THEN** the test is named `<file>.test.ts` or `<file>.test.tsx` in the same directory

### Requirement: Naming and export discipline

Source files SHALL use kebab-case names, components SHALL use PascalCase symbols, modules SHALL use named exports, and barrel files SHALL contain only export statements.

#### Scenario: Kebab-case filenames

- **WHEN** the structure check scans `src/` and `app/`
- **THEN** no filename contains uppercase letters or underscores

#### Scenario: Barrels carry no logic

- **WHEN** an `index.ts` barrel is parsed
- **THEN** every statement is an export declaration and no function or constant body is present

### Requirement: One home per fact

A fact SHALL be defined once. No duplicate token tables, schema modules, config presets or rule documents SHALL exist.

#### Scenario: Duplicate detection

- **WHEN** the structure check runs
- **THEN** it reports any second definition file for tokens, schema or the interaction contract

#### Scenario: Documented contract

- **WHEN** a contributor needs to place a new file
- **THEN** `docs/file-structure.md` names its folder and its naming rule
