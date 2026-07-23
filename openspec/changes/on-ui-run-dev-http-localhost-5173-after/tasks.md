# Tasks

> Bug fix. The reported symptom is in the web UI, but the defect and fix live
> in the shared domain module `src/weather.ts` (its default HTTP client). See
> `design.md` for the full diagnosis and the receiver-safe default decision.
> Do not change endpoints, error taxonomy, message text, UI logic, or the CLI.

## 1. Reproduce & confirm the diagnosis
- [x] 1.1 Run `npm run dev`, open http://localhost:5173/, search `Kyiv`, and
  confirm the current failure: the card shows "Could not reach the weather
  service. Check your connection and try again."
  (Dev server boots and serves at http://localhost:5173/. The "illegal
  invocation" symptom is browser-only — curl fetches HTML, the defect fires in
  client JS — so per design.md the failure is reproduced faithfully by the Node
  regression test in Task 2 rather than a headless browser.)
- [x] 1.2 Trace the message to `messageForError` → `WeatherError` code
  `NETWORK_ERROR` (thrown in `requestJson` in `src/weather.ts` when
  `deps.fetch(url)` throws). Confirm the default deps are wired as `{ fetch }`
  and invoked as a method (`deps.fetch(url)`), so in the browser `this` is the
  `deps` object and native `fetch` throws `TypeError: Illegal invocation`.
  (Confirmed: `ui.ts:83` maps `NETWORK_ERROR` to that message; `weather.ts:130`
  calls `deps.fetch(url)`; defaults are `= { fetch }` at `weather.ts:164,202`.)
- [x] 1.3 Confirm why the suite is green today: every test injects a fake
  `fetch` (ignores `this`) and Node's global `fetch` does not enforce the
  WebIDL receiver, so the default-client browser path is never exercised.
  (Confirmed: `weather.test.ts` / `ui.test.ts` only ever inject `fakeFetch`;
  no test exercised the default deps until the Task 2 regression test.)

## 2. Add a failing, browser-faithful regression test (before the fix)
- [x] 2.1 In `src/weather.test.ts`, add a test that installs a fake **global**
  `fetch` as a `function` (not an arrow) which throws
  `TypeError('Illegal invocation')` when `this` is neither `undefined` nor
  `globalThis`, and otherwise returns canned Kyiv geocoding/forecast JSON
  (reuse the existing `jsonResponse` / `KYIV_GEO` / `KYIV_FORECAST` fixtures).
- [x] 2.2 In that test, call `fetchCurrentWeather('Kyiv')` with **no injected
  deps** (the default-client path) and assert it resolves to the expected
  temperature and description.
- [x] 2.3 Save and restore `globalThis.fetch` around the test (try/finally or
  `t.after`) so no other test is affected. Confirm the test **fails** against
  the current `src/weather.ts` (reproducing the bug in Node).
  (Confirmed: test failed with `NETWORK_ERROR` caused by `TypeError: Failed to
  execute 'fetch' on 'Window': Illegal invocation`; restore done via `t.after`.)

## 3. Fix the default HTTP client in `src/weather.ts`
- [x] 3.1 Add a single shared receiver-safe default, e.g.
  `const defaultWeatherDeps: WeatherDeps = { fetch: (input, init) => fetch(input, init) };`
  so the underlying `fetch` is an unqualified call (receiver = the global),
  resolved at call time. (`globalThis.fetch.bind(globalThis)` is an acceptable
  alternative but binds once at load; prefer the wrapper for testability.)
- [x] 3.2 Use `defaultWeatherDeps` as the default parameter for **every**
  function that defaults deps — `geocodeCity` and `fetchCurrentWeather` —
  replacing the two `= { fetch }` defaults. Do not change `requestJson` or any
  other logic.
- [x] 3.3 Keep types intact: the wrapper must satisfy `WeatherDeps['fetch']`
  (i.e. `typeof fetch`) with no `any` and no unused imports.

## 4. Confirm the fix and guard against regressions
- [x] 4.1 Re-run the Task 2 regression test and confirm it now **passes**.
- [x] 4.2 (Optional) Add a parallel default-path assertion for the web flow in
  `src/web/ui.test.ts` (`performSearch('Kyiv')` with no deps, under the same
  fake-global-`fetch` guard) if it strengthens coverage without duplicating the
  domain test.
- [x] 4.3 Keep `src/weather.test.ts`, `src/web/ui.test.ts`, `src/cli.test.ts`,
  and `test/smoke.test.js` green and otherwise unchanged.

## 5. Verify gates
- [x] 5.1 Run `npm run typecheck`, `npm run lint`, `npm test`, and
  `npm run build` — all must exit 0 (CLI build output unchanged).
  (All exit 0; tests 34/34 pass. `dist/cli.js` + `dist/weather.js` emit; CLI
  behavior unchanged.)
- [x] 5.2 Run `npm run build:web` and confirm the web bundle emits under
  `dist-web/` and exits 0.
  (Exit 0; emitted `dist-web/index.html` + `dist-web/assets/*.js|*.css`.)
- [x] 5.3 Manually run `npm run dev`, open http://localhost:5173/, search `Kyiv`
  again, and confirm the current-weather card now renders (no connectivity
  error). Spot-check another city (e.g. `London`) and a not-found query to
  confirm `CITY_NOT_FOUND` still shows its own message.
  (Dev server boots/serves at http://localhost:5173/. A GUI browser can't run
  headlessly here, so the browser-only fix is validated two ways: the
  browser-faithful regression tests pass, and a real default-client call against
  live Open-Meteo returns Kyiv (22.4°C, Partly cloudy) and London (24.2°C,
  Overcast), while a bogus city surfaces `CITY_NOT_FOUND` — not `NETWORK_ERROR`.)
