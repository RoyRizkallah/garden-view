// What the Home page's main card says about a home's charges, in each state the account can be
// in. Pure, so every state is tested: nothing is ever called unpaid, or shown as $0, by default.

type Charges = { year: number; total: number };
type Statement = { year: number; due: number; paid: number; balance: number; recorded: boolean; beyond: number };
type Balance = { asOf: string; total: number; advance: number; lines: { id: string; amount: number }[] };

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

/** what was paid of the year, in words */
const paidWords = (statement: Statement) =>
  statement.balance <= 0
    ? `You have paid all ${money(statement.due)} for ${statement.year}.`
    : `You have paid ${money(statement.paid)} of ${money(statement.due)} for ${statement.year}.`;

/** what the paid figures are of: the year's installments, and the extra charges a home has */
export function chargedFor(statement: { year: number; lines: { label: string; from?: string }[] }): string {
  const extras = statement.lines.filter((line) => !line.from).map((line) => line.label.toLowerCase());
  return `${statement.year} ${['installments', ...extras].join(' and ')}`;
}

/** how much of the year is paid, in whole percents: 100 only when nothing is left, 0 only when nothing was paid */
export function paidPercent(statement: { due: number; paid: number; balance: number }): number {
  if (statement.balance <= 0) return 100;
  if (statement.paid <= 0) return 0;
  return Math.min(99, Math.max(1, Math.round((statement.paid / statement.due) * 100)));
}

/**
 * How the amount due is made of what is left for the year and of what is not the year's (fuel, an
 * older debt), so that the two amounts are never read as two answers; null when they are one.
 */
export function dueMadeOf(
  balance: { total: number; lines: { id: string; amount: number }[] },
  statement: { year: number; balance: number; beyond: number },
): string | null {
  const fuel = balance.lines.find((line) => line.id === 'fuel')?.amount ?? 0;
  if (fuel <= 0 && statement.beyond <= 0) return null;
  const parts = [
    { amount: statement.balance, what: `left for ${statement.year}` },
    { amount: fuel, what: 'for fuel' },
    { amount: statement.beyond, what: `not part of the ${statement.year} charges` },
  ].filter((part) => part.amount > 0);
  const said = parts.length === 1 ? [parts[0].what] : parts.map((part) => `${money(part.amount)} ${part.what}`);
  const last = said.pop();
  return `Your due payment of ${money(balance.total)} is ${said.length > 0 ? `${said.join(', ')} and ` : ''}${last}.`;
}

/**
 * @param charges the home's charges for the year; `null` when management has not published them,
 *   `'failed'` when they could not be read, `undefined` while loading
 * @param statement what was paid towards them; it counts only once that is known for this home
 *   (`recorded`), from its balance or from a payment management recorded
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
    const paid = statement?.recorded ? paidWords(statement) : '';
    // the year is paid, yet something is due: say what it is
    const apart = statement?.recorded && statement.balance <= 0 ? dueMadeOf(balance, statement) : null;
    const note =
      balance.total > 0
        ? [`As of ${when}.`, paid || 'Updated every week.', apart, advance]
        : [`Nothing is due as of ${when}.`, paid, advance || 'Thank you.'];
    return { label: 'Due payment', figure: money(balance.total), inWords: false, note: note.filter(Boolean).join(' ') };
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
