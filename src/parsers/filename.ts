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
