"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Game } from "@/app/data/mock";
import { useUser } from "@/components/user-provider";
import type { HallOfFameResult, LeaderboardRow } from "@/lib/leaderboard";
import { getPersonalBest } from "@/lib/scores";

const TOP_CLASS = [" top1", " top2", " top3"];
const fmt = (n: number) => n.toLocaleString("es-ES");
const rankLabel = (rank: number) => `#${String(rank).padStart(2, "0")}`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

type Props = {
  games: Game[];
  result: HallOfFameResult;
  /** Puestos que reserva la tabla, para que no cambie de alto entre pestañas. */
  slots: number;
};

export function HallOfFame({ games, result, slots }: Props) {
  const [tab, setTab] = useState(games[0].id);
  const game = games.find((g) => g.id === tab) ?? games[0];

  return (
    <>
      <GameTabs games={games} active={tab} onSelect={setTab} />
      {result.ok ? (
        <Ranking key={tab} game={game} rows={result.byGame[tab] ?? []} slots={slots} />
      ) : (
        <div className="hall-table">
          <div className="hall-body" style={{ "--slots": slots } as CSSProperties}>
            <div className="rank-msg error">
              <p className="rank-msg-title">RANKING NO DISPONIBLE</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function HallOfFameSkeleton({ games, slots }: Omit<Props, "result">) {
  return (
    <div aria-busy="true">
      <GameTabs games={games} active={games[0].id} />
      <div aria-hidden="true">
        <Podium
          slot={() => ({
            name: <span className="sk-bar" style={{ width: "60%" }} />,
            score: <span className="sk-bar" style={{ width: "45%" }} />,
            date: <span className="sk-bar" style={{ width: "35%" }} />,
          })}
        />
        <HallTable slots={slots}>
          {range(slots).map((rank) => (
            <div key={rank} className="tr ghost">
              <div className="rk">{rankLabel(rank)}</div>
              <div className="pl">
                <span className="sk-bar" style={{ width: "50%" }} />
              </div>
              <div className="sc">
                <span className="sk-bar" style={{ width: "45%" }} />
              </div>
              <div className="dt">
                <span className="sk-bar" style={{ width: "70%" }} />
              </div>
            </div>
          ))}
        </HallTable>
      </div>
    </div>
  );
}

function GameTabs({
  games,
  active,
  onSelect,
}: {
  games: Game[];
  active: string;
  onSelect?: (id: string) => void; // sin él (esqueleto), las pestañas están desactivadas
}) {
  return (
    <div className="hall-tabs">
      {games.map((g) => (
        <button
          key={g.id}
          type="button"
          className={"chip" + (active === g.id ? " active" : "")}
          aria-pressed={active === g.id}
          disabled={!onSelect}
          onClick={() => onSelect?.(g.id)}
        >
          {g.title}
        </button>
      ))}
    </div>
  );
}

function Ranking({ game, rows, slots }: { game: Game; rows: LeaderboardRow[]; slots: number }) {
  return (
    <>
      <Podium
        slot={(rank) => {
          const row = rows[rank - 1];
          return row
            ? { name: row.name, score: fmt(row.score), date: row.date }
            : { name: "---", score: "---", date: "---" };
        }}
      />
      <HallTable slots={slots} footer={<PersonalBest game={game} />}>
        {rows.length > 0 ? (
          rows.map((r, i) => (
            <div
              key={r.name}
              className={"tr" + (TOP_CLASS[i] ?? "")}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="rk">{rankLabel(r.rank)}</div>
              <div className="pl">{r.name}</div>
              <div className="sc">{fmt(r.score)}</div>
              <div className="dt">{r.date}</div>
            </div>
          ))
        ) : (
          <>
            <div aria-hidden="true">
              {range(slots).map((rank) => (
                <div key={rank} className="tr ghost">
                  <div className="rk">{rankLabel(rank)}</div>
                  <div className="pl">---</div>
                  <div className="sc">-----</div>
                  <div className="dt">--/--/----</div>
                </div>
              ))}
            </div>
            <div className="rank-msg">
              <p className="rank-msg-title">SIN PUNTUACIONES</p>
              <p className="rank-msg-text">SÉ EL PRIMERO EN JUGAR</p>
            </div>
          </>
        )}
      </HallTable>
    </>
  );
}

type PodiumEntry = { name: ReactNode; score: ReactNode; date: ReactNode };

function Podium({ slot }: { slot: (rank: number) => PodiumEntry }) {
  const [first, second, third] = [slot(1), slot(2), slot(3)];
  return (
    <div className="podium">
      <div className="podium-slot silver">
        <div className="rank-num">02</div>
        <div className="name">{second.name}</div>
        <div className="score">{second.score}</div>
        <div className="date">{second.date}</div>
      </div>
      <div className="podium-slot gold">
        <div className="pixel" style={{ fontSize: 9, color: "var(--gold)", letterSpacing: "0.18em" }}>
          CAMPEÓN
        </div>
        <div className="rank-num" style={{ fontSize: 36, marginTop: 4 }}>
          01
        </div>
        <div className="name">{first.name}</div>
        <div className="score" style={{ fontSize: 20 }}>
          {first.score}
        </div>
        <div className="date">{first.date}</div>
      </div>
      <div className="podium-slot bronze">
        <div className="rank-num">03</div>
        <div className="name">{third.name}</div>
        <div className="score">{third.score}</div>
        <div className="date">{third.date}</div>
      </div>
    </div>
  );
}

function HallTable({
  slots,
  children,
  footer,
}: {
  slots: number;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="hall-table">
      <div className="th">
        <div>RANGO</div>
        <div>JUGADOR</div>
        <div>PUNTUACIÓN</div>
        <div>FECHA</div>
      </div>
      <div className="hall-body" style={{ "--slots": slots } as CSSProperties}>
        {children}
      </div>
      {footer}
    </div>
  );
}

// `av_user` solo existe en el navegador, así que esta fila se consulta aquí.
// Mientras carga, si falla o si no hay marca, no se pinta nada.
function PersonalBest({ game }: { game: Game }) {
  const { user } = useUser();
  const name = user?.name;
  const [best, setBest] = useState<LeaderboardRow | null>(null);

  useEffect(() => {
    if (!name) return;
    let cancelled = false;
    getPersonalBest(game.id, name).then((row) => {
      if (!cancelled) setBest(row);
    });
    return () => {
      cancelled = true;
    };
  }, [game.id, name]);

  // Si el usuario cambia, la marca anterior deja de valer hasta la nueva respuesta.
  if (!best || best.name !== name) return null;

  return (
    <>
      <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
      <div className="tr you">
        <div className="rk" style={{ color: "var(--yellow)" }}>
          {rankLabel(best.rank)}
        </div>
        <div className="pl" style={{ color: "var(--yellow)" }}>
          {best.name}
        </div>
        <div className="sc" style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}>
          {fmt(best.score)}
        </div>
        <div className="dt">{best.date}</div>
      </div>
    </>
  );
}
