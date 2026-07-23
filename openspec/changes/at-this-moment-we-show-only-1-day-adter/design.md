# Design: Show a Three-Day Forecast Row (Previous, Today, Next)

## Technical Approach
Preserve the existing three-layer shape — shared domain module
(`src/weather.ts`), pure DOM-free UI logic (`src/web/ui.ts`), and a thin
React + zustand view — and extend each layer minimally:

- Domain: add `buildDailyForecastUrl` and `fetchThreeDayForecast` plus the
  `DailyForecastDay` / `ThreeDayForecast` types. `fetchThreeDayForecast`
  reuses `geocodeCity`, `requestJson`, `describeWeatherCode`, the
  `WeatherError` taxonomy, and the injectable `WeatherDeps` seam.
  `fetchCurrentWeather` and `buildForecastUrl` are left in place for the CLI.
- UI logic: add `DayView` / `ForecastView` and `toForecastView`; change the
  `success` variant of `SearchState` to carry a `ForecastView`; `performSearch`
  now calls `fetchThreeDayForecast` and builds the forecast view.
- View: replace the single `WeatherCard` with `ForecastRow` (three `DayCard`s
  in a row). `App.tsx` renders `ForecastRow` on success; the store's success
  path is unchanged in shape (it still stores whatever `performSearch` returns).

## Architecture Decisions

### Decision: Fetch the window with `past_days=1` + `forecast_days=2`
The Open-Meteo forecast API returns daily arrays covering
`[today - past_days, ..., today + forecast_days - 1]`. With `past_days=1` and
`forecast_days=2` the `daily.*` arrays contain exactly three entries —
yesterday, today, tomorrow — which is precisely "previous, today, next". We
request `daily=weather_code,temperature_2m_max,temperature_2m_min` for the
per-day stats and also `current=temperature_2m,weather_code` for today's
headline and to anchor "today" (see below). This is one request per search
(after geocoding), the same request count as today.

### Decision: `timezone=auto` so the days are the city's local days
Without a timezone, Open-Meteo returns days in GMT, so "today" for a city could
be off by one relative to the user's expectation. `timezone=auto` makes the API
resolve the coordinates' local timezone, so the three daily buckets and the
`current.time` stamp are in the city's local calendar — the "previous / today /
next" labeling then matches what a local observer would call those days.

### Decision: Anchor "today" from `current.time`, not a wall clock
Labeling must be deterministic and unit-testable, and the domain must not read
the process clock (the factory forbids nondeterministic `Date.now()` in logic
that tests assert on). Instead, `fetchThreeDayForecast` takes the **date part**
of the response's `current.time` (e.g. `"2026-07-23T10:00"` → `"2026-07-23"`)
and finds its index in `daily.time`. That index is `today`; `index - 1` is
`previous` and `index + 1` is `next`. If `current.time` is absent or its date
is not found, it falls back to the middle entry
(`Math.floor(daily.time.length / 2)`), which for the fixed 3-entry window is
still today. If either neighbor is missing (fewer than three usable entries),
it throws `WeatherError('HTTP_ERROR', 'unexpected response')`, matching how
`fetchCurrentWeather` treats malformed payloads.

### Decision: Add `fetchThreeDayForecast`; do not change `fetchCurrentWeather`
The CLI `current` command and its tests depend on `fetchCurrentWeather`
returning a single `CurrentWeather`. Rather than widen or repurpose it, the
new capability is a sibling function. This keeps one Open-Meteo access module
(no second HTTP client), leaves the CLI green and out of scope, and lets the
web UI move to the richer type without a coupled CLI change. Shared helpers
(`geocodeCity`, `requestJson`, `describeWeatherCode`, `WeatherError`) are
reused, so there is no duplicated geocoding, transport, or code-interpretation
logic.

### Decision: Domain types carry data; the UI owns presentation
`DailyForecastDay` holds machine-friendly data — `date` (ISO `YYYY-MM-DD` from
`daily.time`), `relativeDay: 'previous' | 'today' | 'next'`, `weatherCode`,
`description`, `temperatureMaxC`, `temperatureMinC`, and, on the `today` entry
only, `currentTemperatureC` / `currentWeatherCode` / `currentDescription`.
`ThreeDayForecast` is `{ location, days }` with `days` ordered
`[previous, today, next]`. All human-facing strings (relative labels, formatted
dates, `"18°C"`) are built in `src/web/ui.ts`, keeping the domain free of
locale/format concerns.

### Decision: `toForecastView` builds display strings; parse dates at UTC noon
`toForecastView(forecast)` produces a `ForecastView`
(`{ place, days: DayView[] }`). Each `DayView` has: `relativeDay`, a `label`
("Yesterday" / "Today" / "Tomorrow" derived from `relativeDay`, not a clock), a
short calendar `date` (e.g. "Wed 22 Jul") derived by parsing the ISO date, the
`description`, `high` and `low` (e.g. `"18°C"` / `"11°C"`), an optional
`current` (e.g. `"13.4°C"`, today only), and `isToday`. To avoid an off-by-one
when turning `"2026-07-22"` into a weekday, the date is parsed at **UTC noon**
(`new Date(`${date}T12:00:00Z`)`) and formatted with `timeZone: 'UTC'`, so the
displayed weekday matches the ISO date regardless of the runner's timezone.
Parsing a fixed string is deterministic (it is not a `Date.now()` read), so the
builder stays unit-testable.

### Decision: `SearchState.success` now carries a `ForecastView`
The success variant changes from `{ status: 'success'; view: CardView }` to
`{ status: 'success'; view: ForecastView }`. `performSearch` calls
`fetchThreeDayForecast` and maps success to `toForecastView(...)`; the
`idle` / `loading` / `error` variants, blank-input handling (no network call),
whitespace trimming, and `messageForError` mapping are all unchanged, so the
error/loading behavior and friendly, leak-free messages carry over verbatim.
`CardView` / `toCardView` become unused by the web UI and are removed with the
old `WeatherCard`; `formatCurrentWeather` stays (the CLI still uses it).

### Decision: A three-card row, today emphasized, accessibly labeled
`ForecastRow` renders the three `DayView`s left-to-right (previous, today,
next) using CSS grid/flex (`.forecast-row` with three `.day-card`s); the
`isToday` card gets an emphasis modifier (e.g. `.day-card--today`, an accent
border and its current-temperature headline). Each card shows its label, date,
condition, and high/low; today additionally shows `current`. The row stays
within the existing dark-panel styling and wraps/stacks acceptably on narrow
widths. The results region keeps `aria-live="polite"`; each day card is a
labeled group so the trio is understandable to a screen reader.

### Decision: Keep behavior testable offline with an injected `fetch`
As with the current design, everything with a rule lives where a fake `fetch`
and canned JSON can drive it: `fetchThreeDayForecast` is tested against a canned
Open-Meteo daily+current payload (three `daily.time` entries with a
`current.time` matching the middle date, plus the `CITY_NOT_FOUND` / non-OK /
rejecting-`fetch` cases), and `toForecastView` / `performSearch` are tested from
fixtures. Tests import only pure `.ts`, so `node:test` never loads React/JSX
and never hits the network.

## File Changes (implement stage — not this stage)
- `src/weather.ts` — add `buildDailyForecastUrl`; add `DailyForecastDay` and
  `ThreeDayForecast` types; add `fetchThreeDayForecast(city, deps?)` reusing
  `geocodeCity` / `requestJson` / `describeWeatherCode` / `WeatherError`.
  (`fetchCurrentWeather`, `buildForecastUrl`, `formatCurrentWeather` unchanged.)
- `src/web/ui.ts` — add `DayView` / `ForecastView` and `toForecastView`; change
  `SearchState.success` to carry a `ForecastView`; update `performSearch` to
  call `fetchThreeDayForecast`; remove `CardView` / `toCardView`.
- `src/web/ForecastRow.tsx` (new) — renders three `DayCard`s in a row.
- `src/web/WeatherCard.tsx` — removed (replaced by `ForecastRow`/`DayCard`).
- `src/web/App.tsx` — render `ForecastRow` in the `success` branch.
- `src/web/store.ts` — unchanged in shape (still stores `performSearch`'s
  result); adjust the imported types only if needed.
- `src/web/style.css` — add `.forecast-row`, `.day-card`, and the today
  emphasis modifier; retire unused single-card rules if any.
- `src/weather.test.ts` — add coverage for `buildDailyForecastUrl` and
  `fetchThreeDayForecast` (success + error cases) with fake `fetch`.
- `src/web/ui.test.ts` — add `toForecastView` tests and update `performSearch`
  success assertions to the `ForecastView` shape.
- CLI (`src/cli.ts`, `src/cli.test.ts`), `test/smoke.test.js` — unchanged.
