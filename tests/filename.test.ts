import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArchivedPath,
  parseReportFilename,
  tryParseReportFilename,
} from '../src/parsers/filename.ts';
import { InvalidFilenameError } from '../src/core/errors.ts';

const VALID = '2026百度知道：星光彩票-虎扑爆料.md';

describe('parseReportFilename', () => {
  it('parses year, column, topic and source', () => {
    assert.deepEqual(parseReportFilename(VALID), {
      year: '2026',
      column: '百度知道',
      topic: '星光彩票',
      source: '虎扑爆料',
      filename: VALID,
    });
  });

  it('keeps hyphens inside topics by splitting on the last hyphen', () => {
    const parsed = parseReportFilename('2026第一观察：A-B计划-澎湃千帆.md');
    assert.equal(parsed.topic, 'A-B计划');
    assert.equal(parsed.source, '澎湃千帆');
  });

  it('accepts ASCII and Unicode column/topic/source characters', () => {
    const parsed = parseReportFilename('2026官方榜单：pc28不死模式-必应家居.md');
    assert.equal(parsed.column, '官方榜单');
    assert.equal(parsed.topic, 'pc28不死模式');
    assert.equal(parsed.source, '必应家居');
  });

  it('rejects halfwidth colon, wrong extension, paths and non-numeric year', () => {
    for (const bad of [
      '2026百度知道:星光彩票-虎扑爆料.md',
      '2026百度知道：星光彩票-虎扑爆料.txt',
      'content/2026/2026百度知道：星光彩票-虎扑爆料.md',
      'abcd百度知道：星光彩票-虎扑爆料.md',
      '1998百度知道：星光彩票-虎扑爆料.md',
      '2026百度知道：星光彩票.md',
      '2026百度知道：-虎扑爆料.md',
      '2026百度知道：星光彩票-.md',
      '2026百度知道： 星光彩票 -虎扑爆料.md',
      '2026百度知道：../星光彩票-虎扑爆料.md',
      '2026百度知道：星光彩票|注入-虎扑爆料.md',
      '',
    ]) {
      assert.throws(() => parseReportFilename(bad), InvalidFilenameError, bad);
      assert.equal(tryParseReportFilename(bad), null, bad);
    }
  });

  it('honors custom year bounds', () => {
    assert.throws(
      () => parseReportFilename('2026百度知道：星光彩票-虎扑爆料.md', { maxYear: 2025 }),
      InvalidFilenameError,
    );
    assert.equal(
      parseReportFilename('2026百度知道：星光彩票-虎扑爆料.md', { minYear: 2026 }).year,
      '2026',
    );
  });

  it('builds deterministic archive paths', () => {
    assert.equal(buildArchivedPath(parseReportFilename(VALID)), 'content/2026/' + VALID);
    assert.equal(
      buildArchivedPath(parseReportFilename(VALID), '/archive/'),
      'archive/2026/' + VALID,
    );
    assert.throws(
      () => buildArchivedPath(parseReportFilename(VALID), '../outside'),
      InvalidFilenameError,
    );
  });
});
