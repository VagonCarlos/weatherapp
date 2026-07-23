#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  fetchCurrentWeather,
  formatCurrentWeather,
  WeatherError,
  type WeatherDeps,
} from './weather.ts';

const USAGE = `weatherapp — command-line weather

Usage:
  weatherapp <command> [options]

Commands:
  current <city>   Show current temperature and conditions for a city

Options:
  -h, --help     Show this help text and exit
  -v, --version  Print the version and exit
`;

/** Read the version from the package manifest at runtime. */
function readVersion(): string {
  const manifestUrl = new URL('../package.json', import.meta.url);
  const manifest = JSON.parse(readFileSync(manifestUrl, 'utf8')) as {
    version?: string;
  };
  return manifest.version ?? '0.0.0';
}

/** Map any thrown error to a friendly, leak-free message for stderr. */
function friendlyError(error: unknown): string {
  if (error instanceof WeatherError) {
    switch (error.code) {
      case 'CITY_NOT_FOUND':
        return error.message;
      case 'HTTP_ERROR':
        return 'the weather service returned an error. Please try again later.';
      case 'NETWORK_ERROR':
        return 'could not reach the weather service. Check your connection and try again.';
    }
  }
  return 'an unexpected error occurred while fetching the weather.';
}

/** Handle the `current <city>` subcommand. */
async function runCurrent(
  argv: string[],
  deps?: WeatherDeps,
): Promise<number> {
  const city = argv[1];
  if (city === undefined || city === '') {
    process.stderr.write(`weatherapp: missing city argument\n`);
    process.stderr.write(`Usage: weatherapp current <city>\n`);
    return 1;
  }

  try {
    const weather = await fetchCurrentWeather(city, deps);
    process.stdout.write(`${formatCurrentWeather(weather)}\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`weatherapp: ${friendlyError(error)}\n`);
    return 1;
  }
}

/**
 * Entry function for the CLI. Writes to stdout/stderr and resolves to a
 * process exit code so it can be unit tested in-process without spawning a
 * child. Accepts optional injected dependencies (an HTTP client) so
 * network-backed commands can be tested offline; when omitted, the runtime
 * global `fetch` is used.
 */
export async function main(
  argv: string[],
  deps?: WeatherDeps,
): Promise<number> {
  const first = argv[0];

  if (first === undefined) {
    process.stdout.write(USAGE);
    return 0;
  }

  if (first === '--help' || first === '-h') {
    process.stdout.write(USAGE);
    return 0;
  }

  if (first === '--version' || first === '-v') {
    process.stdout.write(`${readVersion()}\n`);
    return 0;
  }

  if (first === 'current') {
    return runCurrent(argv, deps);
  }

  process.stderr.write(`weatherapp: unknown argument '${first}'\n`);
  process.stderr.write(`Run 'weatherapp --help' for usage.\n`);
  return 1;
}

// Only take over the process when executed directly (e.g. `node dist/cli.js`),
// never when imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
