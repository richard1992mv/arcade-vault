"use client";
import type { Game } from "@/app/data/mock";
import { EnginePlayer } from "@/components/games/engine-player";
import {
  BloqueBusterGame,
  type BloqueBusterHud,
} from "@/lib/games/bloque-buster/engine";
import type { GameCallbacks, GameTheme } from "@/lib/games/types";

const INITIAL_HUD: BloqueBusterHud = { score: 0, lives: 3, level: 1 };

const createEngine = (
  canvas: HTMLCanvasElement,
  theme: GameTheme,
  callbacks: GameCallbacks<BloqueBusterHud>,
) => new BloqueBusterGame(canvas, theme, callbacks);

const renderStats = (hud: BloqueBusterHud) => (
  <>
    <div className="hud-stat lives">
      <div className="l">Vidas</div>
      <div className="v">{"♥ ".repeat(hud.lives).trim() || "—"}</div>
    </div>
    <div className="hud-stat level">
      <div className="l">Nivel</div>
      <div className="v">{String(hud.level).padStart(2, "0")}</div>
    </div>
  </>
);

export function BloqueBusterPlayer({ game }: { game: Game }) {
  return (
    <EnginePlayer
      game={game}
      initialHud={INITIAL_HUD}
      createEngine={createEngine}
      renderStats={renderStats}
      canvasLabel="BLOQUE BUSTER: flechas o ratón para mover la pala, espacio o clic para sacar"
      touchHint="Conecta un teclado: flechas para mover la pala y espacio para sacar."
      hasSound
    />
  );
}
