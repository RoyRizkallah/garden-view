// Which share of the building each home votes with: the homes in the database matched, by block
// and number, to the rows of the year's charges sheet.
import { prisma } from './db';
import { buildingShares } from './installments';
import { tallyVote, type Choice, type VoteTally } from './voteTally';

/** each home's share by its unit id, and every home's share added up; all null when the sheet cannot be read */
export type UnitShares = { total: number | null; of(unitId: string): number | null };

export async function unitShares(): Promise<UnitShares> {
  const shares = buildingShares();
  if (!shares) return { total: null, of: () => null };
  const units = await prisma.unit.findMany({ select: { id: true, block: true, number: true } });
  const byUnit = new Map(units.map((unit) => [unit.id, shares.of(unit.block, unit.number)]));
  return { total: shares.total, of: (unitId) => byUnit.get(unitId) ?? null };
}

/** how a proposal's ballots add up, each weighed by the share of the home that cast it */
export function tallyResponses(responses: { unitId: string; choice: Choice }[], shares: UnitShares): VoteTally {
  return tallyVote(
    responses.map((response) => ({ choice: response.choice, share: shares.of(response.unitId) })),
    shares.total,
  );
}
