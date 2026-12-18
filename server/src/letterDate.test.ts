import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { letterDate, readLetterDate } from './letterDate';

const on = (...lines: string[]) => letterDate(lines, '2026-12-18');

test('a date on a line of its own is the letter’s date, however it is written', () => {
  for (const line of ['17 December 2026', 'December 17, 2026', '17th of December, 2026', 'Dec 17th 2026', '17 Dec. 2026', '17/12/2026', '17-12-2026', '17.12.26', '2026-12-17', 'Thursday, 17 December 2026', 'Beirut, 17 December 2026', 'Beirut, on 17/12/2026', 'Date: 17 December 2026', 'DATE : 17/12/2026'])
    assert.equal(on('Dear residents,', line, 'The generator needs fuel.'), '2026-12-17', line);
});

test('a date labelled "Date:" counts beside other words', () => {
  assert.equal(on('Q2 Report to Residents\tDate:20/7/2026'), '2026-07-20');
});

test('a date inside a sentence or a table row is not the letter’s date', () => {
  assert.equal(on('Please pay before 15 December 2026.', '01/12/2026 345 kWh', 'From 1 October 2026 to 30 November 2026'), null);
  assert.equal(on('Due date: 15/12/2026'), null);
  assert.equal(on('Electricity consumption, November 2026'), null);
});

test('in the letterhead, the first lines, a date in its own corner counts; lower down it is a table', () => {
  assert.equal(on('GARDEN VIEW\t17 December 2026', 'Dear residents,'), '2026-12-17');
  assert.equal(on('Electricity', 'Block A', 'Dear residents,', 'Meter read on\t17 December 2026'), null);
});

test('several dates standing alone are not guessed between, unless one is labelled', () => {
  assert.equal(on('1 December 2026', '2 December 2026'), null);
  assert.equal(on('17 December 2026', 'text', '17/12/2026'), '2026-12-17');
  assert.equal(on('1 December 2026', '2 December 2026', 'Date: 5 December 2026'), '2026-12-05');
});

test('a day that does not exist, or is after the letter was added, is no date', () => {
  assert.equal(on('31/02/2026'), null);
  assert.equal(on('12/17/2026'), null);
  assert.equal(on('25 December 2026'), null);
  assert.equal(on('18 December 2026'), '2026-12-18');
});

test('the dates of the published quarterly reports are read from the files themselves', async () => {
  const read = (id: string) => readLetterDate(readFileSync(path.join(__dirname, '..', 'prisma', 'data', 'documents', `${id}.pdf`)), '2026-12-18');
  assert.equal(await read('q1-2026-report'), '2026-04-16');
  assert.equal(await read('q2-2026-report'), '2026-07-20');
  assert.equal(await read('q3-2026-report'), '2026-10-05');
  assert.equal(await read('budget-2026'), null);
});

test('a file that cannot be read has no date', async () => {
  assert.equal(await readLetterDate(Buffer.from('%PDF-1.4 broken'), '2026-12-18'), null);
});
