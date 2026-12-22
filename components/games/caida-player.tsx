"use client";
import type { Game } from "@/app/data/mock";
import { EnginePlayer } from "@/components/games/engine-player";
import { CaidaGame, type CaidaHud } from "@/lib/games/caida/engine";
import type { GameCallbacks, GameTheme } from "@/lib/games/types";

const INITIAL_HUD: CaidaHud = { score: 0, lines: 0, level: 1 };

const createEngine = (
  canvas: HTMLCanvasElement,
  theme: GameTheme,
  callbacks: GameCallbacks<CaidaHud>,
) => new CaidaGame(canvas, theme, callbacks);

const renderStats = (hud: CaidaHud) => (
  <>
    <div className="hud-stat">
      <div className="l">Líneas</div>
      <div className="v">{hud.lines}</div>
    </div>
    <div className="hud-stat level">
      <div className="l">Nivel</div>
      <div className="v">{String(hud.level).padStart(2, "0")}</div>
    </div>
  </>
);

export function CaidaPlayer({ game }: { game: Game }) {
  return (
    <EnginePlayer
      game={game}
      initialHud={INITIAL_HUD}
      createEngine={createEngine}
      renderStats={renderStats}
      canvasLabel="CAÍDA: flechas para mover, bajar y rotar, espacio para soltar la pieza"
      touchHint="Conecta un teclado: flechas para mover y rotar, espacio para soltar."
    />
  );
}
