export type ErrorCode =
  | 'INVALID_ARGUMENT'
  | 'INVALID_FILENAME'
  | 'INVALID_MANIFEST'
  | 'CHECKSUM_MISMATCH'
  | 'FILE_NOT_FOUND'
  | 'PATH_UNSAFE'
  | 'COLLISION'
  | 'IO_ERROR';

/** Base error with a stable machine-readable code and CLI exit status. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly exitCode: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
    exitCode = 1,
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.exitCode = exitCode;
    this.details = details;
  }
}

export class InvalidArgumentError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('INVALID_ARGUMENT', message, details, 2);
  }
}

export class InvalidFilenameError extends AppError {
  constructor(filename: string, reason: string) {
    super('INVALID_FILENAME', `Invalid report filename "${filename}": ${reason}`, {
      filename,
      reason,
    });
  }
}

export class InvalidManifestError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('INVALID_MANIFEST', `Invalid manifest: ${message}`, details);
  }
}

export class ChecksumMismatchError extends AppError {
  constructor(path: string, expected: string, actual: string) {
    super(
      'CHECKSUM_MISMATCH',
      `Checksum mismatch for "${path}": expected ${expected}, got ${actual}`,
      { path, expected, actual },
    );
  }
}

export class FileNotFoundError extends AppError {
  constructor(path: string) {
    super('FILE_NOT_FOUND', `File not found: ${path}`, { path });
  }
}

export class UnsafePathError extends AppError {
  constructor(path: string, reason: string) {
    super('PATH_UNSAFE', `Unsafe path "${path}": ${reason}`, { path, reason });
  }
}

export class CollisionError extends AppError {
  constructor(path: string, reason: string) {
    super('COLLISION', `Path collision at "${path}": ${reason}`, { path, reason });
  }
}

/** Converts unknown thrown values into a printable message. */
export function formatError(error: unknown): string {
  if (error instanceof AppError) {
    const suffix = error.details ? ` ${JSON.stringify(error.details)}` : '';
    return `[${error.code}] ${error.message}${suffix}`;
  }
  if (error instanceof Error) {
    return `[UNEXPECTED] ${error.message}`;
  }
  return `[UNEXPECTED] ${String(error)}`;
}
