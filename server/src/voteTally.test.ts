import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tallyVote, type Ballot } from './voteTally';

const ballot = (choice: Ballot['choice'], share: number | null): Ballot => ({ choice, share });

test("a home's vote weighs its share: two small homes do not outweigh one large home", () => {
  const result = tallyVote([ballot('YES', 17), ballot('YES', 17), ballot('NO', 42)], 1001);
  assert.deepEqual(result.tally, { YES: 2, NO: 1, ABSTAIN: 0 });
  assert.deepEqual(result.shares, { YES: 34, NO: 42, ABSTAIN: 0 });
  assert.equal(result.totalVotes, 3);
  assert.equal(result.sharesVoted, 76);
  assert.equal(result.totalShares, 1001);
  assert.equal(result.unweighted, 0);
});

test('no ballots: every figure is zero', () => {
  assert.deepEqual(tallyVote([], 1001), {
    tally: { YES: 0, NO: 0, ABSTAIN: 0 },
    totalVotes: 0,
    shares: { YES: 0, NO: 0, ABSTAIN: 0 },
    sharesVoted: 0,
    totalShares: 1001,
    unweighted: 0,
  });
});

test('a home with no share is counted as a home and adds no weight', () => {
  const result = tallyVote([ballot('YES', 25), ballot('YES', null), ballot('ABSTAIN', null)], 1001);
  assert.deepEqual(result.tally, { YES: 2, NO: 0, ABSTAIN: 1 });
  assert.deepEqual(result.shares, { YES: 25, NO: 0, ABSTAIN: 0 });
  assert.equal(result.sharesVoted, 25);
  assert.equal(result.unweighted, 2);
});

test('without the sheet the homes are still counted, and no home is singled out as having no weight', () => {
  const result = tallyVote([ballot('YES', null), ballot('NO', null)], null);
  assert.deepEqual(result.tally, { YES: 1, NO: 1, ABSTAIN: 0 });
  assert.equal(result.totalVotes, 2);
  assert.equal(result.totalShares, null);
  assert.equal(result.sharesVoted, 0);
  assert.equal(result.unweighted, 0);
});
