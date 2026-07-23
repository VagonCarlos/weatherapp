import assert from 'node:assert/strict';
import { test } from 'node:test';
import { main } from './cli.ts';

interface Captured {
  code: number;
  out: string;
  err: string;
}

/** Run `main(argv)` while capturing stdout/stderr, then restore the streams. */
function capture(argv: string[]): Captured {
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
    const code = main(argv);
    return { code, out: out.join(''), err: err.join('') };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}

test('no args prints usage and returns 0', () => {
  const { code, out, err } = capture([]);
  assert.equal(code, 0);
  assert.match(out, /Usage/);
  assert.equal(err, '');
});

test('--version prints the package version and returns 0', () => {
  const { code, out } = capture(['--version']);
  assert.equal(code, 0);
  assert.match(out.trim(), /^\d+\.\d+\.\d+/);
});

test('unknown argument writes an error and returns non-zero', () => {
  const { code, err } = capture(['--definitely-not-a-flag']);
  assert.notEqual(code, 0);
  assert.match(err, /unknown argument/);
});
