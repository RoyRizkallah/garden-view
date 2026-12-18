import { useId, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconChevronRight } from '../../components/Icons';

/** The portal's few shared pieces: the big rows, the main card, the limestone sheet and status words. */

type Icon = ComponentType<{ size?: number }>;
export type RowTone = 'clay' | 'green' | 'sky' | 'gold' | 'stone';

type BigRowProps = {
  icon: Icon;
  tone: RowTone;
  title: string;
  /** a day, quieter, beside the title */
  date?: string;
  /** one line under the title */
  note?: ReactNode;
  /** a word beside the arrow saying what pressing does, where the title alone does not ("Open") */
  go?: string;
} & ({ to: string; href?: undefined; external?: undefined } | { href: string; to?: undefined; external?: boolean });

/**
 * One thing a resident can do, as a row the whole width of the page: a picture in a tinted
 * circle, what it is in large words, one line saying more, and an arrow. All of it is the link.
 */
export function BigRow({ icon: RowIcon, tone, title, date, note, go, to, href, external }: BigRowProps) {
  const inside = (
    <>
      <span className={`fc-row-icon is-${tone}`} aria-hidden="true">
        <RowIcon size={26} />
      </span>
      <span className="fc-row-text">
        <span className="fc-row-title">
          {title} {date && <span className="fc-row-date">{date}</span>}
        </span>
        {note && <span className="fc-row-note">{note}</span>}
      </span>
      <span className="fc-row-go">
        {go}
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
  /** the one button: a page of the portal (`to`), or a file that opens in a new tab (`href`) */
  action?: { to: string; label: string } | { href: string; label: string };
};

/** The one thing a page is about: a label, a large figure, a sentence, and one gold button. */
export function MainCard({ label, figure, note, action }: MainCardProps) {
  return (
    <section className="fc-maincard">
      <p className="fc-maincard-label">{label}</p>
      <p className="fc-maincard-figure">{figure}</p>
      {note && <p className="fc-maincard-note">{note}</p>}
      {action &&
        ('to' in action ? (
          <Link className="fc-btn is-gold" to={action.to}>
            {action.label}
          </Link>
        ) : (
          <a className="fc-btn is-gold" href={action.href} target="_blank" rel="noreferrer">
            {action.label}
          </a>
        ))}
    </section>
  );
}

/** The limestone panel a page's content rests on, its top corners rounded over the sky. */
export function Sheet({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`fc-sheet ${className}`.trim()}>{children}</div>;
}

type PasswordFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
};

/**
 * A password field with its label above it and a worded button to show what was typed: on a
 * phone it is easy to mistype a password that cannot be seen.
 */
export function PasswordField({ label, value, onChange, autoComplete, minLength }: PasswordFieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="fc-field">
      <label htmlFor={id}>{label}</label>
      <div className="fc-field-row">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={minLength}
          required
        />
        <button
          type="button"
          className="fc-field-show"
          aria-pressed={shown}
          aria-label={shown ? `Hide: ${label}` : `Show: ${label}`}
          onClick={() => setShown((now) => !now)}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}

export type TagTone = 'paid' | 'part' | 'due' | 'none';

/** Where something stands, in a word or two: the colour repeats what the words already say. */
export function StatusTag({ tone, label }: { tone: TagTone; label: string }) {
  return <span className={`fc-tag is-${tone}`}>{label}</span>;
}
