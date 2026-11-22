# Test policy — earworm

Reproducibility is a property of the test, not the machine that last ran it. Enforced by `pnpm test:policy` and included in `pnpm verify`.

## Rules

- Unit tests are offline. No `fetch`, no live endpoint, no credential, no real timer.
- Time is injected or faked. `Date.now()` and bare `new Date()` in a test are defects.
- Randomness is seeded or removed. `Math.random()` in a test is a defect.
- Inputs are committed: inline in the test or in that package's `src/__fixtures__/`. Local source files such as the SQLite DDL may be read directly — they are committed and deterministic.
- One gate: `pnpm verify` runs `turbo run typecheck test build structure test:policy`. A clean install from the lockfile must produce the same counts recorded in the journal.
- Bug fixes are red first: record the failing repro, apply the smallest fix, run the same repro green.
- Visual changes carry a screenshot from the real surface, not a DOM assertion.
- Known failures are baselines. The regression signal is the delta against the recorded baseline, not the absolute count.

## Current state

The schema parity test reads `apps/mobile/src/lib/db.ts` directly so a DDL change fails the test in the same commit. No fixture directory exists yet because every current test uses deterministic inline data; create `src/__fixtures__/` in a package when a test needs a shared committed input.

## Known baselines

- `pnpm --filter @earworm/mobile lint` — 25 errors, 35 warnings (pre-existing hook rules).
- expo-web bundle — `expo-sqlite` wasm resolution (pre-existing; the web target is now a separate Next app).
