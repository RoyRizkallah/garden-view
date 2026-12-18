import assert from 'node:assert/strict';
import test from 'node:test';
import { byDate, dateNote } from './documentDates.ts';

const doc = (datedOn: string | null, createdAt: string) => ({ datedOn, createdAt });

test('a letter shows its own date; one without says when it was added', () => {
  assert.equal(dateNote(doc('2026-12-05', '2026-12-18T10:00:00.000Z')), '5 Dec 2026');
  assert.equal(dateNote(doc(null, '2026-12-18T10:00:00.000Z')), 'Added on 18 Dec 2026');
});

test('the date is the same day wherever the reader is', () => {
  const zone = process.env.TZ;
  process.env.TZ = 'America/New_York';
  assert.equal(dateNote(doc('2026-12-05', '2026-12-18T10:00:00.000Z')), '5 Dec 2026');
  process.env.TZ = zone ?? '';
});

test('newest letter first, by the date on it; the same day, the last one added first', () => {
  const first = doc('2026-12-01', '2026-12-18T12:00:00.000Z');
  const second = doc('2026-12-16', '2026-12-18T09:00:00.000Z');
  const third = doc('2026-12-16', '2026-12-18T10:00:00.000Z');
  const undated = doc(null, '2026-12-17T09:00:00.000Z');
  assert.deepEqual([first, second, third, undated].sort(byDate), [undated, third, second, first]);
});
