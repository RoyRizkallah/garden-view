// Reads the due payments pasted into management's table. Pure: nothing is published from here, and
// a line that cannot be read is named rather than dropped, because these are amounts people owe.

export type Amounts = { maintenance: number; fuel: number; fuelAdditional: number; fuelAdvance: number };
export const AMOUNT_KEYS = ['maintenance', 'fuel', 'fuelAdditional', 'fuelAdvance'] as const;
/** a home's amounts as they are written in the table */
export type Draft = Record<(typeof AMOUNT_KEYS)[number], string>;

/**
 * "$1,111.50" → 1111.5, and a dash → 0. A comma only separates thousands and a point only cents:
 * an amount written any other way ("1111,50") is null, never read as a different amount. So is an
 * empty cell.
 */
export function readAmount(cell: string): number | null {
  const text = cell.trim().replace(/^\$\s*(?=\S)/, '');
  if (/^[-–—]$/.test(text)) return 0;
  return /^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(text) ? Number(text.replace(/,/g, '')) : null;
}

/** a home's published amounts as the table starts with them; a home never published starts empty, not at 0 */
export const draftOf = (amounts: Amounts | null): Draft => {
  const cell = (key: (typeof AMOUNT_KEYS)[number]) => (amounts ? String(amounts[key]) : '');
  return { maintenance: cell('maintenance'), fuel: cell('fuel'), fuelAdditional: cell('fuelAdditional'), fuelAdvance: cell('fuelAdvance') };
};

/** the table after a paste, which is the whole list: a home it does not give is emptied, not kept at older amounts */
export const draftsFromPaste = (amounts: Map<string, Amounts>, homes: { unitId: string }[]): Record<string, Draft> =>
  Object.fromEntries(homes.map(({ unitId }) => [unitId, draftOf(amounts.get(unitId) ?? null)]));

/** the homes with an amount that is empty or cannot be read, which keep the list from being published */
export const unfinishedHomes = (drafts: Record<string, Draft>, homes: { unitId: string; number: string }[]): string[] =>
  homes.filter(({ unitId }) => AMOUNT_KEYS.some((key) => readAmount(drafts[unitId][key]) === null)).map(({ number }) => number);

/** an apartment as it is compared: "9/10 C2", "9/10C2" and "9/10 c2" are the same home */
const homeKey = (value: string) => value.replace(/\s+/g, '').toUpperCase();

/**
 * One home per line: the apartment, then its maintenance, fuel, additional fuel and fuel advance,
 * with a tab (as copied from a spreadsheet) or a semicolon between them.
 */
export function parseBalances(
  text: string,
  homes: { unitId: string; number: string }[],
): { amounts: Map<string, Amounts>; problems: string[] } {
  const amounts = new Map<string, Amounts>();
  const problems: string[] = [];
  const given = new Set<string>();
  const byKey = new Map<string, string[]>();
  for (const home of homes) byKey.set(homeKey(home.number), [...(byKey.get(homeKey(home.number)) ?? []), home.unitId]);

  text.split(/\r?\n/).forEach((line, index) => {
    if (/^[\s;]*$/.test(line)) return;
    const at = `Line ${index + 1}`;
    const [apartment, ...cells] = line.split(/[\t;]/).map((cell) => cell.trim());
    const units = byKey.get(homeKey(apartment)) ?? [];
    if (units.length !== 1) {
      problems.push(`${at}: “${apartment}” is not a home in the building.`);
      return;
    }
    if (given.has(units[0])) {
      amounts.delete(units[0]);
      problems.push(`${at}: ${apartment} was already given above, so neither line is taken.`);
      return;
    }
    given.add(units[0]);
    if (cells.length !== AMOUNT_KEYS.length) {
      problems.push(`${at}: ${apartment} needs four amounts, and has ${cells.length}.`);
      return;
    }
    // on a sheet a home that owes nothing for something may have the cell left empty
    const values = cells.map((cell) => (cell === '' ? 0 : readAmount(cell)));
    const unread = cells.find((_, cell) => values[cell] === null);
    if (unread !== undefined) {
      problems.push(`${at}: “${unread}” for ${apartment} is not an amount of 0 or more.`);
      return;
    }
    const [maintenance, fuel, fuelAdditional, fuelAdvance] = values as number[];
    amounts.set(units[0], { maintenance, fuel, fuelAdditional, fuelAdvance });
  });
  return { amounts, problems };
}
