import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildingShares, sharesIn, statementFor, statementFromBalance, statementOn, type HomeCharges, type PaymentRecord } from './installments';

// a made-up sheet of three homes, read in place of the real one (the sheet is read on first use)
const sheet = path.join(mkdtempSync(path.join(tmpdir(), 'gv-sheet-')), 'installments.json');
writeFileSync(
  sheet,
  JSON.stringify([
    { block: 'A', number: '3 A1', sharePerThousand: 25, total: 17000, first: 8500, second: 8500 },
    { block: 'B', number: '0/1 B', sharePerThousand: 40, total: 27200, first: 13600, second: 13600 },
    { block: 'C', number: '2 C1', sharePerThousand: 17, total: 11560, first: 5780, second: 5780 },
    // a row whose share was left empty in the sheet
    { block: 'C', number: '9/10 C2', total: 0, first: 0, second: 0 },
  ]),
);
process.env.INSTALLMENTS_JSON_FILE = sheet;

// a made-up home: two installments of 8,500 and 1,875 of additional fuel
const charges: HomeCharges = {
  year: 2026,
  sharePerThousand: 25,
  maintenance: 17000,
  installments: [
    { id: '2026-1', label: '1st installment', from: '2026-01-01', to: '2026-06-30', amount: 8500 },
    { id: '2026-2', label: '2nd installment', from: '2026-06-30', to: '2026-12-31', amount: 8500 },
  ],
  extras: [{ id: '2026-fuel', label: 'Additional fuel', note: 'Common areas', amount: 1875 }],
  total: 18875,
};
const pay = (line: string, amount: number, day: string): PaymentRecord => ({
  id: `${line}-${day}-${amount}`,
  line,
  amount,
  paidOn: new Date(`${day}T12:00:00Z`),
  method: null,
  note: null,
});
const statuses = (payments: PaymentRecord[], recorded?: boolean) => statementFor(charges, payments, recorded).lines.map((line) => line.status);

test('a home with no payment recorded is not called unpaid: other homes being recorded does not change that', () => {
  const statement = statementFor(charges, []);
  assert.equal(statement.recorded, false);
  assert.deepEqual(statuses([]), ['NOT_RECORDED', 'NOT_RECORDED', 'NOT_RECORDED']);
  assert.equal(statement.due, 18875);
  assert.equal(statement.paid, 0);
});

test('once a payment is recorded for the home, each charge is paid, part paid or not paid', () => {
  const payments = [pay('2026-1', 8500, '2026-03-01'), pay('2026-2', 3000, '2026-09-01')];
  const statement = statementFor(charges, payments);
  assert.equal(statement.recorded, true);
  assert.deepEqual(statuses(payments), ['PAID', 'PART', 'DUE']);
  assert.equal(statement.paid, 11500);
  assert.equal(statement.balance, 7375);
});

test('several payments towards one charge add up', () => {
  const statement = statementFor(charges, [pay('2026-1', 4000, '2026-02-01'), pay('2026-1', 4500, '2026-04-01')]);
  assert.equal(statement.lines[0].paid, 8500);
  assert.equal(statement.lines[0].status, 'PAID');
});

test('paying more than a charge leaves nothing on it and takes nothing off the others', () => {
  const statement = statementFor(charges, [pay('2026-1', 9000, '2026-03-01')]);
  assert.equal(statement.lines[0].balance, 0);
  assert.equal(statement.lines[0].status, 'PAID');
  assert.equal(statement.balance, 8500 + 1875);
});

test('amounts are kept to the cent', () => {
  const statement = statementFor(charges, [pay('2026-fuel', 0.1, '2026-05-01'), pay('2026-fuel', 0.2, '2026-05-02')]);
  assert.equal(statement.lines[2].paid, 0.3);
  assert.equal(statement.lines[2].balance, 1874.7);
});

test('payments are listed newest first, each with the name of its charge and its day', () => {
  const statement = statementFor(charges, [pay('2026-1', 8500, '2026-03-01'), pay('2026-fuel', 1875, '2026-10-15')]);
  assert.deepEqual(
    statement.payments.map((payment) => [payment.lineLabel, payment.paidOn]),
    [
      ['Additional fuel', '2026-10-15'],
      ['1st installment', '2026-03-01'],
    ],
  );
});

test('management sees every home as recorded, so a home that has paid nothing reads as not paid on its board', () => {
  assert.deepEqual(statuses([], true), ['DUE', 'DUE', 'DUE']);
});

test("the building's shares: each home's share, and all of them added up", () => {
  const shares = buildingShares();
  assert.equal(shares?.of('A', '3 A1'), 25);
  assert.equal(shares?.of('B', '0/1 B'), 40);
  assert.equal(shares?.total, 82);
});

test('a home is found whatever the spacing or the case it is written in', () => {
  assert.equal(buildingShares()?.of(' a ', '3  a1'), 25);
});

test('a home that is not in the sheet has no share', () => {
  assert.equal(buildingShares()?.of('Z', '99'), null);
});

test('a row whose share was left empty counts as no share, and does not spoil the total', () => {
  assert.equal(buildingShares()?.of('C', '9/10 C2'), null);
  assert.equal(buildingShares()?.total, 82);
});

test('a sheet in which no home has a share gives no shares at all', () => {
  assert.equal(sharesIn([]), null);
  assert.equal(sharesIn([{ block: 'A', number: '3 A1', sharePerThousand: 0 }]), null);
});

// ---------- what was paid, worked out from what is left ----------

const left = (maintenance: number, fuelAdditional = 0) => ({ maintenance, fuel: 0, fuelAdditional, fuelAdvance: 0 });
/** each line's paid, left and status */
const settled = (maintenance: number, fuelAdditional = 0, of: HomeCharges = charges) =>
  statementFromBalance(of, left(maintenance, fuelAdditional), []).lines.map((line) => [line.paid, line.balance, line.status]);

test('from a balance: what is not left was paid', () => {
  const statement = statementFromBalance(charges, left(0, 0), []);
  assert.deepEqual(statement.lines.map((line) => line.status), ['PAID', 'PAID', 'PAID']);
  assert.deepEqual([statement.due, statement.paid, statement.balance, statement.beyond], [18875, 18875, 0, 0]);
  assert.equal(statement.recorded, true);
});

test('from a balance: money pays the oldest installment first, so what is left is of the latest', () => {
  assert.deepEqual(settled(1200), [
    [8500, 0, 'PAID'],
    [7300, 1200, 'PART'],
    [1875, 0, 'PAID'],
  ]);
  assert.deepEqual(settled(10000), [
    [7000, 1500, 'PART'],
    [0, 8500, 'DUE'],
    [1875, 0, 'PAID'],
  ]);
  assert.deepEqual(settled(17000).slice(0, 2), [
    [0, 8500, 'DUE'],
    [0, 8500, 'DUE'],
  ]);
});

test('from a balance: the additional fuel is its own charge, paid apart from the maintenance', () => {
  assert.deepEqual(settled(0, 1875)[2], [0, 1875, 'DUE']);
  assert.deepEqual(settled(0, 875)[2], [1000, 875, 'PART']);
  const statement = statementFromBalance(charges, left(1200, 875), []);
  assert.deepEqual([statement.paid, statement.balance], [16800, 2075]);
});

test('from a balance: more left than the year was charged is kept apart, never a negative payment', () => {
  const statement = statementFromBalance(charges, left(20000, 2000), []);
  assert.deepEqual(statement.lines.map((line) => [line.paid, line.balance]), [
    [0, 8500],
    [0, 8500],
    [0, 1875],
  ]);
  assert.deepEqual([statement.paid, statement.balance, statement.beyond], [0, 18875, 3125]);
});

test('from a balance: fuel and its advance are no part of the year, since no charge for them is held', () => {
  const statement = statementFromBalance(charges, { ...left(0), fuel: 700, fuelAdvance: 900 }, []);
  assert.deepEqual([statement.paid, statement.balance, statement.beyond], [18875, 0, 0]);
});

test('from a balance: a home with no additional fuel charged has what is asked for it kept apart', () => {
  const statement = statementFromBalance({ ...charges, extras: [], total: 17000 }, left(0, 300), []);
  assert.deepEqual([statement.lines.length, statement.paid, statement.beyond], [2, 17000, 300]);
});

test('from a balance: installments written a dollar off the year still add up to it, and to what is left', () => {
  const halves = (half: number): HomeCharges => ({
    ...charges,
    maintenance: 17001,
    installments: charges.installments.map((item) => ({ ...item, amount: half })),
    total: 18876,
  });
  for (const half of [8501, 8500]) {
    const of = halves(half);
    // nothing paid at all
    const whole = statementFromBalance(of, left(17001, 1875), []);
    assert.deepEqual([whole.due, whole.paid, whole.balance, whole.beyond], [18876, 0, 18876, 0]);
    assert.deepEqual(whole.lines.map((line) => line.status), ['DUE', 'DUE', 'DUE']);
    // the first half paid as written
    const first = statementFromBalance(of, left(17001 - half), []);
    assert.deepEqual(first.lines.map((line) => line.status), ['PAID', 'DUE', 'PAID']);
    assert.equal(first.balance, 17001 - half);
    // a dollar left is a dollar left
    assert.deepEqual([settled(1, 0, of)[1][1], settled(1, 0, of)[1][2]], [1, 'PART']);
  }
  // nor is a dollar of additional fuel lost
  assert.equal(statementFromBalance(halves(8501), left(0, 1876), []).beyond, 1);
});

test('what was paid is worked out only from a balance of the same year as the charges', () => {
  const on = (day: string) => ({ ...left(8500), asOf: new Date(`${day}T12:00:00Z`) });
  const paid = [pay('2026-1', 4000, '2026-02-01')];
  assert.equal(statementOn(charges, on('2026-12-31'), paid).paid, 10375);
  // a later year's balance holds that year's charges too: it tells nothing of what was paid for this one
  const later = statementOn(charges, on('2027-01-05'), paid);
  assert.deepEqual([later.recorded, later.lines[0].status], [false, 'NOT_RECORDED']);
  // with no balance, the payments recorded tell
  assert.deepEqual([statementOn(charges, null, paid).recorded, statementOn(charges, null, paid).paid], [true, 4000]);
  assert.equal(statementOn(charges, null, []).recorded, false);
});

test('from a balance: figures are kept to the cent', () => {
  assert.deepEqual(settled(0.1 + 0.2)[1], [8499.7, 0.3, 'PART']);
});

test('from a balance: the payments recorded are listed, and change no figure', () => {
  const statement = statementFromBalance(charges, left(1200), [pay('2026-1', 4000, '2026-02-01')]);
  assert.equal(statement.paid, 17675);
  assert.deepEqual(statement.payments.map((payment) => [payment.lineLabel, payment.amount]), [['1st installment', 4000]]);
});
