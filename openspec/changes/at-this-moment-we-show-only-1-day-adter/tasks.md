# Tasks

> Replace the single current-weather card with a three-day forecast row
> (previous, today, next). The domain gains a sibling fetch
> (`fetchThreeDayForecast`) — `fetchCurrentWeather` and the CLI are untouched.
> All logic with rules stays in the pure modules and is unit-tested offline with
> an injected `fetch`. See `design.md` for the decisions (window params,
> `timezone=auto`, anchoring "today" from `current.time`, UTC-noon date parsing).

## 1. Domain: three-day forecast in `src/weather.ts`
- [x] 1.1 Add `buildDailyForecastUrl(latitude: number, longitude: number):
  string` targeting the Open-Meteo forecast endpoint with
  `daily=weather_code,temperature_2m_max,temperature_2m_min`,
  `current=temperature_2m,weather_code`, `past_days=1`, `forecast_days=2`, and
  `timezone=auto`. Do not modify the existing `buildForecastUrl`.
- [x] 1.2 Add types: `DailyForecastDay` (`date: string` (ISO `YYYY-MM-DD`),
  `relativeDay: 'previous' | 'today' | 'next'`, `weatherCode: number`,
  `description: string`, `temperatureMaxC: number`, `temperatureMinC: number`,
  and optional today-only `currentTemperatureC?: number`,
  `currentWeatherCode?: number`, `currentDescription?: string`) and
  `ThreeDayForecast` (`location: GeoLocation`, `days: DailyForecastDay[]`
  ordered `[previous, today, next]`).
- [x] 1.3 Add `fetchThreeDayForecast(city: string, deps: WeatherDeps =
  defaultWeatherDeps): Promise<ThreeDayForecast>`: call `geocodeCity(city,
  deps)`, then `requestJson(buildDailyForecastUrl(lat, lon), deps)`. Reuse the
  existing HTTP/network error handling (`HTTP_ERROR` / `NETWORK_ERROR`) via
  `requestJson`; `CITY_NOT_FOUND` propagates from `geocodeCity`.
- [x] 1.4 Parse the daily arrays (`daily.time[]`, `daily.weather_code[]`,
  `daily.temperature_2m_max[]`, `daily.temperature_2m_min[]`). Anchor "today":
  take the date part of `current.time` (split on `T`) and find its index in
  `daily.time`; fall back to `Math.floor(daily.time.length / 2)` if it is
  absent or not found. Build the `previous` (index−1), `today` (index), and
  `next` (index+1) entries; if any of the three is out of range or the arrays
  are missing, throw `new WeatherError('HTTP_ERROR', 'The weather service
  returned an unexpected response.')` (mirror `fetchCurrentWeather`).
- [x] 1.5 Map each day's `weatherCode` through `describeWeatherCode`. Attach the
  current observation (`current.temperature_2m`, `current.weather_code`, and its
  `describeWeatherCode`) to the `today` entry only.
- [x] 1.6 Leave `fetchCurrentWeather`, `buildForecastUrl`,
  `formatCurrentWeather`, `geocodeCity`, `requestJson`, `describeWeatherCode`,
  and `WeatherError` behavior unchanged. No `any`; no new dependencies.

## 2. UI logic: forecast view-model in `src/web/ui.ts` (pure, DOM-free)
- [x] 2.1 Import `fetchThreeDayForecast` and the `ThreeDayForecast` /
  `DailyForecastDay` types from `../weather.ts`.
- [x] 2.2 Add `interface DayView` with display-ready strings: `relativeDay`
  (`'previous' | 'today' | 'next'`), `label` (`"Yesterday" | "Today" |
  "Tomorrow"`), `date` (short calendar date, e.g. `"Wed 22 Jul"`),
  `description`, `high` (e.g. `"18°C"`), `low` (e.g. `"11°C"`), optional
  `current` (e.g. `"13.4°C"`, today only), and `isToday: boolean`.
- [x] 2.3 Add `interface ForecastView` = `{ place: string; days: DayView[] }`
  (`place` like `"Kyiv, Ukraine"`, `days` ordered previous, today, next).
- [x] 2.4 Add `toForecastView(forecast: ThreeDayForecast): ForecastView`:
  build `place` from the location (reuse the `name`/`country` join), and map
  each `DailyForecastDay` to a `DayView`. Derive `label` from `relativeDay`
  (not a clock); derive `date` by parsing the ISO date at **UTC noon**
  (`new Date(`${day.date}T12:00:00Z`)`) and formatting with `timeZone: 'UTC'`
  to avoid an off-by-one weekday. Set `high`/`low` from the daily max/min, and
  set `current` only when `currentTemperatureC` is present.
- [x] 2.5 Change the `success` variant of `SearchState` from
  `{ status: 'success'; view: CardView }` to
  `{ status: 'success'; view: ForecastView }`. Remove `CardView` and
  `toCardView` (no longer used). Keep `validateCity`, `messageForError`, and
  the `idle` / `loading` / `error` variants unchanged.
- [x] 2.6 Update `performSearch` to call `fetchThreeDayForecast(validation.city,
  deps)` and resolve to `{ status: 'success', view: toForecastView(result) }`;
  keep the blank-input short-circuit (no network call) and the
  `catch → messageForError` error mapping exactly as-is.

## 3. React view + store
- [x] 3.1 Create `src/web/ForecastRow.tsx`: a presentational component taking a
  `ForecastView` and rendering `view.place` once plus three day cards in a row
  (a `DayCard` sub-component or inline). Order them previous, today, next.
  Emphasize the `isToday` card and render its `current` temperature; show
  `label`, `date`, `description`, `high`, and `low` for every card. No fetching
  or data derivation in the component.
- [x] 3.2 Delete `src/web/WeatherCard.tsx` (replaced by `ForecastRow`).
- [x] 3.3 Update `src/web/App.tsx`: import and render `<ForecastRow view=
  {state.view} />` in the `state.status === 'success'` branch (replacing
  `<WeatherCard />`). Keep the idle/loading/error branches and the
  `aria-live="polite"` results region unchanged.
- [x] 3.4 Update `src/web/store.ts` only as needed for the changed `SearchState`
  type import; it still holds the current state and stores `performSearch`'s
  result. No new logic.
- [x] 3.5 Update `src/web/style.css`: add `.forecast-row` (a three-column row
  that wraps/stacks on narrow widths), `.day-card`, and a today emphasis
  modifier (e.g. `.day-card--today` with an accent border and a larger current
  temperature). Reuse the existing color variables; remove now-unused
  single-card rules if any.

## 4. Tests (`node:test`, offline, injected `fetch`)
- [x] 4.1 In `src/weather.test.ts`, add a canned three-day daily+current
  fixture (three `daily.time` dates with `current.time` matching the middle
  date; `weather_code`, `temperature_2m_max`, `temperature_2m_min` arrays; a
  `current` block). Route geocoding vs forecast by URL as the existing tests do.
- [x] 4.2 Test `buildDailyForecastUrl`: targets the forecast host and includes
  `past_days=1`, `forecast_days=2`, `timezone=auto`, the three daily fields, and
  the current fields.
- [x] 4.3 Test `fetchThreeDayForecast` with the fake `fetch`: returns three days
  ordered previous/today/next with the expected dates, descriptions, and
  high/low; the `today` entry carries the current temperature; anchoring uses
  `current.time`. Also assert `CITY_NOT_FOUND` (empty geocoding), `HTTP_ERROR`
  (non-OK response and short/missing daily arrays), and `NETWORK_ERROR`
  (rejecting `fetch`).
- [x] 4.4 In `src/web/ui.test.ts`, test `toForecastView` from a
  `ThreeDayForecast` fixture: three `DayView`s with the expected labels
  ("Yesterday"/"Today"/"Tomorrow"), a stable UTC-derived date string,
  `high`/`low` with `°C`, `isToday` set only on the middle day, and `current`
  present only on today.
- [x] 4.5 Update the `performSearch` success assertions in `src/web/ui.test.ts`
  to the `ForecastView` shape (three days), driven by the fake `fetch`. Keep the
  blank-input (no request), not-found, non-OK, and rejecting-`fetch` cases.
- [x] 4.6 Keep `src/cli.test.ts`, the existing `fetchCurrentWeather` tests, and
  `test/smoke.test.js` green and unchanged.

## 5. Verify gates
- [x] 5.1 Run `npm run typecheck`, `npm run lint`, `npm test`, and
  `npm run build` — all must exit 0 (CLI build output unchanged).
- [x] 5.2 Run `npm run build:web` and confirm the bundle emits under `dist-web/`
  and exits 0.
- [x] 5.3 Manually run `npm run dev`, open the served page, search a city (e.g.
  `Kyiv`), and confirm three day cards render in a row (previous, today, next)
  with today emphasized and showing the current temperature; spot-check a
  not-found query still shows its friendly message (manual check only).
