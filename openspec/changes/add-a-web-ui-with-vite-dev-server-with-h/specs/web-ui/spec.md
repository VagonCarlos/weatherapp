# Delta for Web UI

## ADDED Requirements

### Requirement: Weather Search Page
The app SHALL provide a browser page served by Vite that presents a city
search form — a labelled text input and a submit control — together with a
region that displays a current-weather card or a status/error message. The
page MUST be the Vite entry (`index.html`); it loads a React entry module as
an ES module, which renders the form and results into the page.

#### Scenario: Page presents the search form
- GIVEN the web UI is served
- WHEN the page loads
- THEN it shows a text input for a city and a submit control
- AND it shows a region reserved for the weather card or a status message

#### Scenario: Page loads the browser module
- GIVEN the served `index.html`
- WHEN the browser parses it
- THEN it loads the React entry (`src/web/main.tsx`) as an ES module
- AND no inline application logic is required in the HTML

### Requirement: City Search Interaction
Submitting the search form SHALL look up the entered city's current weather
and render the outcome on the page: a weather card on success, or a friendly
message on failure. Submitting MUST NOT navigate away or reload the page.

#### Scenario: Successful search renders a card
- GIVEN a city whose weather lookup succeeds
- WHEN the user submits that city in the search form
- THEN the page renders a current-weather card showing the location,
  temperature in °C, and conditions
- AND the page is not reloaded or navigated away from

#### Scenario: Failed lookup renders a friendly message
- GIVEN a city whose lookup fails (not found, HTTP error, or network error)
- WHEN the user submits that city
- THEN the page renders a friendly error message instead of a card
- AND the message contains no raw URL or stack trace

#### Scenario: A search in progress is indicated
- GIVEN the user has submitted a valid city
- WHEN the lookup is in flight
- THEN the page shows a loading/progress indication until the result arrives

### Requirement: Reuse of the Open-Meteo Client Module
The web UI SHALL obtain weather data through the existing weather module
(`src/weather.ts`) — `fetchCurrentWeather`, `formatCurrentWeather`, and the
typed `WeatherError` — and MUST NOT reimplement geocoding, forecast fetching,
or WMO weather-code interpretation. As Open-Meteo is keyless, the UI MUST NOT
introduce any API key or secret.

#### Scenario: UI uses the shared weather module
- GIVEN the browser UI performs a city lookup
- WHEN it fetches current weather
- THEN it calls the existing weather module rather than a second HTTP client
- AND the location, temperature, and condition text come from that module

#### Scenario: No API key or secret is introduced
- GIVEN the web UI and its build
- WHEN the app fetches weather
- THEN no API key, token, or secret appears in the code, config, or bundle

### Requirement: Testable, DOM-Free UI Logic
The UI's behavior — input validation, view-model construction, error-to-message
mapping, and the search flow — SHALL live in a pure module (`src/web/ui.ts`)
that does not touch the DOM, so it is unit-tested with `node:test` and an
injected `fetch`, without a browser or headless environment. DOM/rendering
access SHALL be confined to the React view layer (the `src/web` components and
entry) and the zustand store, which contain no fetching or data-derivation
logic of their own.

#### Scenario: Search flow is tested offline with an injected client
- GIVEN a fake `fetch` returning canned Open-Meteo responses
- WHEN a test calls `performSearch(city, { fetch: fakeFetch })`
- THEN it resolves to a success state carrying the expected view-model
- AND no real network request is made

#### Scenario: Errors map to a friendly message state
- GIVEN a lookup that fails (empty results, non-OK response, or a rejecting
  `fetch`)
- WHEN a test calls `performSearch` for that case
- THEN it resolves to an error state whose message is friendly and free of
  URLs or stack traces

#### Scenario: View-model reuses the shared formatter
- GIVEN a `CurrentWeather` record
- WHEN the UI builds its card view-model
- THEN the view-model exposes display-ready location, temperature, and
  condition fields
- AND its summary line equals the shared `formatCurrentWeather` output

### Requirement: Empty and Whitespace Input Handling
The search SHALL reject an empty or whitespace-only city query with a hint and
MUST NOT perform a network request for it; a non-empty query is trimmed before
lookup.

#### Scenario: Blank query is rejected without a request
- GIVEN the search input is empty or contains only whitespace
- WHEN the user submits the form
- THEN the UI shows a hint asking for a city name
- AND it does not perform a weather lookup

#### Scenario: Surrounding whitespace is trimmed
- GIVEN a city entered with leading/trailing whitespace (e.g. "  Kyiv  ")
- WHEN the user submits the form
- THEN the trimmed city name is used for the lookup
