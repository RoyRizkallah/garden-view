import assert from 'node:assert/strict';
import { test } from 'node:test';
import { draftOf, draftsFromPaste, parseBalances, readAmount, unfinishedHomes } from './balancePaste.ts';

// made-up homes and amounts
const homes = [
  { unitId: 'z1', number: '1 Z1' },
  { unitId: 'z2', number: '2/3 Z' },
];

test('one home per line: the apartment, then its four amounts, as copied from a spreadsheet', () => {
  const { amounts, problems } = parseBalances('1 Z1\t11\t0\t222\t3333\n2/3 Z\t0\t44\t0\t0\n', homes);
  assert.deepEqual(problems, []);
  assert.deepEqual(amounts.get('z1'), { maintenance: 11, fuel: 0, fuelAdditional: 222, fuelAdvance: 3333 });
  assert.deepEqual(amounts.get('z2'), { maintenance: 0, fuel: 44, fuelAdditional: 0, fuelAdvance: 0 });
});

test('amounts are read as a sheet writes them: dollar signs, thousands, cents, dashes and empty cells', () => {
  const { amounts, problems } = parseBalances('1 Z1\t$1,111.50\t -\t\t$ 3,333 \r\n', homes);
  assert.deepEqual(problems, []);
  assert.deepEqual(amounts.get('z1'), { maintenance: 1111.5, fuel: 0, fuelAdditional: 0, fuelAdvance: 3333 });
  assert.equal(readAmount('1,234,567'), 1234567);
  assert.equal(readAmount(' $ - '), 0);
});

test('an amount written any other way is refused rather than read as a different amount', () => {
  for (const text of ['1111,50', '333,5', '12,5', '1.111,50', '1.111', '100 200', '$', ',', '1,23', '12,34,567', '1e3', '5%', '-5', '(5)', 'abc']) {
    assert.equal(readAmount(text), null, text);
  }
  assert.match(parseBalances('1 Z1;1111,50;18,25;0;0', homes).problems[0], /1111,50/);
});

test('a cell of the table left empty is not an amount: 0 has to be written', () => {
  assert.equal(readAmount(''), null);
  assert.equal(readAmount('0'), 0);
});

test('a home is recognised whatever the spaces or the case, and semicolons separate as well as tabs', () => {
  assert.equal(parseBalances('1z1;10;20;30;40', homes).amounts.get('z1')?.fuelAdvance, 40);
});

test('a line that cannot be read is named, never dropped in silence, and changes nothing', () => {
  const { amounts, problems } = parseBalances('9 Z9\t1\t2\t3\t4\n1 Z1\t1\t2\t3\n2/3 Z\t1\tabout 20\t0\t0\n', homes);
  assert.equal(amounts.size, 0);
  assert.equal(problems.length, 3);
  assert.match(problems[0], /Line 1.*9 Z9/);
  assert.match(problems[1], /Line 2.*four amounts/);
  assert.match(problems[2], /Line 3.*about 20/);
});

test('a home given twice is named, and neither line is taken: which one is right cannot be known', () => {
  const { amounts, problems } = parseBalances('1 Z1\t1\t0\t0\t0\n1 Z1\t2\t0\t0\t0', homes);
  assert.equal(amounts.has('z1'), false);
  assert.match(problems[0], /Line 2.*already/);
});

test('empty lines are skipped', () => {
  assert.deepEqual(parseBalances('\n  \n\t\t\n', homes).problems, []);
});

test('a home that was never published starts empty, not at 0: nobody is told "nothing is due" by default', () => {
  assert.deepEqual(draftOf(null), { maintenance: '', fuel: '', fuelAdditional: '', fuelAdvance: '' });
  assert.equal(draftOf({ maintenance: 0, fuel: 7, fuelAdditional: 0, fuelAdvance: 0 }).fuel, '7');
});

test('a paste is the whole list: a home it leaves out or could not read is emptied, not kept at last week’s amounts', () => {
  const { amounts } = parseBalances('1 Z1\t1\t2\t3\t4\n2/3 Z\t1\toops\t0\t0', homes);
  const drafts = draftsFromPaste(amounts, homes);
  assert.equal(drafts.z1.fuel, '2');
  assert.deepEqual(drafts.z2, draftOf(null));
  assert.deepEqual(unfinishedHomes(drafts, homes), ['2/3 Z']);
});

test('a list is finished when every amount of every home can be read', () => {
  const zero = { maintenance: 0, fuel: 0, fuelAdditional: 0, fuelAdvance: 0 };
  assert.deepEqual(unfinishedHomes({ z1: draftOf(zero), z2: draftOf(zero) }, homes), []);
  assert.deepEqual(unfinishedHomes({ z1: { ...draftOf(zero), fuel: '12,5' }, z2: draftOf(zero) }, homes), ['1 Z1']);
});
