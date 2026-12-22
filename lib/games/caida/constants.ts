// Valores de references/started-games/03-tetris/game.js, salvo el tamaño de
// celda, los colores y el tope de puntos (SPEC 07).
import type { GameTheme } from "../types";
import type { Cell, Matrix } from "./board";

export const COLS = 10;
export const ROWS = 20;

// Tablero de 270×540 centrado en el espacio lógico de 800×600.
export const BLOCK = 27;
export const BOARD_X = 265;
export const BOARD_Y = 30;

// Recuadro «SIGUIENTE», a la derecha del tablero.
export const NEXT_X = 575;
export const NEXT_Y = 60;
export const NEXT_SIZE = 120;

// Matrices cuadradas en su orientación inicial, indexadas por tipo de pieza.
export const PIECES: readonly Matrix[] = [
  [], // 0: celda vacía
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // N (tuerca)
];
export const PIECE_TYPES = 8;

/** Color de cada tipo de pieza: 4 del tema y 4 propios de CAÍDA. */
export const pieceColors = (
  theme: GameTheme,
): Record<Exclude<Cell, 0>, string> => ({
  1: theme.cyan, // I
  2: theme.yellow, // O
  3: "#b14dff", // T
  4: theme.green, // S
  5: theme.magenta, // Z
  6: "#3d7bff", // J
  7: "#ff8a00", // L
  8: "#c8cce8", // N
});
export const GHOST_ALPHA = 0.2;

// Desplazamientos de columna que se prueban al rotar, en orden.
export const KICKS = [0, -1, 1, -2, 2] as const;

// Puntuación. LINE_SCORES se indexa por líneas y se multiplica por el nivel.
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;
export const SOFT_DROP_POINTS = 1; // por fila
export const HARD_DROP_POINTS = 2; // por fila
export const MAX_SCORE = 9_999_999; // máximo que acepta la tabla `scores`

// Niveles y velocidad de caída.
export const LINES_PER_LEVEL = 10;
export const DROP_START_MS = 1000;
export const DROP_STEP_MS = 90;
export const DROP_MIN_MS = 100;

// Paso de simulación máximo (s): evita saltos tras un frame lento.
export const MAX_DT = 0.05;
