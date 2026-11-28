// The sky over Garden View at a given moment: night, dawn, day or dusk, from Beirut's clock and
// the month's sunrise and sunset. Pure, so the portal's look at any hour can be checked in tests.

export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

const DAY = 24 * 60;
/** how long before and after sunrise (or sunset) the sky is in its dawn (or dusk) colours */
const TWILIGHT = 45;

const at = (hour: number, minute: number) => hour * 60 + minute;

/** Beirut's sunrise and sunset in local time, mid-month, January first (minutes from midnight). */
const SUN: { rise: number; set: number }[] = [
  { rise: at(6, 40), set: at(16, 50) },
  { rise: at(6, 20), set: at(17, 20) },
  { rise: at(5, 45), set: at(17, 45) },
  { rise: at(6, 5), set: at(19, 5) },
  { rise: at(5, 35), set: at(19, 30) },
  { rise: at(5, 25), set: at(19, 50) },
  { rise: at(5, 40), set: at(19, 45) },
  { rise: at(6, 0), set: at(19, 20) },
  { rise: at(6, 20), set: at(18, 40) },
  { rise: at(6, 40), set: at(18, 0) },
  { rise: at(6, 5), set: at(16, 35) },
  { rise: at(6, 30), set: at(16, 30) },
];

/** Sunrise and sunset for a month, 1 (January) to 12. */
export function sunTimes(month: number): { rise: number; set: number } {
  const times = SUN[month - 1];
  if (!Number.isInteger(month) || !times) throw new RangeError(`month must be 1 to 12, got ${month}`);
  return times;
}

/** The sky's phase at `minutes` since midnight (any number: it wraps around the day) in `month`. */
export function skyPhase(minutes: number, month: number): SkyPhase {
  const { rise, set } = sunTimes(month);
  const now = ((minutes % DAY) + DAY) % DAY;
  if (now < rise - TWILIGHT || now >= set + TWILIGHT) return 'night';
  if (now < rise + TWILIGHT) return 'dawn';
  if (now < set - TWILIGHT) return 'day';
  return 'dusk';
}

/** Windows are lit, and text on the sky is light, at dusk and at night. */
export const isDark = (phase: SkyPhase): boolean => phase === 'dusk' || phase === 'night';

const monthInBeirut = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', month: 'numeric' });

/** The month it is in Beirut at `date`, 1 (January) to 12, wherever the reader's own clock is set. */
export const beirutMonth = (date: Date): number => Number(monthInBeirut.format(date));
