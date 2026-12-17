import assert from 'node:assert/strict';
import { test } from 'node:test';
import { IDLE_AFTER, activeClock } from './activeTime.ts';

const s = 1000;

test('time counts on the page that is open, and moves to the next one', () => {
  const clock = activeClock(0);
  clock.show('home', 0);
  clock.show('charges', 10 * s);
  assert.deepEqual(clock.take(25 * s), [
    { page: 'home', seconds: 10 },
    { page: 'charges', seconds: 15 },
  ]);
});

test('what was taken is not given twice, and the part of a second left over is kept', () => {
  const clock = activeClock(0);
  clock.show('home', 0);
  assert.deepEqual(clock.take(1600), [{ page: 'home', seconds: 1 }]);
  assert.deepEqual(clock.take(1700), []);
  assert.deepEqual(clock.take(2100), [{ page: 'home', seconds: 1 }]);
});

test('nothing counts while the screen is hidden', () => {
  const clock = activeClock(0);
  clock.show('charges', 0);
  clock.hide(5 * s);
  clock.touch(30 * s);
  clock.back(600 * s);
  assert.deepEqual(clock.take(603 * s), [{ page: 'charges', seconds: 8 }]);
});

test('a page left open counts for two minutes after the last touch, then stops', () => {
  const clock = activeClock(0);
  clock.show('works', 0);
  clock.touch(30 * s);
  assert.deepEqual(clock.take(3600 * s), [{ page: 'works', seconds: 30 + IDLE_AFTER / s }]);
  assert.deepEqual(clock.take(7200 * s), [], 'still idle');
  clock.touch(7300 * s);
  assert.deepEqual(clock.take(7310 * s), [{ page: 'works', seconds: 10 }], 'starts again at the next touch');
});

test('no page, no time: choosing a first password is not counted', () => {
  const clock = activeClock(0);
  clock.show(null, 0);
  clock.touch(20 * s);
  assert.deepEqual(clock.take(40 * s), []);
  clock.show('home', 40 * s);
  clock.show(null, 50 * s);
  assert.deepEqual(clock.take(90 * s), [{ page: 'home', seconds: 10 }]);
});

test('a report that could not be sent is given again with the next one', () => {
  const clock = activeClock(0);
  clock.show('home', 0);
  clock.giveBack(clock.take(10 * s));
  assert.deepEqual(clock.take(15 * s), [{ page: 'home', seconds: 15 }]);
});

test('one report never says more than the server accepts; the rest waits', () => {
  const clock = activeClock(0);
  clock.show('home', 0);
  clock.giveBack([{ page: 'home', seconds: 450 }]);
  assert.deepEqual(clock.take(0), [{ page: 'home', seconds: 300 }]);
  assert.deepEqual(clock.take(0), [{ page: 'home', seconds: 150 }]);
});
