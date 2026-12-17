import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beforeThat, dayInBeirut, homesActivity, periodStart, reportSchema } from './activity';

test('a day is the day in Beirut, not the one on the server’s clock', () => {
  assert.equal(dayInBeirut(new Date('2026-12-17T21:59:00Z')), '2026-12-17');
  assert.equal(dayInBeirut(new Date('2026-12-17T22:01:00Z')), '2026-12-18');
});

test('a period of 7 days is today and the six days before it', () => {
  const now = new Date('2026-12-17T10:00:00Z');
  assert.equal(periodStart(7, now), '2026-12-11');
  assert.equal(periodStart(30, now), '2026-11-18');
  assert.equal(periodStart(365, now), '2025-12-18');
});

test('a report takes known pages and sensible times only', () => {
  const ok = (pages: unknown) => reportSchema.safeParse({ pages }).success;
  assert.equal(ok([{ page: 'charges', seconds: 60 }]), true);
  assert.equal(ok([{ page: 'charges', seconds: 60 }, { page: 'home', seconds: 4 }]), true);
  assert.equal(ok([{ page: 'somewhere', seconds: 60 }]), false);
  assert.equal(ok([{ page: 'charges', seconds: 0 }]), false);
  assert.equal(ok([{ page: 'charges', seconds: 301 }]), false);
  assert.equal(ok([{ page: 'charges', seconds: 1.5 }]), false);
  assert.equal(ok([]), false);
  assert.equal(ok([{ page: 'charges', seconds: 60 }, { page: 'charges', seconds: 60 }]), false, 'a page is given once');
});

test('each home gets its time by page and by day, and its last visit', () => {
  const unit = (id: string, accountId: string | null) => ({
    id,
    block: 'A',
    number: id,
    ownerName: `Owner ${id}`,
    account: accountId ? { id: accountId, name: 'Name', lastLoginAt: new Date('2026-12-01T08:00:00Z') } : null,
  });
  const homes = homesActivity(
    [unit('1', 'a'), unit('2', 'b'), unit('3', null)],
    [
      { accountId: 'a', day: '2026-12-16', page: 'charges', seconds: 60 },
      { accountId: 'a', day: '2026-12-17', page: 'charges', seconds: 30 },
      { accountId: 'a', day: '2026-12-17', page: 'home', seconds: 10 },
    ],
    [{ accountId: 'a', lastAt: new Date('2026-12-17T09:00:00Z') }],
  );
  assert.deepEqual(homes[0], {
    unitId: '1',
    block: 'A',
    number: '1',
    name: 'Owner 1',
    hasAccess: true,
    pages: { charges: 90, home: 10 },
    byDay: { '2026-12-16': 60, '2026-12-17': 40 },
    lastVisit: '2026-12-17T09:00:00.000Z',
    lastSignIn: '2026-12-01T08:00:00.000Z',
  });
  assert.deepEqual({ ...homes[1], name: '' }, { unitId: '2', block: 'A', number: '2', name: '', hasAccess: true, pages: {}, byDay: {}, lastVisit: null, lastSignIn: '2026-12-01T08:00:00.000Z' });
  assert.equal(homes[2].hasAccess, false);
  assert.equal(homes[2].lastSignIn, null);
});

test('the period before is given only when it was counted from its first day', () => {
  const rows = [
    { accountId: 'a', day: '2026-12-04', page: 'home', seconds: 5 },
    { accountId: 'a', day: '2026-12-05', page: 'charges', seconds: 60 },
    { accountId: 'a', day: '2026-12-10', page: 'home', seconds: 20 },
    { accountId: 'b', day: '2026-12-10', page: 'home', seconds: 10 },
    { accountId: 'b', day: '2026-12-11', page: 'home', seconds: 500 },
  ];
  // 7 days from 11 December; the 7 before them start on 4 December
  assert.deepEqual(beforeThat(rows, '2026-12-04', '2026-12-11', '2026-12-01'), { visited: 2, seconds: 95 });
  assert.equal(beforeThat(rows, '2026-12-04', '2026-12-11', '2026-12-05'), null, 'counting began after it started');
  assert.equal(beforeThat([], '2026-12-04', '2026-12-11', null), null);
});
