// How a proposal's ballots add up. Each home casts one ballot, and what the ballot weighs is the
// home's share of the building (per thousand, from the year's charges sheet): a larger home has a
// larger say. The homes are counted as well, so both can be shown side by side.

export type Choice = 'YES' | 'NO' | 'ABSTAIN';
/** one home's ballot; share is the home's share per thousand, null when the sheet has no share for it */
export type Ballot = { choice: Choice; share: number | null };

export type VoteTally = {
  /** how many homes voted each way */
  tally: Record<Choice, number>;
  /** how many homes voted */
  totalVotes: number;
  /** the shares of the homes that voted each way, added up */
  shares: Record<Choice, number>;
  sharesVoted: number;
  /** every home's share added up, which the shares above are a part of; null when the sheet cannot be read */
  totalShares: number | null;
  /** homes that voted and have no share in the sheet, so their ballot adds no weight */
  unweighted: number;
};

export function tallyVote(ballots: Ballot[], totalShares: number | null): VoteTally {
  const tally: Record<Choice, number> = { YES: 0, NO: 0, ABSTAIN: 0 };
  const shares: Record<Choice, number> = { YES: 0, NO: 0, ABSTAIN: 0 };
  let unweighted = 0;
  for (const { choice, share } of ballots) {
    tally[choice]++;
    // without the sheet no home has a weight, so none is singled out
    if (totalShares === null) continue;
    if (share === null) unweighted++;
    else shares[choice] += share;
  }
  return { tally, totalVotes: ballots.length, shares, sharesVoted: shares.YES + shares.NO + shares.ABSTAIN, totalShares, unweighted };
}
