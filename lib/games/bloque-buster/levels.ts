// Patrones de bloques, portados de references/started-games/04-arkanoid/levels.js.
import {
  BLOCK_COLS,
  BLOCK_ROWS,
  LEVEL_SPEEDS,
  MAX_SPEED,
  SPEED_GROWTH,
} from "./constants";

export type BlockColor =
  "red" | "yellow" | "cyan" | "green" | "magenta" | "hotpink" | "gray";

export interface BlockDef {
  col: number; // 0..9
  row: number; // 0..5
  color: BlockColor;
}

/** Recorre la rejilla por filas. `null` deja el hueco vacío. */
function pattern(
  colorAt: (col: number, row: number) => BlockColor | null,
): BlockDef[] {
  const blocks: BlockDef[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++)
    for (let col = 0; col < BLOCK_COLS; col++) {
      const color = colorAt(col, row);
      if (color) blocks.push({ col, row, color });
    }
  return blocks;
}

const GRID_COLORS: readonly BlockColor[] = [
  "red",
  "yellow",
  "cyan",
  "magenta",
  "hotpink",
  "green",
];
const PYRAMID_COLORS: readonly BlockColor[] = [
  "gray",
  "cyan",
  "hotpink",
  "yellow",
  "magenta",
  "green",
];
const PYRAMID_START = [4, 3, 2, 1, 0, 0];
const PYRAMID_END = [5, 6, 7, 8, 9, 9];
const GAPS_COLORS: readonly BlockColor[] = [
  "cyan",
  "magenta",
  "green",
  "yellow",
  "hotpink",
  "red",
];
const GAPS = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];

export const PATTERNS: readonly (readonly BlockDef[])[] = [
  // 1: parrilla completa
  pattern((_, row) => GRID_COLORS[row]),
  // 2: pirámide
  pattern((col, row) =>
    col >= PYRAMID_START[row] && col <= PYRAMID_END[row]
      ? PYRAMID_COLORS[row]
      : null,
  ),
  // 3: ajedrez
  pattern((col, row) =>
    (col + row) % 2 === 0 ? (row < 3 ? "yellow" : "magenta") : null,
  ),
  // 4: filas con huecos
  pattern((col, row) => (GAPS[row].includes(col) ? null : GAPS_COLORS[row])),
  // 5: marco y cruz
  pattern((col, row) => {
    const frame =
      col === 0 ||
      col === BLOCK_COLS - 1 ||
      row === 0 ||
      row === BLOCK_ROWS - 1;
    if (frame) return "cyan";
    return col === 4 || row === 2 ? "hotpink" : null;
  }),
];

/** Patrón de un nivel (1..). Tras el 5 se repiten en el mismo orden. */
export function patternFor(level: number): readonly BlockDef[] {
  return PATTERNS[(level - 1) % PATTERNS.length];
}

/** Factor de velocidad de la pelota en un nivel (1..). */
export function speedFor(level: number): number {
  return (
    LEVEL_SPEEDS[level - 1] ?? Math.min(MAX_SPEED, SPEED_GROWTH ** (level - 1))
  );
}
