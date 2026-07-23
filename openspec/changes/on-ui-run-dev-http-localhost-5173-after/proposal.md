# Proposal: Fix "Could not reach the weather service" in the browser UI

## Intent
Running the dev server (`npm run dev`, http://localhost:5173/), typing **Kyiv**
into the search field, and submitting shows the error *"Could not reach the
weather service. Check your connection and try again."* — even though the
network is fine, Open-Meteo is reachable, and every unit test is green. This
change debugs and fixes that failure so a real browser search for a valid city
renders the current-weather card.

The root cause is not the network: it is how the shared weather module wires its
**default** HTTP client. `src/weather.ts` defaults its dependencies to
`{ fetch }` and then calls the client as a method — `deps.fetch(url)`. In a
browser the native `fetch` is a method of the global object and requires its
receiver (`this`) to be the global; invoking it as a property of some other
object (`deps`) makes `this` the `deps` object, so the browser throws
`TypeError: "Failed to execute 'fetch' on 'Window': Illegal invocation"`. That
`TypeError` is caught inside `requestJson`, mapped to a `NETWORK_ERROR`
`WeatherError`, and surfaced to the card as the "Could not reach the weather
service" message. The tests never catch this because they always inject a plain
fake `fetch` (which ignores `this`) and Node's global `fetch` does not enforce
the receiver — so the defect is invisible to the suite but fatal in the browser.

The fix is to make the module's **default** client receiver-safe: the default
`WeatherDeps` must call the global `fetch` with a correct receiver (a wrapper or
a bound reference), so `requestJson`'s `deps.fetch(url)` works identically in the
browser, in Node, and under test. No fetching, geocoding, WMO-code
interpretation, error taxonomy, UI logic, or CLI behavior changes.

## Scope
In scope:
- Diagnose and reproduce the failure with a browser-faithful regression test
  (no browser or headless harness): a fake global `fetch` that enforces the same
  receiver ("illegal invocation") check the browser applies, proving the current
  default path fails and the fixed default path succeeds.
- Fix the default HTTP client wiring in `src/weather.ts` so the default
  `WeatherDeps` invokes the runtime global `fetch` with a valid receiver (e.g. a
  thin wrapper `(input, init) => fetch(input, init)`, or
  `globalThis.fetch.bind(globalThis)`), applied consistently to every function
  that defaults `deps` (`geocodeCity`, `fetchCurrentWeather`).
- Add regression coverage in `src/weather.test.ts` (and, if useful, the web
  flow in `src/web/ui.test.ts`) exercising the **default** client path — not
  only injected fakes — so a receiver regression is caught in the future.
- Keep every existing gate green: `typecheck`, `lint`, `test`, `build`,
  `build:web`, and keep the CLI behavior and all current tests unchanged.

Out of scope:
- Any change to the network endpoints, geocoding, forecast parsing, WMO-code
  descriptions, the `WeatherError` taxonomy, or the friendly-message text.
- Changes to the React components, the zustand store, `ui.ts` logic, styling,
  routing, caching, or the CLI (`src/cli.ts`) surface.
- New features (forecasts, extra metrics, unit toggles, disambiguation) and any
  build/deploy/hosting work.
- Introducing a proxy, a second HTTP client, or any API key/secret — Open-Meteo
  stays keyless and no CORS proxy is needed (Open-Meteo already sends
  permissive CORS headers; the failure is the receiver bug, not CORS).

## Approach
Treat this as a domain-layer bug with a browser-only symptom. The observable
error lives in the web UI, but the code at fault is the shared
`src/weather.ts` default-`deps` wiring, so the fix belongs there and benefits any
front end that uses the default client. Replace the bare `{ fetch }` default with
a receiver-safe default that calls the global `fetch` as an unqualified call
(preserving the global as the receiver) rather than as a method of the `deps`
object. Resolve the global at call time (a wrapper closure) rather than binding
once at module load, so a test that swaps `globalThis.fetch` is still honored.
Prove the fix with a Node test that mimics the browser's receiver check, then
confirm end to end by running the dev server and searching **Kyiv**.
