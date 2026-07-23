# Delta for Build Tooling

## ADDED Requirements

### Requirement: TypeScript Toolchain
The project SHALL be authored in TypeScript with strict compiler settings
targeting Node 22+ ESM, and MUST provide a `typecheck` command that fails on
any type error without emitting build output.

#### Scenario: Type-check passes on valid sources
- GIVEN the scaffolded project with no type errors
- WHEN `npm run typecheck` runs
- THEN it exits with code 0
- AND no files are written to `dist/`

#### Scenario: Type-check fails on a type error
- GIVEN a source file containing a type error
- WHEN `npm run typecheck` runs
- THEN it exits with a non-zero code
- AND it reports the offending file and line

### Requirement: Lint Command
The project SHALL provide an ESLint flat configuration and a `lint` script
that statically checks every TypeScript source; the command MUST exit
non-zero when a configured rule is violated.

#### Scenario: Lint passes on clean sources
- GIVEN scaffolded sources that satisfy the configured rules
- WHEN `npm run lint` runs
- THEN it exits with code 0

#### Scenario: Lint flags a violation
- GIVEN a source file that violates a configured rule
- WHEN `npm run lint` runs
- THEN it exits with a non-zero code
- AND it names the violated rule and its location

### Requirement: Test Command
The project SHALL keep the `test` script runnable via `node:test` and green,
discovering TypeScript test files placed next to the code they cover.

#### Scenario: Test suite runs green
- GIVEN the scaffolded project
- WHEN `npm test` runs
- THEN every test passes
- AND the process exits with code 0

#### Scenario: Co-located TypeScript tests are discovered
- GIVEN a `*.test.ts` file beside a source module in `src/`
- WHEN `npm test` runs
- THEN that test file is executed by the `node:test` runner

#### Scenario: Seed smoke test remains green
- GIVEN the pre-existing `test/smoke.test.js`
- WHEN `npm test` runs
- THEN the smoke test still executes and passes

### Requirement: Production Build
The project SHALL compile TypeScript to runnable ESM JavaScript under `dist/`
via a `build` script, and MUST exclude test files from the emitted output.

#### Scenario: Build emits runnable output
- GIVEN the scaffolded sources
- WHEN `npm run build` runs
- THEN JavaScript is emitted under `dist/`
- AND the process exits with code 0

#### Scenario: Tests are excluded from the build
- GIVEN co-located `*.test.ts` files
- WHEN `npm run build` runs
- THEN no compiled test files appear under `dist/`
