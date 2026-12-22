import { formatDate } from "@/lib/format-date";
import type { LeaderboardRow } from "@/lib/leaderboard";
import { createClient } from "@/lib/supabase/client";

export const SCORES_KEY = "av_scores";
export type StoredScore = {
  game: string;
  score: number;
  name: string;
  at: number;
};
/** Añade una puntuación a `av_scores`. Devuelve `true` si la escribió y `false` si localStorage falló. */
export function saveScore(entry: Omit<StoredScore, "at">): boolean {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const all: StoredScore[] = Array.isArray(parsed) ? parsed : [];
    all.push({ ...entry, at: Date.now() });
    localStorage.setItem(SCORES_KEY, JSON.stringify(all));
    return true;
  } catch {
    // localStorage no disponible o lleno: la partida sigue sin persistir.
    return false;
  }
}

export type SubmitScoreInput = {
  id: string;
  gameId: string;
  name: string;
  score: number;
};

const UNIQUE_VIOLATION = "23505";

/**
 * Guarda una partida en Supabase. Devuelve `true` si quedó guardada.
 * Reintentar con el mismo `id` es seguro: si el primer insert ya había llegado,
 * la base de datos responde 23505 (id duplicado) y cuenta como éxito.
 */
export async function submitScore({
  id,
  gameId,
  name,
  score,
}: SubmitScoreInput): Promise<boolean> {
  try {
    const { error } = await createClient()
      .from("scores")
      .insert({ id, game_id: gameId, name, score });
    return !error || error.code === UNIQUE_VIOLATION;
  } catch {
    return false;
  }
}

/** La mejor marca de `name` en un juego, o `null` si no tiene o si la consulta falla. */
export async function getPersonalBest(
  gameId: string,
  name: string,
): Promise<LeaderboardRow | null> {
  try {
    const { data } = await createClient()
      .from("leaderboard")
      .select("rank, name, score, created_at")
      .eq("game_id", gameId)
      .eq("name", name)
      .maybeSingle();
    if (!data?.rank || !data.name || !data.score || !data.created_at) return null;
    return {
      rank: data.rank,
      name: data.name,
      score: data.score,
      date: formatDate(data.created_at),
    };
  } catch {
    return null;
  }
}
