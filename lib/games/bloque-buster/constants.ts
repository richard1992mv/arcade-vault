// Reglas de BLOQUE BUSTER, portadas de references/started-games/04-arkanoid/game.js.
import type { GameTheme } from "../types";
import type { BlockColor } from "./levels";

// Pala.
export const PADDLE_W = 81;
export const PADDLE_H = 14;
export const PADDLE_Y = 560;
export const PADDLE_SPEED = 400; // px/s con las flechas
export const PADDLE_CATCH = 8; // px bajo la pala en los que aún devuelve la pelota

// Pelota. La velocidad total es la del saque por el factor del nivel.
export const BALL_SIZE = 16;
export const SERVE_VX = 200;
export const SERVE_VY = -300;
export const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° en los extremos de la pala

// Rejilla de bloques.
export const BLOCK_COLS = 10;
export const BLOCK_ROWS = 6;
export const BLOCK_W = 64;
export const BLOCK_H = 24;
export const BLOCKS_X = 80;
export const BLOCKS_Y = 80;

// Partida.
export const POINTS_PER_BLOCK = 10; // se multiplica por el nivel
export const START_LIVES = 3;
export const MAX_SCORE = 9_999_999; // máximo que acepta la tabla `scores`

// Factor de velocidad: tabla para los 5 primeros niveles y ×1,1 por nivel después.
export const LEVEL_SPEEDS = [1, 1.1, 1.21, 1.33, 1.46] as const;
export const SPEED_GROWTH = 1.1;
export const MAX_SPEED = 2;

// Explosión de un bloque.
export const EXPLOSION_MS = 150;
export const EXPLOSION_COLS = 4;
export const EXPLOSION_ROWS = 2;
export const EXPLOSION_SPREAD = 12; // px que se alejan los fragmentos

// Simulación.
export const MAX_DT = 0.05; // s por frame: evita saltos tras un frame lento
export const MAX_STEP = 8; // px por subpaso: la pelota no atraviesa nada

/** Color neón de cada color de levels.js: 4 del tema y 3 compartidos con CAÍDA. */
export const blockColors = (theme: GameTheme): Record<BlockColor, string> => ({
  red: theme.magenta,
  yellow: theme.yellow,
  cyan: theme.cyan,
  green: theme.green,
  magenta: "#b14dff",
  hotpink: "#ff8a00",
  gray: "#c8cce8",
});
