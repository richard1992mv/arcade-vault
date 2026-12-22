import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GAMES } from "@/app/data/mock";
import { GamePlayer } from "@/components/game-player";
import { BloqueBusterPlayer } from "@/components/games/bloque-buster-player";
import { CaidaPlayer } from "@/components/games/caida-player";
import { RocasPlayer } from "@/components/games/rocas-player";
export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}
type Params = PageProps<"/galeria/[id]/jugar">["params"];
// `params` es dato de URL: se lee dentro de <Suspense> para que el App Shell
// de la ruta lo compartan todos los enlaces y la navegación sea instantánea.
export default function GamePlayerPage({
  params,
}: PageProps<"/galeria/[id]/jugar">) {
  return (
    <Suspense fallback={<div className="av-player" aria-busy="true" />}>
      <Player params={params} />
    </Suspense>
  );
}
async function Player({ params }: { params: Params }) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();
  if (game.id === "bloque-buster") return <BloqueBusterPlayer game={game} />;
  if (game.id === "caida") return <CaidaPlayer game={game} />;
  if (game.id === "rocas") return <RocasPlayer game={game} />;
  return <GamePlayer game={game} />;
}
