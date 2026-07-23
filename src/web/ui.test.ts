import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  WeatherError,
  type ThreeDayForecast,
  type WeatherDeps,
} from '../weather.ts';
import {
  messageForError,
  performSearch,
  toForecastView,
  validateCity,
} from './ui.ts';

/** Build a minimal Response-like object for a fake `fetch`. */
function jsonResponse(
  body: unknown,
  init?: { ok?: boolean; status?: number },
): Response {
  return {
    ok: init?.ok ?? true,
    status: init?.status ?? 200,
    json: async () => body,
  } as unknown as Response;
}

/**
 * A fake `fetch` that routes by URL: geocoding requests get `geo`, everything
 * else gets `forecast`. Either can be marked non-OK. No real network.
 */
function fakeFetch(config: {
  geo?: unknown;
  forecast?: unknown;
  geoOk?: boolean;
  forecastOk?: boolean;
}): WeatherDeps {
  const fn = (async (input: string | URL): Promise<Response> => {
    const url = String(input);
    if (url.includes('geocoding-api')) {
      return jsonResponse(config.geo, { ok: config.geoOk ?? true, status: 500 });
    }
    return jsonResponse(config.forecast, {
      ok: config.forecastOk ?? true,
      status: 500,
    });
  }) as unknown as typeof fetch;
  return { fetch: fn };
}

/** A fake `fetch` that fails the test if any network request is attempted. */
function throwingFetch(): WeatherDeps {
  return {
    fetch: (async () => {
      throw new Error('fetch must not be called');
    }) as unknown as typeof fetch,
  };
}

const KYIV_GEO = {
  results: [
    { name: 'Kyiv', country: 'Ukraine', latitude: 50.45, longitude: 30.52 },
  ],
};

// Three daily entries with a `current` block whose local date matches the
// middle daily date — so "today" anchors to index 1.
const KYIV_DAILY = {
  current: { time: '2026-07-23T10:00', temperature_2m: 13.4, weather_code: 3 },
  daily: {
    time: ['2026-07-22', '2026-07-23', '2026-07-24'],
    weather_code: [61, 3, 0],
    temperature_2m_max: [22, 18, 25],
    temperature_2m_min: [14, 11, 15],
  },
};

const KYIV_FORECAST: ThreeDayForecast = {
  location: { name: 'Kyiv', country: 'Ukraine', latitude: 50.45, longitude: 30.52 },
  days: [
    {
      date: '2026-07-22',
      relativeDay: 'previous',
      weatherCode: 61,
      description: 'Slight rain',
      temperatureMaxC: 22,
      temperatureMinC: 14,
    },
    {
      date: '2026-07-23',
      relativeDay: 'today',
      weatherCode: 3,
      description: 'Overcast',
      temperatureMaxC: 18,
      temperatureMinC: 11,
      currentTemperatureC: 13.4,
      currentWeatherCode: 3,
      currentDescription: 'Overcast',
    },
    {
      date: '2026-07-24',
      relativeDay: 'next',
      weatherCode: 0,
      description: 'Clear sky',
      temperatureMaxC: 25,
      temperatureMinC: 15,
    },
  ],
};

// --- validateCity ---

test('validateCity rejects an empty string with a message', () => {
  const result = validateCity('');
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.message, /city/i);
});

test('validateCity rejects a whitespace-only string with a message', () => {
  const result = validateCity('   \t  ');
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.message, /city/i);
});

test('validateCity accepts and trims a normal city', () => {
  const result = validateCity('  Kyiv  ');
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.city, 'Kyiv');
});

// --- toForecastView ---

test('toForecastView builds three display-ready days from a forecast', () => {
  const view = toForecastView(KYIV_FORECAST);
  assert.equal(view.place, 'Kyiv, Ukraine');
  assert.equal(view.days.length, 3);

  const [previous, today, next] = view.days;

  // Labels follow the relative position, not a clock.
  assert.equal(previous.relativeDay, 'previous');
  assert.equal(previous.label, 'Yesterday');
  assert.equal(previous.date, 'Wed 22 Jul');
  assert.equal(previous.description, 'Slight rain');
  assert.equal(previous.high, '22°C');
  assert.equal(previous.low, '14°C');
  assert.equal(previous.isToday, false);
  assert.equal(previous.current, undefined);

  assert.equal(today.relativeDay, 'today');
  assert.equal(today.label, 'Today');
  assert.equal(today.date, 'Thu 23 Jul');
  assert.equal(today.high, '18°C');
  assert.equal(today.low, '11°C');
  assert.equal(today.isToday, true);
  // The current temperature appears on today only.
  assert.equal(today.current, '13.4°C');

  assert.equal(next.relativeDay, 'next');
  assert.equal(next.label, 'Tomorrow');
  assert.equal(next.date, 'Fri 24 Jul');
  assert.equal(next.isToday, false);
  assert.equal(next.current, undefined);
});

test('toForecastView omits the country separator when there is no country', () => {
  const view = toForecastView({
    ...KYIV_FORECAST,
    location: { ...KYIV_FORECAST.location, country: '' },
  });
  assert.equal(view.place, 'Kyiv');
});

// --- messageForError ---

test('messageForError maps each WeatherError code to a friendly message', () => {
  const notFound = messageForError(new WeatherError('CITY_NOT_FOUND', 'x'));
  const http = messageForError(new WeatherError('HTTP_ERROR', 'x'));
  const network = messageForError(new WeatherError('NETWORK_ERROR', 'x'));
  assert.match(notFound, /find that city/i);
  assert.match(http, /try again/i);
  assert.match(network, /connection/i);
});

test('messageForError falls back to a generic message for a plain Error', () => {
  const message = messageForError(new Error('boom'));
  assert.match(message, /something went wrong/i);
});

test('messageForError never leaks URLs or stack-trace fragments', () => {
  const errors: unknown[] = [
    new WeatherError('CITY_NOT_FOUND', 'No matching city for https://geocoding-api.open-meteo.com/v1/search'),
    new WeatherError('HTTP_ERROR', 'HTTP 500 from https://api.open-meteo.com/v1/forecast'),
    new WeatherError('NETWORK_ERROR', 'boom'),
    new Error('at Object.<anonymous> (/src/web/ui.ts:10:5)'),
  ];
  for (const error of errors) {
    const message = messageForError(error);
    assert.doesNotMatch(message, /open-meteo\.com/);
    assert.doesNotMatch(message, /https?:\/\//);
    assert.doesNotMatch(message, /\bat\b.*\.ts/);
  }
});

// --- performSearch (fake fetch, no network) ---

test('performSearch resolves to success with the forecast view', async () => {
  const { fetch } = fakeFetch({ geo: KYIV_GEO, forecast: KYIV_DAILY });
  const state = await performSearch('Kyiv', { fetch });
  assert.equal(state.status, 'success');
  if (state.status === 'success') {
    assert.equal(state.view.place, 'Kyiv, Ukraine');
    assert.equal(state.view.days.length, 3);
    assert.deepEqual(
      state.view.days.map((day) => day.label),
      ['Yesterday', 'Today', 'Tomorrow'],
    );
    const today = state.view.days[1];
    assert.equal(today.isToday, true);
    assert.equal(today.current, '13.4°C');
    assert.equal(today.high, '18°C');
    assert.equal(today.low, '11°C');
  }
});

test('performSearch resolves to error with the not-found message on empty results', async () => {
  const { fetch } = fakeFetch({ geo: { results: [] }, forecast: KYIV_DAILY });
  const state = await performSearch('Nowhereville', { fetch });
  assert.equal(state.status, 'error');
  if (state.status === 'error') {
    assert.match(state.message, /find that city/i);
    assert.doesNotMatch(state.message, /open-meteo\.com/);
  }
});

test('performSearch resolves to error on a non-OK response', async () => {
  const { fetch } = fakeFetch({ geo: KYIV_GEO, forecastOk: false });
  const state = await performSearch('Kyiv', { fetch });
  assert.equal(state.status, 'error');
  if (state.status === 'error') assert.match(state.message, /try again/i);
});

test('performSearch resolves to error when fetch rejects', async () => {
  const deps: WeatherDeps = {
    fetch: (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch,
  };
  const state = await performSearch('Kyiv', deps);
  assert.equal(state.status, 'error');
  if (state.status === 'error') assert.match(state.message, /connection/i);
});

test('performSearch rejects blank input without making a request', async () => {
  const state = await performSearch('   ', throwingFetch());
  assert.equal(state.status, 'error');
  if (state.status === 'error') assert.match(state.message, /city/i);
});

// --- performSearch default-client path: browser-faithful receiver check ---

// The UI's default path (no injected deps) must reach the weather service in a
// browser, where the native `fetch` throws `TypeError: Illegal invocation` when
// called with a non-global receiver. Install a fake *global* `fetch` enforcing
// that rule (a `function`, not an arrow, so it observes `this`) and drive
// `performSearch('Kyiv')` with no deps — mirroring a real browser search. This
// guards the web layer against the connectivity error surfacing for an
// otherwise successful lookup.
test('performSearch (default client) reaches the service and renders the forecast', async (t) => {
  const realFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
  });

  globalThis.fetch = function (this: unknown, input: string | URL): Response {
    if (this !== undefined && this !== globalThis) {
      throw new TypeError(
        "Failed to execute 'fetch' on 'Window': Illegal invocation",
      );
    }
    const url = String(input);
    return jsonResponse(url.includes('geocoding-api') ? KYIV_GEO : KYIV_DAILY);
  } as unknown as typeof fetch;

  const state = await performSearch('Kyiv');
  assert.equal(state.status, 'success');
  if (state.status === 'success') {
    assert.equal(state.view.place, 'Kyiv, Ukraine');
    assert.equal(state.view.days.length, 3);
    assert.equal(state.view.days[1].label, 'Today');
    assert.equal(state.view.days[1].current, '13.4°C');
  }
});
