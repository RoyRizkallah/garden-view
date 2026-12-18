type Dated = { datedOn: string | null; createdAt: string };

const words = (date: string, timeZone?: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone });

/** The date written on a letter, "5 Dec 2026"; for one without a date, the day it was added, said as such. */
export const dateNote = ({ datedOn, createdAt }: Dated) => (datedOn ? words(datedOn, 'UTC') : `Added on ${words(createdAt)}`);

/** newest first by the date on the letter, then by when it was added */
export const byDate = (a: Dated, b: Dated) =>
  (b.datedOn ?? b.createdAt.slice(0, 10)).localeCompare(a.datedOn ?? a.createdAt.slice(0, 10)) || b.createdAt.localeCompare(a.createdAt);
