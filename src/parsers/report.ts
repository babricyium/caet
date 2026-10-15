import { normalizeContent } from '../core/hash.ts';
import type { ReportNameParts } from '../core/types.ts';
import { parseReportFilename } from './filename.ts';

export interface ParsedReport {
  parts: ReportNameParts;
  normalizedContent: string;
  title?: string;
  updatedAt?: string;
  /** Number of lines in the normalized content. */
  lineCount: number;
  /** Detected promotional / external URL indicators (informational only). */
  urlCount: number;
}

const UPDATE_TIME_PATTERN = /更新时间\s*[:：]\s*(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?)/u;
const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s)]+/giu;

/** Extracts lightweight structured fields from normalized markdown report content. */
export function parseReportContent(
  filename: string,
  rawContent: string,
  options?: Parameters<typeof parseReportFilename>[1],
): ParsedReport {
  const parts = parseReportFilename(filename, options);
  const normalizedContent = normalizeContent(rawContent);
  const lines = normalizedContent.split('\n');
  const firstNonEmpty = lines.find((line) => line.trim().length > 0);
  const heading = firstNonEmpty?.match(/^#{1,6}\s+(.+?)\s*#*\s*$/u);
  const title = heading
    ? heading[1]
    : firstNonEmpty
      ? firstNonEmpty.trim().slice(0, 200)
      : undefined;

  const updateMatch = UPDATE_TIME_PATTERN.exec(normalizedContent);
  const urlCount = normalizedContent.match(URL_PATTERN)?.length ?? 0;

  return {
    parts,
    normalizedContent,
    title,
    updatedAt: updateMatch?.[1],
    lineCount: lines.length,
    urlCount,
  };
}
