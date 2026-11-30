import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homesWords, percentOfBuilding, percentsOfBuilding, turnoutWords, unweightedWords, weightWords } from './voteWords.ts';

const tenths = (percent: string) => Math.round(Number.parseFloat(percent) * 10);

test('the answers add up to the turnout: every home voted, and the three read 100%, not 100.1%', () => {
  // rounded one by one these would read 32.6% + 21.5% + 46% = 100.1%
  assert.deepEqual(percentsOfBuilding([326, 215, 460], 1001), ['32.6%', '21.5%', '45.9%']);
});

test('the answers add up to the turnout when only some homes have voted', () => {
  // rounded one by one these would read 30% + 25% beside a turnout of 54.9%
  assert.deepEqual(percentsOfBuilding([300, 250, 0], 1001), ['29.9%', '25%', '0%']);
  assert.equal(percentOfBuilding(550, 1001), '54.9%');
});

test('an answer no home gave stays at 0%, and whole percentages keep no ".0"', () => {
  assert.deepEqual(percentsOfBuilding([0, 0, 0], 1001), ['0%', '0%', '0%']);
  assert.deepEqual(percentsOfBuilding([340, 660, 0], 1000), ['34%', '66%', '0%']);
});

test('whatever the split, the answers always add up to the turnout line', () => {
  for (let yes = 0; yes <= 1001; yes += 7) {
    for (let no = 0; yes + no <= 1001; no += 11) {
      for (const abstain of [0, 17, 1001 - yes - no]) {
        if (yes + no + abstain > 1001) continue;
        const parts = percentsOfBuilding([yes, no, abstain], 1001);
        const sum = parts.reduce((total, part) => total + tenths(part), 0);
        assert.equal(sum, tenths(percentOfBuilding(yes + no + abstain, 1001)), `${yes}/${no}/${abstain}: ${parts.join(' + ')}`);
        if (abstain === 0) assert.equal(parts[2], '0%');
      }
    }
  }
});

test('shares become a percentage of the whole building, to one decimal place', () => {
  assert.equal(percentOfBuilding(25, 1001), '2.5%');
  assert.equal(percentOfBuilding(339, 1001), '33.9%');
  assert.equal(percentOfBuilding(17, 1001), '1.7%');
});

test('a whole percentage is written without ".0"', () => {
  assert.equal(percentOfBuilding(340, 1000), '34%');
  assert.equal(percentOfBuilding(1001, 1001), '100%');
  assert.equal(percentOfBuilding(0, 1001), '0%');
});

test('homes are counted in words', () => {
  assert.equal(homesWords(0), 'No home');
  assert.equal(homesWords(1), '1 home');
  assert.equal(homesWords(12), '12 homes');
});

test('the turnout says how many homes voted and how much of the building they hold', () => {
  assert.equal(turnoutWords(12, 41, 314, 1001), '12 of 41 homes have voted. Together they hold 31.4% of the building.');
  assert.equal(turnoutWords(1, 41, 25, 1001), '1 of 41 homes has voted. It holds 2.5% of the building.');
  assert.equal(turnoutWords(41, 41, 1001, 1001), '41 of 41 homes have voted. Together they hold 100% of the building.');
});

test('before any vote the turnout says so', () => {
  assert.equal(turnoutWords(0, 41, 0, 1001), 'No home has voted yet.');
});

test('without the shares the turnout counts the homes and gives no percentage', () => {
  assert.equal(turnoutWords(12, 41, 0, null), '12 of 41 homes have voted.');
  assert.equal(turnoutWords(3, 41, 0, 0), '3 of 41 homes have voted.');
});

test("a home is told what its vote counts for, with the share it knows from its charges", () => {
  assert.equal(weightWords(25, 1001), 'Your home’s vote counts for 2.5% of the building: its share is 25 of 1,000.');
});

test('homes that voted without a share are pointed out, since their vote adds no weight', () => {
  assert.equal(unweightedWords(1), '1 home that voted has no share recorded, so its vote adds no weight.');
  assert.equal(unweightedWords(2), '2 homes that voted have no share recorded, so their votes add no weight.');
});

test('when every home that voted has a share there is nothing to point out', () => {
  assert.equal(unweightedWords(0), null);
});

test('a home whose share is not known is told nothing about its weight', () => {
  assert.equal(weightWords(null, 1001), null);
  assert.equal(weightWords(25, null), null);
});
