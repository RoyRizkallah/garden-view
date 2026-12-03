import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bankAccount, isIban } from './bank';

// the IBAN standard's own printed examples, not a real account of the building
const account = {
  accountHolder: 'Example Co-owners',
  iban: 'LB62 0999 0000 0001 0019 0122 9114',
  swift: 'EXAMLBBXXXX',
  accountNumber: '001001901229114',
  currency: 'USD',
  bank: 'Example Bank SAL',
  branch: 'Example',
};

test('an IBAN is good only when its own check figures say so', () => {
  assert.equal(isIban('LB62099900000001001901229114'), true);
  assert.equal(isIban('GB82 WEST 1234 5698 7654 32'), true);
  // one figure wrong, two figures swapped, one zero missing
  assert.equal(isIban('LB62099900000001001901229115'), false);
  assert.equal(isIban('LB62099900000001001901221914'), false);
  assert.equal(isIban('LB6209990000001001901229114'), false);
  assert.equal(isIban(''), false);
  assert.equal(isIban('not an iban'), false);
});

test('the account is given with its IBAN unspaced, as a bank form takes it', () => {
  assert.deepEqual(bankAccount(account), { ...account, iban: 'LB62099900000001001901229114' });
});

test('an account with a wrong IBAN, an account number that is not its own, or a part missing is never shown', () => {
  assert.equal(bankAccount({ ...account, iban: 'LB62099900000001001901229115' }), null);
  assert.equal(bankAccount({ ...account, accountNumber: '001001901229999' }), null);
  assert.equal(bankAccount({ ...account, swift: '' }), null);
  assert.equal(bankAccount({ ...account, accountHolder: undefined }), null);
  assert.equal(bankAccount(null), null);
});
