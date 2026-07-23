# Proposal: Add a Current-Weather Command

## Intent
The CLI scaffold exists but does no weather work yet — `main(argv)` only
prints usage and version. This change adds the app's first real feature: a
`current` command that, given a city name, fetches the current temperature
and conditions from the Open-Meteo public API and prints a concise, human
readable line. It introduces a small, testable weather module (geocoding +
current-weather retrieval + WMO code interpretation) so later features
(forecasts, extra metrics, output formats) build on a stable seam. All
network I/O is injectable so the behavior is fully unit-tested without hitting
the network.

## Scope
In scope:
- A `weatherapp current <city>` subcommand wired into the existing `main`.
- A weather module (`src/weather.ts`) that:
  - resolves a city name to coordinates via Open-Meteo geocoding,
  - fetches current temperature and weather code via the Open-Meteo forecast
    API (metric units — degrees Celsius),
  - maps WMO weather codes to human-readable condition descriptions,
  - reports typed, user-friendly errors for "city not found", network
    failures, and non-OK HTTP responses.
- Dependency injection of the HTTP client (`fetch`) so all logic is unit
  testable offline; `main` gains an optional deps argument for the same reason.
- `main` becomes async (`Promise<number>`) to await network work while still
  returning a process exit code.
- Unit tests: pure helpers (URL building, code→description, formatting) and
  the fetch flow driven by a fake `fetch`, plus CLI-level tests for the
  `current` command (success, missing argument, not-found, request failure).
- Updated usage text listing the `current` command.

Out of scope (later tasks):
- Multi-day / hourly forecasts and additional metrics (humidity, wind, etc.).
- Unit selection (`--units`, Fahrenheit) and localization of descriptions —
  output is metric (°C) only for now.
- Disambiguating multiple geocoding matches interactively (the top match is
  used); caching, retries, and rate-limit handling.
- Alternate output formats (JSON, `--json`) and colorized output.

## Approach
Separate pure logic from I/O. URL construction, WMO-code interpretation, and
line formatting are pure functions unit-tested directly. Network access goes
through an injected `fetch` (defaulting to the global `fetch`), so the two-step
Open-Meteo flow — geocode the city, then fetch current weather for the
resolved coordinates — is exercised with canned JSON fixtures and never
touches the network in tests. `main` dispatches the `current` subcommand to an
async handler, formats the result to stdout on success, and writes a clear
error to stderr with a non-zero exit code on failure. No API key is required
(Open-Meteo is keyless), so no secrets enter the repo, env, or logs.
