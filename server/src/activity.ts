// How long residents spend on each page of their portal: what a report may say, the day it counts
// for, and what management sees. The portal measures the time (only while a page is on screen) and
// reports it every minute; one row per account, day and page is kept, for 12 months.
import { z } from 'zod';
import { prisma } from './db';

/** every page of the resident portal that is counted; the same keys as the website's pages */
export const PAGES = [
  'home',
  'charges',
  'budget',
  'works',
  'documents',
  'people',
  'meetings',
  'requests',
  'services',
  'residence',
  'sell-rent',
  'profile',
  'menu',
] as const;

/** the longest time one report may give a page: reports are sent every minute, so more is a mistake */
const MOST_SECONDS = 300;
const KEPT_DAYS = 365;

export const reportSchema = z.object({
  pages: z
    .array(z.object({ page: z.enum(PAGES), seconds: z.number().int().min(1).max(MOST_SECONDS) }))
    .min(1)
    .max(PAGES.length)
    .refine((pages) => new Set(pages.map((item) => item.page)).size === pages.length),
});

/** the day in Beirut, "2026-12-17" */
export const dayInBeirut = (at: Date) => at.toLocaleDateString('en-CA', { timeZone: 'Asia/Beirut' });

/** the first day of a period of `days` days that ends today */
export function periodStart(days: number, now: Date): string {
  const start = new Date(`${dayInBeirut(now)}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start.toISOString().slice(0, 10);
}

type Home = {
  id: string;
  block: string;
  number: string;
  ownerName: string | null;
  account: { id: string; name: string; lastLoginAt: Date | null } | null;
};
type Row = { accountId: string; day: string; page: string; seconds: number };

/** What management sees of each home: seconds by page and by day in the period, and the last visit ever. */
export function homesActivity(homes: Home[], rows: Row[], last: { accountId: string; lastAt: Date }[]) {
  const lastOf = new Map(last.map((item) => [item.accountId, item.lastAt]));
  const rowsOf = new Map<string, Row[]>();
  for (const row of rows) rowsOf.set(row.accountId, [...(rowsOf.get(row.accountId) ?? []), row]);

  return homes.map((home) => {
    const pages: Record<string, number> = {};
    const byDay: Record<string, number> = {};
    for (const row of home.account ? (rowsOf.get(home.account.id) ?? []) : []) {
      pages[row.page] = (pages[row.page] ?? 0) + row.seconds;
      byDay[row.day] = (byDay[row.day] ?? 0) + row.seconds;
    }
    return {
      unitId: home.id,
      block: home.block,
      number: home.number,
      name: home.ownerName ?? home.account?.name ?? 'Owner not on file',
      hasAccess: home.account !== null,
      pages,
      byDay,
      lastVisit: (home.account && lastOf.get(home.account.id)?.toISOString()) || null,
      lastSignIn: home.account?.lastLoginAt?.toISOString() ?? null,
    };
  });
}

/**
 * The period just before, to compare with: from `start` up to the day before `end`. Null when it
 * was not counted from its first day, since half a period would make a false comparison.
 */
export function beforeThat(rows: Row[], start: string, end: string, countingFrom: string | null) {
  if (!countingFrom || countingFrom > start) return null;
  const inside = rows.filter((row) => row.day >= start && row.day < end);
  return { visited: new Set(inside.map((row) => row.accountId)).size, seconds: inside.reduce((sum, row) => sum + row.seconds, 0) };
}

/** Adds a report to the day's figures. */
export async function recordActivity(accountId: string, pages: z.infer<typeof reportSchema>['pages'], now: Date) {
  const day = dayInBeirut(now);
  for (const { page, seconds } of pages) {
    await prisma.pageTime.upsert({
      where: { accountId_day_page: { accountId, day, page } },
      create: { accountId, day, page, seconds, lastAt: now },
      update: { seconds: { increment: seconds }, lastAt: now },
    });
  }
}

/** Everything the Activity page shows for the last `days` days. */
export async function readActivity(days: number, now: Date) {
  const since = periodStart(days, now);
  const beforeSince = periodStart(days * 2, now);
  const [homes, rows, last, first] = await Promise.all([
    prisma.unit.findMany({
      orderBy: [{ block: 'asc' }, { number: 'asc' }],
      select: { id: true, block: true, number: true, ownerName: true, account: { select: { id: true, name: true, lastLoginAt: true } } },
    }),
    prisma.pageTime.findMany({ where: { day: { gte: beforeSince } }, select: { accountId: true, day: true, page: true, seconds: true } }),
    prisma.pageTime.groupBy({ by: ['accountId'], _max: { lastAt: true } }),
    prisma.pageTime.findFirst({ orderBy: { day: 'asc' }, select: { day: true } }),
  ]);
  const countingFrom = first?.day ?? null;
  return {
    since,
    until: dayInBeirut(now),
    /** the first day anything was counted, null before the first visit */
    countingFrom,
    before: beforeThat(rows, beforeSince, since, countingFrom),
    homes: homesActivity(homes, rows.filter((row) => row.day >= since), last.map((item) => ({ accountId: item.accountId, lastAt: item._max.lastAt! }))),
  };
}

/** Deletes what is older than 12 months, now and then once a day. */
export function keepTwelveMonths() {
  const prune = () =>
    prisma.pageTime
      .deleteMany({ where: { day: { lt: periodStart(KEPT_DAYS, new Date()) } } })
      .catch((err) => console.error('[activity] could not delete old figures:', err instanceof Error ? err.message : err));
  void prune();
  setInterval(prune, 86_400_000).unref();
}
