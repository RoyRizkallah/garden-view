/** An IBAN in fours, as banks print it. */
export const inFours = (iban: string) => iban.replace(/\s+/g, '').replace(/(.{4})(?=.)/g, '$1 ');
