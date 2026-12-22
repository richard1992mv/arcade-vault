import type { LeaderboardResult } from "@/lib/leaderboard";

/** Puestos del ranking del Detalle. El panel reserva siempre este alto. */
export const DETAIL_SLOTS = 10;

const TOP_CLASS = [" top1", " top2", " top3"];
const SLOTS = Array.from({ length: DETAIL_SLOTS }, (_, i) => i + 1);
const rankLabel = (rank: number) => `#${String(rank).padStart(2, "0")}`;

export function Leaderboard({ result }: { result: LeaderboardResult }) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      <LeaderboardBody result={result} />
    </div>
  );
}

function LeaderboardBody({ result }: { result: LeaderboardResult }) {
  if (!result.ok) {
    return (
      <div className="lb-body">
        <div className="rank-msg error">
          <p className="rank-msg-title">RANKING NO DISPONIBLE</p>
        </div>
      </div>
    );
  }

  if (result.rows.length === 0) {
    return (
      <div className="lb-body">
        <div aria-hidden="true">
          {SLOTS.map((rank) => (
            <div key={rank} className="lb-row ghost">
              <div className="rk">{rankLabel(rank)}</div>
              <div className="pl">---</div>
              <div className="sc">-----</div>
            </div>
          ))}
        </div>
        <div className="rank-msg">
          <p className="rank-msg-title">SIN PUNTUACIONES</p>
          <p className="rank-msg-text">SÉ EL PRIMERO EN JUGAR</p>
        </div>
      </div>
    );
  }

  return (
    <div className="lb-body">
      {result.rows.map((r, i) => (
        <div key={r.name} className={"lb-row" + (TOP_CLASS[i] ?? "")}>
          <div className="rk">{rankLabel(r.rank)}</div>
          <div className="pl">
            {r.name}
            <div style={{ fontSize: 10, color: "var(--ink-faint)", letterSpacing: "0.1em" }}>{r.date}</div>
          </div>
          <div className="sc">{r.score.toLocaleString("es-ES")}</div>
        </div>
      ))}
    </div>
  );
}

export function LeaderboardSkeleton() {
  return (
    <div className="leaderboard" aria-busy="true">
      <h3>MEJORES PUNTUACIONES</h3>
      <div className="lb-body" aria-hidden="true">
        {SLOTS.map((rank) => (
          <div key={rank} className="lb-row ghost">
            <div className="rk">{rankLabel(rank)}</div>
            <div className="pl">
              <span className="sk-bar" style={{ width: "55%" }} />
            </div>
            <div className="sc">
              <span className="sk-bar" style={{ width: "70%" }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
