import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargesCard, chargedFor, dueMadeOf, paidPercent } from './chargesCard.ts';

const charges = { year: 2026, total: 18875 };
const statement = { year: 2026, due: 18875, paid: 8500, balance: 10375, recorded: true, beyond: 0 };

test('with payments recorded for the home, the card gives what is left and what was paid of the total', () => {
  assert.deepEqual(chargesCard(charges, statement, 2026), {
    label: 'Left to pay for 2026',
    figure: '$10,375',
    inWords: false,
    note: 'You have paid $8,500 of $18,875.',
  });
});

test('the card names the year of the charges, not "this year": it stays right on 1 January', () => {
  assert.equal(chargesCard(charges, statement, 2027).label, 'Left to pay for 2026');
});

test('paid in full is said as such, with thanks', () => {
  const card = chargesCard(charges, { ...statement, paid: 18875, balance: 0 }, 2026);
  assert.equal(card.figure, '$0');
  assert.equal(card.note, 'You have paid all $18,875 for 2026. Thank you.');
});

test('a home with no payment recorded gets its year and is never called unpaid', () => {
  assert.deepEqual(chargesCard(charges, { ...statement, paid: 0, balance: 18875, recorded: false }, 2026), {
    label: 'Your charges for 2026',
    figure: '$18,875',
    inWords: false,
    note: 'No payment is recorded for your home yet.',
  });
  // the same when no statement came with the charges at all
  assert.equal(chargesCard(charges, null, 2026).note, 'No payment is recorded for your home yet.');
});

test('amounts are whole dollars, as on the Charges page', () => {
  const card = chargesCard({ year: 2026, total: 9437.5 }, { year: 2026, due: 9437.5, paid: 1000.4, balance: 8437.1, recorded: true, beyond: 0 }, 2026);
  assert.equal(card.figure, '$8,437');
  assert.equal(card.note, 'You have paid $1,000 of $9,438.');
});

test('charges that are not published are said in words, never as $0', () => {
  assert.deepEqual(chargesCard(null, null, 2026), {
    label: 'Your charges for 2026',
    figure: 'Not published yet',
    inWords: true,
    note: 'Your charges are not published yet. Building management will post them here.',
  });
});

test('charges that could not be read are not reported as unpublished', () => {
  assert.deepEqual(chargesCard('failed', null, 2026), {
    label: 'Your charges for 2026',
    figure: 'Could not be read',
    inWords: true,
    note: 'Check your connection, then open this page again.',
  });
});

test('while the account is still being read, the card says so and shows no amount', () => {
  const card = chargesCard(undefined, null, 2026);
  assert.equal(card.inWords, true);
  assert.equal(card.figure, 'One moment');
  assert.doesNotMatch(card.figure + (card.note ?? ''), /\$/);
});

// ---------- the home's balance, as management last published it ----------

const balance = { asOf: '2026-12-02', total: 5555, advance: 0, lines: [{ id: 'maintenance', amount: 5555 }] };

test('with a balance published, the card gives what is due and the day it stands at', () => {
  assert.deepEqual(chargesCard(charges, null, 2026, balance), {
    label: 'Due payment',
    figure: '$5,555',
    inWords: false,
    note: 'As of 2 December 2026. Updated every week.',
  });
});

test('with a balance, the amount is what is due, and what was paid of the year is said beside it', () => {
  const card = chargesCard(charges, statement, 2026, balance);
  assert.equal(card.figure, '$5,555');
  assert.equal(card.note, 'As of 2 December 2026. You have paid $8,500 of $18,875 for 2026.');
});

test('a home that has paid its whole year is told so, and what is still due is named', () => {
  const all = { ...statement, paid: 18875, balance: 0 };
  assert.equal(
    chargesCard(charges, all, 2026, { ...balance, total: 700, lines: [{ id: 'fuel', amount: 700 }] }).note,
    'As of 2 December 2026. You have paid all $18,875 for 2026. Your due payment of $700 is for fuel.',
  );
  assert.equal(
    chargesCard(charges, all, 2026, { ...balance, total: 0 }).note,
    'Nothing is due as of 2 December 2026. You have paid all $18,875 for 2026. Thank you.',
  );
  assert.equal(
    chargesCard(charges, all, 2026, { ...balance, total: 0, advance: 2222 }).note,
    'Nothing is due as of 2 December 2026. You have paid all $18,875 for 2026. A fuel advance of $2,222 is asked as well.',
  );
});

test('a home that owes nothing is told so, with thanks', () => {
  const card = chargesCard(charges, null, 2026, { ...balance, total: 0 });
  assert.equal(card.figure, '$0');
  assert.equal(card.note, 'Nothing is due as of 2 December 2026. Thank you.');
});

test('an advance asked for fuel is named beside the amount due, not added to it', () => {
  assert.equal(
    chargesCard(charges, null, 2026, { ...balance, advance: 3333 }).note,
    'As of 2 December 2026. Updated every week. A fuel advance of $3,333 is asked as well.',
  );
  const nothingDue = chargesCard(charges, null, 2026, { ...balance, total: 0, advance: 2222 });
  assert.equal(nothingDue.figure, '$0');
  assert.equal(nothingDue.note, 'Nothing is due as of 2 December 2026. A fuel advance of $2,222 is asked as well.');
});

test('a balance is given even for a home whose charges for the year are not published', () => {
  assert.equal(chargesCard(null, null, 2026, balance).figure, '$5,555');
});

test('while the account is being read, or could not be, no balance is given', () => {
  assert.equal(chargesCard(undefined, null, 2026, null).figure, 'One moment');
  assert.equal(chargesCard('failed', null, 2026, null).figure, 'Could not be read');
});

// ---------- how the amount due is made, beside what is left of the year ----------

const part = (id: string, label: string, amount: number) => ({ id, label, amount });

test('when all that is due is of the year, there is nothing to explain', () => {
  const due = { total: 2075, lines: [part('maintenance', 'Operation and maintenance', 1200), part('fuelAdditional', 'Additional fuel budget', 875)] };
  assert.equal(dueMadeOf(due, { year: 2026, balance: 2075, beyond: 0 }), null);
  assert.equal(dueMadeOf({ total: 0, lines: [] }, { year: 2026, balance: 0, beyond: 0 }), null);
});

test('fuel and what is beyond the year are named, so that what is left of the year and what is due are not two answers', () => {
  const fuel = part('fuel', 'Fuel', 700);
  assert.equal(
    dueMadeOf({ total: 2775, lines: [fuel] }, { year: 2026, balance: 2075, beyond: 0 }),
    'Your due payment of $2,775 is $2,075 left for 2026 and $700 for fuel.',
  );
  assert.equal(
    dueMadeOf({ total: 22000, lines: [] }, { year: 2026, balance: 18875, beyond: 3125 }),
    'Your due payment of $22,000 is $18,875 left for 2026 and $3,125 not part of the 2026 charges.',
  );
  assert.equal(
    dueMadeOf({ total: 22700, lines: [fuel] }, { year: 2026, balance: 18875, beyond: 3125 }),
    'Your due payment of $22,700 is $18,875 left for 2026, $700 for fuel and $3,125 not part of the 2026 charges.',
  );
  assert.equal(dueMadeOf({ total: 700, lines: [fuel] }, { year: 2026, balance: 0, beyond: 0 }), 'Your due payment of $700 is for fuel.');
  assert.equal(dueMadeOf({ total: 300, lines: [] }, { year: 2026, balance: 0, beyond: 300 }), 'Your due payment of $300 is not part of the 2026 charges.');
});

test('the share paid is never rounded up to all of it, nor down to none of it', () => {
  assert.equal(paidPercent({ due: 18875, paid: 8500, balance: 10375 }), 45);
  assert.equal(paidPercent({ due: 18875, paid: 18837, balance: 38 }), 99);
  assert.equal(paidPercent({ due: 18875, paid: 38, balance: 18837 }), 1);
  assert.equal(paidPercent({ due: 18875, paid: 18875, balance: 0 }), 100);
  assert.equal(paidPercent({ due: 18875, paid: 0, balance: 18875 }), 0);
  assert.equal(paidPercent({ due: 0, paid: 0, balance: 0 }), 100);
});

test('what the paid figures are of is named: the installments, and the extra charges a home has', () => {
  const installment = { label: '1st installment', from: '2026-01-01' };
  assert.equal(chargedFor({ year: 2026, lines: [installment, { label: 'Additional fuel' }] }), '2026 installments and additional fuel');
  assert.equal(chargedFor({ year: 2026, lines: [installment] }), '2026 installments');
});
