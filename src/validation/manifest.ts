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
