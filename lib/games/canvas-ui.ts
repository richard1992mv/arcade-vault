// Textos del canvas comunes a todos los juegos.
import type { GameTheme, SaveStatus } from "./types";

// Espacio lógico de todos los juegos (4:3). El canvas se escala al .crt-screen.
export const SCREEN_W = 800;
export const SCREEN_H = 600;

export function drawText(
  ctx: CanvasRenderingContext2D,
  theme: GameTheme,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opts: { glow?: number; alpha?: number; align?: CanvasTextAlign } = {},
) {
  ctx.save();
  ctx.font = `${size}px ${theme.fontPixel}`;
  ctx.textAlign = opts.align ?? "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.globalAlpha = opts.alpha ?? 1;
  if (opts.glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = opts.glow;
  }
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** Parpadeo de textos: visible la mitad de cada segundo. */
export function blinkOn() {
  return Math.floor(performance.now() / 500) % 2 === 0;
}

// «▸ PUNTUACIÓN GUARDADA». Press Start 2P no tiene «▸» y la fuente de
// respaldo lo pinta diminuto, así que el triángulo se dibuja como forma.
function drawSavedNotice(
  ctx: CanvasRenderingContext2D,
  theme: GameTheme,
  y: number,
) {
  const label = "PUNTUACIÓN GUARDADA";
  const size = 12;
  const gap = 12;
  ctx.save();
  ctx.font = `${size}px ${theme.fontPixel}`;
  const tri = size * 0.75;
  const total = tri + gap + ctx.measureText(label).width;
  const x0 = SCREEN_W / 2 - total / 2;
  ctx.fillStyle = theme.green;
  ctx.shadowColor = theme.green;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(x0, y - tri / 2);
  ctx.lineTo(x0 + tri, y);
  ctx.lineTo(x0, y + tri / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawText(ctx, theme, label, x0 + tri + gap, y, size, theme.green, {
    glow: 8,
    align: "left",
  });
}

function drawSaveStatus(
  ctx: CanvasRenderingContext2D,
  theme: GameTheme,
  status: SaveStatus,
  y: number,
) {
  const x = SCREEN_W / 2;
  if (status === "saving")
    drawText(ctx, theme, "GUARDANDO…", x, y, 12, theme.cyan, { glow: 8 });
  else if (status === "saved") drawSavedNotice(ctx, theme, y);
  else if (status === "error")
    drawText(
      ctx,
      theme,
      "ERROR AL GUARDAR · R PARA REINTENTAR",
      x,
      y,
      12,
      theme.magenta,
      { glow: 8 },
    );
}

/** Textos del GAME OVER, centrados sobre lo que ya haya pintado el juego. */
export function drawGameOver(
  ctx: CanvasRenderingContext2D,
  theme: GameTheme,
  score: number,
  saveStatus: SaveStatus,
) {
  const x = SCREEN_W / 2;
  const y = SCREEN_H / 2;
  drawText(ctx, theme, "GAME OVER", x, y - 60, 44, theme.magenta, { glow: 18 });
  drawText(
    ctx,
    theme,
    `PUNTAJE: ${score.toLocaleString("es-ES")}`,
    x,
    y + 4,
    18,
    theme.yellow,
    { glow: 10 },
  );
  drawSaveStatus(ctx, theme, saveStatus, y + 44);
  if (saveStatus !== "prompt" && blinkOn())
    drawText(ctx, theme, "ESPACIO PARA REINICIAR", x, y + 96, 14, theme.ink, {
      alpha: 0.75,
    });
}
