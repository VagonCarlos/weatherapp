# Delta for CLI

## ADDED Requirements

### Requirement: Executable CLI Entry Point
The application SHALL provide an executable CLI entry point registered under
`package.json` `bin`, so that after a build the app can be invoked as a
command. The entry point MUST begin with a `#!/usr/bin/env node` shebang.

#### Scenario: CLI is invokable after build
- GIVEN the built project
- WHEN the CLI entry point (`dist/cli.js`) is executed with no arguments
- THEN it prints usage/help text to stdout
- AND it exits with code 0

### Requirement: Help and Version Flags
The CLI SHALL respond to `--help`/`-h` by printing usage text and to
`--version`/`-v` by printing the version from `package.json`, each exiting
with code 0.

#### Scenario: Help flag
- GIVEN the CLI
- WHEN it is run with `--help`
- THEN it prints usage text to stdout
- AND it exits with code 0

#### Scenario: Version flag
- GIVEN the CLI
- WHEN it is run with `--version`
- THEN it prints the `package.json` version to stdout
- AND it exits with code 0

### Requirement: Unknown Input Handling
The CLI MUST reject unrecognized arguments with an error message and a
non-zero exit code, rather than failing silently or exiting 0.

#### Scenario: Unknown argument
- GIVEN the CLI
- WHEN it is run with an unrecognized argument
- THEN it writes an error message and usage hint to stderr
- AND it exits with a non-zero code

### Requirement: Testable Entry Function
The CLI SHALL expose its behavior through an exported `main(argv)` function
that returns an exit code and writes to stdout/stderr, so it can be unit
tested in-process without spawning a child process.

#### Scenario: main() is callable in a test
- GIVEN a test importing `main` from the CLI module
- WHEN it calls `main([])`
- THEN the call returns exit code 0
- AND usage text is produced without terminating the test process
