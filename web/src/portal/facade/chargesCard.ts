// What the Home page's main card says about a home's charges, in each state the account can be
// in. Pure, so every state is tested: nothing is ever called unpaid, or shown as $0, by default.

import { usd } from '../format.ts';

type Charges = { year: number; total: number };
type Statement = { year: number; due: number; paid: number; balance: number; recorded: boolean };

export type ChargesCard = {
  label: string;
  /** an amount, or a few words when there is no amount to show */
  figure: string;
  inWords: boolean;
  note: string;
};

/**
 * @param charges the home's charges for the year; `null` when management has not published them, `undefined` while loading
 * @param statement what was paid towards them; payments count only once management records them (`recorded`)
 * @param thisYear the year to name while nothing is known yet
 */
export function chargesCard(charges: Charges | null | undefined, statement: Statement | null, thisYear: number): ChargesCard {
  if (charges === undefined) {
    return { label: `Your charges for ${thisYear}`, figure: 'One moment', inWords: true, note: 'Reading your account.' };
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
      figure: usd.format(charges.total),
      inWords: false,
      note: 'Payments are not recorded here yet.',
    };
  }
  if (statement.balance <= 0) {
    return {
      label: 'Left to pay this year',
      figure: usd.format(0),
      inWords: false,
      note: `You have paid all ${usd.format(statement.due)} for ${statement.year}. Thank you.`,
    };
  }
  return {
    label: 'Left to pay this year',
    figure: usd.format(statement.balance),
    inWords: false,
    note: `You have paid ${usd.format(statement.paid)} of ${usd.format(statement.due)}.`,
  };
}
