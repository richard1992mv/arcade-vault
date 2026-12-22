import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GAMES } from "@/app/data/mock";
import { DETAIL_SLOTS, Leaderboard, LeaderboardSkeleton } from "@/components/leaderboard";
import { getGameLeaderboard } from "@/lib/leaderboard";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

type Params = PageProps<"/galeria/[id]">["params"];

// `params` es dato de URL: se lee dentro de <Suspense> para que el App Shell
// de la ruta lo compartan todos los enlaces y la navegación sea instantánea.
export default function GameDetailPage({ params }: PageProps<"/galeria/[id]">) {
  return (
    <Suspense fallback={<DetailFallback />}>
      <GameDetail params={params} />
    </Suspense>
  );
}

// Reserva la rejilla y la portada del Detalle para evitar saltos de layout.
function DetailFallback() {
  return (
    <div className="av-detail" aria-busy="true">
      <div>
        <div className="detail-cover" />
      </div>
      <aside>
        <LeaderboardSkeleton />
      </aside>
    </div>
  );
}

async function GameDetail({ params }: { params: Params }) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover} />
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v" style={{ color: "var(--magenta)", textShadow: "0 0 6px rgba(255,0,110,0.5)" }}>
                {game.best.toLocaleString("es-ES")}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v" style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}>
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/galeria/${game.id}/jugar`} className="btn xl pulse">
              ▶&nbsp;&nbsp;JUGAR AHORA
            </Link>
            <Link href="/biblioteca" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        {/* <Suspense> propio: la ficha se pinta sin esperar al ranking. */}
        <Suspense fallback={<LeaderboardSkeleton />}>
          <GameLeaderboard gameId={game.id} />
        </Suspense>
      </aside>
    </div>
  );
}

async function GameLeaderboard({ gameId }: { gameId: string }) {
  return <Leaderboard result={await getGameLeaderboard(gameId, DETAIL_SLOTS)} />;
}
