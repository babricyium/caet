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
