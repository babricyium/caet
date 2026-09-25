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
