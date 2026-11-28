import type { ReactNode } from 'react';
import Sky from './facade/Sky';
import { GardenEdge } from './facade/garden';
import { useSky } from './facade/useSky';

type PageHeaderProps = {
  /** the section's name: no longer shown (the title says where you are), kept so pages need no change */
  kicker?: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
};

/**
 * How every page of the resident portal opens: the sky over the building at this hour, the
 * page's name on it, and the garden's hedge along its foot. The page's content follows on the
 * limestone sheet that rises over the sky's lower edge.
 */
export default function PageHeader({ title, lede, actions }: PageHeaderProps) {
  const { phase } = useSky();
  return (
    <Sky phase={phase} className="fc-pagehead">
      <header className="fc-pagehead-text">
        <h1>{title}</h1>
        {lede && <p className="fc-lede">{lede}</p>}
        {actions && <div className="fc-pagehead-actions">{actions}</div>}
      </header>
      <GardenEdge phase={phase} />
    </Sky>
  );
}
