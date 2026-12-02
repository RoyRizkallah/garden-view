// What the Home page's main card says about a home's charges, in each state the account can be
// in. Pure, so every state is tested: nothing is ever called unpaid, or shown as $0, by default.

type Charges = { year: number; total: number };
type Statement = { year: number; due: number; paid: number; balance: number; recorded: boolean };
type Balance = { asOf: string; total: number; advance: number };

export type ChargesCard = {
  label: string;
  /** an amount, or a few words when there is no amount to show */
  figure: string;
  inWords: boolean;
  note: string;
};

// whole dollars, as the Charges page shows them
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (value: number) => dollars.format(Math.round(value));
const longDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * @param charges the home's charges for the year; `null` when management has not published them,
 *   `'failed'` when they could not be read, `undefined` while loading
 * @param statement what was paid towards them; it counts only once management has recorded a
 *   payment for this home (`recorded`)
 * @param thisYear the year to name while nothing is known yet
 * @param balance what the home still has to pay, as management last published it; when there is
 *   one, it is the amount given
 */
export function chargesCard(
  charges: Charges | 'failed' | null | undefined,
  statement: Statement | null,
  thisYear: number,
  balance: Balance | null = null,
): ChargesCard {
  if (charges === undefined) {
    return { label: `Your charges for ${thisYear}`, figure: 'One moment', inWords: true, note: 'Reading your account.' };
  }
  if (charges === 'failed') {
    return {
      label: `Your charges for ${thisYear}`,
      figure: 'Could not be read',
      inWords: true,
      note: 'Check your connection, then open this page again.',
    };
  }
  if (balance) {
    const when = longDay(balance.asOf);
    const advance = balance.advance > 0 ? `A fuel advance of ${money(balance.advance)} is asked as well.` : '';
    const stands = balance.total > 0 ? `As of ${when}. Updated every week.` : `Nothing is due as of ${when}.${advance ? '' : ' Thank you.'}`;
    return {
      label: 'Due payment',
      figure: money(balance.total),
      inWords: false,
      note: advance ? `${stands} ${advance}` : stands,
    };
  }
  if (charges === null) {
    return {
      label: `Your charges for ${thisYear}`,
      figure: 'Not published yet',
      inWords: true,
      note: 'Your charges are not published yet. Building management will post them here.',
    };
  }
  if (!statement?.recorded) {
    return {
      label: `Your charges for ${charges.year}`,
      figure: money(charges.total),
      inWords: false,
      note: 'No payment is recorded for your home yet.',
    };
  }
  if (statement.balance <= 0) {
    return {
      label: `Left to pay for ${statement.year}`,
      figure: money(0),
      inWords: false,
      note: `You have paid all ${money(statement.due)} for ${statement.year}. Thank you.`,
    };
  }
  return {
    label: `Left to pay for ${statement.year}`,
    figure: money(statement.balance),
    inWords: false,
    note: `You have paid ${money(statement.paid)} of ${money(statement.due)}.`,
  };
}
