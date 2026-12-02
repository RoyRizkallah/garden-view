// Runs at container start (deploy/docker-entrypoint.sh), after migrations. Publishes the due payments
// that ship with the code, so nobody has to paste them: prisma/data/balances.seed, sealed, opened with
// RESIDENTS_SEED_KEY. It is never in the repository in plain, since it is what each home owes. A list
// is published once; what management publishes the same day or later is left alone (see shippedList).
import 'dotenv/config';
import { shippedList } from './balances';
import { prisma } from './db';
import { loadDataJson } from './sealed';

export async function seedBalances() {
  const list = loadDataJson<unknown>('balances', 'BALANCES_JSON_FILE');
  if (!list) return;
  const units = await prisma.unit.findMany({ select: { id: true, number: true } });
  await prisma.$transaction(async (tx) => {
    // one publication at a time, as when management publishes
    await tx.$executeRaw`LOCK TABLE "Balance" IN SHARE ROW EXCLUSIVE MODE`;
    const current = await tx.balance.findFirst({ select: { asOf: true } });
    const plan = shippedList(list, units, current?.asOf ?? null, new Date());
    if ('skip' in plan) {
      console.log(`[balances] not published: ${plan.skip}.`);
      return;
    }
    const published = { asOf: new Date(`${plan.asOf}T12:00:00Z`), publishedBy: 'the balance sheets', createdAt: new Date() };
    await tx.balance.deleteMany();
    await tx.balance.createMany({ data: plan.rows.map((row) => ({ ...row, ...published })) });
    console.log(`[balances] published ${plan.rows.length} homes as of ${plan.asOf}.`);
    if (plan.unmatched.length > 0) console.warn(`[balances] no balance for: ${plan.unmatched.join(', ')}.`);
  });
}

if (require.main === module) {
  seedBalances()
    .catch((err) => {
      // a problem with the list must never keep the site from starting
      console.error('[balances]', err instanceof Error ? err.message : err);
    })
    .finally(() => prisma.$disconnect());
}
