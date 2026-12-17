// How long each page was really on screen. Pure: the portal tells it what happens and when (in
// milliseconds) and takes the seconds to report. Time counts on the page that is open while the
// screen is showing it, and stops two minutes after the last touch, scroll or key.

export type PageSeconds = { page: string; seconds: number };

/** a page left open without a touch stops counting after this long */
export const IDLE_AFTER = 120_000;
/** the most the server accepts for a page in one report */
const MOST_SECONDS = 300;

export function activeClock(start: number) {
  let page: string | null = null;
  let onScreen = true;
  let touched = start;
  /** counted up to here */
  let mark = start;
  const spent = new Map<string, number>();

  function settle(now: number) {
    if (page && onScreen) {
      const until = Math.min(now, touched + IDLE_AFTER);
      if (until > mark) spent.set(page, (spent.get(page) ?? 0) + until - mark);
    }
    mark = Math.max(mark, now);
  }
  const touch = (now: number) => {
    settle(now);
    touched = now;
  };

  return {
    /** another page is open (null: one that is not counted) */
    show(next: string | null, now: number) {
      touch(now);
      page = next;
    },
    touch,
    hide(now: number) {
      settle(now);
      onScreen = false;
    },
    back(now: number) {
      touch(now);
      onScreen = true;
    },
    /** the whole seconds to report since the last time; what is left over waits for the next one */
    take(now: number): PageSeconds[] {
      settle(now);
      const report: PageSeconds[] = [];
      for (const [key, ms] of spent) {
        const seconds = Math.min(Math.floor(ms / 1000), MOST_SECONDS);
        if (seconds < 1) continue;
        report.push({ page: key, seconds });
        spent.set(key, ms - seconds * 1000);
      }
      return report;
    },
    /** a report that did not arrive goes back into the count */
    giveBack(report: PageSeconds[]) {
      for (const item of report) spent.set(item.page, (spent.get(item.page) ?? 0) + item.seconds * 1000);
    },
  };
}
