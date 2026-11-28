import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statementFor, type HomeCharges, type PaymentRecord } from './installments';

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
