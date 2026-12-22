// Motor de BLOQUE BUSTER: port encapsulado de references/started-games/04-arkanoid/game.js.
// Sin globals: cada instancia tiene su estado, su bucle rAF y sus listeners,
// que se enganchan en start() y se quitan en stop().
import {
  SCREEN_H,
  SCREEN_W,
  blinkOn,
  drawGameOver,
  drawText,
} from "../canvas-ui";
import { SoundPool } from "../sound";
import type {
  GameCallbacks,
  GameEngine,
  GamePhase,
  GameTheme,
  SaveStatus,
} from "../types";
import {
  BALL_SIZE,
  MAX_DT,
  MAX_SCORE,
  MAX_STEP,
  PADDLE_SPEED,
  POINTS_PER_BLOCK,
  START_LIVES,
} from "./constants";
import {
  Ball,
  Block,
  type BlockSprites,
  Explosion,
  Paddle,
  createBlockSprites,
} from "./entities";
import { patternFor, speedFor } from "./levels";

export interface BloqueBusterHud {
  score: number; // 0..9999999
  lives: number; // 0..3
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
const CONTROLS = [
  ["← → / RATÓN", "MOVER"],
  ["ESPACIO / CLIC", "SACAR"],
  ["P / ESC", "PAUSA"],
  ["M", "SONIDO"],
] as const;

export class BloqueBusterGame implements GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly theme: GameTheme;
  private readonly callbacks: GameCallbacks<BloqueBusterHud>;
  private readonly bounceSound = new SoundPool(
    "/sounds/bloque-buster/rebote.mp3",
  );
  private readonly breakSound = new SoundPool(
    "/sounds/bloque-buster/rotura.mp3",
  );
  private muted = false;
  // Flechas mantenidas, por instancia.
  private held = { left: false, right: false };
  // Estado del juego.
  private paddle = new Paddle();
  private ball = new Ball(this.paddle);
  private blocks: Block[] = [];
  private explosions: Explosion[] = [];
  private score = 0;
  private lives = START_LIVES;
  private level = 1;
  private phase: GamePhase = "ready";
  private gameOverNotified = false;
  private saveStatus: SaveStatus = "none";
  private sprites: BlockSprites | null = null;
  // Bucle.
  private rafId: number | null = null;
  private lastTime: number | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    theme: GameTheme,
    callbacks: GameCallbacks<BloqueBusterHud>,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("BLOQUE BUSTER: el canvas no tiene contexto 2D");
    this.canvas = canvas;
    this.ctx = ctx;
    this.theme = theme;
    this.callbacks = callbacks;
    this.loadLevel(1); // fondo de la pantalla de inicio
  }

  // ── API pública ────────────────────────────────────────────────────────────
  start() {
    if (this.rafId !== null) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(SCREEN_W * dpr);
    this.canvas.height = Math.round(SCREEN_H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.sprites = createBlockSprites(this.theme, dpr);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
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
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.clearInput();
  }
  pause() {
    if (this.phase !== "playing") return;
    this.clearInput();
    this.setPhase("paused");
  }
  resume() {
    if (this.phase !== "paused") return;
    this.clearInput();
    this.lastTime = null;
    this.setPhase("playing");
  }
  togglePause() {
    if (this.phase === "paused") this.resume();
    else this.pause();
  }
  endGame() {
    if (this.phase !== "playing" && this.phase !== "paused") return;
    this.lastTime = null;
    this.gameOver();
  }
  setSaveStatus(status: SaveStatus) {
    // Ni las teclas de antes del cuadro ni las de dentro llegan al juego.
    this.clearInput();
    this.saveStatus = status;
  }
  setMuted(muted: boolean) {
    this.muted = muted;
  }

  // ── Entrada ────────────────────────────────────────────────────────────────
  private onKeyDown = (e: KeyboardEvent) => {
    if (this.saveStatus === "prompt") return;
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    switch (e.code) {
      case "KeyP":
      case "Escape":
        this.togglePause();
        break;
      case "KeyM":
        this.callbacks.onToggleMute?.();
        break;
      case "KeyR":
        if (this.phase === "gameover" && this.saveStatus === "error")
          this.callbacks.onRetrySave();
        break;
      case "Space":
        if (this.phase === "gameover") this.initGame();
        else this.startOrServe();
        break;
      case "ArrowLeft":
        if (this.phase === "playing") this.held.left = true;
        break;
      case "ArrowRight":
        if (this.phase === "playing") this.held.right = true;
        break;
    }
  };
  private onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "ArrowLeft") this.held.left = false;
    else if (e.code === "ArrowRight") this.held.right = false;
  };
  private onWindowBlur = () => {
    this.pause();
  };
  private onVisibilityChange = () => {
    if (document.hidden) this.pause();
  };
  private onPointerDown = (e: PointerEvent) => {
    if (e.button === 0) this.startOrServe();
  };
  private onPointerMove = (e: PointerEvent) => {
    if (this.phase !== "playing" || e.pointerType !== "mouse") return;
    const rect = this.canvas.getBoundingClientRect();
    this.paddle.centerOn(((e.clientX - rect.left) / rect.width) * SCREEN_W);
  };
  /** Una pulsación hace una sola cosa: empezar la partida o sacar. */
  private startOrServe() {
    if (this.phase === "ready") this.initGame();
    else if (this.phase === "playing" && this.ball.stuck)
      this.ball.serve(speedFor(this.level));
  }
  private clearInput() {
    this.held = { left: false, right: false };
  }

  // ── Fases y HUD ────────────────────────────────────────────────────────────
  private setPhase(phase: GamePhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.callbacks.onPhase(phase);
  }
  private emitHud() {
    const { score, lives, level } = this;
    this.callbacks.onHud({ score, lives, level });
  }
  private gameOver() {
    this.clearInput();
    this.setPhase("gameover");
    if (this.gameOverNotified) return;
    this.gameOverNotified = true;
    this.callbacks.onGameOver(this.score);
  }

  // ── Reglas ─────────────────────────────────────────────────────────────────
  private initGame() {
    this.paddle = new Paddle();
    this.score = 0;
    this.lives = START_LIVES;
    this.gameOverNotified = false;
    this.saveStatus = "none";
    this.lastTime = null;
    this.clearInput();
    this.loadLevel(1);
    this.emitHud();
    this.setPhase("playing");
  }
  private loadLevel(level: number) {
    this.level = level;
    this.blocks = patternFor(level).map((def) => new Block(def));
    this.explosions = [];
    this.ball.attach(this.paddle);
  }
  private play(sound: SoundPool) {
    if (!this.muted) sound.play();
  }
  private update(dt: number) {
    if (this.phase !== "playing" && this.phase !== "gameover") return;
    this.explosions.forEach((x) => x.update(dt));
    this.explosions = this.explosions.filter((x) => !x.done);
    if (this.phase === "gameover") return;

    const dir = Number(this.held.right) - Number(this.held.left);
    this.paddle.moveBy(dir * PADDLE_SPEED * dt);
    if (this.ball.stuck) {
      this.ball.follow(this.paddle);
      return;
    }
    // Subpasos cortos: a velocidad alta la pelota atravesaría pala y bloques.
    const steps = Math.ceil((this.ball.speed * dt) / MAX_STEP);
    for (let i = 0; i < steps; i++) if (!this.stepBall(dt / steps)) break;
  }
  /** Avanza un subpaso. Devuelve `false` si la pelota dejó de estar en juego. */
  private stepBall(dt: number): boolean {
    const { ball, paddle } = this;
    ball.move(dt);
    this.bounceOffWalls();
    if (ball.hitsPaddle(paddle)) {
      ball.bounceOff(paddle);
      this.play(this.bounceSound);
    }
    const hit = this.blocks.find((b) => b.hitBy(ball));
    if (hit) {
      this.breakBlock(hit);
      if (ball.stuck) return false; // nivel completado
    }
    if (ball.y > SCREEN_H) {
      this.loseLife();
      return false;
    }
    return true;
  }
  private bounceOffWalls() {
    const { ball } = this;
    const right = SCREEN_W - BALL_SIZE;
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
      this.play(this.bounceSound);
    } else if (ball.x >= right) {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx);
      this.play(this.bounceSound);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
      this.play(this.bounceSound);
    }
  }
  private breakBlock(block: Block) {
    this.ball.vy = -this.ball.vy; // también en golpes laterales, como el original
    this.blocks = this.blocks.filter((b) => b !== block);
    this.explosions.push(new Explosion(block));
    this.score = Math.min(
      MAX_SCORE,
      this.score + POINTS_PER_BLOCK * this.level,
    );
    this.play(this.breakSound);
    if (this.blocks.length === 0) this.loadLevel(this.level + 1);
    this.emitHud();
  }
  private loseLife() {
    this.lives--;
    this.emitHud();
    if (this.lives <= 0) this.gameOver();
    else this.ball.attach(this.paddle);
  }

  // ── Dibujo ─────────────────────────────────────────────────────────────────
  private drawBlinking(str: string, y: number, size: number) {
    if (blinkOn())
      drawText(
        this.ctx,
        this.theme,
        str,
        SCREEN_W / 2,
        y,
        size,
        this.theme.cyan,
        { glow: 12 },
      );
  }
  // Todo queda entre los bloques (acaban en y = 224) y la pala (y = 560).
  private drawReady() {
    const { ctx, theme } = this;
    const x = SCREEN_W / 2;
    drawText(ctx, theme, "BLOQUE BUSTER", x, 296, 44, theme.cyan, { glow: 18 });
    CONTROLS.forEach(([key, action], i) => {
      const y = 364 + i * 26;
      drawText(ctx, theme, key, x - 14, y, 12, theme.ink, { align: "right" });
      drawText(ctx, theme, action, x + 14, y, 12, theme.ink, {
        alpha: 0.8,
        align: "left",
      });
    });
    this.drawBlinking("PULSA ESPACIO PARA EMPEZAR", 494, 16);
  }
  private draw() {
    const { ctx, theme, sprites } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    if (sprites) this.blocks.forEach((b) => b.draw(ctx, sprites));
    this.explosions.forEach((x) => x.draw(ctx, theme));
    this.paddle.draw(ctx, theme);
    this.ball.draw(ctx, theme);
    if (this.phase === "ready") this.drawReady();
    else if (this.phase === "gameover") {
      ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
      drawGameOver(ctx, theme, this.score, this.saveStatus);
    } else if (this.ball.stuck)
      this.drawBlinking("ESPACIO PARA SACAR", 420, 14);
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
