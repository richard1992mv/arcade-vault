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
