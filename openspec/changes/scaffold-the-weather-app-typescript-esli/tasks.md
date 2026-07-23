# Tasks

## 1. Package manifest & scripts
- [x] 1.1 Add devDependencies with exact pinned versions honoring the repo's
  `minimumReleaseAge` policy: `typescript`, `eslint`, `typescript-eslint`,
  `@types/node` (matching Node 22).
- [x] 1.2 Add scripts: `typecheck` (`tsc --noEmit -p tsconfig.json`),
  `lint` (`eslint .`), `build` (`tsc -p tsconfig.build.json`); keep
  `test` runnable via `node --test`.
- [x] 1.3 Add `bin` mapping the `weatherapp` command to `dist/cli.js`, and a
  `files` allowlist (`["dist"]`) for what would be published.

## 2. TypeScript configuration
- [x] 2.1 Create `tsconfig.json`: `strict: true`, `module`/`moduleResolution`
  `NodeNext`, `target` ES2023, `rootDir: src`, `outDir: dist`,
  `verbatimModuleSyntax`; include `src` (sources and co-located tests).
- [x] 2.2 Create `tsconfig.build.json` extending the base and excluding
  `**/*.test.ts` so tests are never emitted into `dist/`.

## 3. ESLint configuration
- [x] 3.1 Create `eslint.config.js` (flat config) wiring `typescript-eslint`
  recommended rules for `**/*.ts`; ignore `dist/` and `node_modules/`.
- [x] 3.2 Confirm `eslint .` lints all TypeScript sources and the config
  file itself without erroring on the scaffold.

## 4. CLI entry point
- [x] 4.1 Create `src/cli.ts` beginning with `#!/usr/bin/env node`; parse
  `--help`/`-h` and `--version`/`-v`, print usage text, and set exit codes
  (0 for help/version, non-zero for unknown input).
- [x] 4.2 Factor logic into an exported `main(argv: string[]): number`
  (returns an exit code, writes to stdout/stderr) so it is unit-testable
  without spawning a process; the shebang block only calls it and exits.

## 5. Tests
- [x] 5.1 Add `src/cli.test.ts` (co-located) covering: no args prints usage
  and returns 0; `--version` prints the package version and returns 0;
  an unknown argument writes an error and returns non-zero.
- [x] 5.2 Keep the seed smoke test (`test/smoke.test.js`) green; do not
  remove the harness-continuity test.

## 6. Verify gates
- [x] 6.1 Run `npm run typecheck`, `npm run lint`, `npm test`, and
  `npm run build` — all must exit 0.
- [x] 6.2 Run the built CLI (`node dist/cli.js --help`) and confirm it prints
  usage and exits 0.
