import { useEffect, useRef } from 'react';
import { api } from './api';
import { activeClock } from './activeTime';
import { pageOf } from './activityWords';

const REPORT_EVERY = 60_000;
const TOUCHES = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const;

/**
 * Counts how long the resident has each page of the portal on screen and reports it, so management
 * can see which pages are used. Reports when the page changes, every minute, and when the screen is
 * hidden; a report that fails waits for the next.
 * `counting` is false while the resident is still choosing their first password.
 */
export function useActivity(pathname: string, counting: boolean) {
  const clock = useRef<ReturnType<typeof activeClock> | null>(null);
  const page = counting ? pageOf(pathname) : null;

  useEffect(() => {
    const own = activeClock(Date.now());
    clock.current = own;
    if (document.hidden) own.hide(Date.now());

    const onTouch = () => own.touch(Date.now());
    const onVisibility = () => {
      if (document.hidden) {
        own.hide(Date.now());
        send(own);
      } else own.back(Date.now());
    };
    const onLeave = () => send(own);
    const timer = window.setInterval(() => send(own), REPORT_EVERY);
    for (const name of TOUCHES) window.addEventListener(name, onTouch, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onLeave);
    return () => {
      send(own);
      window.clearInterval(timer);
      for (const name of TOUCHES) window.removeEventListener(name, onTouch, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onLeave);
    };
  }, []);

  useEffect(() => {
    const own = clock.current;
    if (!own) return;
    own.show(page, Date.now());
    send(own);
  }, [page]);
}

function send(clock: ReturnType<typeof activeClock>) {
  const pages = clock.take(Date.now());
  if (pages.length === 0) return;
  // keepalive: the report still goes out when the page is being closed
  api.post('/resident/activity', { pages }, { keepalive: true }).catch(() => clock.giveBack(pages));
}
