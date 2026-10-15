import { InvalidFilenameError } from '../core/errors.ts';
import type { ReportNameParts } from '../core/types.ts';

/** Filename pattern: <year><column>：<topic>-<source>.md */
const REPORT_PATTERN = /^(\d{4})([^：\r\n/\\]+)：(.+)\.md$/u;
const FORBIDDEN_CHARS = /[<>:"|?*\u0000-\u001F\u007F/\\]/u;

export interface FilenameParseOptions {
  /** Minimum accepted year (inclusive). Defaults to 2000. */
  minYear?: number;
  /** Maximum accepted year (inclusive). Defaults to 2100. */
  maxYear?: number;
  /** Maximum length of the filename stem. Defaults to 240. */
  maxLength?: number;
}

function validateSegment(
  value: string,
  label: string,
  filename: string,
  maxLength: number,
): void {
  if (value.length === 0) {
    throw new InvalidFilenameError(filename, `${label} is empty`);
  }
  if (value !== value.trim()) {
    throw new InvalidFilenameError(filename, `${label} has leading or trailing whitespace`);
  }
  if (FORBIDDEN_CHARS.test(value)) {
    throw new InvalidFilenameError(filename, `${label} contains forbidden characters`);
  }
  if (value.includes('..')) {
    throw new InvalidFilenameError(filename, `${label} contains traversal sequence`);
  }
  if (value.length > maxLength) {
    throw new InvalidFilenameError(filename, `${label} exceeds ${maxLength} characters`);
  }
}

/**
 * Parses a report filename of the form `2026<栏目>：<主题>-<来源>.md`.
 * The topic/source boundary is the last ASCII hyphen so topics containing
 * hyphens are preserved; sources are expected not to contain hyphens.
 * Throws InvalidFilenameError on malformed input.
 */
export function parseReportFilename(
  filename: string,
  options: FilenameParseOptions = {},
): ReportNameParts {
  if (typeof filename !== 'string' || filename.length === 0) {
    throw new InvalidFilenameError(String(filename), 'filename must be a non-empty string');
  }
  if (filename.includes('/') || filename.includes('\\')) {
    throw new InvalidFilenameError(filename, 'expected a bare filename, not a path');
  }

  const match = REPORT_PATTERN.exec(filename);
  if (!match) {
    throw new InvalidFilenameError(
      filename,
      'expected "<year><column>：<topic>-<source>.md" with a fullwidth colon',
    );
  }

  const [, yearText, column, body] = match;
  const minYear = options.minYear ?? 2000;
  const maxYear = options.maxYear ?? 2100;
  const maxLength = options.maxLength ?? 240;
  const year = Number(yearText);
  if (!Number.isInteger(year) || year < minYear || year > maxYear) {
    throw new InvalidFilenameError(filename, `year ${yearText} is outside ${minYear}-${maxYear}`);
  }

  const separatorIndex = body.lastIndexOf('-');
  if (separatorIndex <= 0 || separatorIndex === body.length - 1) {
    throw new InvalidFilenameError(filename, 'missing topic or source around "-"');
  }
  const topic = body.slice(0, separatorIndex);
  const source = body.slice(separatorIndex + 1);

  validateSegment(column, 'column', filename, maxLength);
  validateSegment(topic, 'topic', filename, maxLength);
  validateSegment(source, 'source', filename, maxLength);

  return { year: yearText, column, topic, source, filename };
}

/** Non-throwing variant of parseReportFilename. */
export function tryParseReportFilename(
  filename: string,
  options?: FilenameParseOptions,
): ReportNameParts | null {
  try {
    return parseReportFilename(filename, options);
  } catch (error) {
    if (error instanceof InvalidFilenameError) return null;
    throw error;
  }
}

/** Builds the deterministic archive path, e.g. `content/2026/<filename>`. */
export function buildArchivedPath(parts: ReportNameParts, archiveRoot = 'content'): string {
  const cleanRoot = archiveRoot.replace(/^\/+|\/+$/g, '');
  if (FORBIDDEN_CHARS.test(cleanRoot) || cleanRoot.includes('..')) {
    throw new InvalidFilenameError(parts.filename, 'invalid archive root');
  }
  return `${cleanRoot}/${parts.year}/${parts.filename}`;
}
