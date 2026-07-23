# Proposal: Show a Three-Day Forecast Row (Previous, Today, Next)

## Intent
Today, after a user searches a city in the web UI, the results region shows a
single card for the **current** weather only (place, current temperature, and
condition). The user wants a short forecast at a glance: **three days in a
row — the previous day, today, and the next day — with per-day weather
stats.**

This change replaces the single current-weather card with a **three-day
forecast row**. Each day shows its condition and its high/low temperature in
°C; the middle (today) card is emphasized and additionally shows the current
observed temperature so no information is lost versus the old card. A new
domain function fetches the three-day window from the Open-Meteo forecast API
(`past_days=1`, `forecast_days=2`, `timezone=auto`) so "previous / today /
next" align with the city's local calendar day. The existing pure, DOM-free
UI-logic layer and offline `node:test` approach are preserved: the domain
fetch and the view-model builder are unit-tested with an injected `fetch` and
canned JSON — no browser, no network. The CLI `current` command is untouched.

## Scope
In scope:
- A new domain function `fetchThreeDayForecast(city, deps?)` in
  `src/weather.ts` that geocodes the city and fetches a three-day daily
  forecast (yesterday, today, tomorrow) plus the current observation, returning
  a typed `ThreeDayForecast` whose days are labeled `previous | today | next`.
- A new URL builder `buildDailyForecastUrl(latitude, longitude)` targeting the
  Open-Meteo forecast endpoint with `daily=weather_code,temperature_2m_max,
  temperature_2m_min`, `current=temperature_2m,weather_code`, `past_days=1`,
  `forecast_days=2`, and `timezone=auto`.
- New domain types: `DailyForecastDay` (date, relative-day label, weather code,
  description, high °C, low °C, and — for today only — the current temperature)
  and `ThreeDayForecast` (`location` + ordered `days: [previous, today, next]`).
- Anchoring "today" from the response's `current.time` local date (matched
  against `daily.time`), degrading to the middle entry, so labeling is
  deterministic and testable — no wall-clock read in the domain.
- Reuse of the existing geocoding step and the typed error taxonomy
  (`CITY_NOT_FOUND`, `HTTP_ERROR`, `NETWORK_ERROR`) and the injectable `fetch`
  seam.
- Web UI: a new `ForecastView` view-model and `toForecastView(...)` builder in
  the pure `src/web/ui.ts`; `performSearch` now returns a `success` state that
  carries a `ForecastView` (three `DayView`s) instead of a single `CardView`.
- React view: replace the single `WeatherCard` with a `ForecastRow` that lays
  out three `DayCard`s in a row (previous, today, next), today emphasized;
  update `App.tsx` and the success branch of the store accordingly, and add the
  row/day-card styles in `src/web/style.css`.
- Unit tests (`node:test`, offline, injected `fetch`) for the new domain fetch,
  `toForecastView`, and the updated `performSearch` success path.

Out of scope:
- The CLI `current` command and `fetchCurrentWeather` — both stay as-is; this
  change is additive at the domain layer and only rewires the web UI.
- Hourly forecasts, more than three days, or a configurable day window.
- Extra metrics beyond condition + daily high/low + today's current temperature
  (no precipitation, wind, humidity, sunrise/sunset, etc.).
- Unit toggles (°F), localization of labels/descriptions, and date-format
  configuration — output stays metric (°C) and English.
- Styling/animation polish beyond a legible three-column row that stacks
  acceptably on narrow screens.
- Caching, retries, and rate-limit handling.

## Approach
Keep the existing layering: one shared domain module, a pure DOM-free UI-logic
module, and a thin React/zustand view. Add `fetchThreeDayForecast` alongside
`fetchCurrentWeather` (rather than changing the latter) so the CLI is
unaffected and there is still a single Open-Meteo access module. The new fetch
reuses `geocodeCity`, `requestJson`, `describeWeatherCode`, and the
`WeatherDeps` injection seam, so it inherits the error taxonomy and stays
offline-testable. Because Open-Meteo returns three daily entries for the
`past_days=1` / `forecast_days=2` window and a `current` block, "today" is
anchored by matching `current.time`'s local date against `daily.time`; the
neighbors become previous/next. `timezone=auto` ensures the window is the
city's local days. In the UI, `toForecastView` turns the domain record into
three display-ready `DayView`s (relative label "Yesterday/Today/Tomorrow", a
short calendar date, condition, high, low, and — for today — the current
temperature); the React layer only renders those strings in a three-card row.
All new logic that has rules lives in the pure module and is unit-tested with a
fake `fetch` and canned JSON. Open-Meteo is keyless, so no secret enters the
repo, env, logs, or bundle.
