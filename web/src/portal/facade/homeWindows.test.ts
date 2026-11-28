import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLOCKS, LEVELS, homeWindows } from './homeWindows.ts';

test('a simplex in the first stack of Block A is the two left windows of its level', () => {
  assert.deepEqual(homeWindows('A', 'A1', [4]), [
    { block: 'A', column: 0, level: 4 },
    { block: 'A', column: 1, level: 4 },
  ]);
});

test('a penthouse duplex in the second stack of Block C is four windows on two levels', () => {
  const cells = homeWindows('C', 'C2', [9, 10]);
  assert.equal(cells.length, 4);
  assert.deepEqual([...new Set(cells.map((cell) => cell.column))].sort(), [2, 3]);
  assert.deepEqual([...new Set(cells.map((cell) => cell.level))].sort((a, b) => a - b), [9, 10]);
});

test('Block B has one stack: a duplex there is both columns on both levels', () => {
  const cells = homeWindows('B', 'B', [3, 4]);
  assert.equal(cells.length, 4);
  assert.deepEqual([...new Set(cells.map((cell) => cell.column))].sort(), [0, 1]);
});

test('an unknown block, an unknown stack or a level outside the building marks nothing', () => {
  assert.deepEqual(homeWindows('Z', 'A1', [4]), []);
  assert.deepEqual(homeWindows('A', 'A9', [4]), []);
  assert.deepEqual(homeWindows('A', 'A1', [42]), []);
});

test('the building is three blocks of eleven levels: A and C four windows wide, B two', () => {
  assert.equal(LEVELS, 11);
  assert.deepEqual(BLOCKS.map((block) => [block.id, block.columns]), [['A', 4], ['B', 2], ['C', 4]]);
});
