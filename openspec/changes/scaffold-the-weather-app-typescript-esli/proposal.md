# Proposal: Scaffold the Weather App (TypeScript toolchain + CLI)

## Intent
The repo is in seed state: a `package.json`, a JS smoke test, and an empty
OpenSpec tree — no application code and no toolchain. This change lays the
foundation every later feature task will build on: a strict TypeScript
setup, ESLint, the `typecheck` / `lint` / `test` / `build` scripts that act
as the factory's local gates, and an executable CLI entry point. No weather
behavior is added yet; this is purely the scaffold.

## Scope
In scope:
- TypeScript: strict `tsconfig.json` targeting Node 22+ ESM, plus a build
  config that excludes tests.
- ESLint: flat config (ESLint 9 + typescript-eslint) covering all sources.
- npm scripts: `typecheck` (no-emit type check), `lint`, `build` (emit to
  `dist/`), and a `test` script that stays green under `node:test`.
- A `src/` layout and an executable CLI entry point wired via `package.json`
  `bin`, printing usage and `--version` with correct exit codes.
- Co-located tests for the CLI; keep the seed smoke test green.
- Dev dependencies pinned to exact versions, honoring the repo's
  supply-chain policy (`minimumReleaseAge`).

Out of scope (later tasks):
- Any weather behavior: Open-Meteo fetching, geocoding, forecast parsing,
  output formatting.
- CI workflow files / GitHub Actions and release/publish tooling.
- Runtime (non-dev) dependencies — the scaffold CLI needs none.

## Approach
Keep the scaffold minimal and gate-driven. Author everything in TypeScript
and lean on Node 22's built-in capabilities (ESM, `node:test`, native
TypeScript execution) so the toolchain adds tools, not runtime weight. The
CLI is a thin, testable `main(argv)` that today only prints usage/version —
a stable seam that feature tasks extend without re-scaffolding. Each script
maps to a factory gate: `typecheck` and `lint` are L0, `test` is L1.
