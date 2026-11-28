// Where the portal's two bars lead, and which of their items a page belongs under. Pure.

export type SectionId = 'home' | 'charges' | 'works' | 'people' | 'documents' | 'menu';
export type BarItem = { id: SectionId; to: string; label: string };

const HOME = '/portal';

/** The desktop top bar, left to right. */
export const BAR: BarItem[] = [
  { id: 'home', to: HOME, label: 'Home' },
  { id: 'charges', to: '/portal/charges', label: 'Charges' },
  { id: 'works', to: '/portal/projects', label: 'Works' },
  { id: 'people', to: '/portal/people', label: 'Our people' },
  { id: 'documents', to: '/portal/documents', label: 'Documents' },
  { id: 'menu', to: '/portal/menu', label: 'More' },
];

/** The phone's bottom bar: four items, the last one the page that lists everything. */
export const DOCK: BarItem[] = [
  ...BAR.filter((item) => item.id === 'home' || item.id === 'charges' || item.id === 'works'),
  { id: 'menu', to: '/portal/menu', label: 'Menu' },
];

/**
 * The item of `bar` that the page at `pathname` belongs under: Home for the portal's own
 * address, a section for its page and the pages below it, and Menu for everything the bar does
 * not carry (Menu is the page that lists every section).
 */
export function currentSection(pathname: string, bar: BarItem[]): SectionId {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === HOME) return 'home';
  const section = bar.find((item) => item.id !== 'home' && item.id !== 'menu' && (path === item.to || path.startsWith(`${item.to}/`)));
  return section ? section.id : 'menu';
}
