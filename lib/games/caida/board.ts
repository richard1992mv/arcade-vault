// Reglas del tablero de CAÍDA como funciones puras: ninguna modifica lo que recibe.
import {
  COLS,
  DROP_MIN_MS,
  DROP_START_MS,
  DROP_STEP_MS,
  KICKS,
  LINES_PER_LEVEL,
  PIECES,
  PIECE_TYPES,
  ROWS,
} from "./constants";

export type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; // 0 vacía, 1–8 pieza
export type Matrix = Cell[][];
export interface Piece {
  type: Exclude<Cell, 0>;
  shape: Matrix;
  x: number; // columna
  y: number; // fila
}

const emptyRow = (): Cell[] => new Array<Cell>(COLS).fill(0);

export const createBoard = (): Matrix => Array.from({ length: ROWS }, emptyRow);

/** Pieza al azar en su posición de salida. Las 8 tienen la misma probabilidad. */
export function randomPiece(): Piece {
  const type = (Math.floor(Math.random() * PIECE_TYPES) + 1) as Piece["type"];
  const shape = PIECES[type];
  return {
    type,
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
}

/** `true` si la pieza se sale del tablero o pisa una celda fijada. */
export function collides(
  board: Matrix,
  shape: Matrix,
  x: number,
  y: number,
): boolean {
  return shape.some((row, r) =>
    row.some((cell, c) => {
      if (!cell) return false;
      const col = x + c;
      const line = y + r;
      if (col < 0 || col >= COLS || line >= ROWS) return true;
      return line >= 0 && board[line][col] !== 0;
    }),
  );
}

export const rotateCW = (shape: Matrix): Matrix =>
  shape[0].map((_, c) => shape.map((row) => row[c]).reverse());

/** La pieza rotada, desplazada si hace falta, o `null` si no cabe. */
export function tryRotate(board: Matrix, piece: Piece): Piece | null {
  const shape = rotateCW(piece.shape);
  const kick = KICKS.find((k) => !collides(board, shape, piece.x + k, piece.y));
  return kick === undefined ? null : { ...piece, shape, x: piece.x + kick };
}

/** Fila en la que aterrizaría la pieza. */
export function ghostY(board: Matrix, piece: Piece): number {
  let y = piece.y;
  while (!collides(board, piece.shape, piece.x, y + 1)) y++;
  return y;
}

/** Tablero con la pieza fijada en su posición. */
export const merge = (board: Matrix, piece: Piece): Matrix =>
  board.map((row, r) =>
    row.map((cell, c) => piece.shape[r - piece.y]?.[c - piece.x] || cell),
  );

/** Quita las filas completas y baja las superiores. */
export function clearLines(board: Matrix): { board: Matrix; cleared: number } {
  const kept = board.filter((row) => row.some((cell) => cell === 0));
  const cleared = ROWS - kept.length;
  return {
    board: [...Array.from({ length: cleared }, emptyRow), ...kept],
    cleared,
  };
}

export const levelFor = (lines: number) =>
  Math.floor(lines / LINES_PER_LEVEL) + 1;

/** Milisegundos entre pasos de la caída automática. */
export const dropInterval = (level: number) =>
  Math.max(DROP_MIN_MS, DROP_START_MS - (level - 1) * DROP_STEP_MS);
