import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateError, dueBalance, isStale, publicationError, publicationSchema } from './balances';

// made-up homes and amounts
const row = { maintenance: 1200, fuel: 340.5, fuelAdditional: 900, fuelAdvance: 2222, asOf: new Date('2026-12-02T12:00:00Z') };
const published = { version: null };
const entry = (unitId: string) => ({ unitId, maintenance: 100, fuel: 0, fuelAdditional: 0, fuelAdvance: 0 });

test('what is due is the maintenance, the fuel and the additional fuel; the advance is kept out of it', () => {
  const due = dueBalance(row);
  assert.equal(due.total, 2440.5);
  assert.equal(due.advance, 2222);
});

test('the amount due is broken down by what it is for, with the day it stands at', () => {
  const due = dueBalance(row);
  assert.deepEqual(
    due.lines.map((line) => [line.label, line.amount]),
    [
      ['Operation and maintenance', 1200],
      ['Fuel', 340.5],
      ['Additional fuel budget', 900],
    ],
  );
  assert.equal(due.asOf, '2026-12-02');
});

test('what the home does not owe is not listed', () => {
  assert.deepEqual(dueBalance({ ...row, fuel: 0 }).lines.map((line) => line.id), ['maintenance', 'fuelAdditional']);
});

test('a home that owes nothing but is asked for an advance: nothing due, the advance kept', () => {
  assert.deepEqual(dueBalance({ ...row, maintenance: 0, fuel: 0, fuelAdditional: 0 }), { asOf: '2026-12-02', lines: [], total: 0, advance: 2222 });
});

test('amounts are kept to the cent', () => {
  assert.equal(dueBalance({ ...row, maintenance: 0.1, fuel: 0.2, fuelAdditional: 0 }).total, 0.3);
});

test('a list with its date and every amount is accepted', () => {
  assert.equal(publicationSchema.safeParse({ ...published, asOf: '2026-12-02', balances: [entry('z1'), entry('z2')] }).success, true);
});

test('a list with a missing, negative or wordy amount, no home, or no real date is refused', () => {
  const refused = (value: unknown) => assert.equal(publicationSchema.safeParse({ ...published, ...(value as object) }).success, false, JSON.stringify(value));
  refused({ asOf: '2026-12-02', balances: [{ unitId: 'z1', maintenance: 100 }] });
  refused({ asOf: '2026-12-02', balances: [{ ...entry('z1'), fuel: -5 }] });
  refused({ asOf: '2026-12-02', balances: [{ ...entry('z1'), fuel: '$5' }] });
  refused({ asOf: '2026-12-02', balances: [] });
  refused({ asOf: '2 December', balances: [entry('z1')] });
  refused({ asOf: '2026-02-31', balances: [entry('z1')] });
});

test('every home is given exactly once: a home twice, an unknown home or a home left out is refused', () => {
  assert.equal(publicationError(['z1', 'z2'], ['z1', 'z2']), null);
  assert.match(publicationError(['z1', 'z1', 'z2'], ['z1', 'z2']) ?? '', /more than once/);
  assert.match(publicationError(['z1', 'z9'], ['z1']) ?? '', /not in the building/);
  assert.match(publicationError(['z1'], ['z1', 'z2']) ?? '', /every home/);
});

test('the amounts cannot stand at a day to come, nor at one long past', () => {
  const now = new Date('2026-12-02T16:00:00Z');
  assert.equal(dateError('2026-12-02', now), null);
  assert.equal(dateError('2026-11-25', now), null);
  assert.match(dateError('2026-12-03', now) ?? '', /future/);
  assert.match(dateError('2062-12-02', now) ?? '', /future/);
  assert.match(dateError('0202-12-02', now) ?? '', /two months/);
  assert.match(dateError('2025-12-02', now) ?? '', /two months/);
});

test('the day is the one in Beirut: just after midnight there it is already the next day', () => {
  assert.equal(dateError('2026-12-03', new Date('2026-12-02T22:30:00Z')), null);
});

test('a list made from an older publication than the one in force is stale', () => {
  const first = new Date('2026-12-02T10:00:00.123Z');
  assert.equal(isStale(null, null), false);
  assert.equal(isStale(first.toISOString(), first), false);
  assert.equal(isStale(null, first), true);
  assert.equal(isStale('2026-11-25T10:00:00.000Z', first), true);
  assert.equal(isStale(first.toISOString(), null), true);
});

test('a list says which publication it was made from', () => {
  assert.equal(publicationSchema.safeParse({ asOf: '2026-12-02', balances: [entry('z1')] }).success, false);
});
