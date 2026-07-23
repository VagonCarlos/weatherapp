# Delta for Weather

## MODIFIED Requirements

### Requirement: Injectable HTTP Client
The weather module SHALL accept an injectable HTTP client (`fetch`) that
defaults to the runtime global, so all fetching logic can be unit tested
offline without spawning real network requests. When no client is injected, the
module's default client SHALL invoke the runtime global `fetch` with a valid
receiver (the global object), so the default path works in a browser as well as
in Node — a real (non-injected) request MUST NOT fail with a receiver /
"illegal invocation" `TypeError`, and MUST NOT be misreported as a network
error. Every function that defaults its dependencies (geocoding and current
weather) SHALL use the same receiver-safe default client.

#### Scenario: Tests inject a fake client
- GIVEN a fake `fetch` returning canned Open-Meteo responses
- WHEN a test calls the weather-fetching functions with that fake injected
- THEN the functions use the injected client instead of the global `fetch`
- AND no real network request is made

#### Scenario: Production uses the default client
- GIVEN a caller that does not provide an HTTP client
- WHEN it calls a weather-fetching function
- THEN the function uses the runtime's global `fetch`

#### Scenario: Default client invokes the global fetch with a valid receiver
- GIVEN a runtime (a browser) whose global `fetch` throws
  `TypeError: "Illegal invocation"` when called with a receiver that is not the
  global object
- WHEN a caller performs a weather lookup using the default (non-injected)
  client
- THEN the underlying `fetch` is invoked with the global object as its receiver
- AND no "illegal invocation" `TypeError` is thrown
- AND the lookup succeeds instead of raising a network error

#### Scenario: Default client resolves the global at call time
- GIVEN a test that replaces `globalThis.fetch` with a stub after the module has
  loaded
- WHEN a caller performs a lookup using the default (non-injected) client
- THEN the default client calls the current `globalThis.fetch` (the stub)
- AND the stub, not a stale reference captured at module load, handles the
  request

#### Scenario: Valid city over a working default client returns weather
- GIVEN a working global `fetch` that enforces the browser receiver rule and a
  city that geocodes successfully (for example, "Kyiv")
- WHEN a caller performs a current-weather lookup with the default client
- THEN it resolves to the city's current temperature and condition
- AND it does NOT raise a network error
