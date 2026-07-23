/**
 * Pure, DOM-free UI logic for the web front end.
 *
 * All testable behavior lives here: input validation, view-model construction,
 * error-to-message mapping, and the async search flow. It reuses the shared
 * domain module (`src/weather.ts`) rather than reimplementing any fetching,
 * geocoding, or WMO-code interpretation, and it never touches the DOM — so it
 * runs under `node:test` with an injected `fetch`, offline and deterministic.
 */
import {
  fetchCurrentWeather,
  formatCurrentWeather,
  WeatherError,
  type CurrentWeather,
  type WeatherDeps,
} from '../weather.ts';

/** Display-ready strings for the weather card. */
export interface CardView {
  /** e.g. `"Kyiv, Ukraine"`. */
  place: string;
  /** e.g. `"13.4°C"`. */
  temperature: string;
  /** e.g. `"Overcast"`. */
  description: string;
  /** The shared one-line summary from `formatCurrentWeather`. */
  summary: string;
}

/** The four states the search UI can be in. */
export type SearchState =
  | { status: 'idle' }
  | { status: 'loading'; city: string }
  | { status: 'success'; view: CardView }
  | { status: 'error'; message: string };

/** Result of validating raw search input. */
export type CityValidation =
  | { ok: true; city: string }
  | { ok: false; message: string };

/**
 * Trim the raw input and reject empty/whitespace-only queries. A valid query
 * is returned trimmed so the lookup uses a clean city name.
 */
export function validateCity(raw: string): CityValidation {
  const city = raw.trim();
  if (city === '') {
    return { ok: false, message: 'Please enter a city name.' };
  }
  return { ok: true, city };
}

/**
 * Build a display-ready {@link CardView} from a domain {@link CurrentWeather}
 * record, reusing `formatCurrentWeather` for the summary line.
 */
export function toCardView(weather: CurrentWeather): CardView {
  const { location, temperatureC, description } = weather;
  const place = location.country
    ? `${location.name}, ${location.country}`
    : location.name;
  return {
    place,
    temperature: `${temperatureC}°C`,
    description,
    summary: formatCurrentWeather(weather),
  };
}

/**
 * Map any thrown error to a short, friendly message for the card. Never leaks
 * raw URLs, provider internals, or stack traces. Uses `unknown` (no `any`).
 */
export function messageForError(error: unknown): string {
  if (error instanceof WeatherError) {
    switch (error.code) {
      case 'CITY_NOT_FOUND':
        return 'We could not find that city. Check the spelling and try again.';
      case 'HTTP_ERROR':
        return 'The weather service returned an error. Please try again later.';
      case 'NETWORK_ERROR':
        return 'Could not reach the weather service. Check your connection and try again.';
    }
  }
  return 'Something went wrong while fetching the weather. Please try again.';
}

/**
 * Validate, then look up the current weather for a city and resolve to a
 * terminal {@link SearchState}. On invalid input it resolves to an error state
 * **without** performing a network request; otherwise it fetches through the
 * shared domain module (via the injectable `WeatherDeps`) and maps success or
 * failure to a friendly state.
 */
export async function performSearch(
  raw: string,
  deps?: WeatherDeps,
): Promise<SearchState> {
  const validation = validateCity(raw);
  if (!validation.ok) {
    return { status: 'error', message: validation.message };
  }

  try {
    const weather = await fetchCurrentWeather(validation.city, deps);
    return { status: 'success', view: toCardView(weather) };
  } catch (error) {
    return { status: 'error', message: messageForError(error) };
  }
}
