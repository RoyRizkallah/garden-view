import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargesCard } from './chargesCard.ts';

const charges = { year: 2026, total: 18875 };
const statement = { year: 2026, due: 18875, paid: 8500, balance: 10375, recorded: true };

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
  const card = chargesCard({ year: 2026, total: 9437.5 }, { year: 2026, due: 9437.5, paid: 1000.4, balance: 8437.1, recorded: true }, 2026);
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

const balance = { asOf: '2026-12-02', total: 5555, advance: 0 };

test('with a balance published, the card gives what is due and the day it stands at', () => {
  assert.deepEqual(chargesCard(charges, null, 2026, balance), {
    label: 'Due payment',
    figure: '$5,555',
    inWords: false,
    note: 'As of 2 December 2026. Updated every week.',
  });
});

test('the balance is the one amount given: payments recorded for the year do not give another', () => {
  assert.equal(chargesCard(charges, statement, 2026, balance).figure, '$5,555');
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
