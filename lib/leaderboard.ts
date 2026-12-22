import "server-only";
import { unstable_rethrow } from "next/navigation";
import { formatDate } from "@/lib/format-date";
import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type LeaderboardRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "dd/mm/aaaa", es-ES, zona UTC
};

export type LeaderboardResult =
  { ok: true; rows: LeaderboardRow[] } | { ok: false };

export type HallOfFameResult =
  { ok: true; byGame: Record<string, LeaderboardRow[]> } | { ok: false };

// Los tipos generados marcan como nullable toda columna de una vista, pero
// `leaderboard` solo expone columnas NOT NULL de `scores` y un row_number().
type ViewRow = {
  [K in keyof Tables<"leaderboard">]: NonNullable<Tables<"leaderboard">[K]>;
};

function toRow(row: ViewRow): LeaderboardRow {
  return {
    rank: row.rank,
    name: row.name,
    score: row.score,
    date: formatDate(row.created_at),
  };
}

// Las dos funciones leen `cookies()` a través del cliente de servidor: llámalas
// dentro de <Suspense> y nunca dentro de "use cache".
//
// Al cortar un prerender, Next rechaza el `fetch` pendiente. Por defecto
// supabase-js convertiría ese rechazo en un `error` normal; con throwOnError()
// llega intacto y unstable_rethrow() se lo devuelve a Next.

/** Las mejores marcas de un juego, de la primera a la `limit`. */
export async function getGameLeaderboard(
  gameId: string,
  limit: number,
): Promise<LeaderboardResult> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("leaderboard")
      .select("game_id, name, score, created_at, rank")
      .eq("game_id", gameId)
      .lte("rank", limit)
      .order("rank")
      .overrideTypes<ViewRow[], { merge: false }>()
      .throwOnError();
    return { ok: true, rows: data.map(toRow) };
  } catch (error) {
    unstable_rethrow(error);
    console.error("No se pudo leer el ranking:", error);
    return { ok: false };
  }
}

/** Las `limit` mejores marcas de cada juego, en una sola consulta. */
export async function getHallOfFame(limit: number): Promise<HallOfFameResult> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("leaderboard")
      .select("game_id, name, score, created_at, rank")
      .lte("rank", limit)
      .order("game_id")
      .order("rank")
      .overrideTypes<ViewRow[], { merge: false }>()
      .throwOnError();

    const byGame: Record<string, LeaderboardRow[]> = {};
    for (const row of data) (byGame[row.game_id] ??= []).push(toRow(row));
    return { ok: true, byGame };
  } catch (error) {
    unstable_rethrow(error);
    console.error("No se pudo leer el Salón de la Fama:", error);
    return { ok: false };
  }
}
