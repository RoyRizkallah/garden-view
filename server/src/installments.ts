// Each home's charges for the year, from management's sheets, by apartment (no names):
//  - "1st & 2nd Installment 2026" (prisma/data/installments-2026.json): the home's share (per
//    thousand), the year's maintenance and its two half-year installments;
//  - "Fuel Additional Budget, common areas" (prisma/data/fuel-additional-2026.json): the home's
//    part of the extra fuel for the year.
// Either may be a sealed .seed copy when the server has RESIDENTS_SEED_KEY. A resident is only ever
// given the rows for their own home. What a home has paid is recorded by management as Payment
// rows, each naming the line it pays (see statementFor).
import type { BalanceAmounts, BalanceRow } from './balances';
import { loadDataJson } from './sealed';

export type Installment = { id: string; label: string; from: string; to: string; amount: number };
/** a charge on top of the maintenance, such as the additional fuel */
export type ExtraCharge = { id: string; label: string; note: string; amount: number };
export type HomeCharges = {
  year: number;
  sharePerThousand: number;
  /** the year's maintenance, paid in the two installments */
  maintenance: number;
  installments: Installment[];
  extras: ExtraCharge[];
  /** everything for the year: maintenance and extras */
  total: number;
};

type Row = { block: string; number: string; sharePerThousand: number; total: number; first: number; second: number };
type FuelRow = { block: string; number: string; sharePerThousand: number; amount: number };

export const YEAR = 2026;
/** the names payments use for each line of the year's charges */
export const LINES = { first: `${YEAR}-1`, second: `${YEAR}-2`, fuel: `${YEAR}-fuel` } as const;

const normal = (value: string) => value.replace(/\s+/g, ' ').trim().toUpperCase();
const isHome = (block: string, number: string) => (item: { block: string; number: string }) =>
  normal(item.block) === normal(block) && normal(item.number) === normal(number);
const fuelRows = () => loadDataJson<FuelRow[]>(`fuel-additional-${YEAR}`, 'FUEL_JSON_FILE');

/** what the homes are charged in all for the additional fuel this year; null without the sheet */
export function fuelAdditionalTotal(): number | null {
  const rows = fuelRows();
  return rows ? rows.reduce((sum, row) => sum + row.amount, 0) : null;
}

/** One home's charges for the year, or null when the maintenance sheet has no row for it (or cannot be opened). */
export function chargesFor(block: string, number: string): HomeCharges | null {
  const row = loadDataJson<Row[]>(`installments-${YEAR}`, 'INSTALLMENTS_JSON_FILE')?.find(isHome(block, number));
  if (!row) return null;
  const fuel = fuelRows()?.find(isHome(block, number));
  const extras: ExtraCharge[] = fuel
    ? [{ id: LINES.fuel, label: 'Additional fuel', note: 'Common areas, your share of the extra fuel this year', amount: fuel.amount }]
    : [];
  return {
    year: YEAR,
    sharePerThousand: row.sharePerThousand,
    maintenance: row.total,
    installments: [
      { id: LINES.first, label: '1st installment', from: `${YEAR}-01-01`, to: `${YEAR}-06-30`, amount: row.first },
      { id: LINES.second, label: '2nd installment', from: `${YEAR}-06-30`, to: `${YEAR}-12-31`, amount: row.second },
    ],
    extras,
    total: row.total + extras.reduce((sum, extra) => sum + extra.amount, 0),
  };
}

/** every home's share of the building (per thousand), and all of them added up */
export type BuildingShares = { total: number; of(block: string, number: string): number | null };

/**
 * The shares written in a sheet's rows. A row whose share was left empty (or is not above zero)
 * counts as no share; null when no home has one, since there is then nothing to weigh against.
 */
export function sharesIn(rows: { block: string; number: string; sharePerThousand?: number }[]): BuildingShares | null {
  const share = (row?: { sharePerThousand?: number }) =>
    typeof row?.sharePerThousand === 'number' && row.sharePerThousand > 0 ? row.sharePerThousand : null;
  const total = rows.reduce((sum, row) => sum + (share(row) ?? 0), 0);
  if (total <= 0) return null;
  return { total, of: (block, number) => share(rows.find(isHome(block, number))) };
}

/** The building's shares from the year's maintenance sheet, which a home's vote weighs by; null when the sheet cannot be read. */
export function buildingShares(): BuildingShares | null {
  const rows = loadDataJson<Row[]>(`installments-${YEAR}`, 'INSTALLMENTS_JSON_FILE');
  return rows ? sharesIn(rows) : null;
}

export type PaymentRecord = { id: string; line: string; amount: number; paidOn: Date; method: string | null; note: string | null };
export type LineStatus = 'PAID' | 'PART' | 'DUE' | 'NOT_RECORDED';
export type StatementLine = {
  id: string;
  label: string;
  /** the half-year an installment covers; none for an extra charge */
  from?: string;
  to?: string;
  note?: string;
  amount: number;
  paid: number;
  balance: number;
  status: LineStatus;
};
export type Statement = {
  year: number;
  lines: StatementLine[];
  due: number;
  paid: number;
  balance: number;
  /** what the home has paid is known: until then nothing of its is called unpaid */
  recorded: boolean;
  /** still due beyond what the year was charged, such as an older debt; only a balance tells it */
  beyond: number;
  payments: Array<{ id: string; line: string; lineLabel: string; amount: number; paidOn: string; method: string | null; note: string | null }>;
};

const cents = (value: number) => Math.round(value * 100) / 100;

const linesOf = (charges: HomeCharges) => [
  ...charges.installments.map(({ id, label, from, to, amount }) => ({ id, label, from, to, amount })),
  ...charges.extras.map(({ id, label, note, amount }) => ({ id, label, note, amount })),
];

/** the statement its lines add up to, with the payments newest first */
function statementOf(year: number, lines: StatementLine[], payments: PaymentRecord[], recorded: boolean, beyond: number): Statement {
  const labelOf = new Map(lines.map((line) => [line.id, line.label]));
  const total = (pick: (line: StatementLine) => number) => cents(lines.reduce((sum, line) => sum + pick(line), 0));
  return {
    year,
    lines,
    due: total((line) => line.amount),
    paid: total((line) => line.paid),
    balance: total((line) => line.balance),
    recorded,
    beyond,
    payments: [...payments]
      .sort((a, b) => b.paidOn.getTime() - a.paidOn.getTime())
      .map((payment) => ({
        id: payment.id,
        line: payment.line,
        lineLabel: labelOf.get(payment.line) ?? payment.line,
        amount: payment.amount,
        paidOn: payment.paidOn.toISOString().slice(0, 10),
        method: payment.method,
        note: payment.note,
      })),
  };
}

/**
 * A home's statement for the year: each line's amount, what has been paid towards it and what is
 * left, the totals, and the payments themselves, newest first.
 *
 * `recorded` says whether this home's payments are on record. By default it is true once the
 * home has a payment: until then no line of its is called due, it is "not recorded", so a home
 * that has paid is never shown as owing merely because management has entered other homes first.
 * Management's own board passes true: there, a home with nothing entered does read as not paid.
 */
export function statementFor(charges: HomeCharges, payments: PaymentRecord[], recorded = payments.length > 0): Statement {
  const lines = linesOf(charges).map((line): StatementLine => {
    const paid = cents(payments.filter((payment) => payment.line === line.id).reduce((sum, payment) => sum + payment.amount, 0));
    const balance = cents(Math.max(0, line.amount - paid));
    const status: LineStatus = !recorded ? 'NOT_RECORDED' : balance <= 0 ? 'PAID' : paid > 0 ? 'PART' : 'DUE';
    return { ...line, paid, balance, status };
  });
  return statementOf(charges.year, lines, payments, recorded, 0);
}

/**
 * The same statement worked out from what management's balance says is left: what is not left was
 * paid. Money pays the oldest charge first, so what is left of the maintenance is of the latest
 * installment; what is left beyond the year's charges is apart (`beyond`). Fuel and its advance
 * are no part of it: no sheet gives what was charged for them, so what was paid is not known.
 */
export function statementFromBalance(charges: HomeCharges, balance: BalanceAmounts, payments: PaymentRecord[]): Statement {
  // the sheet writes each installment in whole dollars, and together they can miss the year by one:
  // the last is what the others leave of it, so that the lines add up to the year and to the balance
  const last = charges.installments.length - 1;
  const others = charges.installments.slice(0, last).reduce((sum, item) => sum + item.amount, 0);
  const installments = charges.installments.map((item, i) => (i === last ? { ...item, amount: cents(charges.maintenance - others) } : item));

  const leftOn = new Map<string, number>();
  let left = balance.maintenance;
  for (const item of [...installments].reverse()) {
    const here = Math.min(left, item.amount);
    leftOn.set(item.id, here);
    left -= here;
  }
  const fuel = charges.extras.find((extra) => extra.id === LINES.fuel);
  if (fuel) leftOn.set(fuel.id, Math.min(balance.fuelAdditional, fuel.amount));

  const lines = linesOf({ ...charges, installments }).map((line): StatementLine => {
    const owed = cents(leftOn.get(line.id) ?? 0);
    const paid = cents(line.amount - owed);
    return { ...line, paid, balance: owed, status: owed <= 0 ? 'PAID' : paid > 0 ? 'PART' : 'DUE' };
  });
  const beyond = cents(balance.maintenance + balance.fuelAdditional - lines.reduce((sum, line) => sum + line.balance, 0));
  return statementOf(charges.year, lines, payments, true, beyond);
}

/**
 * A home's statement as its balance tells it or, with none published, as its recorded payments do.
 * A balance of another year holds that year's charges too: it does not tell what was paid for this
 * one, so nothing is called paid or unpaid.
 */
export function statementOn(charges: HomeCharges, balance: BalanceRow | null, payments: PaymentRecord[]): Statement {
  if (!balance) return statementFor(charges, payments);
  return balance.asOf.getUTCFullYear() === charges.year ? statementFromBalance(charges, balance, payments) : statementFor(charges, payments, false);
}
