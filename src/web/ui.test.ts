import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatCurrentWeather,
  WeatherError,
  type CurrentWeather,
  type WeatherDeps,
} from '../weather.ts';
import {
  messageForError,
  performSearch,
  toCardView,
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
const KYIV_FORECAST = { current: { temperature_2m: 13.4, weather_code: 3 } };

const KYIV_WEATHER: CurrentWeather = {
  location: { name: 'Kyiv', country: 'Ukraine', latitude: 50.45, longitude: 30.52 },
  temperatureC: 13.4,
  weatherCode: 3,
  description: 'Overcast',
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

// --- toCardView ---

test('toCardView builds display-ready fields and reuses the shared formatter', () => {
  const view = toCardView(KYIV_WEATHER);
  assert.equal(view.place, 'Kyiv, Ukraine');
  assert.equal(view.temperature, '13.4°C');
  assert.equal(view.description, 'Overcast');
  assert.equal(view.summary, formatCurrentWeather(KYIV_WEATHER));
});

test('toCardView omits the country separator when there is no country', () => {
  const view = toCardView({ ...KYIV_WEATHER, location: { ...KYIV_WEATHER.location, country: '' } });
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

test('performSearch resolves to success with the expected view', async () => {
  const { fetch } = fakeFetch({ geo: KYIV_GEO, forecast: KYIV_FORECAST });
  const state = await performSearch('Kyiv', { fetch });
  assert.equal(state.status, 'success');
  if (state.status === 'success') {
    assert.deepEqual(state.view, {
      place: 'Kyiv, Ukraine',
      temperature: '13.4°C',
      description: 'Overcast',
      summary: 'Kyiv, Ukraine: 13.4°C, Overcast',
    });
  }
});

test('performSearch resolves to error with the not-found message on empty results', async () => {
  const { fetch } = fakeFetch({ geo: { results: [] }, forecast: KYIV_FORECAST });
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
test('performSearch (default client) reaches the service and renders a card', async (t) => {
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
    return jsonResponse(url.includes('geocoding-api') ? KYIV_GEO : KYIV_FORECAST);
  } as unknown as typeof fetch;

  const state = await performSearch('Kyiv');
  assert.equal(state.status, 'success');
  if (state.status === 'success') {
    assert.deepEqual(state.view, {
      place: 'Kyiv, Ukraine',
      temperature: '13.4°C',
      description: 'Overcast',
      summary: 'Kyiv, Ukraine: 13.4°C, Overcast',
    });
  }
});
