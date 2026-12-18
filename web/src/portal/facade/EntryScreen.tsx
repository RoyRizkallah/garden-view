import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Facade from './Facade';
import Sky from './Sky';
import { useSky } from './useSky';

type EntryScreenProps = {
  title: string;
  lede: ReactNode;
  children: ReactNode;
};

/**
 * The screen before the portal opens (sign in, choose your password): the whole building under
 * the sky of the hour, and one plain form. On a phone the form is a sheet at the foot; on a
 * desktop a card beside the building. After dark the windows come on one after another, once.
 */
export default function EntryScreen({ title, lede, children }: EntryScreenProps) {
  const { phase, dark } = useSky();
  return (
    <div className={`fc fc-entry is-${phase}`}>
      <Sky phase={phase} className="fc-entry-sky">
        <Link to="/" className="fc-entry-brand" aria-label="Garden View, the main website">
          <img src="/images/logo-icon-128.png" alt="" width={38} height={31} />
          <span className="fc-brand-name">Garden View</span>
        </Link>
        <div className="fc-entry-picture">
          <Facade phase={phase} arrive={dark} />
        </div>
      </Sky>
      <main className="fc-entry-card">
        <h1>{title}</h1>
        <p className="fc-entry-lede">{lede}</p>
        {children}
      </main>
    </div>
  );
}
