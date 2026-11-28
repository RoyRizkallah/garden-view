// The Budget page's one sentence on how this year's budget differs from the one approved. Pure.

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/**
 * "$75,005 more than the $550,000 first approved: <why>." The reasons are management's own notes
 * on each change, joined as they wrote them.
 */
export function budgetDifference(initial: number, current: number, reasons: string[]): string {
  const difference = Math.round(current - initial);
  if (difference === 0) return `The same as the ${dollars.format(initial)} first approved.`;
  const why = reasons
    .map((reason) => reason.trim().replace(/\.+$/, ''))
    .filter(Boolean)
    .join('; ');
  const amount = `${dollars.format(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than the ${dollars.format(initial)} first approved`;
  return why ? `${amount}: ${why}.` : `${amount}.`;
}
