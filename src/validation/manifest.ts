import { computeChecksum, DEFAULT_CHECKSUM_ALGORITHM } from '../core/hash.ts';
import type { ChecksumAlgorithm } from '../core/hash.ts';
import {
  ChecksumMismatchError,
  FileNotFoundError,
  InvalidManifestError,
  UnsafePathError,
} from '../core/errors.ts';
import { assertSafeRelativePath, readTextFile, toPosixPath } from '../core/fs.ts';
import type { Manifest, ManifestEntry } from '../core/types.ts';

export interface ManifestValidationOptions {
  algorithm?: ChecksumAlgorithm;
  /** Verify archived files match the recorded checksum. Defaults to true. */
  verifyFiles?: boolean;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertString(
  record: Record<string, unknown>,
  key: string,
  path: string,
): string {
  const value = record[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new InvalidManifestError(`${path}.${key} must be a non-empty string`);
  }
  return value;
}

/** Checks manifest structure, paths, checksums and optional on-disk integrity. */
export function validateManifestShape(
  data: unknown,
  options: ManifestValidationOptions = {},
): Manifest {
  if (!isObject(data)) {
    throw new InvalidManifestError('root value must be an object');
  }
  if (data.version !== 1) {
    throw new InvalidManifestError(`unsupported version: ${String(data.version)}`);
  }
  const algorithm = data.algorithm;
  if (algorithm !== 'sha256' && algorithm !== 'sha1' && algorithm !== 'md5') {
    throw new InvalidManifestError(`unsupported algorithm: ${String(algorithm)}`);
  }
  if (options.algorithm && algorithm !== options.algorithm) {
    throw new InvalidManifestError(
      `algorithm ${algorithm} does not match required ${options.algorithm}`,
    );
  }
  const root = assertString(data, 'root', 'manifest');
  const archiveRoot = assertString(data, 'archiveRoot', 'manifest');
  assertSafeRelativePath(root);
  assertSafeRelativePath(archiveRoot);

  if (!Array.isArray(data.entries)) {
    throw new InvalidManifestError('entries must be an array');
  }
  if (typeof data.count !== 'number' || data.count !== data.entries.length) {
    throw new InvalidManifestError('count must equal entries.length');
  }

  const seenOriginals = new Set<string>();
  const seenArchived = new Set<string>();
  const entries: ManifestEntry[] = [];

  data.entries.forEach((raw, index) => {
    const path = `entries[${index}]`;
    if (!isObject(raw)) {
      throw new InvalidManifestError(`${path} must be an object`);
    }
    const entry: ManifestEntry = {
      year: assertString(raw, 'year', path),
      column: assertString(raw, 'column', path),
      topic: assertString(raw, 'topic', path),
      source: assertString(raw, 'source', path),
      filename: assertString(raw, 'filename', path),
      originalPath: toPosixPath(assertString(raw, 'originalPath', path)),
      archivedPath: toPosixPath(assertString(raw, 'archivedPath', path)),
      checksum: assertString(raw, 'checksum', path),
      algorithm: assertString(raw, 'algorithm', path) as ChecksumAlgorithm,
      bytes: typeof raw.bytes === 'number' ? raw.bytes : -1,
    };
    if (!/^\d{4}$/.test(entry.year)) {
      throw new InvalidManifestError(`${path}.year must be a four-digit year`);
    }
    if (!['sha256', 'sha1', 'md5'].includes(entry.algorithm)) {
      throw new InvalidManifestError(`${path}.algorithm is unsupported`);
    }
    if (!/^[0-9a-f]{32,64}$/.test(entry.checksum)) {
      throw new InvalidManifestError(`${path}.checksum must be a lowercase hex digest`);
    }
    const expectedChecksumLength = entry.algorithm === 'sha256' ? 64 : 32;
    if (entry.checksum.length !== expectedChecksumLength) {
      throw new InvalidManifestError(
        `${path}.checksum length does not match ${entry.algorithm}`,
      );
    }
    if (!Number.isInteger(entry.bytes) || entry.bytes < 0) {
      throw new InvalidManifestError(`${path}.bytes must be a non-negative integer`);
    }
    if (entry.title !== undefined && typeof entry.title !== 'string') {
      throw new InvalidManifestError(`${path}.title must be a string`);
    }
    if (entry.updatedAt !== undefined && typeof entry.updatedAt !== 'string') {
      throw new InvalidManifestError(`${path}.updatedAt must be a string`);
    }
    try {
      assertSafeRelativePath(entry.originalPath);
      assertSafeRelativePath(entry.archivedPath);
    } catch (error) {
      throw new InvalidManifestError(`${path} contains an unsafe path: ${String(error)}`);
    }
    const expectedArchived = `${archiveRoot}/${entry.year}/${entry.filename}`;
    if (entry.archivedPath !== expectedArchived) {
      throw new InvalidManifestError(
        `${path}.archivedPath must be "${expectedArchived}"`,
      );
    }
    if (seenOriginals.has(entry.originalPath)) {
      throw new InvalidManifestError(`duplicate originalPath "${entry.originalPath}"`);
    }
    if (seenArchived.has(entry.archivedPath)) {
      throw new InvalidManifestError(`duplicate archivedPath "${entry.archivedPath}"`);
    }
    seenOriginals.add(entry.originalPath);
    seenArchived.add(entry.archivedPath);
    entries.push(entry);
  });

  return {
    version: 1,
    algorithm,
    root,
    archiveRoot,
    count: entries.length,
    entries,
  };
}

/** Loads and validates data/manifest.json, optionally verifying archived files. */
export async function loadManifest(
  manifestPath: string,
  options: ManifestValidationOptions = {},
): Promise<Manifest> {
  const raw = await readTextFile(manifestPath);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new InvalidManifestError(`malformed JSON: ${(error as Error).message}`);
  }
  const manifest = validateManifestShape(parsed, options);
  if (options.verifyFiles !== false) {
    await verifyManifestFiles(manifest);
  }
  return manifest;
}

/** Verifies that every archived file exists and matches its recorded checksum and size. */
export async function verifyManifestFiles(manifest: Manifest): Promise<number> {
  for (const entry of manifest.entries) {
    const content = await readTextFile(entry.archivedPath);
    const actual = computeChecksum(content, entry.algorithm);
    if (actual !== entry.checksum) {
      throw new ChecksumMismatchError(entry.archivedPath, entry.checksum, actual);
    }
    if (Buffer.byteLength(content, 'utf8') !== entry.bytes) {
      throw new InvalidManifestError(
        `size mismatch for "${entry.archivedPath}": expected ${entry.bytes} bytes`,
      );
    }
  }
  return manifest.entries.length;
}

/** Creates a manifest object for a set of entries. */
export function createManifest(
  entries: ManifestEntry[],
  root = '.',
  archiveRoot = 'content',
  algorithm: ChecksumAlgorithm = DEFAULT_CHECKSUM_ALGORITHM,
): Manifest {
  if (root !== '.' && /[<>:"|?*]/.test(root)) {
    throw new UnsafePathError(root, 'invalid root');
  }
  return {
    version: 1,
    algorithm,
    root,
    archiveRoot,
    count: entries.length,
    entries,
  };
}
