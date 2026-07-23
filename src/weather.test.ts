import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildForecastUrl,
  buildGeocodingUrl,
  describeWeatherCode,
  fetchCurrentWeather,
  formatCurrentWeather,
  WeatherError,
  type CurrentWeather,
  type WeatherDeps,
} from './weather.ts';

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
 * else gets `forecast`. Either can be marked non-OK.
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

const KYIV_GEO = {
  results: [
    { name: 'Kyiv', country: 'Ukraine', latitude: 50.45, longitude: 30.52 },
  ],
};
const KYIV_FORECAST = { current: { temperature_2m: 13.4, weather_code: 3 } };

// --- Pure helpers: URL builders ---

test('buildGeocodingUrl targets the geocoding endpoint with expected params', () => {
  const url = buildGeocodingUrl('Kyiv');
  assert.match(url, /^https:\/\/geocoding-api\.open-meteo\.com\/v1\/search\?/);
  assert.match(url, /name=Kyiv/);
  assert.match(url, /count=1/);
  assert.match(url, /language=en/);
  assert.match(url, /format=json/);
});

test('buildGeocodingUrl URL-encodes the city name', () => {
  const url = buildGeocodingUrl('São Paulo');
  assert.ok(!url.includes(' '), 'URL must not contain a raw space');
  assert.match(url, /S%C3%A3o/); // "ã" percent-encoded
});

test('buildForecastUrl targets the forecast endpoint with current fields', () => {
  const url = buildForecastUrl(50.45, 30.52);
  assert.match(url, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
  assert.match(url, /latitude=50\.45/);
  assert.match(url, /longitude=30\.52/);
  assert.match(url, /temperature_2m/);
  assert.match(url, /weather_code/);
});

// --- Pure helpers: code interpretation ---

test('describeWeatherCode maps known codes', () => {
  assert.equal(describeWeatherCode(0), 'Clear sky');
  assert.equal(describeWeatherCode(3), 'Overcast');
  assert.equal(describeWeatherCode(61), 'Slight rain');
  assert.equal(describeWeatherCode(95), 'Thunderstorm');
});

test('describeWeatherCode falls back for unknown codes without throwing', () => {
  assert.equal(describeWeatherCode(1234), 'Unknown (code 1234)');
});

// --- Pure helpers: formatting ---

test('formatCurrentWeather renders a concise line', () => {
  const weather: CurrentWeather = {
    location: {
      name: 'Kyiv',
      country: 'Ukraine',
      latitude: 50.45,
      longitude: 30.52,
    },
    temperatureC: 13.4,
    weatherCode: 3,
    description: 'Overcast',
  };
  assert.equal(formatCurrentWeather(weather), 'Kyiv, Ukraine: 13.4°C, Overcast');
});

// --- Fetch flow (fake fetch, no network) ---

test('fetchCurrentWeather returns temperature and description', async () => {
  const deps = fakeFetch({ geo: KYIV_GEO, forecast: KYIV_FORECAST });
  const result = await fetchCurrentWeather('Kyiv', deps);
  assert.equal(result.temperatureC, 13.4);
  assert.equal(result.weatherCode, 3);
  assert.equal(result.description, 'Overcast');
  assert.equal(result.location.name, 'Kyiv');
  assert.equal(result.location.country, 'Ukraine');
});

test('fetchCurrentWeather throws CITY_NOT_FOUND on empty results', async () => {
  const deps = fakeFetch({ geo: { results: [] }, forecast: KYIV_FORECAST });
  await assert.rejects(
    fetchCurrentWeather('Nowhereville', deps),
    (error: unknown) =>
      error instanceof WeatherError && error.code === 'CITY_NOT_FOUND',
  );
});

test('fetchCurrentWeather throws HTTP_ERROR on a non-OK response', async () => {
  const deps = fakeFetch({ geo: KYIV_GEO, geoOk: false });
  await assert.rejects(
    fetchCurrentWeather('Kyiv', deps),
    (error: unknown) =>
      error instanceof WeatherError && error.code === 'HTTP_ERROR',
  );
});

test('fetchCurrentWeather surfaces NETWORK_ERROR when fetch rejects', async () => {
  const deps: WeatherDeps = {
    fetch: (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch,
  };
  await assert.rejects(
    fetchCurrentWeather('Kyiv', deps),
    (error: unknown) =>
      error instanceof WeatherError && error.code === 'NETWORK_ERROR',
  );
});

// --- Default-client path: browser-faithful receiver check ---

// A real browser's native `fetch` is a WebIDL operation on the global object and
// throws `TypeError: Illegal invocation` when invoked with a receiver that is
// not the global. This test installs a fake *global* `fetch` that enforces the
// same rule (as a `function`, not an arrow, so it can observe `this`) and drives
// the DEFAULT client path (no injected deps). It reproduces the browser bug in
// Node — it fails when the default deps call `fetch` as a method (`this = deps`)
// and passes once the default client invokes `fetch` with a valid receiver.
test('fetchCurrentWeather (default client) invokes global fetch with a valid receiver', async (t) => {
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

  // Default-client path: no injected deps, so the module's own default `fetch`
  // wiring is exercised — the same path the browser takes.
  const result = await fetchCurrentWeather('Kyiv');
  assert.equal(result.temperatureC, 13.4);
  assert.equal(result.weatherCode, 3);
  assert.equal(result.description, 'Overcast');
  assert.equal(result.location.name, 'Kyiv');
  assert.equal(result.location.country, 'Ukraine');
});
