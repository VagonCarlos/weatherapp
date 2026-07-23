# Delta for Build Tooling

## ADDED Requirements

### Requirement: Web Development Server
The project SHALL provide a `dev` script that starts a Vite development server
for the React web UI with hot module replacement (React Fast Refresh), so edits
to the browser sources or styles update the running page without a full
restart.

#### Scenario: Dev server starts
- GIVEN the project with the web UI in place
- WHEN `npm run dev` runs
- THEN a Vite dev server starts and serves the app's page

#### Scenario: Edits hot-reload
- GIVEN the dev server is running and the page is open
- WHEN a browser source (`src/web/*`) or a linked stylesheet is edited
- THEN the running page updates via hot module replacement without a manual
  full reload or a server restart

### Requirement: Web Production Build
The project SHALL provide a `build:web` script that produces a production web
bundle with Vite, and a `preview` script that serves that bundle. The web
bundle MUST be emitted to its own output directory so it never overwrites the
CLI build's `dist/`.

#### Scenario: Web bundle builds to a separate directory
- GIVEN the project
- WHEN `npm run build:web` runs
- THEN a production web bundle is emitted under a dedicated directory
  (e.g. `dist-web/`), separate from the CLI's `dist/`
- AND the process exits with code 0

#### Scenario: Built bundle can be previewed
- GIVEN a built web bundle
- WHEN `npm run preview` runs
- THEN Vite serves the built bundle locally

## MODIFIED Requirements

### Requirement: TypeScript Toolchain
The project SHALL be authored in TypeScript with strict compiler settings, and
MUST provide a single `typecheck` command that type-checks both the Node
sources (CLI, domain module, tests) and the browser sources (the React web
entry and components, which use DOM APIs and JSX) and fails on any type error
without emitting build output. The base `tsconfig` `lib` therefore includes the
DOM libraries in addition to the ES2023 target, and JSX is enabled for the
browser sources.

#### Scenario: Type-check passes on valid sources
- GIVEN the project with no type errors in Node or browser sources
- WHEN `npm run typecheck` runs
- THEN it exits with code 0
- AND no files are written to `dist/`

#### Scenario: Browser sources are type-checked
- GIVEN a browser source using DOM APIs and JSX (e.g. `src/web/main.tsx`)
- WHEN `npm run typecheck` runs
- THEN that file is type-checked with the DOM library and JSX available
- AND a type error in it fails the command with a non-zero code

#### Scenario: Type-check fails on a type error
- GIVEN a source file containing a type error
- WHEN `npm run typecheck` runs
- THEN it exits with a non-zero code
- AND it reports the offending file and line

### Requirement: Production Build
The project SHALL compile the CLI and domain TypeScript to runnable ESM
JavaScript under `dist/` via the `build` script, and MUST exclude both test
files and the browser entry sources from that emitted output (the browser
bundle is produced separately by Vite).

#### Scenario: Build emits runnable CLI output
- GIVEN the CLI and domain sources
- WHEN `npm run build` runs
- THEN JavaScript for the CLI and domain module is emitted under `dist/`
- AND the process exits with code 0

#### Scenario: Tests are excluded from the build
- GIVEN co-located `*.test.ts` files
- WHEN `npm run build` runs
- THEN no compiled test files appear under `dist/`

#### Scenario: Browser sources are excluded from the CLI build
- GIVEN the browser entry sources under `src/web`
- WHEN `npm run build` runs
- THEN no compiled browser sources appear under `dist/`
