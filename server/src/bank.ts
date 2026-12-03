// The building's bank account, which owners transfer their charges to, as the bank's own letter
// gives it. Kept in prisma/data/bank-account.seed (sealed, opened with RESIDENTS_SEED_KEY) and given
// only to signed-in residents: the repository is public. A wrong account number sends money astray,
// so an account that does not check out is not shown at all.
import { z } from 'zod';
import { loadDataJson } from './sealed';

const part = z.string().trim().min(1);
const accountSchema = z.object({
  accountHolder: part,
  iban: part,
  swift: part,
  accountNumber: part,
  currency: part,
  bank: part,
  branch: part,
});
export type BankAccount = z.infer<typeof accountSchema>;

const unspaced = (value: string) => value.replace(/\s+/g, '').toUpperCase();

/** Whether an IBAN's check figures agree with the rest of it (ISO 13616: the remainder by 97 is 1). */
export function isIban(value: string): boolean {
  const iban = unspaced(value);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  let remainder = 0;
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    for (const digit of String(parseInt(char, 36))) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

/** The account as owners see it, or null when a part is missing or its numbers do not agree. */
export function bankAccount(value: unknown): BankAccount | null {
  const parsed = accountSchema.safeParse(value);
  if (!parsed.success) return null;
  const account = { ...parsed.data, iban: unspaced(parsed.data.iban) };
  return isIban(account.iban) && account.iban.endsWith(unspaced(account.accountNumber)) ? account : null;
}

/** The building's account, or null when the server has none it can show. */
export function buildingAccount(): BankAccount | null {
  const value = loadDataJson<unknown>('bank-account', 'BANK_JSON_FILE');
  const account = value ? bankAccount(value) : null;
  if (value && !account) console.error('[bank] the account does not check out, so it is not shown.');
  return account;
}
