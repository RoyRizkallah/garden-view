// The words for a vote's results. A home's vote weighs its share of the building (the share per
// thousand in the year's charges sheet), so results are percentages of the whole building, next to
// the number of homes. Pure: the resident's Voting page and management's Votes page both read it.

/** shares as a percentage of the whole building, to one decimal place: "2.5%", "34%" */
export function percentOfBuilding(shares: number, totalShares: number): string {
  return `${Math.round((shares / totalShares) * 1000) / 10}%`;
}

const percentWords = (tenths: number) => `${tenths / 10}%`;

/**
 * Several answers' shares as percentages of the whole building, rounded so that they add up to the
 * percentage of all of them together (the turnout line): each answer is rounded down to a tenth,
 * and the tenths still missing go to the answers that lost the most in rounding. An answer with no
 * share stays at 0%.
 */
export function percentsOfBuilding(parts: number[], totalShares: number): string[] {
  const exact = parts.map((part) => (part / totalShares) * 1000);
  const tenths = exact.map(Math.floor);
  const together = Math.round((parts.reduce((sum, part) => sum + part, 0) / totalShares) * 1000);
  let missing = together - tenths.reduce((sum, part) => sum + part, 0);
  const byLoss = exact.map((value, index) => ({ index, loss: value - tenths[index] })).sort((a, b) => b.loss - a.loss);
  for (const { index, loss } of byLoss) {
    if (missing <= 0 || loss <= 0) break;
    tenths[index]++;
    missing--;
  }
  return tenths.map(percentWords);
}

/** "No home", "1 home", "12 homes" */
export function homesWords(homes: number): string {
  if (homes === 0) return 'No home';
  return homes === 1 ? '1 home' : `${homes} homes`;
}

/**
 * How far the voting has got: the homes that voted and, when the shares are known, how much of
 * the building they hold between them.
 */
export function turnoutWords(homes: number, allHomes: number, sharesVoted: number, totalShares: number | null): string {
  if (homes === 0) return 'No home has voted yet.';
  const voted = `${homes} of ${allHomes} homes ${homes === 1 ? 'has' : 'have'} voted.`;
  if (!totalShares) return voted;
  return `${voted} ${homes === 1 ? 'It holds' : 'Together they hold'} ${percentOfBuilding(sharesVoted, totalShares)} of the building.`;
}

/** homes that voted and have no share, which explains an answer with homes and no weight; null when there are none */
export function unweightedWords(homes: number): string | null {
  if (homes === 0) return null;
  return homes === 1
    ? '1 home that voted has no share recorded, so its vote adds no weight.'
    : `${homes} homes that voted have no share recorded, so their votes add no weight.`;
}

/** what one home's vote counts for, with the share it knows from its charges; null when that is not known */
export function weightWords(myShare: number | null, totalShares: number | null): string | null {
  if (myShare === null || !totalShares) return null;
  return `Your home’s vote counts for ${percentOfBuilding(myShare, totalShares)} of the building: its share is ${myShare} of 1,000.`;
}
