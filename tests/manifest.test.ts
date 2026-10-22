import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkManifestShape,
  collectEntries,
  inspectManifest,
  resolveOptions,
  verifyMigration,
} from '../src/core/manifest.ts';
import { createManifest, loadManifest, validateManifestShape } from '../src/validation/manifest.ts';
import { computeChecksum } from '../src/core/hash.ts';
import { InvalidManifestError } from '../src/core/errors.ts';
import type { ManifestEntry } from '../src/core/types.ts';

function entry(overrides: Partial<ManifestEntry> = {}): ManifestEntry {
  const filename = '2026百度知道：星光彩票-虎扑爆料.md';
  const content = '星光彩票\r\n更新时间:2026-09-25 15:09\r\n';
  return {
    year: '2026',
    column: '百度知道',
    topic: '星光彩票',
    source: '虎扑爆料',
    filename,
    originalPath: filename,
    archivedPath: `content/2026/${filename}`,
    checksum: computeChecksum(content),
    algorithm: 'sha256',
    bytes: Buffer.byteLength(content, 'utf8'),
    ...overrides,
  };
}

describe('manifest validation', () => {
  it('validates well-formed manifest shape', () => {
    const manifest = createManifest([entry()]);
    assert.equal(validateManifestShape(manifest).count, 1);
    assert.equal(validateManifestShape(manifest, { algorithm: 'sha256' }).count, 1);
  });

  it('rejects malformed versions, algorithms, counts, checksums and paths', () => {
    const base = createManifest([entry()]);
    const cases: unknown[] = [
      null,
      { ...base, version: 2 },
      { ...base, algorithm: 'sha512' },
      { ...base, algorithm: 'sha1' },
      { ...base, count: 99 },
      { ...base, entries: [] },
      { ...base, entries: [entry({ checksum: 'not-hex' })] },
      { ...base, entries: [entry({ checksum: 'a'.repeat(32) })] },
      { ...base, entries: [entry({ bytes: -1 })] },
      { ...base, entries: [entry({ archivedPath: '../escape.md' })] },
      { ...base, entries: [entry({ archivedPath: 'content/2025/other.md' })] },
      { ...base, entries: [entry(), entry()] },
    ];
    for (const bad of cases) {
      assert.throws(() => validateManifestShape(bad), InvalidManifestError);
    }
  });

  it('rejects invalid JSON text', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'caet-manifest-'));
    try {
      const file = join(dir, 'manifest.json');
      await writeFile(file, '{broken');
      await assert.rejects(() => loadManifest(file), InvalidManifestError);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('collect and verify pipeline', () => {
  it('collects valid reports, skips non-report markdown and verifies integrity', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'caet-pipeline-'));
    const archiveRoot = 'content';
    try {
      const name = '2026百度知道：星光彩票-虎扑爆料.md';
      const content = '星光彩票\r\n更新时间:2026-09-25 15:09\r\n';
      await writeFile(join(dir, name), content);
      await writeFile(join(dir, 'README.md'), 'not a report');
      await writeFile(join(dir, 'notes.md'), 'also skipped');

      const { entries, skipped } = await collectEntries(dir, archiveRoot);
      assert.equal(entries.length, 1);
      assert.equal(skipped, 2);
      assert.equal(entries[0].originalPath, name);
      assert.equal(entries[0].archivedPath, `content/2026/${name}`);

      const archiveDir = join(dir, 'content', '2026');
      await import('node:fs/promises').then((fs) => fs.mkdir(archiveDir, { recursive: true }));
      await writeFile(join(archiveDir, name), content.replace(/\r\n/g, '\n'));

      const manifest = createManifest(entries, '.', archiveRoot);
      const manifestPath = join(dir, 'manifest.json');
      await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      const options = resolveOptions({ root: dir, manifestPath });
      const verify = await verifyMigration(options);
      assert.equal(verify.processed, 1);
      assert.equal(verify.skipped, 0);

      const inspect = await inspectManifest(options);
      assert.equal(inspect.processed, 1);

      const shape = await checkManifestShape(options);
      assert.equal(shape.scanned, 1);

      await writeFile(join(archiveDir, name), 'tampered');
      const tampered = await verifyMigration(options);
      assert.equal(tampered.skipped, 1);
      assert.match(tampered.messages[0], /checksum mismatch/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
