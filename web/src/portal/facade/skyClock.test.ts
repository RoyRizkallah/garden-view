import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beirutMonth, isDark, skyPhase, sunTimes } from './skyClock.ts';

const at = (hour: number, minute = 0) => hour * 60 + minute;

test('a November morning in Beirut is day', () => {
  assert.equal(skyPhase(at(10), 11), 'day');
});

test('sunset is dusk', () => {
  assert.equal(skyPhase(at(16, 35), 11), 'dusk');
});

test('late evening and midnight are night', () => {
  assert.equal(skyPhase(at(23), 11), 'night');
  assert.equal(skyPhase(0, 6), 'night');
});

test('exactly sunrise is dawn', () => {
  assert.equal(skyPhase(at(6, 5), 11), 'dawn');
});

test('forty-five minutes after sunset the dusk is over', () => {
  assert.equal(skyPhase(at(17, 20), 11), 'night');
});

test('minutes outside one day wrap around', () => {
  assert.equal(skyPhase(-30, 11), 'night');
  assert.equal(skyPhase(1440 + at(10), 11), 'day');
});

test('the sun sets at 19:50 in June', () => {
  assert.equal(sunTimes(6).set, at(19, 50));
});

test('a month outside 1 to 12 is refused', () => {
  assert.throws(() => sunTimes(13), RangeError);
  assert.throws(() => sunTimes(0), RangeError);
});

test('dusk and night are dark, dawn and day are not', () => {
  assert.ok(isDark('dusk') && isDark('night'));
  assert.ok(!isDark('day') && !isDark('dawn'));
});

test('the month is Beirut\'s, not the visitor\'s: New Year arrives two hours before UTC', () => {
  assert.equal(beirutMonth(new Date('2026-12-31T21:30:00Z')), 12);
  assert.equal(beirutMonth(new Date('2026-12-31T22:30:00Z')), 1);
});

test('in summer Beirut is three hours ahead: July starts at 21:00 UTC on 30 June', () => {
  assert.equal(beirutMonth(new Date('2026-06-30T20:59:00Z')), 6);
  assert.equal(beirutMonth(new Date('2026-06-30T21:00:00Z')), 7);
});
