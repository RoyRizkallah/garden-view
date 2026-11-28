import type { SkyPhase } from './skyClock';

/** An olive tree, its trunk foot at (x, y); 120 units tall and 100 across at scale 1. */
export function Olive({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path className="fc-f-trunk" d="M0 0C-3-18 4-34 0-54M0-40C-10-52-16-58-22-64M1-44C10-54 16-60 24-66" />
      <ellipse className="fc-f-leaf-1" cx="-18" cy="-78" rx="26" ry="20" />
      <ellipse className="fc-f-leaf-2" cx="20" cy="-80" rx="28" ry="21" />
      <ellipse className="fc-f-leaf-3" cx="0" cy="-96" rx="30" ry="22" />
      <ellipse className="fc-f-leaf-4" cx="-4" cy="-70" rx="22" ry="14" />
      <ellipse className="fc-f-leaf-light" cx="6" cy="-104" rx="14" ry="8" />
    </g>
  );
}

/** The clipped hedge: a row of rounded tops from `from` to `to`, standing on `foot`, about `rise` tall. */
export function Hedge({ from, to, foot, rise = 42 }: { from: number; to: number; foot: number; rise?: number }) {
  const top = foot - rise;
  let d = `M${from} ${foot}V${top + 10}`;
  for (let x = from, index = 0; x < to; x += 46, index += 1) {
    const end = Math.min(x + 46, to);
    d += `Q${(x + end) / 2} ${top - 12 - (index % 2) * 5} ${end} ${top + 10 - (index % 3) * 2}`;
  }
  return <path className="fc-f-hedge" d={`${d}V${foot}Z`} />;
}

/**
 * The garden's edge along the foot of a page's sky: the hedge, two olive trees at the right and
 * a flowering shrub. Decoration only, so it is hidden from screen readers. It keeps to the right
 * edge of its box and the hedge runs on to the left for as wide as the page is.
 */
export function GardenEdge({ phase }: { phase: SkyPhase }) {
  return (
    <svg className={`fc-edge is-${phase}`} viewBox="0 0 400 110" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <g className="fc-edge-far">
        <Olive x={268} y={84} scale={0.4} />
      </g>
      <Olive x={346} y={86} scale={0.52} />
      <circle className="fc-f-shrub-1" cx="302" cy="68" r="15" />
      <circle className="fc-f-shrub-2" cx="286" cy="72" r="11" />
      <circle className="fc-f-flower" cx="296" cy="58" r="2.6" />
      <circle className="fc-f-flower" cx="308" cy="62" r="2.6" />
      <circle className="fc-f-flower" cx="284" cy="66" r="2.4" />
      <Hedge from={-3400} to={420} foot={110} rise={46} />
    </svg>
  );
}
