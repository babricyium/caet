import type { ChecksumAlgorithm } from './hash.ts';

/** Structured metadata extracted from a report filename. */
export interface ReportNameParts {
  /** Four-digit year prefix, e.g. "2026". */
  year: string;
  /** 栏目 segment between the year and the fullwidth colon. */
  column: string;
  /** 主题 segment before the final hyphen. */
  topic: string;
  /** 来源 segment after the final hyphen. */
  source: string;
  /** Exact source filename including the .md extension. */
  filename: string;
}

/** A single record in data/manifest.json. */
export interface ManifestEntry extends ReportNameParts {
  /** Original path relative to the project root, using POSIX separators. */
  originalPath: string;
  /** Archived path relative to the project root, using POSIX separators. */
  archivedPath: string;
  /** Lowercase hexadecimal digest of the normalized UTF-8 content. */
  checksum: string;
  /** Algorithm used to compute checksum. */
  algorithm: ChecksumAlgorithm;
  /** Byte length of the normalized UTF-8 content. */
  bytes: number;
  /** Optional title extracted from the first markdown line. */
  title?: string;
  /** Optional update timestamp found in the report body. */
  updatedAt?: string;
}
