import { useId, type CSSProperties } from 'react';
import { BLOCKS, LEVELS, homeWindows, type BlockLetter, type Cell } from './homeWindows';
import { isDark, type SkyPhase } from './skyClock';

/**
 * Garden View drawn as the residents know it: three limestone blocks of eleven levels behind
 * their garden, under whatever sky Beirut has at this hour. The resident's own home is marked on
 * it: framed in gold by day, its windows lit at dusk and at night.
 *
 * `focus` draws one block close up (for a phone), six levels tall with the home in view; the
 * garden always stands at the foot of the picture, as an illustration of the building rather
 * than a section through it. It fills whatever box it is given, anchored to the foot.
 */

const CELL = { w: 60, h: 50 };
const WINDOW = { x: 12, y: 10, w: 36, h: 27 };
const GAP = 20;
const MARGIN = 30;
/** room above the top level for the roof structures, and below the ground line for the garden */
const ROOF = 44;
const GARDEN = 64;
const GROUND = ROOF + LEVELS * CELL.h;
const HEIGHT = GROUND + GARDEN;

type Placed = { id: BlockLetter; x: number; width: number };
const PLACED: Placed[] = (() => {
  let x = MARGIN;
  return BLOCKS.map((block) => {
    const placed = { id: block.id, x, width: block.columns * CELL.w };
    x += placed.width + GAP;
    return placed;
  });
})();
const WIDTH = PLACED[PLACED.length - 1].x + PLACED[PLACED.length - 1].width + MARGIN;
/** what a close-up shows: six and a half windows across, six levels up */
const CLOSE = { w: 390, h: 300 };
/** the label: the gap its leader line crosses, its height, and room per letter at its type size */
const LABEL = { gap: 18, h: 36, letter: 9.2, pad: 36 };
/** how far the garden runs either side of the building, for a box wider than the building is */
const FAR = 1600;

const blockOf = (id: BlockLetter) => PLACED.find((block) => block.id === id)!;
const cellX = (cell: Cell) => blockOf(cell.block).x + cell.column * CELL.w;
const levelY = (level: number) => ROOF + (LEVELS - 1 - level) * CELL.h;
const cell = (block: BlockLetter, column: number, level: number): Cell => ({ block, column, level });
const sameCell = (a: Cell, b: Cell) => a.block === b.block && a.column === b.column && a.level === b.level;

/** balconies that carry plants (the second value: in flower), the same on every visit */
const PLANTS: [Cell, boolean][] = [
  [cell('A', 0, 9), true], [cell('A', 3, 7), true], [cell('A', 2, 5), false], [cell('A', 1, 2), true], [cell('A', 3, 1), false],
  [cell('B', 0, 8), false], [cell('B', 1, 5), true], [cell('B', 0, 2), false],
  [cell('C', 0, 10), true], [cell('C', 2, 7), false], [cell('C', 3, 8), true], [cell('C', 1, 4), true], [cell('C', 3, 2), false],
];

/** windows with a light on after dark, the same every evening (the home's own are lit apart from these) */
const LIT: Cell[] = [
  cell('A', 2, 9), cell('A', 3, 6), cell('A', 1, 3), cell('A', 3, 2), cell('A', 0, 1),
  cell('B', 0, 7), cell('B', 1, 4), cell('B', 0, 1),
  cell('C', 0, 9), cell('C', 2, 8), cell('C', 3, 5), cell('C', 1, 2), cell('C', 2, 2), cell('C', 0, 5),
];

type Rect = { x: number; y: number; right: number; bottom: number };
const overlaps = (a: Rect, b: Rect) => a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;

type Tree = { x: number; scale: number };
/** the trees along the garden either side of the building, seen only where the picture is wide */
const FAR_TREES: Tree[] = [1, 2, 3, 4, 5, 6].flatMap((step) => [
  { x: -30 - step * 150 + (step % 2) * 34, scale: 0.84 + (step % 3) * 0.13 },
  { x: WIDTH + 30 + step * 150 - (step % 2) * 34, scale: 0.94 + ((step + 1) % 3) * 0.11 },
]);
/** the space an olive tree's crown takes, its trunk foot at (x, foot) */
const crown = (tree: Tree, foot: number): Rect => ({
  x: tree.x - 50 * tree.scale,
  right: tree.x + 50 * tree.scale,
  y: foot - 120 * tree.scale,
  bottom: foot,
});

/** an olive tree, its trunk foot at the origin */
function Olive({ x, y, scale }: { x: number; y: number; scale: number }) {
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

/** the clipped hedge: a row of rounded tops from x0 to x1, standing on `foot` */
function hedgePath(x0: number, x1: number, foot: number) {
  const top = foot - 42;
  let d = `M${x0} ${foot}V${top + 10}`;
  for (let x = x0, index = 0; x < x1; x += 46, index += 1) {
    const end = Math.min(x + 46, x1);
    d += `Q${(x + end) / 2} ${top - 12 - (index % 2) * 5} ${end} ${top + 10 - (index % 3) * 2}`;
  }
  return `${d}V${foot}Z`;
}

export type FacadeHome = { block: string; stack: string; floors: number[] };

type FacadeProps = {
  phase: SkyPhase;
  home?: FacadeHome | null;
  /** 'all' for the whole building; a block letter for a close-up of that block */
  focus?: 'all' | BlockLetter;
  /** the words beside the home, e.g. "4 A1, your home" */
  label?: string;
  /** after dark, the windows come on one after another (the sign-in screen's one moment) */
  arrive?: boolean;
  className?: string;
};

const PHASE_WORDS: Record<SkyPhase, string> = { dawn: 'at dawn', day: 'in daylight', dusk: 'at dusk', night: 'at night' };

export default function Facade({ phase, home, focus = 'all', label, arrive = false, className = '' }: FacadeProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const dark = isDark(phase);
  const mine = home ? homeWindows(home.block, home.stack, home.floors) : [];

  // the home's outline: around its windows
  const box: Rect | null = mine.length
    ? {
        x: Math.min(...mine.map(cellX)) + WINDOW.x - 6,
        y: levelY(Math.max(...mine.map((item) => item.level))) + WINDOW.y - 6,
        right: Math.max(...mine.map(cellX)) + WINDOW.x + WINDOW.w + 6,
        bottom: levelY(Math.min(...mine.map((item) => item.level))) + WINDOW.y + WINDOW.h + 6,
      }
    : null;

  // the label stands beside the home, on the side where the building has room for it
  const labelWidth = label ? Math.round(label.length * LABEL.letter) + LABEL.pad : 0;
  const pill: (Rect & { from: number; to: number }) | null =
    box && label
      ? (() => {
          const middle = (box.y + box.bottom) / 2;
          const onRight = box.right + LABEL.gap + labelWidth <= WIDTH - 6;
          const x = onRight ? box.right + LABEL.gap : box.x - LABEL.gap - labelWidth;
          return {
            x,
            right: x + labelWidth,
            y: middle - LABEL.h / 2,
            bottom: middle + LABEL.h / 2,
            from: onRight ? box.right : x + labelWidth,
            to: onRight ? x : box.x,
          };
        })()
      : null;

  // what is in view: the whole building, or six levels of one block with the home and its label in the middle
  const close = focus !== 'all';
  const view = (() => {
    if (!close) return { x: 0, y: 0, w: WIDTH, h: HEIGHT };
    const block = blockOf(focus);
    const from = box ? Math.min(box.x, pill?.x ?? box.x) : block.x;
    const to = box ? Math.max(box.right, pill?.right ?? box.right) : block.x + block.width;
    const x = Math.max(-MARGIN, Math.min(WIDTH + MARGIN - CLOSE.w, (from + to) / 2 - CLOSE.w / 2));
    // the home sits in the upper half, clear of the trees; a home on the ground gets its garden below it
    const y = box ? Math.max(-MARGIN, box.y - 104, box.bottom - 170) : HEIGHT - CLOSE.h;
    return { x, y, w: CLOSE.w, h: CLOSE.h };
  })();
  /** the garden stands at the foot of whatever is in view */
  const foot = view.y + view.h;

  // trees stand in the gaps between blocks, or either side of a close-up; one that would cover the home is left out
  const marked = [box, pill].filter((rect): rect is Rect => rect !== null);
  const trees: Tree[] = (
    close
      ? [
          { x: view.x + 62, scale: 0.95 },
          { x: view.x + view.w - 58, scale: 1 },
        ]
      : [
          { x: 38, scale: 0.9 },
          { x: PLACED[0].x + PLACED[0].width + GAP / 2, scale: 1.3 },
          { x: PLACED[1].x + PLACED[1].width + GAP / 2, scale: 1.12 },
          { x: WIDTH - 44, scale: 1.24 },
          ...FAR_TREES,
        ]
  ).filter((tree) => !marked.some((rect) => overlaps(crown(tree, foot - 16), rect)));
  const shrubs = close ? [176, 208, 252].map((x) => view.x + x) : [110, 150, 206, 356, 392, 520, 566, 612];
  // a close-up fills its box; the whole building is always shown entire, the garden running on either side
  const ground = close ? { x: view.x - 4, right: view.x + view.w + 4 } : { x: -FAR, right: WIDTH + FAR };

  const lit = dark ? LIT.filter((item) => !mine.some((own) => sameCell(own, item))) : [];
  const says = `Garden View ${PHASE_WORDS[phase]}: blocks A, B and C behind the garden.`;

  return (
    <svg
      className={`fc-facade is-${phase}${arrive ? ' is-arriving' : ''} ${className}`.trim()}
      role="img"
      aria-label={box && label ? `${says} ${label} is marked.` : says}
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      preserveAspectRatio={close ? 'xMidYMax slice' : 'xMidYMax meet'}
    >
      <defs>
        <pattern id={`${uid}w`} width={CELL.w} height={CELL.h} patternUnits="userSpaceOnUse">
          <rect className="fc-f-glass" x={WINDOW.x} y={WINDOW.y} width={WINDOW.w} height={WINDOW.h} rx="2" />
          <rect className="fc-f-glass-top" x={WINDOW.x} y={WINDOW.y} width={WINDOW.w} height="9" rx="2" />
          <line className="fc-f-mullion" x1={WINDOW.x + WINDOW.w / 2} y1={WINDOW.y} x2={WINDOW.x + WINDOW.w / 2} y2={WINDOW.y + WINDOW.h} />
          <line className="fc-f-rail" x1="5" y1="43" x2={CELL.w - 5} y2="43" />
        </pattern>
        <filter id={`${uid}g`} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      {PLACED.map((block) => (
        <g key={block.id} className={block.id === 'B' ? 'fc-f-back' : undefined}>
          {block.id !== 'B' && <rect className="fc-f-roof" x={block.x + 30} y={ROOF - 34} width={block.width - 60} height="28" />}
          <rect className="fc-f-wall" x={block.x} y={ROOF} width={block.width} height={LEVELS * CELL.h} />
          {/* the pattern starts at the block's corner, so every block gets whole windows */}
          <g transform={`translate(${block.x} ${ROOF})`}>
            <rect width={block.width} height={LEVELS * CELL.h} fill={`url(#${uid}w)`} />
          </g>
          <rect className="fc-f-cornice" x={block.x - 2} y={ROOF - 6} width={block.width + 4} height="6" />
          <rect className="fc-f-shade" x={block.id === 'C' ? block.x : block.x + block.width - 7} y={ROOF} width="7" height={LEVELS * CELL.h} />
        </g>
      ))}

      {PLANTS.filter(([item]) => !mine.some((own) => sameCell(own, item))).map(([item, flowering]) => {
        const x = cellX(item) + CELL.w / 2;
        const y = levelY(item.level) + 41;
        return (
          <g key={`${item.block}${item.column}-${item.level}`}>
            <circle className="fc-f-plant" cx={x - 9} cy={y} r="6" />
            <circle className="fc-f-plant" cx={x} cy={y - 2} r="7.5" />
            <circle className="fc-f-plant" cx={x + 9} cy={y + 1} r="6" />
            {flowering && (
              <>
                <circle className="fc-f-flower" cx={x - 6} cy={y - 3} r="2.2" />
                <circle className="fc-f-flower" cx={x + 3} cy={y - 6} r="2.2" />
                <circle className="fc-f-flower" cx={x + 10} cy={y - 1} r="2.2" />
              </>
            )}
          </g>
        );
      })}

      {lit.map((item, index) => {
        const x = cellX(item) + WINDOW.x;
        const y = levelY(item.level) + WINDOW.y;
        return (
          <g key={`${item.block}${item.column}-${item.level}`} className="fc-f-lit" style={{ '--fc-order': index } as CSSProperties}>
            <rect className="fc-f-lit-glow" x={x - 6} y={y - 6} width={WINDOW.w + 12} height={WINDOW.h + 12} filter={`url(#${uid}g)`} />
            <rect className="fc-f-lit-glass" x={x} y={y} width={WINDOW.w} height={WINDOW.h} rx="2" />
          </g>
        );
      })}

      {box && (
        <g className="fc-f-home">
          <rect className="fc-f-home-glow" x={box.x - 2} y={box.y - 2} width={box.right - box.x + 4} height={box.bottom - box.y + 4} filter={`url(#${uid}g)`} />
          {mine.map((item) => (
            <rect key={`${item.column}-${item.level}`} className="fc-f-home-glass" x={cellX(item) + WINDOW.x} y={levelY(item.level) + WINDOW.y} width={WINDOW.w} height={WINDOW.h} rx="2" />
          ))}
          <rect className="fc-f-home-frame" x={box.x} y={box.y} width={box.right - box.x} height={box.bottom - box.y} rx="5" />
        </g>
      )}

      {/* the garden in front: lawn from the foot of the walls, then shrubs, trees and the hedge */}
      <rect className="fc-f-lawn" x={ground.x} y={GROUND} width={ground.right - ground.x} height={Math.max(foot, HEIGHT) - GROUND + 4} />
      <g transform={`translate(0 ${foot - HEIGHT})`}>
        {shrubs.map((x, index) => (
          <circle key={x} className={index % 2 ? 'fc-f-shrub-2' : 'fc-f-shrub-1'} cx={x} cy={HEIGHT - 44 + (index % 3) * 4} r={index % 2 ? 18 : 24} />
        ))}
        {shrubs.map((x, index) => (
          <circle key={x} className="fc-f-flower" cx={x - 8 + (index % 3) * 7} cy={HEIGHT - 60 + (index % 2) * 6} r="2.8" />
        ))}
        {trees.map((tree) => (
          <Olive key={tree.x} x={tree.x} y={HEIGHT - 16} scale={tree.scale} />
        ))}
        <path className="fc-f-hedge" d={hedgePath(ground.x, ground.right, HEIGHT)} />
      </g>

      {pill && label && (
        <g className="fc-f-label">
          <line x1={pill.from} y1={(pill.y + pill.bottom) / 2} x2={pill.to} y2={(pill.y + pill.bottom) / 2} />
          <rect x={pill.x} y={pill.y} width={labelWidth} height={LABEL.h} rx={LABEL.h / 2} />
          <text x={pill.x + labelWidth / 2} y={(pill.y + pill.bottom) / 2 + 6} textAnchor="middle">
            {label}
          </text>
        </g>
      )}
    </svg>
  );
}
