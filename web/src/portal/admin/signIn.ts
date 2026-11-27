// Sending owners their sign-in details: the message, and the WhatsApp chat to send it in.

/**
 * The owner's first phone number in the directory, as WhatsApp wants it (country code, digits
 * only), or null when there is none. Directory numbers are written many ways: "03-123456",
 * "71/123456", "00971 50 …", "41 79 …", several separated by ";" with notes in brackets.
 * Local Lebanese numbers (8 digits or fewer) get 961 in front; "00" numbers are international.
 */
export function whatsappNumber(raw: string | null | undefined): string | null {
  const first = (raw ?? '').split(';')[0].replace(/\(.*?\)/g, '');
  let digits = first.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length < 7) return null;
  if (digits.length <= 8) digits = `961${digits.replace(/^0/, '')}`;
  return digits;
}

/** "+961 3 123 456"-style display of a WhatsApp number */
export const showNumber = (number: string) => `+${number}`;

export function signInMessage({ name, email, password }: { name?: string | null; email: string; password: string }) {
  return [
    `Hello${name ? ` ${name}` : ''},`,
    'Your Garden View resident portal is ready.',
    `Sign in at ${window.location.origin}/login`,
    `Email: ${email}`,
    `Temporary password: ${password}`,
    'When you first sign in, you will choose your own password.',
  ].join('\n');
}

export const whatsappHref = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
