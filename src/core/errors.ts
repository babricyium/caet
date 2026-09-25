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

