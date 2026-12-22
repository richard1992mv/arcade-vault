import Link from "next/link";
import { Suspense } from "react";
import { GAMES } from "@/app/data/mock";
import { HallOfFame, HallOfFameSkeleton } from "@/components/hall-of-fame";
import { getHallOfFame } from "@/lib/leaderboard";

const HALL_SLOTS = 12;

export default function SalonPage() {
  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <Suspense fallback={<HallOfFameSkeleton games={GAMES} slots={HALL_SLOTS} />}>
        <HallRanking />
      </Suspense>

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/biblioteca" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}

async function HallRanking() {
  return <HallOfFame games={GAMES} result={await getHallOfFame(HALL_SLOTS)} slots={HALL_SLOTS} />;
}
