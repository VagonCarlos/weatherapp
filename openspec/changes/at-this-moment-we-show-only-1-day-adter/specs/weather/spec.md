# Delta for Weather

## ADDED Requirements

### Requirement: Three-Day Forecast Retrieval via Open-Meteo
The weather module SHALL provide a function that, given a city name, resolves
its coordinates (reusing the existing geocoding step) and fetches a three-day
daily forecast from the Open-Meteo forecast API covering the **previous day,
today, and the next day**, in metric units (°C). The request MUST cover that
window with `past_days=1` and `forecast_days=2`, request the daily fields
`weather_code`, `temperature_2m_max`, and `temperature_2m_min`, and also request
the `current` temperature and weather code. It MUST set the API timezone to the
location's local timezone (`timezone=auto`) so the day buckets are the city's
local calendar days. The function SHALL return a typed result whose three days
are labeled `previous`, `today`, and `next` and are ordered accordingly.

#### Scenario: Three labeled days are returned centered on today
- GIVEN a city that geocodes successfully
- WHEN the app fetches its three-day forecast
- THEN it returns exactly three days ordered previous, today, next
- AND each day carries its date, weather code, a human-readable condition
  description, and its high and low temperature in °C
- AND the result includes the resolved location name and country

#### Scenario: Forecast request targets the daily window and local timezone
- GIVEN resolved latitude and longitude
- WHEN the app builds the three-day forecast request
- THEN the request targets the Open-Meteo forecast endpoint
- AND it requests `past_days=1` and `forecast_days=2`
- AND it requests the daily maximum temperature, minimum temperature, and
  weather code
- AND it requests the current temperature and weather code
- AND it sets the timezone to the location's local timezone (`timezone=auto`)

#### Scenario: Today is anchored to the response's local current day
- GIVEN a forecast response whose `current.time` local date matches one of the
  daily dates
- WHEN the app labels the three days
- THEN the day whose date equals that current date is labeled `today`
- AND the day immediately before it is labeled `previous`
- AND the day immediately after it is labeled `next`

#### Scenario: Today's entry also carries the current observation
- GIVEN a successful three-day forecast response with a `current` block
- WHEN the app builds the labeled days
- THEN the `today` entry additionally carries the current observed temperature
  in °C and its condition
- AND the `previous` and `next` entries carry only their daily high, low, and
  condition

#### Scenario: Malformed or short daily data is a typed error
- GIVEN a forecast response missing the daily arrays or containing fewer than
  three usable days around today
- WHEN the app builds the three-day forecast
- THEN it raises a typed HTTP error (unexpected response)
- AND it does not return a partial or misaligned set of days

#### Scenario: Reuses geocoding and the typed error taxonomy
- GIVEN the geocoding step or the forecast request fails
- WHEN the app fetches the three-day forecast
- THEN an empty/absent geocoding result raises the typed "city not found" error
  and no forecast request is made
- AND a non-OK HTTP response raises the typed HTTP error
- AND a rejecting HTTP client raises the typed network error
- AND no credentials, URLs, or stack details are exposed in the error

#### Scenario: Uses the injectable HTTP client offline
- GIVEN a fake `fetch` returning canned Open-Meteo geocoding and daily-forecast
  responses
- WHEN a test calls the three-day forecast function with that fake injected
- THEN the function uses the injected client instead of the global `fetch`
- AND no real network request is made
