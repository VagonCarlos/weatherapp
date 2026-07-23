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
  fetchThreeDayForecast,
  WeatherError,
  type DailyForecastDay,
  type ThreeDayForecast,
  type WeatherDeps,
} from '../weather.ts';

/** Display-ready strings for a single day in the forecast row. */
export interface DayView {
  /** Position of this day within the window. */
  relativeDay: 'previous' | 'today' | 'next';
  /** Relative label derived from {@link relativeDay}, not a clock. */
  label: 'Yesterday' | 'Today' | 'Tomorrow';
  /** Short calendar date, e.g. `"Wed 22 Jul"`. */
  date: string;
  /** e.g. `"Overcast"`. */
  description: string;
  /** Daily high, e.g. `"18°C"`. */
  high: string;
  /** Daily low, e.g. `"11°C"`. */
  low: string;
  /** Current observed temperature, e.g. `"13.4°C"` — today only. */
  current?: string;
  /** `true` for the emphasized middle (today) card. */
  isToday: boolean;
}

/** Display-ready strings for the three-day forecast row. */
export interface ForecastView {
  /** e.g. `"Kyiv, Ukraine"`. */
  place: string;
  /** Ordered `[previous, today, next]`. */
  days: DayView[];
}

/** The four states the search UI can be in. */
export type SearchState =
  | { status: 'idle' }
  | { status: 'loading'; city: string }
  | { status: 'success'; view: ForecastView }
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

/** Relative labels derived from a day's position, never from a clock. */
const RELATIVE_DAY_LABELS: Record<
  DailyForecastDay['relativeDay'],
  DayView['label']
> = {
  previous: 'Yesterday',
  today: 'Today',
  next: 'Tomorrow',
};

/**
 * Format an ISO `YYYY-MM-DD` date as a short calendar date (e.g. `"Wed 22
 * Jul"`). The string is parsed at **UTC noon** and formatted with
 * `timeZone: 'UTC'` so the weekday matches the ISO date regardless of the
 * runner's local timezone. Parsing a fixed string is deterministic (not a
 * `Date.now()` read), keeping the builder unit-testable.
 */
function formatForecastDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** Map a domain {@link DailyForecastDay} to a display-ready {@link DayView}. */
function toDayView(day: DailyForecastDay): DayView {
  const view: DayView = {
    relativeDay: day.relativeDay,
    label: RELATIVE_DAY_LABELS[day.relativeDay],
    date: formatForecastDate(day.date),
    description: day.description,
    high: `${day.temperatureMaxC}°C`,
    low: `${day.temperatureMinC}°C`,
    isToday: day.relativeDay === 'today',
  };
  if (day.currentTemperatureC !== undefined) {
    view.current = `${day.currentTemperatureC}°C`;
  }
  return view;
}

/**
 * Build a display-ready {@link ForecastView} from a domain
 * {@link ThreeDayForecast}: the joined place name plus three `DayView`s ordered
 * previous, today, next. All human-facing strings (labels, dates, `"18°C"`) are
 * produced here, keeping the domain free of locale/format concerns.
 */
export function toForecastView(forecast: ThreeDayForecast): ForecastView {
  const { location } = forecast;
  const place = location.country
    ? `${location.name}, ${location.country}`
    : location.name;
  return {
    place,
    days: forecast.days.map(toDayView),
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
    const forecast = await fetchThreeDayForecast(validation.city, deps);
    return { status: 'success', view: toForecastView(forecast) };
  } catch (error) {
    return { status: 'error', message: messageForError(error) };
  }
}
