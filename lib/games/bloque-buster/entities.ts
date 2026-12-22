// Entidades de BLOQUE BUSTER: posición, reglas propias y dibujo.
import { SCREEN_W } from "../canvas-ui";
import type { GameTheme } from "../types";
import {
  BALL_SIZE,
  BLOCKS_X,
  BLOCKS_Y,
  BLOCK_H,
  BLOCK_W,
  EXPLOSION_COLS,
  EXPLOSION_MS,
  EXPLOSION_ROWS,
  EXPLOSION_SPREAD,
  MAX_BOUNCE_ANGLE,
  PADDLE_CATCH,
  PADDLE_H,
  PADDLE_W,
  PADDLE_Y,
  SERVE_VX,
  SERVE_VY,
  blockColors,
} from "./constants";
import type { BlockColor, BlockDef } from "./levels";

export class Paddle {
  readonly y = PADDLE_Y;
  x = (SCREEN_W - PADDLE_W) / 2;

  get center() {
    return this.x + PADDLE_W / 2;
  }
  moveBy(dx: number) {
    this.x = Math.max(0, Math.min(SCREEN_W - PADDLE_W, this.x + dx));
  }
  centerOn(x: number) {
    this.moveBy(x - this.center);
  }
  draw(ctx: CanvasRenderingContext2D, theme: GameTheme) {
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = ctx.shadowColor = theme.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(this.x + 1, this.y + 1, PADDLE_W - 2, PADDLE_H - 2, 6);
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  }
}

export class Ball {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  stuck = true; // pegada a la pala, a la espera del saque

  constructor(paddle: Paddle) {
    this.attach(paddle);
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }
  /** Deja la pelota quieta sobre el centro de la pala. */
  attach(paddle: Paddle) {
    this.stuck = true;
    this.vx = 0;
    this.vy = 0;
    this.follow(paddle);
  }
  follow(paddle: Paddle) {
    this.x = paddle.center - BALL_SIZE / 2;
    this.y = paddle.y - BALL_SIZE;
  }
  serve(speedFactor: number) {
    this.stuck = false;
    this.vx = SERVE_VX * speedFactor;
    this.vy = SERVE_VY * speedFactor;
  }
  move(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }
  hitsPaddle(paddle: Paddle): boolean {
    const bottom = this.y + BALL_SIZE;
    return (
      this.vy > 0 &&
      this.x + BALL_SIZE > paddle.x &&
      this.x < paddle.x + PADDLE_W &&
      bottom >= paddle.y &&
      bottom <= paddle.y + PADDLE_H + PADDLE_CATCH
    );
  }
  /** Sale con más ángulo cuanto más lejos del centro de la pala golpea. */
  bounceOff(paddle: Paddle) {
    const { speed } = this;
    const offset = (this.x + BALL_SIZE / 2 - paddle.center) / (PADDLE_W / 2);
    const angle = Math.max(-1, Math.min(1, offset)) * MAX_BOUNCE_ANGLE;
    this.vx = speed * Math.sin(angle);
    this.vy = -speed * Math.cos(angle);
    this.y = paddle.y - BALL_SIZE;
  }
  draw(ctx: CanvasRenderingContext2D, theme: GameTheme) {
    const r = BALL_SIZE / 2;
    ctx.save();
    ctx.fillStyle = ctx.shadowColor = theme.ink;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(this.x + r, this.y + r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

const SPRITE_MARGIN = 10; // sitio para el halo alrededor del bloque
const SPRITE_W = BLOCK_W + SPRITE_MARGIN * 2;
const SPRITE_H = BLOCK_H + SPRITE_MARGIN * 2;

export type BlockSprites = Record<BlockColor, HTMLCanvasElement>;

/** Un bloque ya pintado por color: el halo se calcula una sola vez. */
export function createBlockSprites(
  theme: GameTheme,
  dpr: number,
): BlockSprites {
  const paint = (color: string) => {
    const sprite = document.createElement("canvas");
    sprite.width = Math.ceil(SPRITE_W * dpr);
    sprite.height = Math.ceil(SPRITE_H * dpr);
    const ctx = sprite.getContext("2d");
    if (!ctx) return sprite;
    ctx.scale(sprite.width / SPRITE_W, sprite.height / SPRITE_H);
    ctx.translate(SPRITE_MARGIN, SPRITE_MARGIN);
    ctx.fillStyle = ctx.strokeStyle = ctx.shadowColor = color;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(3, 3, BLOCK_W - 6, BLOCK_H - 6);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.shadowBlur = 8 * dpr; // el halo no sigue la escala del contexto
    ctx.strokeRect(4, 4, BLOCK_W - 8, BLOCK_H - 8);
    return sprite;
  };
  const c = blockColors(theme);
  return {
    red: paint(c.red),
    yellow: paint(c.yellow),
    cyan: paint(c.cyan),
    green: paint(c.green),
    magenta: paint(c.magenta),
    hotpink: paint(c.hotpink),
    gray: paint(c.gray),
  };
}

export class Block {
  readonly x: number;
  readonly y: number;
  readonly color: BlockColor;

  constructor({ col, row, color }: BlockDef) {
    this.x = BLOCKS_X + col * BLOCK_W;
    this.y = BLOCKS_Y + row * BLOCK_H;
    this.color = color;
  }

  hitBy(ball: Ball): boolean {
    return (
      ball.x < this.x + BLOCK_W &&
      ball.x + BALL_SIZE > this.x &&
      ball.y < this.y + BLOCK_H &&
      ball.y + BALL_SIZE > this.y
    );
  }
  draw(ctx: CanvasRenderingContext2D, sprites: BlockSprites) {
    ctx.drawImage(
      sprites[this.color],
      this.x - SPRITE_MARGIN,
      this.y - SPRITE_MARGIN,
      SPRITE_W,
      SPRITE_H,
    );
  }
}

/** Fragmentos de un bloque roto. Solo es visual. */
export class Explosion {
  private readonly block: Block;
  private elapsed = 0; // ms

  constructor(block: Block) {
    this.block = block;
  }

  get done() {
    return this.elapsed >= EXPLOSION_MS;
  }
  update(dt: number) {
    this.elapsed += dt * 1000;
  }
  draw(ctx: CanvasRenderingContext2D, theme: GameTheme) {
    const progress = Math.min(1, this.elapsed / EXPLOSION_MS);
    const w = BLOCK_W / EXPLOSION_COLS;
    const h = BLOCK_H / EXPLOSION_ROWS;
    const cx = this.block.x + BLOCK_W / 2;
    const cy = this.block.y + BLOCK_H / 2;
    // Distancia al centro de los fragmentos de las esquinas, los que más se alejan.
    const farthest = Math.hypot((BLOCK_W - w) / 2, (BLOCK_H - h) / 2);
    const push = (EXPLOSION_SPREAD * progress) / farthest;
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    ctx.fillStyle = ctx.shadowColor = blockColors(theme)[this.block.color];
    ctx.shadowBlur = 8;
    for (let row = 0; row < EXPLOSION_ROWS; row++)
      for (let col = 0; col < EXPLOSION_COLS; col++) {
        const dx = (col + 0.5) * w - BLOCK_W / 2;
        const dy = (row + 0.5) * h - BLOCK_H / 2;
        ctx.fillRect(
          cx + dx * (1 + push) - w / 2 + 2,
          cy + dy * (1 + push) - h / 2 + 2,
          w - 4,
          h - 4,
        );
      }
    ctx.restore();
  }
}
