import assert from 'node:assert/strict';
import { test } from 'node:test';
import { main } from './cli.ts';
import type { WeatherDeps } from './weather.ts';

interface Captured {
  code: number;
  out: string;
  err: string;
}

/** Run `main(argv)` while capturing stdout/stderr, then restore the streams. */
async function capture(argv: string[], deps?: WeatherDeps): Promise<Captured> {
  const out: string[] = [];
  const err: string[] = [];
  const originalOut = process.stdout.write.bind(process.stdout);
  const originalErr = process.stderr.write.bind(process.stderr);

  process.stdout.write = ((chunk: string | Uint8Array): boolean => {
    out.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString());
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array): boolean => {
    err.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString());
    return true;
  }) as typeof process.stderr.write;

  try {
    const code = await main(argv, deps);
    return { code, out: out.join(''), err: err.join('') };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}

/** Build a minimal Response-like object for a fake `fetch`. */
function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  } as unknown as Response;
}

/** A fake `fetch` routing geocoding vs forecast requests by URL. */
function fakeFetch(config: {
  geo?: unknown;
  forecast?: unknown;
  geoOk?: boolean;
  forecastOk?: boolean;
}): WeatherDeps {
  const fn = (async (input: string | URL): Promise<Response> => {
    const url = String(input);
    if (url.includes('geocoding-api')) {
      return jsonResponse(config.geo, config.geoOk ?? true);
    }
    return jsonResponse(config.forecast, config.forecastOk ?? true);
  }) as unknown as typeof fetch;
  return { fetch: fn };
}

const KYIV_GEO = {
  results: [
    { name: 'Kyiv', country: 'Ukraine', latitude: 50.45, longitude: 30.52 },
  ],
};
const KYIV_FORECAST = { current: { temperature_2m: 13.4, weather_code: 3 } };

test('no args prints usage and returns 0', async () => {
  const { code, out, err } = await capture([]);
  assert.equal(code, 0);
  assert.match(out, /Usage/);
  assert.equal(err, '');
});

test('--help lists the current command and returns 0', async () => {
  const { code, out } = await capture(['--help']);
  assert.equal(code, 0);
  assert.match(out, /current <city>/);
});

test('--version prints the package version and returns 0', async () => {
  const { code, out } = await capture(['--version']);
  assert.equal(code, 0);
  assert.match(out.trim(), /^\d+\.\d+\.\d+/);
});

test('unknown argument writes an error and returns non-zero', async () => {
  const { code, err } = await capture(['--definitely-not-a-flag']);
  assert.notEqual(code, 0);
  assert.match(err, /unknown argument/);
});

test('current <city> prints the formatted line and returns 0', async () => {
  const deps = fakeFetch({ geo: KYIV_GEO, forecast: KYIV_FORECAST });
  const { code, out, err } = await capture(['current', 'Kyiv'], deps);
  assert.equal(code, 0);
  assert.equal(out, 'Kyiv, Ukraine: 13.4°C, Overcast\n');
  assert.equal(err, '');
});

test('current with no city returns non-zero and an error hint', async () => {
  // A fake fetch that fails the test if a network request is attempted.
  const deps: WeatherDeps = {
    fetch: (async () => {
      throw new Error('should not fetch when the city is missing');
    }) as unknown as typeof fetch,
  };
  const { code, out, err } = await capture(['current'], deps);
  assert.notEqual(code, 0);
  assert.equal(out, '');
  assert.match(err, /missing city argument/);
  assert.match(err, /Usage/);
});

test('current with an unknown city returns non-zero and a friendly message', async () => {
  const deps = fakeFetch({ geo: { results: [] } });
  const { code, err } = await capture(['current', 'Nowhereville'], deps);
  assert.notEqual(code, 0);
  assert.match(err, /Nowhereville/);
  assert.doesNotMatch(err, /open-meteo\.com/); // no raw URL leak
});

test('current surfaces a friendly message on request failure', async () => {
  const deps = fakeFetch({ geo: KYIV_GEO, forecastOk: false });
  const { code, err } = await capture(['current', 'Kyiv'], deps);
  assert.notEqual(code, 0);
  assert.match(err, /weather service/);
  assert.doesNotMatch(err, /open-meteo\.com/);
  assert.doesNotMatch(err, /\bat\b.*\.ts/); // no stack trace
});
