"use client";
import type { Game } from "@/app/data/mock";
import { EnginePlayer } from "@/components/games/engine-player";
import { RocasGame, type RocasHud } from "@/lib/games/rocas/engine";
import type { GameCallbacks, GameTheme } from "@/lib/games/types";

const INITIAL_HUD: RocasHud = { score: 0, lives: 3, level: 1 };

const createEngine = (
  canvas: HTMLCanvasElement,
  theme: GameTheme,
  callbacks: GameCallbacks<RocasHud>,
) => new RocasGame(canvas, theme, callbacks);

const renderStats = (hud: RocasHud) => (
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

export function RocasPlayer({ game }: { game: Game }) {
  return (
    <EnginePlayer
      game={game}
      initialHud={INITIAL_HUD}
      createEngine={createEngine}
      renderStats={renderStats}
      canvasLabel="ROCAS: flechas para girar y propulsar, espacio para disparar"
      touchHint="Conecta un teclado: flechas para moverte y espacio para disparar."
    />
  );
}
