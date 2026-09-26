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

/** Writes a UTF-8 file atomically via a sibling temporary file. */
export async function writeTextFile(filePath: string, content: string): Promise<void> {
  await ensureDir(dirname(filePath));
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmpPath, content, 'utf8');
  try {
    await rename(tmpPath, filePath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EPERM' || code === 'EEXIST' || code === 'EACCES') {
      await unlink(filePath).catch(() => undefined);
      await rename(tmpPath, filePath);
    } else {
      await unlink(tmpPath).catch(() => undefined);
      throw error;
    }
  }
}

/** Writes a pretty-printed JSON document with a trailing newline. */
export async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  await writeTextFile(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

/**
 * Lists Markdown filenames directly inside a directory in deterministic
 * code-point order, throwing when the directory is missing.
 */
export async function listMarkdownFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
        throw new FileNotFoundError(directory);
      }
      throw error;
    },
  );
  return entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => entry.name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Moves a file, falling back to copy+unlink across filesystems. */
export async function moveFile(from: string, to: string, overwrite = false): Promise<void> {
  if (!overwrite) {
    const exists = await stat(to)
      .then(() => true)
      .catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return false;
        throw error;
      });
    if (exists) {
      throw new Error(`Destination already exists: ${to}`);
    }
  }
  await ensureDir(dirname(to));
  try {
    await rename(from, to);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'EXDEV' && code !== 'EPERM') throw error;
    const content = await readFile(from);
    await writeFile(to, content);
    await unlink(from);
  }
}

/** Returns a POSIX relative path from `base` to `target`, rejecting escapes. */
export function safeRelativeTo(base: string, target: string): string {
  const rel = toPosixPath(relative(resolve(base), resolve(target)));
  assertSafeRelativePath(rel);
  return rel;
}

/** Joins POSIX path segments and validates the result. */
export function joinSafePosix(...segments: string[]): string {
  const joined = posix.join(...segments.map(toPosixPath));
  assertSafeRelativePath(joined);
  return joined;
}
