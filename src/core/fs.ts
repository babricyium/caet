import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, posix, relative, resolve, sep } from 'node:path';
import { FileNotFoundError, UnsafePathError } from './errors.ts';

/** Maximum individual report size accepted by the pipeline (32 MiB). */
export const MAX_REPORT_BYTES = 32 * 1024 * 1024;

/** Converts platform-specific separators to POSIX separators. */
export function toPosixPath(path: string): string {
  return path.split(sep).join('/').replace(/\\/g, '/');
}

/**
 * Rejects absolute paths, drive letters, parent traversal, control characters
 * and Windows-reserved characters before any filesystem access.
 */
export function assertSafeRelativePath(relativePath: string): void {
  if (typeof relativePath !== 'string' || relativePath.length === 0) {
    throw new UnsafePathError(String(relativePath), 'path must be a non-empty string');
  }
  if (isAbsolute(relativePath) || /^[a-zA-Z]:/.test(relativePath) || relativePath.startsWith('/')) {
    throw new UnsafePathError(relativePath, 'absolute paths are not allowed');
  }
  if (/[\u0000-\u001F\u007F]/.test(relativePath)) {
    throw new UnsafePathError(relativePath, 'control characters are not allowed');
  }
  if (/[<>:"|?*]/.test(relativePath)) {
    throw new UnsafePathError(relativePath, 'reserved characters are not allowed');
  }
  const segments = toPosixPath(relativePath).split('/');
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw new UnsafePathError(relativePath, 'empty or traversal segments are not allowed');
  }
}

/** Ensures that a directory exists, creating parent directories as needed. */
export async function ensureDir(directory: string): Promise<void> {
  await mkdir(directory, { recursive: true });
}

/** Reads a UTF-8 file, guarding against oversized inputs. */
export async function readTextFile(filePath: string, maxBytes = MAX_REPORT_BYTES): Promise<string> {
  const info = await stat(filePath).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') throw new FileNotFoundError(filePath);
    throw error;
  });
  if (!info.isFile()) {
    throw new FileNotFoundError(filePath);
  }
  if (info.size > maxBytes) {
    throw new UnsafePathError(filePath, `file exceeds ${maxBytes} bytes`);
  }
  return readFile(filePath, 'utf8');
}
