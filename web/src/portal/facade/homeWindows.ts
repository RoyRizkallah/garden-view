// The facade as a grid: three blocks of eleven levels, each stack of residences two windows wide.
// A home's windows are its stack's two columns on every level it occupies. Pure.

export type BlockLetter = 'A' | 'B' | 'C';
export type Cell = { block: BlockLetter; column: number; level: number };

/** Residential levels, 0 (ground) to 10. */
export const LEVELS = 11;
/** how many window columns each stack of residences takes on the facade */
const STACK_WIDTH = 2;

/** The blocks left to right as drawn, with their stacks in order. */
export const BLOCKS: { id: BlockLetter; columns: number; stacks: string[] }[] = [
  { id: 'A', columns: 4, stacks: ['A1', 'A2'] },
  { id: 'B', columns: 2, stacks: ['B'] },
  { id: 'C', columns: 4, stacks: ['C1', 'C2'] },
];

/**
 * The windows of a home, from its block, stack and floors as the unit list records them.
 * Anything the building does not have (a block, a stack, a level) contributes nothing.
 */
export function homeWindows(block: string, stack: string, floors: number[]): Cell[] {
  const found = BLOCKS.find((item) => item.id === block);
  const stackIndex = found ? found.stacks.indexOf(stack) : -1;
  if (!found || stackIndex === -1) return [];
  const first = stackIndex * STACK_WIDTH;
  return floors
    .filter((level) => Number.isInteger(level) && level >= 0 && level < LEVELS)
    .flatMap((level) => Array.from({ length: STACK_WIDTH }, (_, index) => ({ block: found.id, column: first + index, level })));
}
