import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dutyUntil } from './shifts.ts';

const at = (hour: number, minute = 0) => hour * 60 + minute;

test('someone in the middle of their shift is on duty until its end', () => {
  assert.equal(dutyUntil('7am – 3pm', at(10)), '3pm');
});

test('a night shift that started yesterday evening runs until this morning', () => {
  assert.equal(dutyUntil('11pm – 7am', at(2)), '7am');
  assert.equal(dutyUntil('11pm – 7am', at(23, 30)), '7am');
});

test('before a shift starts, at its last minute and after it ends', () => {
  assert.equal(dutyUntil('7am – 3pm', at(6, 59)), null);
  assert.equal(dutyUntil('7am – 3pm', at(14, 59)), '3pm');
  assert.equal(dutyUntil('7am – 3pm', at(15)), null);
});

test('hours written with a label in front are read the same way', () => {
  assert.equal(dutyUntil('Day · 7am – 7pm', at(8)), '7pm');
});

test('no hours, or hours that cannot be read, mean not on duty', () => {
  assert.equal(dutyUntil(undefined, at(10)), null);
  assert.equal(dutyUntil('by appointment', at(10)), null);
});
