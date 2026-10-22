import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, usageText } from '../src/cli/args.ts';
import { main } from '../src/cli/index.ts';
import { InvalidArgumentError } from '../src/core/errors.ts';

describe('CLI argument parsing', () => {
  it('parses commands and flags with defaults', () => {
    const parsed = parseArgs(['plan', '--root', 'reports', '--dry-run']);
    assert.equal(parsed.command, 'plan');
    assert.equal(parsed.options.root, 'reports');
    assert.equal(parsed.options.archiveRoot, 'content');
    assert.equal(parsed.options.manifestPath, 'data/manifest.json');
    assert.equal(parsed.options.algorithm, 'sha256');
    assert.equal(parsed.options.dryRun, true);
  });

  it('rejects unknown commands, options and missing values', () => {
    assert.throws(() => parseArgs([]), InvalidArgumentError);
    assert.throws(() => parseArgs(['unknown']), InvalidArgumentError);
    assert.throws(() => parseArgs(['plan', '--bogus']), InvalidArgumentError);
    assert.throws(() => parseArgs(['plan', '--root']), InvalidArgumentError);
    assert.throws(() => parseArgs(['plan', '--algorithm', 'sha512']), InvalidArgumentError);
  });

  it('prints usage text', () => {
    assert.match(usageText(), /Usage: node src\/cli\/index\.ts/);
  });

  it('returns exit code 2 for bad arguments', async () => {
    const code = await main(['unknown-command']);
    assert.equal(code, 2);
  });
});
