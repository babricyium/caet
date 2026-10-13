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

