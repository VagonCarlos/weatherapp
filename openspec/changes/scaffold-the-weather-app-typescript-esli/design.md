# Design: Scaffold the Weather App

## Technical Approach
Node 22+ with ESM (`"type": "module"`, already set). TypeScript is the
authoring language; the toolchain provides four scripts that double as
factory gates:

- `typecheck` → `tsc --noEmit` (L0)
- `lint` → `eslint .` (L0)
- `test` → `node --test` (L1)
- `build` → `tsc -p tsconfig.build.json` emitting `dist/`

Source lives under `src/`; the published surface is `dist/`, already
git-ignored. The CLI is the only runnable artifact this change introduces.

## Architecture Decisions

### Decision: Author tests in TypeScript, run them with node:test directly
`config.yaml` fixes the test framework as `node:test`. Rather than add a test
runner or a transpile step, tests are authored as `*.test.ts` and executed by
Node 22's native TypeScript support (type stripping) under `node --test`.
Type *checking* is a separate concern owned by `tsc --noEmit`, so the runner
never needs to type-check. If the sandbox Node lacks native TS execution,
the fallback is a dev-only `tsx` loader (`node --import tsx --test`); the
observable behavior in the spec (npm test is green, `.ts` tests run) is
unchanged either way.

### Decision: Two tsconfigs — one for checking, one for building
`tsconfig.json` includes sources and co-located `*.test.ts` files so the
editor and `typecheck` see everything. `tsconfig.build.json` extends it and
excludes `**/*.test.ts`, keeping test code out of `dist/`. This avoids
shipping tests and avoids a type-check that ignores them.

### Decision: ESLint flat config (ESLint 9 + typescript-eslint)
Use `eslint.config.js` flat config, the current standard, wiring
`typescript-eslint`'s recommended rules. Legacy `.eslintrc` is avoided. The
config ignores `dist/` and `node_modules/` and lints itself.

### Decision: CLI is a testable `main(argv)` with a thin shebang wrapper
`src/cli.ts` exports `main(argv: string[]): number` that writes to
stdout/stderr and returns an exit code; the `#!/usr/bin/env node` entry only
invokes `main(process.argv.slice(2))` and calls `process.exit`. This lets
tests assert output and exit codes by calling `main` in-process — no child
process — and gives feature tasks a stable extension point (subcommands are
added to `main`, not bolted onto process wiring).

### Decision: Keep the seed smoke test untouched
`test/smoke.test.js` proves the harness runs and predates this change.
Enabling `.ts` test discovery does not stop `node --test` from running the
`.js` file, so it stays as-is for continuity; new tests are co-located in
`src/` per the repo convention "tests next to the code they cover."

### Decision: Dev dependencies only, pinned exactly
The scaffold needs no runtime dependencies. `typescript`, `eslint`,
`typescript-eslint`, and `@types/node` are added as exact-pinned
`devDependencies`, honoring the repo's `minimumReleaseAge` supply-chain
policy.

## File Changes (implement stage — not this stage)
- `package.json` — scripts, `bin`, `files`, `devDependencies`
- `tsconfig.json` (new), `tsconfig.build.json` (new)
- `eslint.config.js` (new)
- `src/cli.ts` (new), `src/cli.test.ts` (new)
- `test/smoke.test.js` — unchanged (kept green)
- `.gitignore` — already ignores `dist/` and `node_modules/`; no change needed
