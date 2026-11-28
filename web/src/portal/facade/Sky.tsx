import type { CSSProperties, ReactNode } from 'react';
import { isDark, type SkyPhase } from './skyClock';

type SkyProps = {
  phase: SkyPhase;
  /** a CSS height; left out, the band is as tall as what is laid over it */
  height?: CSSProperties['height'];
  className?: string;
  children?: ReactNode;
};

/**
 * The sky as it is over the building at this hour: its colours, and the sun by day and at dawn
 * or the moon and stars at dusk and at night. Whatever is passed in is laid over it, in the
 * colour that reads on that sky.
 */
export default function Sky({ phase, height, className = '', children }: SkyProps) {
  return (
    <div className={`fc-sky is-${phase} ${className}`.trim()} style={height === undefined ? undefined : { height }}>
      {isDark(phase) ? (
        <>
          <span className="fc-sky-stars" aria-hidden="true" />
          <svg className="fc-sky-moon" viewBox="0 0 60 60" aria-hidden="true">
            <path d="M31.2 6A24 24 0 1 0 51.7 40.2A20 20 0 1 1 31.2 6Z" />
          </svg>
        </>
      ) : (
        <span className="fc-sky-sun" aria-hidden="true" />
      )}
      {children}
    </div>
  );
}
