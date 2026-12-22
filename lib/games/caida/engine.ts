// Motor de CAÍDA: port encapsulado de references/started-games/03-tetris/game.js.
// Sin globals: cada instancia tiene su estado, su bucle rAF y sus listeners,
// que se enganchan en start() y se quitan en stop().
import {
  SCREEN_H,
  SCREEN_W,
  blinkOn,
  drawGameOver,
  drawText,
} from "../canvas-ui";
import type {
  GameCallbacks,
  GameEngine,
  GamePhase,
  GameTheme,
  SaveStatus,
} from "../types";
import {
  type Matrix,
  type Piece,
  clearLines,
  collides,
  createBoard,
  dropInterval,
  ghostY,
  levelFor,
  merge,
  randomPiece,
  tryRotate,
} from "./board";
import {
  BLOCK,
  BOARD_X,
  BOARD_Y,
  COLS,
  GHOST_ALPHA,
  HARD_DROP_POINTS,
  LINE_SCORES,
  MAX_DT,
  MAX_SCORE,
  NEXT_SIZE,
  NEXT_X,
  NEXT_Y,
  ROWS,
  SOFT_DROP_POINTS,
  pieceColors,
} from "./constants";

export interface CaidaHud {
  score: number; // 0..9999999
  lines: number; // 0..
  level: number; // 1..
}

// Teclas cuyo comportamiento por defecto (scroll) se anula con el motor activo.
const PREVENT_KEYS: ReadonlySet<string> = new Set([
  "Space",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);
// Únicas teclas que repiten su acción al mantenerlas pulsadas.
const REPEAT_KEYS: ReadonlySet<string> = new Set([
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);
const CONTROLS = [
  ["← →", "MOVER"],
  ["↓", "BAJAR"],
  ["↑ / X", "ROTAR"],
  ["ESPACIO", "SOLTAR"],
  ["P / ESC", "PAUSA"],
] as const;

const BOARD_W = COLS * BLOCK;
const BOARD_H = ROWS * BLOCK;
const GLOW = 8; // margen de cada sprite de celda para su halo

export class CaidaGame implements GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly theme: GameTheme;
  private readonly callbacks: GameCallbacks<CaidaHud>;
  // Estado del juego.
  private board: Matrix = createBoard();
  private current: Piece = randomPiece();
  private next: Piece = randomPiece();
  private score = 0;
  private lines = 0;
  private level = 1;
  private dropAccum = 0; // ms desde el último paso automático
  private phase: GamePhase = "ready";
  private gameOverNotified = false;
  private saveStatus: SaveStatus = "none";
  // Una celda ya pintada por tipo de pieza: el halo se calcula una sola vez.
  private sprites: HTMLCanvasElement[] = [];
  // Bucle.
  private rafId: number | null = null;
  private lastTime: number | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    theme: GameTheme,
    callbacks: GameCallbacks<CaidaHud>,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("CAÍDA: el canvas no tiene contexto 2D");
    this.canvas = canvas;
    this.ctx = ctx;
    this.theme = theme;
    this.callbacks = callbacks;
  }

  // ── API pública ────────────────────────────────────────────────────────────
  start() {
    if (this.rafId !== null) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(SCREEN_W * dpr);
    this.canvas.height = Math.round(SCREEN_H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.sprites = this.createSprites(dpr);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("blur", this.onWindowBlur);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.lastTime = null;
    this.emitHud();
    this.callbacks.onPhase(this.phase);
    // Si se reanuda en pausa, pinta el último estado una vez.
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  }
  stop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
  }
  pause() {
    if (this.phase === "playing") this.setPhase("paused");
  }
  resume() {
    if (this.phase !== "paused") return;
    this.lastTime = null;
    this.setPhase("playing");
  }
  togglePause() {
    if (this.phase === "paused") this.resume();
    else this.pause();
  }
  endGame() {
    if (this.phase === "playing" || this.phase === "paused") this.gameOver();
  }
  setSaveStatus(status: SaveStatus) {
    this.saveStatus = status;
  }

  // ── Entrada ────────────────────────────────────────────────────────────────
  // Cada acción se aplica en el propio evento, no por frame, para no perder
  // repeticiones de las teclas mantenidas.
  private onKeyDown = (e: KeyboardEvent) => {
    if (this.saveStatus === "prompt") return;
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat && !REPEAT_KEYS.has(e.code)) return;
    if (e.code === "KeyP" || e.code === "Escape") this.togglePause();
    else if (this.phase === "playing") this.play(e.code);
    else if (this.phase === "ready" || this.phase === "gameover") {
      if (e.code === "Space") this.initGame();
      else if (e.code === "KeyR" && this.saveStatus === "error")
        this.callbacks.onRetrySave();
    }
  };
  private onWindowBlur = () => {
    this.pause();
  };
  private onVisibilityChange = () => {
    if (document.hidden) this.pause();
  };
  private onPointerDown = () => {
    if (this.phase === "ready") this.initGame();
  };
  private play(code: string) {
    switch (code) {
      case "ArrowLeft":
        this.move(-1);
        break;
      case "ArrowRight":
        this.move(1);
        break;
      case "ArrowDown":
        this.softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        this.current = tryRotate(this.board, this.current) ?? this.current;
        break;
      case "Space":
        this.hardDrop();
        break;
    }
  }

  // ── Fases y HUD ────────────────────────────────────────────────────────────
  private setPhase(phase: GamePhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.callbacks.onPhase(phase);
  }
  private emitHud() {
    const { score, lines, level } = this;
    this.callbacks.onHud({ score, lines, level });
  }
  private gameOver() {
    this.setPhase("gameover");
    if (this.gameOverNotified) return;
    this.gameOverNotified = true;
    this.callbacks.onGameOver(this.score);
  }

  // ── Reglas (igual que game.js) ─────────────────────────────────────────────
  private initGame() {
    this.board = createBoard();
    this.current = randomPiece();
    this.next = randomPiece();
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.dropAccum = 0;
    this.gameOverNotified = false;
    this.saveStatus = "none";
    this.lastTime = null;
    this.emitHud();
    this.setPhase("playing");
  }
  private addScore(points: number) {
    if (points === 0) return;
    this.score = Math.min(MAX_SCORE, this.score + points);
    this.emitHud();
  }
  private move(dx: number) {
    const { board, current } = this;
    if (!collides(board, current.shape, current.x + dx, current.y))
      this.current = { ...current, x: current.x + dx };
  }
  /** Baja una fila o fija la pieza si ya no puede. Devuelve si bajó. */
  private stepDown(): boolean {
    const { board, current } = this;
    if (collides(board, current.shape, current.x, current.y + 1)) {
      this.lockPiece();
      return false;
    }
    this.current = { ...current, y: current.y + 1 };
    return true;
  }
  private softDrop() {
    if (this.stepDown()) this.addScore(SOFT_DROP_POINTS);
  }
  private hardDrop() {
    const y = ghostY(this.board, this.current);
    this.addScore((y - this.current.y) * HARD_DROP_POINTS);
    this.current = { ...this.current, y };
    this.lockPiece();
  }
  private lockPiece() {
    const { board, cleared } = clearLines(merge(this.board, this.current));
    this.board = board;
    if (cleared > 0) {
      const points = LINE_SCORES[cleared] * this.level; // nivel anterior
      this.lines += cleared;
      this.level = levelFor(this.lines);
      this.addScore(points);
    }
    this.current = this.next;
    this.next = randomPiece();
    const { shape, x, y } = this.current;
    if (collides(this.board, shape, x, y)) this.gameOver();
  }
  private update(dt: number) {
    if (this.phase !== "playing") return;
    this.dropAccum += dt * 1000;
    if (this.dropAccum < dropInterval(this.level)) return;
    this.dropAccum = 0;
    this.stepDown();
  }

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  // Celda como tubo de neón: contorno brillante con halo y relleno tenue.
  private createSprites(dpr: number): HTMLCanvasElement[] {
    const size = BLOCK + GLOW * 2;
    return Object.values(pieceColors(this.theme)).map((color) => {
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = Math.ceil(size * dpr);
      const ctx = sprite.getContext("2d");
      if (!ctx) return sprite;
      ctx.scale(sprite.width / size, sprite.height / size);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(GLOW + 2, GLOW + 2, BLOCK - 4, BLOCK - 4);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = GLOW * dpr;
      ctx.strokeRect(GLOW + 3, GLOW + 3, BLOCK - 6, BLOCK - 6);
      return sprite;
    });
  }
  /** Pinta una matriz con su esquina superior izquierda en (x, y). */
  private drawCells(cells: Matrix, x: number, y: number, alpha = 1) {
    const { ctx } = this;
    const size = BLOCK + GLOW * 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    cells.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell)
          ctx.drawImage(
            this.sprites[cell - 1],
            x + c * BLOCK - GLOW,
            y + r * BLOCK - GLOW,
            size,
            size,
          );
      }),
    );
    ctx.restore();
  }
  private drawWell() {
    const { ctx, theme } = this;
    ctx.save();
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK);
      ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * BLOCK);
    }
    ctx.stroke();
    // En la pantalla de inicio el borde se atenúa para no cruzarse con los textos.
    ctx.globalAlpha = this.phase === "ready" ? 0.3 : 1;
    ctx.strokeStyle = theme.magenta;
    ctx.lineWidth = 2;
    ctx.shadowColor = theme.magenta;
    ctx.shadowBlur = 10;
    ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, BOARD_W + 4, BOARD_H + 4);
    ctx.restore();
  }
  private drawCurrent() {
    const { board, current } = this;
    const x = BOARD_X + current.x * BLOCK;
    const ghost = ghostY(board, current);
    if (ghost !== current.y)
      this.drawCells(current.shape, x, BOARD_Y + ghost * BLOCK, GHOST_ALPHA);
    this.drawCells(current.shape, x, BOARD_Y + current.y * BLOCK);
  }
  private drawNext() {
    const { ctx, theme } = this;
    const center = NEXT_X + NEXT_SIZE / 2;
    drawText(ctx, theme, "SIGUIENTE", center, NEXT_Y - 16, 12, theme.ink, {
      alpha: 0.8,
    });
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(NEXT_X, NEXT_Y, NEXT_SIZE, NEXT_SIZE);
    ctx.restore();
    // Centra lo que se ve de la pieza, sin las filas vacías de su matriz.
    const rows = this.next.shape.filter((row) => row.some(Boolean));
    this.drawCells(
      rows,
      center - (rows[0].length * BLOCK) / 2,
      NEXT_Y + (NEXT_SIZE - rows.length * BLOCK) / 2,
    );
  }
  // «CAÍDA». Press Start 2P no tiene «Í» y pinta una «í» minúscula, así que la
  // tilde se dibuja con dos píxeles de la fuente sobre una «I».
  private drawTitle(x: number, y: number) {
    const { ctx, theme } = this;
    const size = 56;
    const px = size / 8; // cada letra es una rejilla de 8×8
    drawText(ctx, theme, "CAIDA", x, y, size, theme.magenta, { glow: 18 });
    ctx.save();
    ctx.fillStyle = theme.magenta;
    ctx.shadowColor = theme.magenta;
    ctx.shadowBlur = 18;
    // Un solo trazado: así el halo de un píxel no mancha al otro.
    ctx.beginPath();
    ctx.rect(x - px, y - px * 6, px * 1.5, px);
    ctx.rect(x, y - px * 7, px * 1.5, px);
    ctx.fill();
    ctx.restore();
  }
  private drawReady() {
    const { ctx, theme } = this;
    const x = SCREEN_W / 2;
    const y = SCREEN_H / 2;
    this.drawTitle(x, y - 110);
    CONTROLS.forEach(([key, action], i) => {
      const line = y - 24 + i * 26;
      drawText(ctx, theme, key, x - 14, line, 12, theme.ink, {
        align: "right",
      });
      drawText(ctx, theme, action, x + 14, line, 12, theme.ink, {
        alpha: 0.8,
        align: "left",
      });
    });
    if (blinkOn())
      drawText(
        ctx,
        theme,
        "PULSA ESPACIO PARA EMPEZAR",
        x,
        y + 140,
        16,
        theme.cyan,
        { glow: 12 },
      );
  }
  private draw() {
    const { ctx, theme } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    this.drawWell();
    if (this.phase === "ready") {
      this.drawReady();
      return;
    }
    this.drawCells(this.board, BOARD_X, BOARD_Y);
    if (this.phase !== "gameover") this.drawCurrent();
    this.drawNext();
    if (this.phase === "gameover") {
      ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
      drawGameOver(ctx, theme, this.score, this.saveStatus);
    }
  }

  // ── Bucle principal ────────────────────────────────────────────────────────
  private loop = (ts: number) => {
    // En pausa no se simula ni se repinta: el canvas conserva el último frame.
    if (this.phase !== "paused") {
      const dt =
        this.lastTime === null
          ? 0
          : Math.min((ts - this.lastTime) / 1000, MAX_DT);
      this.lastTime = ts;
      this.update(dt);
      this.draw();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };
}
