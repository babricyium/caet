import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  assertSafeRelativePath,
  joinSafePosix,
  listMarkdownFiles,
  readTextFile,
  safeRelativeTo,
  toPosixPath,
  writeJsonFile,
  writeTextFile,
} from '../src/core/fs.ts';
import { FileNotFoundError, UnsafePathError } from '../src/core/errors.ts';

describe('filesystem helpers', () => {
  it('accepts safe relative paths and rejects traversal/absolute/reserved', () => {
    assert.doesNotThrow(() => assertSafeRelativePath('content/2026/report.md'));
    assert.equal(joinSafePosix('content', '2026', 'a.md'), 'content/2026/a.md');
    assert.equal(safeRelativeTo('/tmp/root', '/tmp/root/content/a.md'), 'content/a.md');
    assert.equal(toPosixPath('content\\2026\\a.md'), 'content/2026/a.md');
    for (const bad of [
      '',
      '../escape.md',
      'content/../escape.md',
      '/absolute.md',
      'C:\\windows\\file.md',
      'a\0b.md',
      'bad:name.md',
      'a//b.md',
    ]) {
      assert.throws(() => assertSafeRelativePath(bad), UnsafePathError, bad);
    }
  });

  it('reads/writes files and lists markdown deterministically', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'caet-fs-'));
    try {
      await writeTextFile(join(dir, 'b.md'), 'beta');
      await writeTextFile(join(dir, 'a.md'), 'alpha');
      await writeFile(join(dir, 'c.txt'), 'ignored');
      assert.deepEqual(await listMarkdownFiles(dir), ['a.md', 'b.md']);
      assert.equal(await readTextFile(join(dir, 'a.md')), 'alpha');
      await writeJsonFile(join(dir, 'nested', 'data.json'), { ok: true });
      assert.equal(await readTextFile(join(dir, 'nested', 'data.json')), '{\n  "ok": true\n}\n');
      await assert.rejects(() => readTextFile(join(dir, 'missing.md')), FileNotFoundError);
      await assert.rejects(() => readTextFile(join(dir, 'c.txt'), 2), UnsafePathError);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
