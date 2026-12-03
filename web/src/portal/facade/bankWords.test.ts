import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inFours } from './bankWords.ts';

test('an IBAN is written in fours, to be read and checked', () => {
  assert.equal(inFours('GB82WEST12345698765432'), 'GB82 WEST 1234 5698 7654 32');
  assert.equal(inFours('LB62 0999 0000 0001 0019 0122 9114'), 'LB62 0999 0000 0001 0019 0122 9114');
});
