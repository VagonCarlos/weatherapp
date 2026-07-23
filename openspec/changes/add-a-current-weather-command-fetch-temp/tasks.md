# Tasks

## 1. Weather module — types & pure helpers
- [x] 1.1 Create `src/weather.ts`. Define exported types: `GeoLocation`
  (`name`, `country`, `latitude`, `longitude`), `CurrentWeather`
  (`location: GeoLocation`, `temperatureC: number`, `weatherCode: number`,
  `description: string`), and `WeatherDeps` (`{ fetch: typeof fetch }`).
- [x] 1.2 Add `buildGeocodingUrl(city: string): string` targeting
  `https://geocoding-api.open-meteo.com/v1/search` with query params
  `name` (URL-encoded), `count=1`, `language=en`, `format=json`.
- [x] 1.3 Add `buildForecastUrl(latitude: number, longitude: number): string`
  targeting `https://api.open-meteo.com/v1/forecast` with `latitude`,
  `longitude`, and `current=temperature_2m,weather_code`.
- [x] 1.4 Add `describeWeatherCode(code: number): string` mapping WMO weather
  interpretation codes to human-readable text (e.g. 0→"Clear sky",
  61→"Slight rain", 95→"Thunderstorm"); return a safe fallback such as
  `"Unknown (code N)"` for unrecognized codes.
- [x] 1.5 Add `formatCurrentWeather(weather: CurrentWeather): string`
  producing one concise line, e.g.
  `Kiev, Ukraine: 13.4°C, Overcast`.

## 2. Weather module — fetch flow & errors
- [x] 2.1 Define a typed error (e.g. `class WeatherError extends Error` with a
  `code` such as `'CITY_NOT_FOUND' | 'HTTP_ERROR' | 'NETWORK_ERROR'`) so
  callers can distinguish failure modes and print friendly messages.
- [x] 2.2 Add `geocodeCity(city, deps): Promise<GeoLocation>`: call
  `buildGeocodingUrl`, parse the response, and return the first result. Throw
  `WeatherError('CITY_NOT_FOUND')` when `results` is empty/absent; throw
  `HTTP_ERROR` on a non-OK response and `NETWORK_ERROR` when `fetch` rejects.
- [x] 2.3 Add `fetchCurrentWeather(city, deps): Promise<CurrentWeather>`:
  geocode the city, fetch the forecast for the coordinates, read
  `current.temperature_2m` and `current.weather_code`, and return a
  `CurrentWeather` with `description` from `describeWeatherCode`. Apply the
  same HTTP/network error handling as geocoding.
- [x] 2.4 Default the deps: allow callers to omit `deps` and fall back to the
  global `fetch` (e.g. `deps: WeatherDeps = { fetch }`), so production code
  needs no wiring while tests inject a fake.

## 3. CLI wiring (`src/cli.ts`)
- [x] 3.1 Change `main` to `async main(argv: string[], deps?: WeatherDeps):
  Promise<number>`; update the shebang runner to
  `main(process.argv.slice(2)).then((code) => process.exit(code))`.
- [x] 3.2 Dispatch the `current` subcommand: when `argv[0] === 'current'`,
  read the city from `argv[1]`. If the city is missing, write an error and
  usage hint to stderr and return a non-zero code.
- [x] 3.3 On a valid city, call `fetchCurrentWeather(city, deps)`, write
  `formatCurrentWeather(result)` + newline to stdout, and return 0. Catch
  `WeatherError`/errors, write a friendly message to stderr, and return a
  non-zero code (do not leak stack traces or URLs).
- [x] 3.4 Update `USAGE` to document the command, e.g. a `Commands:` section
  with `current <city>   Show current temperature and conditions for a city`.
- [x] 3.5 Preserve existing behavior: no args and `--help`/`-h` print usage
  (exit 0), `--version`/`-v` prints the version (exit 0), unknown input errors
  (non-zero).

## 4. Tests
- [x] 4.1 Add `src/weather.test.ts` covering the pure helpers:
  `buildGeocodingUrl`/`buildForecastUrl` include the expected host and params
  (and URL-encode the city); `describeWeatherCode` maps known codes and
  returns the fallback for unknown ones; `formatCurrentWeather` renders the
  expected line.
- [x] 4.2 In `src/weather.test.ts`, test the fetch flow with a fake `fetch`
  returning canned Open-Meteo JSON: `fetchCurrentWeather` returns the correct
  temperature/description; empty geocoding `results` throws
  `CITY_NOT_FOUND`; a non-OK response throws `HTTP_ERROR`; a rejecting
  `fetch` surfaces `NETWORK_ERROR`. No real network calls.
- [x] 4.3 Update `src/cli.test.ts`: `await main(...)` everywhere (now async);
  add `current` tests using an injected fake `fetch` — success prints the
  formatted line and returns 0; missing city returns non-zero with an error;
  a not-found/failed fetch returns non-zero with a friendly stderr message.
- [x] 4.4 Keep `test/smoke.test.js` green and unchanged.

## 5. Verify gates
- [x] 5.1 Run `npm run typecheck`, `npm run lint`, `npm test`, and
  `npm run build` — all must exit 0.
- [x] 5.2 Manually run the built CLI against the live API
  (`node dist/cli.js current Kiev`) and confirm it prints a sensible
  temperature/conditions line and exits 0 (manual check only; not part of the
  automated suite).
