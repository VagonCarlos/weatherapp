# Design: Add a Current-Weather Command

## Technical Approach
The feature is a thin CLI subcommand over a small, pure-where-possible weather
module. Open-Meteo requires two calls: geocode the city name to coordinates,
then fetch current weather for those coordinates. No API key is needed.

- `src/weather.ts` — domain logic: URL builders, WMO code interpretation,
  the two-step fetch flow, formatting, and a typed error.
- `src/cli.ts` — adds a `current <city>` subcommand to the existing `main`,
  turning `main` async so it can await the fetch while still returning an exit
  code.

Endpoints used:
- Geocoding: `https://geocoding-api.open-meteo.com/v1/search?name=<city>&count=1&language=en&format=json`
- Forecast: `https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&current=temperature_2m,weather_code`

## Architecture Decisions

### Decision: Inject `fetch` for offline, deterministic unit tests
All network access goes through an injected dependency
(`WeatherDeps = { fetch: typeof fetch }`) that defaults to the global `fetch`.
Production callers pass nothing; tests pass a fake `fetch` returning canned
Open-Meteo JSON. This makes the geocode→forecast flow fully unit-testable
without network access, avoiding flakiness and keeping the suite as an L1 gate.
`main` accepts an optional `deps` argument that it forwards to the weather
module for the same reason.

### Decision: `main` becomes `async (argv, deps?) => Promise<number>`
The command performs network I/O, so `main` cannot compute an exit code
synchronously. `main` returns `Promise<number>`; the shebang runner becomes
`main(process.argv.slice(2)).then((code) => process.exit(code))`. This
MODIFIES the existing "Testable Entry Function" contract (previously
`main(argv): number`). Existing tests are updated to `await main(...)`; the
observable behavior of `--help`, `--version`, no-args, and unknown-input is
unchanged.

### Decision: Separate pure helpers from I/O
`buildGeocodingUrl`, `buildForecastUrl`, `describeWeatherCode`, and
`formatCurrentWeather` are pure functions tested directly, with no mocking.
Only `geocodeCity` and `fetchCurrentWeather` touch `fetch`. This keeps most of
the logic trivially testable and isolates the parts that need a fake.

### Decision: Typed errors for distinct failure modes
A `WeatherError` carrying a `code` (`CITY_NOT_FOUND`, `HTTP_ERROR`,
`NETWORK_ERROR`) lets the CLI print friendly, actionable messages and choose a
non-zero exit code without inspecting error strings. The CLI never prints
stack traces, raw URLs, or provider internals to the user.

### Decision: Metric units, single best match
Open-Meteo defaults to Celsius, matching the metric convention; no unit flag
is added yet. Geocoding requests `count=1` and uses the top match; interactive
disambiguation of ambiguous city names is deferred. Both keep this first
feature small and predictable.

### Decision: Condition text via a WMO code map with a safe fallback
`describeWeatherCode` maps the documented WMO weather-interpretation codes to
short English descriptions and returns `"Unknown (code N)"` for anything
unrecognized, so a new or unexpected code degrades gracefully instead of
throwing.

## File Changes (implement stage — not this stage)
- `src/weather.ts` (new) — types, URL builders, `describeWeatherCode`,
  `geocodeCity`, `fetchCurrentWeather`, `formatCurrentWeather`, `WeatherError`.
- `src/weather.test.ts` (new) — unit tests for helpers and the fetch flow.
- `src/cli.ts` — async `main` with optional `deps`, `current` subcommand,
  updated `USAGE`, updated shebang runner.
- `src/cli.test.ts` — `await main(...)`; add `current` command tests.
- `test/smoke.test.js` — unchanged (kept green).
