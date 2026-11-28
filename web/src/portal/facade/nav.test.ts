import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAR, DOCK, currentSection } from './nav.ts';

test('the desktop bar is Home, Charges, Works, Our people, Documents, More, in that order', () => {
  assert.deepEqual(
    BAR.map((item) => item.label),
    ['Home', 'Charges', 'Works', 'Our people', 'Documents', 'More'],
  );
});

test('the phone bar is four worded items: Home, Charges, Works, Menu', () => {
  assert.deepEqual(
    DOCK.map((item) => item.label),
    ['Home', 'Charges', 'Works', 'Menu'],
  );
});

test('the portal address itself is Home, with or without a closing slash', () => {
  assert.equal(currentSection('/portal', BAR), 'home');
  assert.equal(currentSection('/portal/', BAR), 'home');
});

test('a section is current on its own page and on the pages under it', () => {
  assert.equal(currentSection('/portal/charges', BAR), 'charges');
  assert.equal(currentSection('/portal/projects', BAR), 'works');
  assert.equal(currentSection('/portal/people/schedule', BAR), 'people');
});

test('a page the bar does not carry is under Menu', () => {
  assert.equal(currentSection('/portal/voting', BAR), 'menu');
  assert.equal(currentSection('/portal/menu', BAR), 'menu');
  // the phone bar has no Our people or Documents: they are reached through Menu
  assert.equal(currentSection('/portal/people', DOCK), 'menu');
  assert.equal(currentSection('/portal/documents', DOCK), 'menu');
});

test('an address that only starts like a section is not that section', () => {
  assert.equal(currentSection('/portal/chargesheet', BAR), 'menu');
});
