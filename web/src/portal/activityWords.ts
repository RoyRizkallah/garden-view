// What management's Activity page says and draws: the portal's pages by name, time in words, and
// each home's time put together. Pure. The page keys are the server's (server/src/activity.ts).

export type HomeActivity = {
  unitId: string;
  block: string;
  number: string;
  name: string;
  hasAccess: boolean;
  /** seconds by page in the period */
  pages: Record<string, number>;
  /** seconds by day in the period, "2026-12-17"; a day without a visit is not there */
  byDay: Record<string, number>;
  /** the last visit ever counted */
  lastVisit: string | null;
  lastSignIn: string | null;
};

export type GroupKey = 'charges' | 'budget' | 'works' | 'documents' | 'people' | 'other';

/** the pages drawn in a colour of their own, always in this order; every other page is "Other pages" */
export const GROUPS: { key: GroupKey; label: string }[] = [
  { key: 'charges', label: 'Charges' },
  { key: 'budget', label: 'Budget' },
  { key: 'works', label: 'Works' },
  { key: 'documents', label: 'Documents' },
  { key: 'people', label: 'Our people' },
  { key: 'other', label: 'Other pages' },
];

type Page = { key: string; path: string; label: string; group: GroupKey };

export const PAGES: Page[] = [
  { key: 'home', path: '', label: 'Home', group: 'other' },
  { key: 'charges', path: 'charges', label: 'Charges', group: 'charges' },
  { key: 'budget', path: 'budget', label: 'Budget', group: 'budget' },
  { key: 'works', path: 'projects', label: 'Works', group: 'works' },
  { key: 'documents', path: 'documents', label: 'Documents', group: 'documents' },
  { key: 'people', path: 'people', label: 'Our people', group: 'people' },
  { key: 'meetings', path: 'meetings', label: 'Meetings', group: 'other' },
  { key: 'requests', path: 'requests', label: 'Report a problem', group: 'other' },
  { key: 'services', path: 'services', label: 'Plumber or electrician', group: 'other' },
  { key: 'residence', path: 'residence', label: 'My residence', group: 'other' },
  { key: 'sell-rent', path: 'sell-rent', label: 'Sell or rent', group: 'other' },
  { key: 'profile', path: 'profile', label: 'My details', group: 'other' },
  { key: 'menu', path: 'menu', label: 'Menu', group: 'other' },
];

/** the counted page an address of the portal belongs to, or null */
export function pageOf(pathname: string): string | null {
  const [root, section = ''] = pathname.split('/').filter(Boolean);
  if (root !== 'portal') return null;
  return PAGES.find((page) => page.path === section)?.key ?? null;
}

export function timeWords(seconds: number): string {
  if (seconds <= 0) return '0 min';
  if (seconds < 60) return 'under 1 min';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

export function share(part: number, whole: number): string {
  if (part <= 0 || whole <= 0) return '0%';
  const percent = Math.round((part / whole) * 100);
  return percent < 1 ? 'under 1%' : `${percent}%`;
}

const beirutDay = (at: Date) => at.toLocaleDateString('en-CA', { timeZone: 'Asia/Beirut' });

export function lastVisitWords(iso: string, now: Date): string {
  const at = new Date(iso);
  const days = Math.round((Date.parse(beirutDay(now)) - Date.parse(beirutDay(at))) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  const thisYear = beirutDay(at).slice(0, 4) === beirutDay(now).slice(0, 4);
  return at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: thisYear ? undefined : 'numeric', timeZone: 'Asia/Beirut' });
}

export type Status = 'active' | 'away' | 'never';
export const STATUS: Record<Status, string> = { active: 'Active this week', away: 'Not this week', never: 'Never signed in' };

/** active: a visit in the last seven days, today included */
export function statusOf(home: HomeActivity, now: Date): Status {
  if (home.lastVisit && (Date.parse(beirutDay(now)) - Date.parse(beirutDay(new Date(home.lastVisit)))) / 86_400_000 < 7) return 'active';
  return home.lastVisit || home.lastSignIn ? 'away' : 'never';
}

/** the difference with the period before, in words; null when there is nothing to compare with */
export function changeWords(value: number, before: number | null, words: (amount: number) => string, fewer = 'fewer'): string | null {
  if (before === null) return null;
  const amount = words(Math.abs(value - before));
  if (amount === words(0) || amount === 'under 1 min') return 'Same as the period before';
  return `${amount} ${value > before ? 'more' : fewer} than the period before`;
}

export type Column = { key: string; name: string; short: string; homes: number; seconds: number };
const inUtc = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });

/** the columns of the chart from `since` to `until`: one a day, or one a month when there are more than 31 days */
export function buckets(homes: Pick<HomeActivity, 'byDay'>[], since: string, until: string): Column[] {
  const days: string[] = [];
  for (let at = Date.parse(since); at <= Date.parse(until); at += 86_400_000) days.push(new Date(at).toISOString().slice(0, 10));
  const byMonth = days.length > 31;
  const keyOf = (day: string) => (byMonth ? day.slice(0, 7) : day);
  const columns = new Map<string, Column>();
  for (const day of days) {
    const key = keyOf(day);
    if (columns.has(key)) continue;
    const name = byMonth
      ? inUtc(day, { month: 'long', year: 'numeric' })
      : `${inUtc(day, { weekday: 'long' })} ${inUtc(day, { day: 'numeric', month: 'long' })}`;
    const short = byMonth ? inUtc(day, { month: 'short' }) : inUtc(day, { day: 'numeric', month: 'short' });
    columns.set(key, { key, name, short, homes: 0, seconds: 0 });
  }
  for (const home of homes) {
    const counted = new Set<Column>();
    for (const [day, seconds] of Object.entries(home.byDay)) {
      const column = columns.get(keyOf(day));
      if (!column) continue;
      column.seconds += seconds;
      counted.add(column);
    }
    for (const column of counted) column.homes += 1;
  }
  return [...columns.values()];
}

/** the top of a scale of homes: a round number at or above the highest column, with a whole middle */
export function scaleTop(highest: number): number {
  for (const top of [2, 4, 6, 8, 10, 12, 16, 20, 30, 40]) if (highest <= top) return top;
  return Math.ceil(highest / 50) * 50;
}

export type SortKey = 'home' | 'time' | 'days' | 'last';
const byNumber = (a: HomeActivity, b: HomeActivity) => a.number.localeCompare(b.number, undefined, { numeric: true });

/** homes in the order of a column; those with nothing in it stay at the end either way */
export function sortHomes(homes: HomeActivity[], key: SortKey, way: 'up' | 'down'): HomeActivity[] {
  const sign = way === 'up' ? 1 : -1;
  if (key === 'home') return [...homes].sort((a, b) => sign * byNumber(a, b));
  const figure = (home: HomeActivity) =>
    key === 'time' ? timeOf(home) : key === 'days' ? Object.keys(home.byDay).length : home.lastVisit ? Date.parse(home.lastVisit) : 0;
  return [...homes].sort((a, b) => {
    const [x, y] = [figure(a), figure(b)];
    if (!x || !y) return x === y ? byNumber(a, b) : x ? -1 : 1;
    return sign * (x - y) || byNumber(a, b);
  });
}

const total = (pages: Record<string, number>) => Object.values(pages).reduce((sum, seconds) => sum + seconds, 0);
export const timeOf = (home: HomeActivity) => total(home.pages);

/** the pages that were open, from the most time to the least */
export function pagesOf(pages: Record<string, number>) {
  return PAGES.filter((page) => (pages[page.key] ?? 0) > 0)
    .map(({ key, label, group }) => ({ key, label, group, seconds: pages[key] }))
    .sort((a, b) => b.seconds - a.seconds);
}

/** the parts of a resident's bar, in the fixed order of the colours */
export function groupsOf(pages: Record<string, number>) {
  return GROUPS.map((group) => ({
    ...group,
    seconds: PAGES.filter((page) => page.group === group.key).reduce((sum, page) => sum + (pages[page.key] ?? 0), 0),
  })).filter((group) => group.seconds > 0);
}

/** all homes together */
export function summary(homes: HomeActivity[]) {
  const pages: Record<string, number> = {};
  for (const home of homes) for (const [key, seconds] of Object.entries(home.pages)) pages[key] = (pages[key] ?? 0) + seconds;
  const seconds = total(pages);
  const visited = homes.filter((home) => timeOf(home) > 0).length;
  return { homes: homes.length, visited, seconds, average: visited ? seconds / visited : 0, pages };
}
