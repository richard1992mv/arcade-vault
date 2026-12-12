import Link from "next/link";
import type { Game } from "@/app/data/mock";

/** Tarjeta compacta del Home (sección // 02); abre el Detalle del juego. */
export function MiniCard({ game }: { game: Game }) {
  return (
    <Link href={`/galeria/${game.id}`} className="mini-card">
      <div className="mini-cover">
        <div className={"cover-bg " + game.cover} />
      </div>
      <div className="mini-meta">
        <div className="mini-title">{game.title}</div>
        <div className="mini-cat">{game.cat}</div>
      </div>
    </Link>
  );
}
