# Delta for Web UI

## ADDED Requirements

### Requirement: Browser Search Reaches the Weather Service by Default
A search performed in the browser with the default (non-injected) HTTP client
SHALL reach the weather service and render the outcome the service returns. The
UI MUST NOT surface the network-error message ("Could not reach the weather
service. Check your connection and try again.") when the network is available
and the weather service is reachable; a receiver / "illegal invocation"
`TypeError` in the default client MUST NOT be misreported to the user as a
connectivity failure.

#### Scenario: Searching a valid city in the running dev server renders a card
- GIVEN the dev server is running (for example, http://localhost:5173/) with
  network access to Open-Meteo
- WHEN the user types "Kyiv" into the search field and submits
- THEN the page renders the current-weather card for Kyiv (location,
  temperature in °C, and conditions)
- AND it does NOT show the "Could not reach the weather service" error

#### Scenario: A receiver bug is not reported as a network failure
- GIVEN a browser whose global `fetch` rejects a non-global receiver with an
  "illegal invocation" `TypeError`
- WHEN the user submits a valid city using the default client
- THEN the default client invokes `fetch` with a valid receiver so no such
  `TypeError` occurs
- AND the connectivity error message is not shown for an otherwise successful
  lookup
