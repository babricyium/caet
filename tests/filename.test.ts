import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArchivedPath,
  parseReportFilename,
  tryParseReportFilename,
} from '../src/parsers/filename.ts';
import { InvalidFilenameError } from '../src/core/errors.ts';

const VALID = '2026百度知道：星光彩票-虎扑爆料.md';
