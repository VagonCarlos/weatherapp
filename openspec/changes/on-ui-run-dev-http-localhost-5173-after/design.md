# Design: Fix the browser "Could not reach the weather service" error

## Problem & Diagnosis
Symptom (as reported): `npm run dev` → open http://localhost:5173/ → type
`Kyiv` → Search → the card shows *"Could not reach the weather service. Check
your connection and try again."* The network is fine and Open-Meteo is
reachable; the same code path passes every unit test.

That message is produced by `messageForError` for a `WeatherError` with code
`NETWORK_ERROR`. `NETWORK_ERROR` is thrown in exactly one place —
`requestJson` in `src/weather.ts` — when the call `await deps.fetch(url)`
throws:

```ts
async function requestJson(url: string, deps: WeatherDeps): Promise<unknown> {
  let response: Response;
  try {
    response = await deps.fetch(url); // <-- throws in the browser
  } catch (cause) {
    throw new WeatherError('NETWORK_ERROR', 'Unable to reach the weather service.', { cause });
  }
  ...
}
```

The default dependencies are wired as:

```ts
export async function geocodeCity(city: string, deps: WeatherDeps = { fetch }) { ... }
export async function fetchCurrentWeather(city: string, deps: WeatherDeps = { fetch }) { ... }
```

`{ fetch }` stores the global `fetch` as an object property. `requestJson` then
calls it as a **method**: `deps.fetch(url)`. Per the ECMAScript call semantics,
this sets the receiver `this` to `deps`. The browser's native `fetch` is a
WebIDL operation on the global object and rejects a non-global receiver, throwing
`TypeError: Failed to execute 'fetch' on 'Window': Illegal invocation`. The
`catch` maps that `TypeError` to `NETWORK_ERROR`, and the UI renders the
connectivity message — so a receiver bug masquerades as a network outage.

### Why the tests stay green while the browser fails
- Every test injects a fake `deps.fetch` that is a plain function ignoring
  `this`, so calling it as `deps.fetch(url)` is harmless.
- The one "default client" scenario runs under Node, whose global `fetch`
  (undici) does not enforce a WebIDL receiver, so `deps.fetch(url)` with
  `this = deps` still works.
- Only a real browser applies the "illegal invocation" receiver check, so the
  defect appears exclusively in the dev server / production bundle.

### Ruled out
- **CORS** — Open-Meteo returns permissive CORS headers; a CORS failure would
  also surface as a `TypeError`, but the fix below makes a bare browser `fetch`
  succeed, and Open-Meteo is designed for direct browser use.
- **Mixed content** — the dev server is `http://localhost` calling `https://`
  endpoints, which browsers allow.
- **Wrong endpoint / bad input** — a valid city like `Kyiv` returns results;
  a not-found would surface `CITY_NOT_FOUND`, not `NETWORK_ERROR`.
- **The UI layer** (`ui.ts`, store, components) — it faithfully renders the
  `WeatherError` it is handed; it does not originate the failure.

## Decision: Make the default `WeatherDeps` receiver-safe
Replace the bare `{ fetch }` default with a default whose `fetch` invokes the
global as an **unqualified call**, so the receiver stays the global object.

Preferred form — a single shared default constant reused by every function that
defaults `deps`, so the fix cannot be applied to one entry point and missed on
another:

```ts
/** Default HTTP client: calls the runtime global `fetch` with a valid receiver. */
const defaultWeatherDeps: WeatherDeps = {
  fetch: (input, init) => fetch(input, init),
};
```

Then:

```ts
export async function geocodeCity(city: string, deps: WeatherDeps = defaultWeatherDeps) { ... }
export async function fetchCurrentWeather(city: string, deps: WeatherDeps = defaultWeatherDeps) { ... }
```

Inside the wrapper, `fetch(input, init)` is an unqualified call, so the browser
resolves the receiver to the global object (as a bare `fetch(...)` always does)
and no "illegal invocation" occurs. `requestJson` is unchanged — it still calls
`deps.fetch(url)`, but now the underlying implementation is receiver-safe.

### Why a wrapper closure and not `.bind` at module load
`globalThis.fetch.bind(globalThis)` also fixes the receiver and is acceptable,
but it captures the reference **once at module load**. A wrapper
`(input, init) => fetch(input, init)` resolves `fetch` **at call time**, so a
test (or environment) that reassigns `globalThis.fetch` is still honored. That
call-time resolution is what makes the browser-faithful regression test below
work without reloading the module. Either form satisfies the spec; the wrapper
is preferred for testability.

## Decision: Prove it with a browser-faithful regression test (no browser)
Add a Node `node:test` case that installs a fake **global** `fetch` mimicking the
browser's receiver check, then drives the **default** client path (calling
`fetchCurrentWeather('Kyiv')` with no injected `deps`):

```ts
// pseudocode sketch
const realFetch = globalThis.fetch;
globalThis.fetch = function (this: unknown, input, _init) {
  // Emulate the browser: reject a non-global receiver.
  if (this !== undefined && this !== globalThis) {
    throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
  }
  const url = String(input);
  return jsonResponse(url.includes('geocoding-api') ? KYIV_GEO : KYIV_FORECAST);
} as unknown as typeof fetch;
try {
  const result = await fetchCurrentWeather('Kyiv'); // default deps path
  // assert Kyiv temperature/description
} finally {
  globalThis.fetch = realFetch;
}
```

- Against the **buggy** default (`{ fetch }` → `deps.fetch(url)`, `this = deps`)
  the fake throws → `NETWORK_ERROR` → the test fails, reproducing the bug.
- Against the **fixed** default (unqualified call, `this = undefined`/global)
  the fake accepts → success, confirming the fix.

The fake is a `function` (not an arrow) so it can observe `this`, and the real
global is restored in `finally` so no other test is affected.

## Files to change (implement stage — not this stage)
- `src/weather.ts` — introduce a shared receiver-safe `defaultWeatherDeps` and
  use it as the default for `geocodeCity` and `fetchCurrentWeather`. No other
  logic changes.
- `src/weather.test.ts` — add the browser-faithful default-client regression
  test (and restore `globalThis.fetch` afterward). Keep all existing tests
  unchanged and green.
- (Optional) `src/web/ui.test.ts` — add a parallel default-path assertion for
  `performSearch` if it strengthens coverage without duplicating the domain
  test.
- No changes to `src/cli.ts`, `src/web/*.tsx`, `src/web/store.ts`,
  `src/web/ui.ts`, `index.html`, styles, or any config.

## Verification
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`,
  `npm run build:web` — all exit 0; the new regression test fails before the
  `weather.ts` change and passes after.
- Manual end-to-end: `npm run dev`, open http://localhost:5173/, search `Kyiv`,
  and confirm the current-weather card renders instead of the connectivity
  error.
