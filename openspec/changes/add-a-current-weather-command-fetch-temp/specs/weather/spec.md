# Delta for Weather

## ADDED Requirements

### Requirement: City Geocoding via Open-Meteo
The app SHALL resolve a city name to geographic coordinates using the
Open-Meteo geocoding API, requesting a single best match, and MUST report a
distinct "city not found" condition when no match is returned.

#### Scenario: City resolves to coordinates
- GIVEN the Open-Meteo geocoding API returns at least one result for a city
- WHEN the app geocodes that city name
- THEN it returns the top result's name, country, latitude, and longitude

#### Scenario: City name is URL-encoded in the request
- GIVEN a city name containing spaces or non-ASCII characters (e.g. "São Paulo")
- WHEN the app builds the geocoding request
- THEN the city name is URL-encoded in the query string
- AND the request targets the Open-Meteo geocoding search endpoint

#### Scenario: No matching city
- GIVEN the geocoding API returns an empty or absent results list
- WHEN the app geocodes the city name
- THEN it raises a typed "city not found" error
- AND it does not attempt to fetch weather

### Requirement: Current Weather Retrieval via Open-Meteo
The app SHALL fetch the current temperature and weather code for resolved
coordinates from the Open-Meteo forecast API in metric units (degrees
Celsius), requesting the `current` temperature and weather-code fields.

#### Scenario: Current weather is returned for coordinates
- GIVEN a city that geocodes successfully
- WHEN the app fetches current weather for its coordinates
- THEN it returns the current temperature in degrees Celsius and the weather code
- AND the result includes the resolved location name and country

#### Scenario: Forecast request targets the current fields
- GIVEN resolved latitude and longitude
- WHEN the app builds the forecast request
- THEN the request targets the Open-Meteo forecast endpoint
- AND it requests the current temperature and weather-code fields

### Requirement: Weather Condition Descriptions
The app SHALL translate WMO weather-interpretation codes into short,
human-readable condition descriptions, and MUST degrade gracefully for codes
it does not recognize.

#### Scenario: Known code maps to a description
- GIVEN a recognized WMO weather code (for example, 0 for a clear sky)
- WHEN the app describes that code
- THEN it returns a concise human-readable description

#### Scenario: Unknown code falls back safely
- GIVEN a weather code that is not in the known set
- WHEN the app describes that code
- THEN it returns a safe fallback description that includes the numeric code
- AND it does not throw

### Requirement: Network and API Error Handling
The weather module SHALL surface typed errors that distinguish a failed HTTP
response from a network/transport failure, so callers can present friendly
messages without inspecting error text.

#### Scenario: Non-OK HTTP response
- GIVEN the geocoding or forecast API responds with a non-OK HTTP status
- WHEN the app performs that request
- THEN it raises a typed HTTP error
- AND the error does not expose credentials or internal stack details

#### Scenario: Transport failure
- GIVEN the underlying HTTP client rejects (e.g. the network is unavailable)
- WHEN the app performs a request
- THEN it raises a typed network error

### Requirement: Injectable HTTP Client
The weather module SHALL accept an injectable HTTP client (`fetch`) that
defaults to the runtime global, so all fetching logic can be unit tested
offline without spawning real network requests.

#### Scenario: Tests inject a fake client
- GIVEN a fake `fetch` returning canned Open-Meteo responses
- WHEN a test calls the weather-fetching functions with that fake injected
- THEN the functions use the injected client instead of the global `fetch`
- AND no real network request is made

#### Scenario: Production uses the default client
- GIVEN a caller that does not provide an HTTP client
- WHEN it calls a weather-fetching function
- THEN the function uses the runtime's global `fetch`
