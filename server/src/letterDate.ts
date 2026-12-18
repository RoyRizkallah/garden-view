import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { dayInBeirut } from './activity';
import { UPLOADS_DIR } from './listingPhotos';

// The date written on a letter, read from its PDF, so the residents' list can show it instead of
// the day the file was added. Only a date that is clearly the letter's own is taken: labelled
// "Date:", alone on its line, or in a corner of the letterhead. Anything less certain is left for management to fill in.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DAY = '\\d{1,2}(?:st|nd|rd|th)?';
const DATE = `(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?<sep>[./-])\\d{1,2}\\k<sep>(?:\\d{4}|\\d{2})|${DAY}\\s+(?:of\\s+)?${MONTH},?\\s+\\d{4}|${MONTH}\\s+${DAY},?\\s+\\d{4})`;
const LETTERHEAD = 3; // lines
const WEEKDAY = '(?:mon|tues|wednes|thurs|fri|satur|sun)day';
const PLACE = "\\p{L}[\\p{L}' -]{1,30},(?:\\s*on)?";

// far-apart pieces of one line are separated by a tab
const LABELLED = new RegExp(`(?:^|\\t)date\\s*:\\s*(?:${WEEKDAY},?\\s+)?(?<date>${DATE})(?![\\d/])`, 'iu');
const ALONE = new RegExp(`^(?:${PLACE}\\s*)?(?:${WEEKDAY},?\\s+)?(?<date>${DATE})\\.?$`, 'iu');

/** "YYYY-MM-DD" from a date as people write it, the day before the month; null when there is no such day */
function dayOf(written: string): string | null {
  const named = written.toLowerCase().match(/[a-z]{3,}/g)?.find((word) => MONTHS.includes(word.slice(0, 3)));
  const numbers = (written.match(/\d+/g) ?? []).map(Number);
  let year: number, month: number, day: number;
  if (named) [day, year, month] = [numbers[0], numbers[1], MONTHS.indexOf(named.slice(0, 3)) + 1];
  else if (/^\d{4}/.test(written)) [year, month, day] = numbers;
  else [day, month, year] = numbers;
  if (year < 100) year += 2000;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
}

/** The letter's own date among a page's lines; never one after `latest`, the day the file was added. */
export function letterDate(lines: string[], latest: string): string | null {
  const found = (pattern: RegExp, among: string[]) => {
    const days = among.map((line) => pattern.exec(line.trim())?.groups?.date).map((written) => (written ? dayOf(written) : null));
    return [...new Set(days.filter((day): day is string => day !== null && day <= latest))];
  };
  const corners = lines.flatMap((line, index) => (index < LETTERHEAD ? line.split('\t') : [line]));
  const labelled = found(LABELLED, lines);
  const days = labelled.length > 0 ? labelled : found(ALONE, corners);
  return days.length === 1 ? days[0] : null;
}

type Piece = { str: string; width: number; height: number; transform: number[] };

/** a page's text as its lines, top to bottom */
function linesOf(pieces: Piece[]): string[] {
  const lines: { y: number; pieces: Piece[] }[] = [];
  for (const piece of pieces.filter(({ str }) => str.trim())) {
    const line = lines.find(({ y }) => Math.abs(y - piece.transform[5]) < 3);
    if (line) line.pieces.push(piece);
    else lines.push({ y: piece.transform[5], pieces: [piece] });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) => {
      let text = '';
      let end: number | null = null;
      for (const piece of line.pieces.sort((a, b) => a.transform[4] - b.transform[4])) {
        const gap = end === null ? 0 : piece.transform[4] - end;
        const size = piece.height || 10;
        text += (gap > size * 1.5 ? '\t' : gap > size * 0.15 ? ' ' : '') + piece.str;
        end = piece.transform[4] + piece.width;
      }
      return text.replace(/ +/g, ' ').trim();
    });
}

/** The date written on a PDF letter: on its first page, or by the signature on its last. */
export async function readLetterDate(file: Buffer, latest: string): Promise<string | null> {
  try {
    const { getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(file), { verbosity: 0 });
    try {
      for (const number of new Set([1, pdf.numPages])) {
        const { items } = await (await pdf.getPage(number)).getTextContent();
        const date = letterDate(linesOf(items.filter((item) => 'str' in item) as Piece[]), latest);
        if (date) return date;
      }
    } finally {
      await pdf.loadingTask.destroy();
    }
  } catch (err) {
    // a letter that cannot be read is still published, without its date
    console.warn('[documents] could not read a date:', err instanceof Error ? err.message : err);
  }
  return null;
}

/** The date written on a published document, from its stored file; null for a picture or a file that is gone. */
export async function datePublished(fileUrl: string, addedAt: Date): Promise<string | null> {
  const name = /^\/uploads\/documents\/([\w.-]+\.pdf)$/.exec(fileUrl)?.[1];
  const file = name ? await readFile(path.join(UPLOADS_DIR, 'documents', name)).catch(() => null) : null;
  return file ? readLetterDate(file, dayInBeirut(addedAt)) : null;
}
