# Delta for Web UI

## MODIFIED Requirements

### Requirement: City Search Interaction
Submitting the search form SHALL look up the entered city and render the
outcome on the page: a **three-day forecast** (previous day, today, next day)
on success, or a friendly message on failure. Submitting MUST NOT navigate away
or reload the page.

#### Scenario: Successful search renders a three-day forecast
- GIVEN a city whose forecast lookup succeeds
- WHEN the user submits that city in the search form
- THEN the page renders three days in a row — previous, today, and next —
  showing each day's condition and its high/low temperature in °C
- AND the today card is emphasized and also shows the current temperature
- AND the page is not reloaded or navigated away from

#### Scenario: Failed lookup renders a friendly message
- GIVEN a city whose lookup fails (not found, HTTP error, or network error)
- WHEN the user submits that city
- THEN the page renders a friendly error message instead of the forecast row
- AND the message contains no raw URL or stack trace

#### Scenario: A search in progress is indicated
- GIVEN the user has submitted a valid city
- WHEN the lookup is in flight
- THEN the page shows a loading/progress indication until the result arrives

## ADDED Requirements

### Requirement: Three-Day Forecast Display
On a successful search the UI SHALL present three days laid out in a row and
ordered previous, today, next. Each day SHALL show a relative label
("Yesterday", "Today", "Tomorrow"), a short calendar date, its condition
description, and its high and low temperature in °C. The middle (today) card
SHALL be visually emphasized and SHALL additionally show the current observed
temperature. The three days MUST be for the searched location, whose name is
shown once alongside the row.

#### Scenario: Three days are shown in order in a row
- GIVEN a successful forecast for a searched city
- WHEN the results render
- THEN three day cards appear in a row ordered previous, today, next
- AND each shows its relative label, calendar date, condition, and high/low °C
- AND the searched location's name is shown alongside the row

#### Scenario: Today is emphasized and shows the current temperature
- GIVEN the rendered three-day forecast
- WHEN the user views the row
- THEN the today card is visually distinguished from the previous and next cards
- AND the today card shows the current observed temperature in °C

#### Scenario: Relative labels are derived, not read from a clock
- GIVEN a forecast whose days are labeled previous, today, and next
- WHEN the view builds each day's label
- THEN "Yesterday", "Today", and "Tomorrow" follow the day's relative position
- AND the calendar date shown matches the day's forecast date

### Requirement: Forecast View-Model Is Pure and Tested Offline
The mapping from a domain three-day forecast to the display-ready forecast
view-model SHALL live in the pure, DOM-free UI-logic module (`src/web/ui.ts`)
and be exercised by `node:test` without a browser. The search flow
(`performSearch`) SHALL, on success, resolve to a state carrying this forecast
view-model (three display-ready days), while blank-input rejection (no network
request), whitespace trimming, and friendly, leak-free error messages remain
unchanged.

#### Scenario: View-model builds three display-ready days from a fixture
- GIVEN a domain three-day forecast fixture (previous, today, next)
- WHEN a test builds the forecast view-model from it
- THEN it yields three days, each with a label, date, condition, and high/low
  strings in °C
- AND the today day additionally carries a current-temperature string

#### Scenario: Search flow success carries the forecast view-model
- GIVEN a fake `fetch` returning canned Open-Meteo geocoding and daily-forecast
  responses
- WHEN a test calls `performSearch(city, { fetch: fakeFetch })`
- THEN it resolves to a success state whose view-model holds the three
  labeled days
- AND no real network request is made

#### Scenario: Error and blank-input behavior is preserved
- GIVEN a blank or whitespace-only query, or a lookup that fails
- WHEN the user submits the form
- THEN a blank query shows a hint and performs no network request
- AND a failed lookup shows a friendly message free of URLs and stack traces
