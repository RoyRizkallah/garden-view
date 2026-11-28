import assert from 'node:assert/strict';
import { test } from 'node:test';
import { budgetDifference } from './budgetWords.ts';

test('a larger budget says by how much, against what was approved, and why', () => {
  assert.equal(
    budgetDifference(550000, 625005, ['Additional fuel this year, charged to the homes']),
    '$75,005 more than the $550,000 first approved: Additional fuel this year, charged to the homes.',
  );
});

test('an unchanged budget says so', () => {
  assert.equal(budgetDifference(550000, 550000, []), 'The same as the $550,000 first approved.');
});

test('a smaller budget says less, and needs no reason to be a sentence', () => {
  assert.equal(budgetDifference(550000, 540000, []), '$10,000 less than the $550,000 first approved.');
});

test('several reasons are joined, and a reason that ends in a full stop does not double it', () => {
  assert.equal(
    budgetDifference(100000, 103000, ['More fuel.', 'A new guard post']),
    '$3,000 more than the $100,000 first approved: More fuel; A new guard post.',
  );
});
