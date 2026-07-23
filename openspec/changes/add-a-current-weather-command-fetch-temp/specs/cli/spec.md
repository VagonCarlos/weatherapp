# Delta for CLI

## ADDED Requirements

### Requirement: Current Weather Command
The CLI SHALL provide a `current <city>` subcommand that fetches the current
temperature and conditions for the named city and prints a concise,
human-readable line to stdout, exiting 0 on success. It MUST report a clear
error and a non-zero exit code when the city is missing or the lookup fails.

#### Scenario: Current weather for a valid city
- GIVEN the weather lookup succeeds for a city
- WHEN the CLI is run as `current <city>`
- THEN it prints a single line with the location, temperature in °C, and conditions to stdout
- AND it exits with code 0

#### Scenario: Missing city argument
- GIVEN the CLI
- WHEN it is run as `current` with no city argument
- THEN it writes an error message and usage hint to stderr
- AND it exits with a non-zero code
- AND it does not attempt a network request

#### Scenario: City not found
- GIVEN the geocoding lookup returns no match for the given city
- WHEN the CLI is run as `current <city>`
- THEN it writes a friendly "city not found" message to stderr
- AND it exits with a non-zero code

#### Scenario: Lookup failure
- GIVEN the weather lookup fails due to an HTTP or network error
- WHEN the CLI is run as `current <city>`
- THEN it writes a friendly error message to stderr without a stack trace or raw URL
- AND it exits with a non-zero code

## MODIFIED Requirements

### Requirement: Testable Entry Function
The CLI SHALL expose its behavior through an exported `main(argv, deps?)`
function that returns a `Promise<number>` resolving to an exit code and writes
to stdout/stderr, so it can be unit tested in-process without spawning a child
process. It SHALL accept optional injected dependencies (an HTTP client) so
network-backed commands can be tested offline; when omitted, the runtime
global `fetch` is used.

#### Scenario: main() is callable in a test
- GIVEN a test importing `main` from the CLI module
- WHEN it awaits `main([])`
- THEN the call resolves to exit code 0
- AND usage text is produced without terminating the test process

#### Scenario: Injected client is used for network commands
- GIVEN a test importing `main` and a fake HTTP client
- WHEN it awaits `main(['current', '<city>'], { fetch: fakeFetch })`
- THEN the command uses the injected client instead of the global `fetch`
- AND no real network request is made

### Requirement: Help and Version Flags
The CLI SHALL respond to `--help`/`-h` by printing usage text and to
`--version`/`-v` by printing the version from `package.json`, each exiting
with code 0. The usage text MUST document the available commands, including
the `current` command.

#### Scenario: Help flag lists commands
- GIVEN the CLI
- WHEN it is run with `--help`
- THEN it prints usage text to stdout that documents the `current` command
- AND it exits with code 0

#### Scenario: Version flag
- GIVEN the CLI
- WHEN it is run with `--version`
- THEN it prints the `package.json` version to stdout
- AND it exits with code 0
