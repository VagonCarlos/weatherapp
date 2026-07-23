#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const USAGE = `weatherapp — command-line weather (scaffold)

Usage:
  weatherapp [options]

Options:
  -h, --help     Show this help text and exit
  -v, --version  Print the version and exit

No weather commands are wired up yet; this is the scaffold entry point.
`;

/** Read the version from the package manifest at runtime. */
function readVersion(): string {
  const manifestUrl = new URL('../package.json', import.meta.url);
  const manifest = JSON.parse(readFileSync(manifestUrl, 'utf8')) as {
    version?: string;
  };
  return manifest.version ?? '0.0.0';
}

/**
 * Entry function for the CLI. Writes to stdout/stderr and returns a process
 * exit code so it can be unit tested in-process without spawning a child.
 */
export function main(argv: string[]): number {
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

  process.stderr.write(`weatherapp: unknown argument '${first}'\n`);
  process.stderr.write(`Run 'weatherapp --help' for usage.\n`);
  return 1;
}

// Only take over the process when executed directly (e.g. `node dist/cli.js`),
// never when imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
