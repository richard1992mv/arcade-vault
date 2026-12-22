"use client";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import type { Game } from "@/app/data/mock";
import { useUser } from "@/components/user-provider";
import {
  RocasGame,
  type RocasHud,
  type RocasPhase,
  type RocasTheme,
} from "@/lib/games/rocas/engine";
import { submitScore, type SubmitScoreInput } from "@/lib/scores";
const INITIAL_HUD: RocasHud = { score: 0, lives: 3, level: 1 };
function readTheme(): RocasTheme {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    cyan: v("--cyan"),
    magenta: v("--magenta"),
    yellow: v("--yellow"),
    green: v("--green"),
    ink: v("--ink"),
    fontPixel: v("--pixel") || "monospace",
  };
}
export function RocasPlayer({ game }: { game: Game }) {
  const router = useRouter();
  const { user } = useUser();
  const name = user?.name ?? "INVITADO";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Una sola instancia por montaje: <Activity> la conserva al ocultar la ruta.
  const gameRef = useRef<RocasGame | null>(null);
  // Partida del GAME OVER en pantalla. `null` si no hay nada que guardar o si ya
  // empezó otra: así un resultado tardío no se pinta en la partida siguiente.
  const runRef = useRef<SubmitScoreInput | null>(null);
  const [hud, setHud] = useState<RocasHud>(INITIAL_HUD);
  const [phase, setPhase] = useState<RocasPhase>("ready");
  // Puntuación a la espera de nombre: mientras no sea null, el cuadro está abierto.
  const [pendingScore, setPendingScore] = useState<number | null>(null);
  // Nombre escrito en el cuadro; mientras sea null se propone el del usuario.
  const [typedName, setTypedName] = useState<string | null>(null);
  const entryName = typedName ?? name;

  // Reintentar repite el insert con el mismo `id`, así que no duplica la fila.
  const save = useCallback(
    async (run: SubmitScoreInput) => {
      runRef.current = run;
      gameRef.current?.setSaveStatus("saving");
      const saved = await submitScore(run);
      if (runRef.current?.id === run.id)
        gameRef.current?.setSaveStatus(saved ? "saved" : "error");
      // El Detalle y el Salón pueden seguir montados por <Activity>.
      if (saved) router.refresh();
    },
    [router],
  );

  useEffect(() => {
    let cancelled = false;

    // Espera a la fuente pixel para que el primer texto del canvas ya salga en ella.
    document.fonts.ready.then(() => {
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      gameRef.current ??= new RocasGame(canvas, readTheme(), {
        onHud: setHud,
        onPhase: (next) => {
          if (next !== "gameover") runRef.current = null;
          setPhase(next);
        },
        onGameOver: (score) => {
          if (score === 0) return;
          gameRef.current?.setSaveStatus("prompt");
          setPendingScore(score);
        },
        onRetrySave: () => {
          if (runRef.current) void save(runRef.current);
        },
      });
      gameRef.current.start();
    });
    return () => {
      cancelled = true;
      gameRef.current?.pause();
      gameRef.current?.stop();
    };
  }, [save]);
  const inGame = phase === "playing" || phase === "dead" || phase === "paused";
  const paused = phase === "paused";
  // Los botones sueltan el foco para que Espacio no los vuelva a activar.
  const onTogglePause = (e: MouseEvent<HTMLButtonElement>) => {
    gameRef.current?.togglePause();
    e.currentTarget.blur();
  };
  const onEnd = (e: MouseEvent<HTMLButtonElement>) => {
    gameRef.current?.endGame();
    e.currentTarget.blur();
  };
  const onSubmitName = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const finalName = entryName.trim();
    if (pendingScore === null || !finalName) return;
    setTypedName(finalName);
    setPendingScore(null);
    canvasRef.current?.focus();
    void save({
      id: crypto.randomUUID(),
      gameId: "rocas",
      name: finalName,
      score: pendingScore,
    });
  };
  const onSkipSave = () => {
    setPendingScore(null);
    gameRef.current?.setSaveStatus("none");
    canvasRef.current?.focus();
  };
  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{hud.score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(hud.lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(hud.level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={onTogglePause}
            disabled={!inGame}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            onClick={onEnd}
            disabled={!inGame}
          >
            FIN
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => router.push(`/galeria/${game.id}`)}
          >
            SALIR
          </button>
        </div>
      </div>
      <div className="crt">
        <div className="crt-screen rocas-screen">
          <canvas
            ref={canvasRef}
            className="rocas-canvas"
            tabIndex={0}
            aria-label="ROCAS: flechas para girar y propulsar, espacio para disparar"
            onPointerDown={(e) => e.currentTarget.focus()}
          />
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA P O REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
          <div className="rocas-touch-note" role="note">
            <strong>REQUIERE TECLADO</strong>
            <span>
              Conecta un teclado: flechas para moverte y espacio para disparar.
            </span>
          </div>
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>
      {pendingScore !== null && (
        <div className="modal-bd">
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rocas-game-over-title"
            onSubmit={onSubmitName}
          >
            <h2 id="rocas-game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{pendingScore.toLocaleString("es-ES")}</div>
            <div className="input-row">
              <input
                autoFocus
                // «INVITADO» se propone seleccionado para sustituirlo al escribir.
                onFocus={(e) => {
                  if (entryName === "INVITADO") e.currentTarget.select();
                }}
                value={entryName}
                onChange={(e) =>
                  // Sin espacios al inicio: quien muere disparando sigue pulsando Espacio.
                  setTypedName(
                    e.target.value.toUpperCase().trimStart().slice(0, 10),
                  )
                }
                placeholder="TU NOMBRE"
                aria-label="Tu nombre"
                autoComplete="off"
              />
              <button
                type="submit"
                className="btn yellow"
                disabled={!entryName.trim()}
              >
                GUARDAR PUNTUACIÓN
              </button>
            </div>
            <div className="actions">
              <button type="button" className="btn ghost" onClick={onSkipSave}>
                NO GUARDAR
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
