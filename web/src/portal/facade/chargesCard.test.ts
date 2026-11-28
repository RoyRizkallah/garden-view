import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargesCard } from './chargesCard.ts';

const charges = { year: 2026, total: 18875 };
const statement = { year: 2026, due: 18875, paid: 8500, balance: 10375, recorded: true };

test('with payments recorded, the card gives what is left and what was paid of the total', () => {
  assert.deepEqual(chargesCard(charges, statement, 2026), {
    label: 'Left to pay this year',
    figure: '$10,375',
    inWords: false,
    note: 'You have paid $8,500 of $18,875.',
  });
});

test('paid in full is said as such, with thanks', () => {
  const card = chargesCard(charges, { ...statement, paid: 18875, balance: 0 }, 2026);
  assert.equal(card.figure, '$0');
  assert.equal(card.note, 'You have paid all $18,875 for 2026. Thank you.');
});

test('before management records payments, the card gives the year and never calls anything unpaid', () => {
  assert.deepEqual(chargesCard(charges, { ...statement, paid: 0, balance: 18875, recorded: false }, 2026), {
    label: 'Your charges for 2026',
    figure: '$18,875',
    inWords: false,
    note: 'Payments are not recorded here yet.',
  });
  // the same when no statement came with the charges at all
  assert.equal(chargesCard(charges, null, 2026).note, 'Payments are not recorded here yet.');
});

test('charges that are not published are said in words, never as $0', () => {
  assert.deepEqual(chargesCard(null, null, 2026), {
    label: 'Your charges for 2026',
    figure: 'Not published yet',
    inWords: true,
    note: 'Your charges are not published yet. Building management will post them here.',
  });
});

test('while the account is still being read, the card says so and shows no amount', () => {
  const card = chargesCard(undefined, null, 2026);
  assert.equal(card.inWords, true);
  assert.equal(card.figure, 'One moment');
  assert.doesNotMatch(card.figure + (card.note ?? ''), /\$/);
});
