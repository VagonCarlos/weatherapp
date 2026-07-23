/**
 * Weather domain module.
 *
 * Separates pure logic (URL building, WMO-code interpretation, formatting)
 * from network I/O. All fetching goes through an injectable `fetch` so the
 * flow is fully unit-testable offline. No API key is required — Open-Meteo is
 * keyless.
 */

/** A geographic location resolved from a city name. */
export interface GeoLocation {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
}

/** Current weather for a resolved location. */
export interface CurrentWeather {
  location: GeoLocation;
  temperatureC: number;
  weatherCode: number;
  description: string;
}

/** Injectable network dependencies; defaults to the runtime global `fetch`. */
export interface WeatherDeps {
  fetch: typeof fetch;
}

/** Distinct failure modes callers can branch on without parsing messages. */
export type WeatherErrorCode = 'CITY_NOT_FOUND' | 'HTTP_ERROR' | 'NETWORK_ERROR';

/** Typed error carrying a machine-readable {@link WeatherErrorCode}. */
export class WeatherError extends Error {
  readonly code: WeatherErrorCode;

  constructor(code: WeatherErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'WeatherError';
    this.code = code;
  }
}

/**
 * Default HTTP client used when no `deps` are injected.
 *
 * `fetch` is invoked here as an **unqualified call** (not a property of the
 * `deps` object), so the runtime resolves the receiver to the global object —
 * exactly as a bare `fetch(...)` does. This keeps the default path working in a
 * browser, where the native `fetch` is a WebIDL operation on the global and
 * throws `TypeError: Illegal invocation` if called with any other receiver. The
 * wrapper resolves the global `fetch` at call time (rather than binding once at
 * module load), so an environment or test that reassigns `globalThis.fetch` is
 * still honored.
 */
const defaultWeatherDeps: WeatherDeps = {
  fetch: (input, init) => fetch(input, init),
};

const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

/**
 * Build the Open-Meteo geocoding URL for a city, requesting a single best
 * English match. The city name is URL-encoded by `URLSearchParams`.
 */
export function buildGeocodingUrl(city: string): string {
  const url = new URL(GEOCODING_ENDPOINT);
  url.searchParams.set('name', city);
  url.searchParams.set('count', '1');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');
  return url.toString();
}

/**
 * Build the Open-Meteo forecast URL for coordinates, requesting the current
 * temperature (°C) and weather code.
 */
export function buildForecastUrl(latitude: number, longitude: number): string {
  const url = new URL(FORECAST_ENDPOINT);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('current', 'temperature_2m,weather_code');
  return url.toString();
}

/** WMO weather-interpretation codes → short English descriptions. */
const WEATHER_CODE_DESCRIPTIONS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snowfall',
  73: 'Moderate snowfall',
  75: 'Heavy snowfall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

/**
 * Translate a WMO weather-interpretation code into a human-readable
 * description, degrading gracefully to `"Unknown (code N)"` for codes not in
 * the known set.
 */
export function describeWeatherCode(code: number): string {
  return WEATHER_CODE_DESCRIPTIONS[code] ?? `Unknown (code ${code})`;
}

/** Render one concise line, e.g. `Kyiv, Ukraine: 13.4°C, Overcast`. */
export function formatCurrentWeather(weather: CurrentWeather): string {
  const { location, temperatureC, description } = weather;
  const place = location.country
    ? `${location.name}, ${location.country}`
    : location.name;
  return `${place}: ${temperatureC}°C, ${description}`;
}

/**
 * Perform a GET request and parse JSON, mapping transport failures to
 * `NETWORK_ERROR` and non-OK responses to `HTTP_ERROR`.
 */
async function requestJson(url: string, deps: WeatherDeps): Promise<unknown> {
  let response: Response;
  try {
    response = await deps.fetch(url);
  } catch (cause) {
    throw new WeatherError(
      'NETWORK_ERROR',
      'Unable to reach the weather service.',
      { cause },
    );
  }

  if (!response.ok) {
    throw new WeatherError(
      'HTTP_ERROR',
      `The weather service responded with HTTP ${response.status}.`,
    );
  }

  return (await response.json()) as unknown;
}

interface GeocodingResponse {
  results?: Array<{
    name?: string;
    country?: string;
    latitude?: number;
    longitude?: number;
  }>;
}

/**
 * Resolve a city name to coordinates via the Open-Meteo geocoding API,
 * returning the top match. Throws `CITY_NOT_FOUND` when there is no match.
 */
export async function geocodeCity(
  city: string,
  deps: WeatherDeps = defaultWeatherDeps,
): Promise<GeoLocation> {
  const data = (await requestJson(
    buildGeocodingUrl(city),
    deps,
  )) as GeocodingResponse;

  const top = data.results?.[0];
  if (
    !top ||
    top.latitude === undefined ||
    top.longitude === undefined ||
    top.name === undefined
  ) {
    throw new WeatherError('CITY_NOT_FOUND', `No matching city found for "${city}".`);
  }

  return {
    name: top.name,
    country: top.country ?? '',
    latitude: top.latitude,
    longitude: top.longitude,
  };
}

interface ForecastResponse {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
}

/**
 * Geocode a city, then fetch its current weather from the Open-Meteo forecast
 * API. Returns temperature in °C plus a human-readable condition description.
 */
export async function fetchCurrentWeather(
  city: string,
  deps: WeatherDeps = defaultWeatherDeps,
): Promise<CurrentWeather> {
  const location = await geocodeCity(city, deps);

  const data = (await requestJson(
    buildForecastUrl(location.latitude, location.longitude),
    deps,
  )) as ForecastResponse;

  const current = data.current;
  if (
    current?.temperature_2m === undefined ||
    current.weather_code === undefined
  ) {
    throw new WeatherError(
      'HTTP_ERROR',
      'The weather service returned an unexpected response.',
    );
  }

  return {
    location,
    temperatureC: current.temperature_2m,
    weatherCode: current.weather_code,
    description: describeWeatherCode(current.weather_code),
  };
}
