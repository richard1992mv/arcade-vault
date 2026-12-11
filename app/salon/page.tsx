import { GAMES } from "@/app/data/mock";
import { HallOfFame } from "@/components/hall-of-fame";

export default function SalonPage() {
  return <HallOfFame games={GAMES} />;
}
