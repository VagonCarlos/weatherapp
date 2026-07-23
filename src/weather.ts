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

/**
 * One day within a three-day forecast window, labeled by its position relative
 * to today. The `current*` fields are populated on the `today` entry only.
 */
export interface DailyForecastDay {
  /** ISO calendar date `YYYY-MM-DD` in the location's local timezone. */
  date: string;
  /** Position of this day within the window. */
  relativeDay: 'previous' | 'today' | 'next';
  /** WMO weather-interpretation code for the day. */
  weatherCode: number;
  /** Human-readable condition derived from {@link weatherCode}. */
  description: string;
  /** Daily maximum temperature in °C. */
  temperatureMaxC: number;
  /** Daily minimum temperature in °C. */
  temperatureMinC: number;
  /** Current observed temperature in °C — present on the `today` entry only. */
  currentTemperatureC?: number;
  /** Current WMO weather code — present on the `today` entry only. */
  currentWeatherCode?: number;
  /** Human-readable current condition — present on the `today` entry only. */
  currentDescription?: string;
}

/**
 * A three-day forecast for a resolved location, with `days` ordered
 * `[previous, today, next]`.
 */
export interface ThreeDayForecast {
  location: GeoLocation;
  days: DailyForecastDay[];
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

/**
 * Build the Open-Meteo forecast URL for a three-day daily window — the previous
 * day, today, and the next day — plus the current observation. Requests the
 * daily weather code and max/min temperature (°C) and the current temperature
 * and weather code, covers the window with `past_days=1` / `forecast_days=2`,
 * and sets `timezone=auto` so the day buckets are the location's local calendar
 * days.
 */
export function buildDailyForecastUrl(
  latitude: number,
  longitude: number,
): string {
  const url = new URL(FORECAST_ENDPOINT);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min',
  );
  url.searchParams.set('current', 'temperature_2m,weather_code');
  url.searchParams.set('past_days', '1');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'auto');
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

interface DailyForecastResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    weather_code?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
}

/**
 * Geocode a city, then fetch a three-day daily forecast (previous day, today,
 * next day) plus the current observation from the Open-Meteo forecast API.
 *
 * "Today" is anchored deterministically from the response's `current.time`
 * local date (matched against `daily.time`) rather than the process clock,
 * falling back to the middle entry if that date is absent or unmatched. The
 * neighbors become `previous` and `next`. Malformed or short daily data — or a
 * window that lacks either neighbor — raises `HTTP_ERROR`, mirroring
 * {@link fetchCurrentWeather}. Reuses the shared error taxonomy via
 * `geocodeCity` / `requestJson`.
 */
export async function fetchThreeDayForecast(
  city: string,
  deps: WeatherDeps = defaultWeatherDeps,
): Promise<ThreeDayForecast> {
  const location = await geocodeCity(city, deps);

  const data = (await requestJson(
    buildDailyForecastUrl(location.latitude, location.longitude),
    deps,
  )) as DailyForecastResponse;

  const unexpectedResponse = (): WeatherError =>
    new WeatherError(
      'HTTP_ERROR',
      'The weather service returned an unexpected response.',
    );

  const daily = data.daily;
  const times = daily?.time;
  const codes = daily?.weather_code;
  const maxima = daily?.temperature_2m_max;
  const minima = daily?.temperature_2m_min;
  if (
    !Array.isArray(times) ||
    !Array.isArray(codes) ||
    !Array.isArray(maxima) ||
    !Array.isArray(minima)
  ) {
    throw unexpectedResponse();
  }

  // Anchor "today" from the response's current-day local date; degrade to the
  // middle entry when it is absent or not found (still today for the 3-entry
  // window). No wall-clock read, so labeling stays deterministic and testable.
  const currentDate = data.current?.time?.split('T')[0];
  const anchored =
    currentDate === undefined ? -1 : times.indexOf(currentDate);
  const todayIndex = anchored >= 0 ? anchored : Math.floor(times.length / 2);

  // Both neighbors must exist across every parallel array; otherwise the window
  // is too short or misaligned to label previous/today/next.
  const nextIndex = todayIndex + 1;
  if (
    todayIndex < 1 ||
    times.length <= nextIndex ||
    codes.length <= nextIndex ||
    maxima.length <= nextIndex ||
    minima.length <= nextIndex
  ) {
    throw unexpectedResponse();
  }

  const plan: Array<{
    index: number;
    relativeDay: DailyForecastDay['relativeDay'];
  }> = [
    { index: todayIndex - 1, relativeDay: 'previous' },
    { index: todayIndex, relativeDay: 'today' },
    { index: nextIndex, relativeDay: 'next' },
  ];

  const days = plan.map(({ index, relativeDay }): DailyForecastDay => {
    const weatherCode = codes[index];
    const day: DailyForecastDay = {
      date: times[index],
      relativeDay,
      weatherCode,
      description: describeWeatherCode(weatherCode),
      temperatureMaxC: maxima[index],
      temperatureMinC: minima[index],
    };

    if (relativeDay === 'today') {
      const current = data.current;
      if (
        current?.temperature_2m !== undefined &&
        current.weather_code !== undefined
      ) {
        day.currentTemperatureC = current.temperature_2m;
        day.currentWeatherCode = current.weather_code;
        day.currentDescription = describeWeatherCode(current.weather_code);
      }
    }

    return day;
  });

  return { location, days };
}
