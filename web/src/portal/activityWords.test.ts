import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GROUPS, PAGES, buckets, changeWords, groupsOf, lastVisitWords, pageOf, pagesOf, scaleTop, share, sortHomes, statusOf, summary, timeWords, type HomeActivity } from './activityWords.ts';

const home = (over: Partial<HomeActivity>): HomeActivity => ({
  unitId: 'u',
  block: 'A',
  number: '1',
  name: 'Owner',
  hasAccess: true,
  pages: {},
  byDay: {},
  lastVisit: null,
  lastSignIn: null,
  ...over,
});

test('every address of the portal belongs to a page that is counted', () => {
  assert.equal(pageOf('/portal'), 'home');
  assert.equal(pageOf('/portal/'), 'home');
  assert.equal(pageOf('/portal/charges'), 'charges');
  assert.equal(pageOf('/portal/projects'), 'works');
  assert.equal(pageOf('/portal/people/schedule'), 'people');
  assert.equal(pageOf('/portal/sell-rent'), 'sell-rent');
  assert.equal(pageOf('/portal/something-new'), null);
  assert.equal(pageOf('/admin'), null);
});

test('each page has a name, and the coloured ones are a group of their own', () => {
  assert.equal(new Set(PAGES.map((page) => page.key)).size, PAGES.length);
  assert.ok(PAGES.every((page) => page.label.length > 0));
  assert.deepEqual(
    GROUPS.map((group) => group.key),
    ['charges', 'budget', 'works', 'documents', 'people', 'other'],
  );
});

test('time is said in words', () => {
  assert.equal(timeWords(0), '0 min');
  assert.equal(timeWords(20), 'under 1 min');
  assert.equal(timeWords(60), '1 min');
  assert.equal(timeWords(14 * 60 + 40), '15 min');
  assert.equal(timeWords(59 * 60 + 40), '1 h');
  assert.equal(timeWords(80 * 60), '1 h 20 min');
});

test('a share is a whole percentage, and a little is not nothing', () => {
  assert.equal(share(48, 100), '48%');
  assert.equal(share(1, 1000), 'under 1%');
  assert.equal(share(0, 100), '0%');
  assert.equal(share(0, 0), '0%');
});

test('the last visit is today, yesterday, days ago or a date, by the day in Beirut', () => {
  const now = new Date('2026-12-17T10:00:00Z');
  assert.equal(lastVisitWords('2026-12-17T01:00:00Z', now), 'today');
  assert.equal(lastVisitWords('2026-12-16T21:00:00Z', now), 'yesterday');
  assert.equal(lastVisitWords('2026-12-16T22:30:00Z', now), 'today', 'already the 17th in Beirut');
  assert.equal(lastVisitWords('2026-12-12T10:00:00Z', now), '5 days ago');
  assert.equal(lastVisitWords('2026-11-20T10:00:00Z', now), '20 November');
  assert.equal(lastVisitWords('2025-12-30T10:00:00Z', now), '30 December 2025');
});

test('pages are listed from the most time to the least, without the empty ones', () => {
  assert.deepEqual(pagesOf({ home: 30, charges: 120, works: 30 }), [
    { key: 'charges', label: 'Charges', group: 'charges', seconds: 120 },
    { key: 'home', label: 'Home', group: 'other', seconds: 30 },
    { key: 'works', label: 'Works', group: 'works', seconds: 30 },
  ]);
});

test('a resident’s bar keeps the groups in the same order, with the rest together at the end', () => {
  assert.deepEqual(groupsOf({ menu: 5, home: 10, works: 20, charges: 1 }), [
    { key: 'charges', label: 'Charges', seconds: 1 },
    { key: 'works', label: 'Works', seconds: 20 },
    { key: 'other', label: 'Other pages', seconds: 15 },
  ]);
});

test('the summary counts homes that visited, the time in all, and the average per home that visited', () => {
  const all = summary([
    home({ unitId: '1', pages: { charges: 600, home: 60 } }),
    home({ unitId: '2', pages: { charges: 60 } }),
    home({ unitId: '3' }),
  ]);
  assert.equal(all.visited, 2);
  assert.equal(all.homes, 3);
  assert.equal(all.seconds, 720);
  assert.equal(all.average, 360);
  assert.deepEqual(all.pages, { charges: 660, home: 60 });
  assert.equal(summary([]).average, 0);
});

test('the chart has a column for every day, the quiet ones too, and counts each home once a day', () => {
  const columns = buckets(
    [home({ byDay: { '2026-12-15': 60, '2026-12-17': 30 } }), home({ byDay: { '2026-12-17': 120 } })],
    '2026-12-11',
    '2026-12-17',
  );
  assert.equal(columns.length, 7);
  assert.deepEqual(columns[0], { key: '2026-12-11', name: 'Friday 11 December', short: '11 Dec', homes: 0, seconds: 0 });
  assert.deepEqual(columns.map((column) => column.homes), [0, 0, 0, 0, 1, 0, 2]);
  assert.equal(columns[6].seconds, 150);
});

test('twelve months are drawn by month, and a home counts once in a month', () => {
  const columns = buckets([home({ byDay: { '2026-11-02': 60, '2026-11-20': 60, '2026-12-01': 5 } })], '2025-12-18', '2026-12-17');
  assert.equal(columns.length, 13);
  assert.deepEqual(columns[0], { key: '2025-12', name: 'December 2025', short: 'Dec', homes: 0, seconds: 0 });
  assert.deepEqual(columns[11], { key: '2026-11', name: 'November 2026', short: 'Nov', homes: 1, seconds: 120 });
});

test('a home is active, away, or never signed in', () => {
  const now = new Date('2026-12-17T10:00:00Z');
  assert.equal(statusOf(home({ lastVisit: '2026-12-11T10:00:00Z' }), now), 'active');
  assert.equal(statusOf(home({ lastVisit: '2026-12-10T10:00:00Z' }), now), 'away');
  assert.equal(statusOf(home({ lastSignIn: '2026-12-16T10:00:00Z' }), now), 'away', 'signed in, but no page was counted');
  assert.equal(statusOf(home({}), now), 'never');
  assert.equal(statusOf(home({ hasAccess: false }), now), 'never');
});

test('a change is said against the period before, and not at all when there is none', () => {
  assert.equal(changeWords(28, 22, String), '6 more than the period before');
  assert.equal(changeWords(20, 22, String), '2 fewer than the period before');
  assert.equal(changeWords(22, 22, String), 'Same as the period before');
  assert.equal(changeWords(5400, 3600, timeWords, 'less'), '30 min more than the period before');
  assert.equal(changeWords(3600, 5400, timeWords, 'less'), '30 min less than the period before');
  assert.equal(changeWords(3600, 3590, timeWords, 'less'), 'Same as the period before', 'less than a minute is no change');
  assert.equal(changeWords(5, null, String), null);
});

test('the scale ends on a round number that can be halved', () => {
  assert.deepEqual([0, 1, 3, 7, 9, 13, 17, 28, 41].map(scaleTop), [2, 2, 4, 8, 10, 16, 20, 30, 50]);
});

test('homes are sorted by any column; homes without a figure come last', () => {
  const a = home({ unitId: 'a', number: '10 A1', pages: { home: 5 }, byDay: { '2026-12-17': 5 }, lastVisit: '2026-12-17T10:00:00Z' });
  const b = home({ unitId: 'b', number: '2 A1', pages: { home: 50 }, byDay: { '2026-12-01': 25, '2026-12-02': 25 }, lastVisit: '2026-12-02T10:00:00Z' });
  const c = home({ unitId: 'c', number: '3 A1' });
  const ids = (list: HomeActivity[]) => list.map((item) => item.unitId).join('');
  assert.equal(ids(sortHomes([a, b, c], 'home', 'up')), 'bca');
  assert.equal(ids(sortHomes([a, b, c], 'home', 'down')), 'acb');
  assert.equal(ids(sortHomes([a, b, c], 'time', 'down')), 'bac');
  assert.equal(ids(sortHomes([c, a, b], 'time', 'up')), 'abc');
  assert.equal(ids(sortHomes([a, b, c], 'days', 'down')), 'bac');
  assert.equal(ids(sortHomes([c, b, a], 'last', 'down')), 'abc');
});
