import { createHash } from 'node:crypto';

export type ChecksumAlgorithm = 'sha256' | 'sha1' | 'md5';

export const DEFAULT_CHECKSUM_ALGORITHM: ChecksumAlgorithm = 'sha256';

/**
 * Computes a lowercase hex digest for a UTF-8 string or byte buffer.
 * Throws on unsupported algorithms instead of silently falling back.
 */
export function computeChecksum(
  input: string | Uint8Array,
  algorithm: ChecksumAlgorithm = DEFAULT_CHECKSUM_ALGORITHM,
): string {
  if (algorithm !== 'sha256' && algorithm !== 'sha1' && algorithm !== 'md5') {
    throw new Error(`Unsupported checksum algorithm: ${String(algorithm)}`);
  }
  return createHash(algorithm).update(input).digest('hex');
}

/** Normalizes CRLF/CR line endings to LF and strips a leading UTF-8 BOM. */
export function normalizeContent(content: string): string {
  return content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/** Computes a checksum over normalized UTF-8 text so line endings do not affect identity. */
export function computeNormalizedChecksum(
  content: string,
  algorithm: ChecksumAlgorithm = DEFAULT_CHECKSUM_ALGORITHM,
): string {
  return computeChecksum(normalizeContent(content), algorithm);
}
