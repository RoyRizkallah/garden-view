import { useBeirutNow } from '../shifts';
import { beirutMonth, isDark, skyPhase, type SkyPhase } from './skyClock';

const PHASES: SkyPhase[] = ['night', 'dawn', 'day', 'dusk'];

/**
 * Development builds only: `?sky=night` (or dawn, day, dusk) shows the portal at that hour, and
 * the choice is kept for the tab so it survives moving from page to page. Compiled out of the
 * production build.
 */
function askedPhase(): SkyPhase | null {
  if (!import.meta.env.DEV) return null;
  try {
    const asked = new URLSearchParams(window.location.search).get('sky');
    if (asked) window.sessionStorage.setItem('fc-sky', asked);
    const value = asked ?? window.sessionStorage.getItem('fc-sky');
    return PHASES.find((phase) => phase === value) ?? null;
  } catch {
    return null;
  }
}

/** The sky over Garden View now, by Beirut's clock; it changes as the day goes on. */
export function useSky(): { phase: SkyPhase; dark: boolean } {
  const now = useBeirutNow();
  const phase = askedPhase() ?? skyPhase(now, beirutMonth(new Date()));
  return { phase, dark: isDark(phase) };
}
