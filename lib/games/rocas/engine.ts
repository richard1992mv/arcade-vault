// Motor de ROCAS: port encapsulado de references/started-games/02-asteroids/game.js.
// Sin globals: cada instancia tiene su estado, su bucle rAF y sus listeners,
// que se enganchan en start() y se quitan en stop().
import {
  ASTEROID_HIT_FACTOR,
  ASTEROID_PARTICLES_PER_SIZE,
  DEAD_TIME,
  FIRST_LEVEL_ASTEROIDS,
  H,
  LEVEL_ASTEROIDS_BASE,
  MAX_DT,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  POWERUP_GUARANTEED_KILLS,
  SAFE_DIST,
  SHIP_EXPLOSION_PARTICLES,
  START_LIVES,
  W,
} from "./constants";
import {
  Asteroid,
  type Bullet,
  type KeyState,
  Particle,
  PowerUp,
  type RocasTheme,
  Ship,
  dist,
  rand,
} from "./entities";
export type { RocasTheme } from "./entities";
export type RocasPhase = "ready" | "playing" | "dead" | "paused" | "gameover";
// ready    → pantalla de inicio
// playing  → partida en curso
// dead     → nave destruida, esperando reaparecer (2 s)
// paused   → pausa (desde playing o dead; recuerda a cuál volver)
// gameover → overlay GAME OVER
export interface RocasHud {
  score: number;
  lives: number; // 0..3
  level: number; // 1..
}
// Estado de guardado de la partida terminada. Lo informa el componente y el
// motor lo pinta en el overlay GAME OVER. "none": no hay nada que guardar.
// "prompt": el componente está pidiendo el nombre y el motor ignora el teclado.
export type SaveStatus = "none" | "prompt" | "saving" | "saved" | "error";

export interface RocasCallbacks {
  onHud: (hud: RocasHud) => void; // cada vez que cambia score, lives o level
  onPhase: (phase: RocasPhase) => void; // cada cambio de fase
  onGameOver: (finalScore: number) => void; // el componente pide el nombre, guarda e informa con setSaveStatus
  onRetrySave: () => void; // tecla R en gameover con estado "error"
}
// Teclas cuyo comportamiento por defecto (scroll) se anula con el motor activo.
const PREVENT_KEYS: ReadonlySet<string> = new Set([
  "Space",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);
export class RocasGame {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly theme: RocasTheme;
  private readonly callbacks: RocasCallbacks;
  // Entrada, por instancia.
  private keys: KeyState = {};
  private justPressed: KeyState = {};
  // Estado del juego.
  private ship = new Ship();
  private bullets: Bullet[] = [];
  private asteroids: Asteroid[] = [];
  private particles: Particle[] = [];
  private powerUps: PowerUp[] = [];
  private score = 0;
  private lives = START_LIVES;
  private level = 1;
  private phase: RocasPhase = "ready";
  private pausedFrom: "playing" | "dead" = "playing";
  private deadTimer = 0;
  private powerUpSpawned = false;
  private killsSinceSpawn = 0;
  private gameOverNotified = false;
  private saveStatus: SaveStatus = "none";
  // Bucle.
  private rafId: number | null = null;
  private lastTime: number | null = null;
  private lastHud: RocasHud | null = null;
  constructor(
    canvas: HTMLCanvasElement,
    theme: RocasTheme,
    callbacks: RocasCallbacks,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("ROCAS: el canvas no tiene contexto 2D");
    this.canvas = canvas;
    this.ctx = ctx;
    this.theme = theme;
    this.callbacks = callbacks;
    // Pantalla de inicio: asteroides moviéndose detrás, sin nave.
    this.ship.dead = true;
    this.spawnAsteroids(FIRST_LEVEL_ASTEROIDS);
  }
  // ── API pública ────────────────────────────────────────────────────────────
  /** Engancha listeners y arranca el rAF. Idempotente. */
  start() {
    if (this.rafId !== null) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.lastTime = null;
    this.lastHud = null;
    this.emitHud();
    this.callbacks.onPhase(this.phase);
    // Si se reanuda en pausa, pinta el último estado una vez.
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  }
  /** Quita listeners y para el rAF sin perder el estado. Idempotente. */
  stop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.clearInput();
  }
  /** No-op si no está en playing/dead. */
  pause() {
    if (this.phase !== "playing" && this.phase !== "dead") return;
    this.pausedFrom = this.phase;
    this.clearInput();
    this.setPhase("paused");
  }
  /** Vuelve a la fase anterior a la pausa. */
  resume() {
    if (this.phase !== "paused") return;
    this.clearInput();
    this.lastTime = null;
    this.setPhase(this.pausedFrom);
  }
  togglePause() {
    if (this.phase === "paused") this.resume();
    else this.pause();
  }
  /** Fuerza el GAME OVER de la partida en curso (botón FIN). */
  endGame() {
    if (
      this.phase !== "playing" &&
      this.phase !== "dead" &&
      this.phase !== "paused"
    )
      return;
    if (!this.ship.dead) {
      this.explode(this.ship.x, this.ship.y, SHIP_EXPLOSION_PARTICLES);
      this.ship.dead = true;
    }
    this.lastTime = null;
    this.gameOver();
  }
  /** Estado de guardado que se pinta en el overlay GAME OVER. */
  setSaveStatus(status: SaveStatus) {
    // Ni las teclas de antes del cuadro ni las de dentro llegan al juego.
    this.clearInput();
    this.saveStatus = status;
  }

  // ── Entrada ────────────────────────────────────────────────────────────────
  private onKeyDown = (e: KeyboardEvent) => {
    if (this.saveStatus === "prompt") return;
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    if (e.code === "KeyP" || e.code === "Escape") {
      if (!e.repeat) this.togglePause();
      return;
    }
    if (this.phase === "paused") return;
    if (!e.repeat && !this.keys[e.code]) this.justPressed[e.code] = true;
    this.keys[e.code] = true;
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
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
  private pressed(code: string) {
    const val = !!this.justPressed[code];
    this.justPressed[code] = false;
    return val;
  }
  private clearInput() {
    this.keys = {};
    this.justPressed = {};
  }
  // ── Fases y HUD ────────────────────────────────────────────────────────────
  private setPhase(phase: RocasPhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.callbacks.onPhase(phase);
  }
  private emitHud() {
    const hud = { score: this.score, lives: this.lives, level: this.level };
    const last = this.lastHud;
    if (
      last &&
      last.score === hud.score &&
      last.lives === hud.lives &&
      last.level === hud.level
    )
      return;
    this.lastHud = hud;
    this.callbacks.onHud(hud);
  }
  private gameOver() {
    this.justPressed = {};
    this.setPhase("gameover");
    if (!this.gameOverNotified) {
      this.gameOverNotified = true;
      this.callbacks.onGameOver(this.score);
    }
  }
  // ── Reglas (igual que game.js) ─────────────────────────────────────────────
  private spawnAsteroids(count: number) {
    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      this.asteroids.push(new Asteroid(x, y, 3));
    }
  }
  private initGame() {
    this.ship = new Ship();
    this.bullets = [];
    this.asteroids = [];
    this.particles = [];
    this.powerUps = [];
    this.powerUpSpawned = false;
    this.killsSinceSpawn = 0;
    this.score = 0;
    this.lives = START_LIVES;
    this.level = 1;
    this.gameOverNotified = false;
    this.saveStatus = "none";
    this.clearInput();
    this.lastTime = null;
    this.spawnAsteroids(FIRST_LEVEL_ASTEROIDS);
    this.emitHud();
    this.setPhase("playing");
  }
  private nextLevel() {
    this.level++;
    this.bullets = [];
    this.particles = [];
    this.powerUps = [];
    this.powerUpSpawned = false;
    this.killsSinceSpawn = 0;
    this.ship.reset();
    this.spawnAsteroids(LEVEL_ASTEROIDS_BASE + this.level);
    this.emitHud();
  }
  private explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) this.particles.push(new Particle(x, y));
  }
  private killShip() {
    this.explode(this.ship.x, this.ship.y, SHIP_EXPLOSION_PARTICLES);
    this.ship.dead = true;
    this.lives--;
    this.emitHud();
    if (this.lives <= 0) {
      this.gameOver();
    } else {
      this.deadTimer = DEAD_TIME;
      this.setPhase("dead");
    }
  }
  private updateParticles(dt: number) {
    this.particles.forEach((p) => p.update(dt));
    this.particles = this.particles.filter((p) => !p.dead);
  }
  private update(dt: number) {
    if (this.phase === "paused") return;
    if (this.phase === "ready") {
      if (this.pressed("Space")) {
        this.initGame();
        return;
      }
      this.asteroids.forEach((a) => a.update(dt));
      this.updateParticles(dt);
      return;
    }
    if (this.phase === "gameover") {
      if (this.pressed("Space")) {
        this.initGame();
        return;
      }
      // La pulsación se consume siempre: una R durante «GUARDANDO…» no reintenta después.
      if (this.pressed("KeyR") && this.saveStatus === "error")
        this.callbacks.onRetrySave();
      this.updateParticles(dt);
      return;
    }
    if (this.phase === "dead") {
      this.deadTimer -= dt;
      this.updateParticles(dt);
      this.asteroids.forEach((a) => a.update(dt));
      if (this.deadTimer <= 0) {
        this.ship.reset();
        this.setPhase("playing");
      }
      return;
    }
    // Disparar
    if (this.pressed("Space")) {
      this.bullets.push(...this.ship.tryShoot());
    }
    this.ship.update(dt, this.keys);
    this.bullets.forEach((b) => b.update(dt));
    this.asteroids.forEach((a) => a.update(dt));
    this.particles.forEach((p) => p.update(dt));
    this.powerUps.forEach((p) => p.update(dt));
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.particles = this.particles.filter((p) => !p.dead);
    this.powerUps = this.powerUps.filter((p) => !p.dead);
    for (const p of this.powerUps) {
      if (!p.dead && dist(this.ship, p) < this.ship.radius + p.radius) {
        p.dead = true;
        this.ship.tripleShot = POWERUP_DURATION;
      }
    }
    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    let scored = false;
    for (const b of this.bullets) {
      for (const a of this.asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          this.score += POINTS[a.size];
          scored = true;
          this.explode(a.x, a.y, a.size * ASTEROID_PARTICLES_PER_SIZE);
          newAsteroids.push(...a.split());
          if (!this.powerUpSpawned) {
            this.killsSinceSpawn++;
            const guaranteed = this.killsSinceSpawn >= POWERUP_GUARANTEED_KILLS;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              this.powerUps.push(new PowerUp(a.x, a.y));
              this.powerUpSpawned = true;
            }
          }
        }
      }
    }
    this.asteroids = this.asteroids.filter((a) => !a.dead).concat(newAsteroids);
    this.bullets = this.bullets.filter((b) => !b.dead);
    if (scored) this.emitHud();
    // Nave vs asteroide
    if (this.ship.invincible <= 0) {
      for (const a of this.asteroids) {
        if (
          dist(this.ship, a) <
          this.ship.radius + a.radius * ASTEROID_HIT_FACTOR
        ) {
          this.killShip();
          break;
        }
      }
    }
    // Nivel completado
    if (this.phase === "playing" && this.asteroids.length === 0)
      this.nextLevel();
  }
  // ── Dibujo ─────────────────────────────────────────────────────────────────
  private text(
    str: string,
    x: number,
    y: number,
    size: number,
    color: string,
    opts: { glow?: number; alpha?: number; align?: CanvasTextAlign } = {},
  ) {
    const { ctx } = this;
    ctx.save();
    ctx.font = `${size}px ${this.theme.fontPixel}`;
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
  // Parpadeo de textos: visible la mitad de cada segundo.
  private blinkOn() {
    return Math.floor(performance.now() / 500) % 2 === 0;
  }
  private drawTripleShot() {
    if (this.ship.dead || this.ship.tripleShot <= 0) return;
    this.text(
      `3x · ${this.ship.tripleShot.toFixed(1)}s`,
      14,
      22,
      12,
      this.theme.green,
      { glow: 8, align: "left" },
    );
  }
  private drawReady() {
    const { theme } = this;
    this.text("ROCAS", W / 2, H / 2 - 110, 56, theme.yellow, { glow: 18 });
    const controls = [
      "← →   ROTAR",
      "↑     PROPULSAR",
      "ESPACIO   DISPARAR",
      "P / ESC   PAUSA",
    ];
    controls.forEach((line, i) =>
      this.text(line, W / 2, H / 2 - 10 + i * 26, 12, theme.ink, {
        alpha: 0.8,
      }),
    );
    if (this.blinkOn())
      this.text(
        "PULSA ESPACIO PARA EMPEZAR",
        W / 2,
        H / 2 + 140,
        16,
        theme.cyan,
        {
          glow: 12,
        },
      );
  }
  // «▸ PUNTUACIÓN GUARDADA». Press Start 2P no tiene «▸» y la fuente de
  // respaldo lo pinta diminuto, así que el triángulo se dibuja como forma.
  private drawSavedNotice(y: number) {
    const { ctx, theme } = this;
    const label = "PUNTUACIÓN GUARDADA";
    const size = 12;
    const gap = 12;
    ctx.save();
    ctx.font = `${size}px ${theme.fontPixel}`;
    const tri = size * 0.75;
    const total = tri + gap + ctx.measureText(label).width;
    const x0 = W / 2 - total / 2;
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
    this.text(label, x0 + tri + gap, y, size, theme.green, {
      glow: 8,
      align: "left",
    });
  }
  private drawSaveStatus(y: number) {
    const { theme } = this;
    if (this.saveStatus === "saving")
      this.text("GUARDANDO…", W / 2, y, 12, theme.cyan, { glow: 8 });
    else if (this.saveStatus === "saved") this.drawSavedNotice(y);
    else if (this.saveStatus === "error")
      this.text(
        "ERROR AL GUARDAR · R PARA REINTENTAR",
        W / 2,
        y,
        12,
        theme.magenta,
        { glow: 8 },
      );
  }

  private drawGameOver() {
    const { theme } = this;
    this.text("GAME OVER", W / 2, H / 2 - 60, 44, theme.magenta, { glow: 18 });
    this.text(
      `PUNTAJE: ${this.score.toLocaleString("es-ES")}`,
      W / 2,
      H / 2 + 4,
      18,
      theme.yellow,
      { glow: 10 },
    );
    this.drawSaveStatus(H / 2 + 44);
    if (this.saveStatus !== "prompt" && this.blinkOn())
      this.text("ESPACIO PARA REINICIAR", W / 2, H / 2 + 96, 14, theme.ink, {
        alpha: 0.75,
      });
  }
  private draw() {
    const { ctx, theme } = this;
    ctx.save();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    this.particles.forEach((p) => p.draw(ctx, theme));
    this.asteroids.forEach((a) => a.draw(ctx, theme));
    this.powerUps.forEach((p) => p.draw(ctx, theme));
    this.bullets.forEach((b) => b.draw(ctx, theme));
    this.ship.draw(ctx, theme);
    if (this.phase === "ready") this.drawReady();
    else this.drawTripleShot();
    if (this.phase === "gameover") this.drawGameOver();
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
