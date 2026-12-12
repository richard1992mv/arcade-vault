import Link from "next/link";
import { GAMES, RECENT_ACTIVITY, TOP_PLAYERS_TODAY } from "@/app/data/mock";

/** Copy de la banda de estadísticas. Es texto de página; el número de juegos sale del catálogo. */
const STATS = [
  { n: `${GAMES.length}+`, u: "JUEGOS", s: "Y CONTANDO" },
  { n: "MILES", u: "DE PARTIDAS", s: "JUGADAS CADA DÍA" },
  { n: "GLOBAL", u: "RANKING", s: "COMPITE CON EL MUNDO" },
];

const TOP_CLASS = [" top1", " top2", " top3"];

/** Banda de estadísticas entre las secciones // 02 y // 03. */
export function StatsBand() {
  return (
    <section className="home-stats reveal">
      <div className="stats-inner">
        {STATS.map((st, i) => (
          <div key={st.u} className="stat-block" style={{ transitionDelay: i * 90 + "ms" }}>
            <div className="stat-n neon-yellow">{st.n}</div>
            <div className="stat-u pixel">{st.u}</div>
            <div className="stat-s">{st.s}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Sección // 03: ticker de últimas puntuaciones y top de jugadores del día. */
export function Activity() {
  return (
    <section className="home-section reveal">
      <div className="section-head">
        <div className="kicker pixel neon-yellow">{"// 03"}</div>
        <h2 className="section-title">ACTIVIDAD EN VIVO</h2>
        <div className="section-rule" />
      </div>
      <div className="activity-grid">
        <div className="activity-card">
          <div className="ac-head">
            <div className="ac-title pixel">▸ ÚLTIMAS PUNTUACIONES</div>
          </div>
          <div className="ticker">
            {RECENT_ACTIVITY.map((r, i) => (
              <div key={r.player + r.ago} className="tick-row" style={{ animationDelay: i * 60 + "ms" }}>
                <span className={"tk-p neon-" + r.color}>{r.player}</span>
                <span className="tk-mid">▸ {r.game}</span>
                <span className="tk-s">+{r.score.toLocaleString("es-ES")}</span>
                <span className="tk-t">{r.ago}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="activity-card">
          <div className="ac-head">
            <div className="ac-title pixel neon-magenta">▸ TOP JUGADORES · HOY</div>
            <Link href="/salon" className="lb-link">
              VER SALÓN →
            </Link>
          </div>
          <div className="top-list">
            {TOP_PLAYERS_TODAY.map((r, i) => (
              <div key={r.rank} className={"top-row" + (TOP_CLASS[i] ?? "")}>
                <span className="tp-rk">#{String(r.rank).padStart(2, "0")}</span>
                <span className="tp-bar">
                  <span className="tp-fill" style={{ width: 100 - i * 16 + "%" }} />
                </span>
                <span className="tp-p">{r.name}</span>
                <span className="tp-s">{r.score.toLocaleString("es-ES")}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
