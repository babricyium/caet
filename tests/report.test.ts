import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseReportContent } from '../src/parsers/report.ts';

describe('parseReportContent', () => {
  it('extracts title, update timestamp and URL count from normalized text', () => {
    const parsed = parseReportContent(
      '2026百度知道：星光彩票-虎扑爆料.md',
      '\uFEFF# 星光彩票\r\n更新时间:2026-09-25 15:09\r\n参考 https://example.org/a 与 WWW.77HF.VIP',
    );
    assert.equal(parsed.parts.topic, '星光彩票');
    assert.equal(parsed.title, '星光彩票');
    assert.equal(parsed.updatedAt, '2026-09-25 15:09');
    assert.equal(parsed.urlCount, 2);
    assert.equal(parsed.lineCount, 3);
    assert.equal(parsed.normalizedContent.includes('\r'), false);
  });

  it('handles empty body and plain first line', () => {
    const empty = parseReportContent('2026观察：主题-来源.md', '');
    assert.equal(empty.title, undefined);
    assert.equal(empty.updatedAt, undefined);
    assert.equal(empty.urlCount, 0);
    assert.equal(empty.lineCount, 1);

    const plain = parseReportContent('2026观察：主题-来源.md', '  第一行内容  \n');
    assert.equal(plain.title, '第一行内容');
  });

  it('rejects invalid filenames', () => {
    assert.throws(() => parseReportContent('README.md', 'body'), /Invalid report filename/);
  });
});
