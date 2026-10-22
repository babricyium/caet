import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChecksum,
  computeNormalizedChecksum,
  normalizeContent,
} from '../src/core/hash.ts';

describe('hash utilities', () => {
  it('computes known sha256 and md5 digests', () => {
    assert.equal(
      computeChecksum('abc', 'sha256'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    assert.equal(computeChecksum('abc', 'md5'), '900150983cd24fb0d6963f7d28e17f72');
  });

  it('normalizes BOM and CRLF/CR line endings', () => {
    assert.equal(normalizeContent('\uFEFFa\r\nb\rc\n'), 'a\nb\nc\n');
    assert.equal(computeNormalizedChecksum('\uFEFFa\r\nb'), computeChecksum('a\nb'));
  });

  it('rejects unsupported algorithms', () => {
    assert.throws(() => computeChecksum('abc', 'sha512' as never), /Unsupported checksum/);
  });
});
