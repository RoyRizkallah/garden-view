import type { ComponentType, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconChevronRight } from '../../components/Icons';

/** The portal's few shared pieces: the big rows, the main card, the limestone sheet and status words. */

type Icon = ComponentType<{ size?: number }>;
export type RowTone = 'clay' | 'green' | 'sky' | 'gold' | 'stone';

type BigRowProps = {
  icon: Icon;
  tone: RowTone;
  title: string;
  /** one line under the title */
  note?: ReactNode;
} & ({ to: string; href?: undefined; external?: undefined } | { href: string; to?: undefined; external?: boolean });

/**
 * One thing a resident can do, as a row the whole width of the page: a picture in a tinted
 * circle, what it is in large words, one line saying more, and an arrow. All of it is the link.
 */
export function BigRow({ icon: RowIcon, tone, title, note, to, href, external }: BigRowProps) {
  const inside = (
    <>
      <span className={`fc-row-icon is-${tone}`} aria-hidden="true">
        <RowIcon size={26} />
      </span>
      <span className="fc-row-text">
        <span className="fc-row-title">{title}</span>
        {note && <span className="fc-row-note">{note}</span>}
      </span>
      <span className="fc-row-go" aria-hidden="true">
        <IconChevronRight size={22} />
      </span>
    </>
  );
  if (to !== undefined) {
    return (
      <Link className="fc-row" to={to}>
        {inside}
      </Link>
    );
  }
  return (
    <a className="fc-row" href={href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
      {inside}
    </a>
  );
}

type MainCardProps = {
  label: string;
  figure: ReactNode;
  note?: ReactNode;
  action?: { to: string; label: string };
};

/** The one thing a page is about: a label, a large figure, a sentence, and one gold button. */
export function MainCard({ label, figure, note, action }: MainCardProps) {
  return (
    <section className="fc-maincard">
      <p className="fc-maincard-label">{label}</p>
      <p className="fc-maincard-figure">{figure}</p>
      {note && <p className="fc-maincard-note">{note}</p>}
      {action && (
        <Link className="fc-btn is-gold" to={action.to}>
          {action.label}
        </Link>
      )}
    </section>
  );
}

/** The limestone panel a page's content rests on, its top corners rounded over the sky. */
export function Sheet({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`fc-sheet ${className}`.trim()}>{children}</div>;
}

export type TagTone = 'paid' | 'part' | 'due' | 'none';

/** Where something stands, in a word or two: the colour repeats what the words already say. */
export function StatusTag({ tone, label }: { tone: TagTone; label: string }) {
  return <span className={`fc-tag is-${tone}`}>{label}</span>;
}
