// What each home still has to pay, as management's balance sheets give it: operation and
// maintenance to date, fuel, the additional fuel budget, and the advance asked for fuel 9/10. The
// amounts go further back than this year, so they stand on their own beside the year's charges.
// Management publishes the whole list again every week; it is kept in the database only.
import { z } from 'zod';

export type BalanceAmounts = { maintenance: number; fuel: number; fuelAdditional: number; fuelAdvance: number };
export type BalanceRow = BalanceAmounts & { asOf: Date };

export type DueBalance = {
  /** the day the amounts stand at */
  asOf: string;
  /** what the amount due is made of; what is not owed is left out */
  lines: { id: 'maintenance' | 'fuel' | 'fuelAdditional'; label: string; amount: number }[];
  total: number;
  /** asked in advance for fuel 9/10; on the sheet it stands outside the balance due, so it is not part of the total */
  advance: number;
};

const cents = (value: number) => Math.round(value * 100) / 100;

/** One home's balance as its owner sees it. */
export function dueBalance(row: BalanceRow): DueBalance {
  const lines: DueBalance['lines'] = [
    { id: 'maintenance', label: 'Operation and maintenance', amount: row.maintenance },
    { id: 'fuel', label: 'Fuel', amount: row.fuel },
    { id: 'fuelAdditional', label: 'Additional fuel budget', amount: row.fuelAdditional },
  ];
  return {
    asOf: row.asOf.toISOString().slice(0, 10),
    lines: lines.filter((line) => line.amount > 0),
    total: cents(lines.reduce((sum, line) => sum + line.amount, 0)),
    advance: row.fuelAdvance,
  };
}

const isDay = (value: string) => {
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const amount = z.number().min(0).max(10_000_000);

/** a week's list, as management publishes it */
export const publicationSchema = z.object({
  asOf: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isDay),
  /** the publication it was made from, as the list in force names itself; null when there was none */
  version: z.string().nullable(),
  balances: z
    .array(z.object({ unitId: z.string().min(1), maintenance: amount, fuel: amount, fuelAdditional: amount, fuelAdvance: amount }))
    .min(1),
});

const OLDEST_DAYS = 60;

/** Why the amounts cannot stand at this day, or null: not one to come (in Beirut), nor one long past. */
export function dateError(asOf: string, now: Date): string | null {
  const today = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Beirut' });
  if (asOf > today) return 'The date of the amounts is in the future';
  const days = (Date.parse(today) - Date.parse(asOf)) / 86_400_000;
  return days > OLDEST_DAYS ? 'The date of the amounts is more than two months ago' : null;
}

/** Whether a list was made from another publication than the one in force, which it would undo. */
export function isStale(version: string | null, current: Date | null): boolean {
  return version !== (current?.toISOString() ?? null);
}

const shippedSchema = z.object({
  asOf: publicationSchema.shape.asOf,
  homes: z.array(z.object({ home: z.string().min(1), maintenance: amount, fuel: amount, fuelAdditional: amount, fuelAdvance: amount })).min(1),
});
const homeKey = (value: string) => value.replace(/\s+/g, '').toUpperCase();

/**
 * What to publish of a list that ships with the code (sealed), or why nothing is. It is published
 * once: never over a list of the same day or later, which management may have corrected since.
 * A home that only the list or only the building has gets no balance and is named in `unmatched`.
 */
export function shippedList(
  list: unknown,
  units: { id: string; number: string }[],
  current: Date | null,
  now: Date,
): { asOf: string; rows: ({ unitId: string } & BalanceAmounts)[]; unmatched: string[] } | { skip: string } {
  const parsed = shippedSchema.safeParse(list);
  if (!parsed.success) return { skip: 'the file is not a list of homes with their amounts' };
  const { asOf, homes } = parsed.data;
  if (current && current.toISOString().slice(0, 10) >= asOf) return { skip: `a list of ${current.toISOString().slice(0, 10)} is already published` };
  const wrongDate = dateError(asOf, now);
  if (wrongDate) return { skip: wrongDate };
  const given = new Set(homes.map(({ home }) => homeKey(home)));
  const known = new Map(units.map((unit) => [homeKey(unit.number), unit.id]));
  if (given.size !== homes.length || known.size !== units.length) return { skip: 'a home is in the list or the building more than once' };
  const rows = homes.flatMap(({ home, ...amounts }) => {
    const unitId = known.get(homeKey(home));
    return unitId ? [{ unitId, ...amounts }] : [];
  });
  if (rows.length === 0) return { skip: 'no home of the list is in the building' };
  const unmatched = [
    ...homes.filter(({ home }) => !known.has(homeKey(home))).map(({ home }) => home),
    ...units.filter((unit) => !given.has(homeKey(unit.number))).map((unit) => unit.number.replace(/\s+/g, ' ').trim()),
  ];
  return { asOf, rows, unmatched };
}

/** Why a list's homes cannot be published, or null: every home of the building is given, once. */
export function publicationError(unitIds: string[], known: string[]): string | null {
  const given = new Set(unitIds);
  if (given.size !== unitIds.length) return 'A home is in the list more than once';
  if (unitIds.some((id) => !known.includes(id))) return 'The list has a home that is not in the building';
  if (given.size !== known.length) return 'The list must give every home, so that none keeps an older balance';
  return null;
}
