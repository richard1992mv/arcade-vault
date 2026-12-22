// Contrato común entre los motores de juego y <EnginePlayer>.
export type GamePhase = "ready" | "playing" | "dead" | "paused" | "gameover";
// ready    → pantalla de inicio
// playing  → partida en curso
// dead     → esperando reaparecer (solo juegos con vidas, como ROCAS)
// paused   → pausa; el motor recuerda a qué fase volver
// gameover → overlay GAME OVER

// Estado de guardado de la partida terminada. Lo informa el componente y el
// motor lo pinta en el overlay GAME OVER. "none": no hay nada que guardar.
// "prompt": el componente está pidiendo el nombre y el motor ignora el teclado.
export type SaveStatus = "none" | "prompt" | "saving" | "saved" | "error";

// Valores del tema ya resueltos: el canvas no entiende variables CSS.
export interface GameTheme {
  cyan: string;
  magenta: string;
  yellow: string;
  green: string;
  ink: string; // textos secundarios del canvas
  fontPixel: string; // font-family resuelta de --pixel
}

export interface GameCallbacks<Hud> {
  onHud: (hud: Hud) => void; // cada vez que cambia algún valor del HUD
  onPhase: (phase: GamePhase) => void; // cada cambio de fase
  onGameOver: (finalScore: number) => void; // una sola vez por partida
  onRetrySave: () => void; // tecla R en gameover con estado "error"
  onToggleMute?: () => void; // tecla M, solo juegos con sonido
}

export interface GameEngine {
  /** Engancha listeners y arranca el rAF. Idempotente. */
  start(): void;
  /** Quita listeners y para el rAF sin perder el estado. Idempotente. */
  stop(): void;
  /** No-op si no hay partida en curso. */
  pause(): void;
  /** Vuelve a la fase anterior a la pausa. */
  resume(): void;
  togglePause(): void;
  /** Fuerza el GAME OVER de la partida en curso (botón FIN). */
  endGame(): void;
  /** Estado de guardado que se pinta en el overlay GAME OVER. */
  setSaveStatus(status: SaveStatus): void;
  /** Solo juegos con sonido. */
  setMuted?(muted: boolean): void;
}
