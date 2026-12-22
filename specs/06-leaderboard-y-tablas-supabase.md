# SPEC 06 — Leaderboard real con tablas `games` y `scores` en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 05
> **Fecha:** 2026-12-16
> **Objetivo:** Crear en Supabase las tablas `games` y `scores` con una vista `leaderboard`, guardar ahí las partidas de ROCAS y mostrar rankings reales en el Detalle (`/galeria/[id]`) y en el Salón de la Fama (`/salon`) en lugar de los datos falsos de `seededScores()`.

---

## Por qué existe esta spec

Hoy todos los rankings son ficticios. `components/leaderboard.tsx` (aside del Detalle) y `components/hall-of-fame.tsx` (`/salon`) pintan filas generadas por `seededScores()` de `app/data/mock.ts`. La fila «TU MEJOR MARCA EN …» del Salón también es inventada. ROCAS (SPEC 05) ya produce puntuaciones reales, pero solo las escribe en `av_scores` de `localStorage`, donde nadie más las ve.

SPEC 04 dejó Supabase conectado con el esquema `public` vacío. Esta es la primera spec que crea tablas. No hay login real todavía (`av_user` es un nombre en `localStorage`), así que las puntuaciones se insertan de forma anónima con un nombre, y la base de datos valida lo que puede validar con `CHECK` y RLS.

---

## Alcance

**Entra:**

- Tabla `public.games`, sembrada con los 8 juegos de `app/data/mock.ts` (solo `id` y `title`). Sirve de destino a la FK de `scores`. La app sigue leyendo el catálogo de `mock.ts`.
- Tabla `public.scores` (una fila por partida guardada) con FK a `games`, `CHECK` de nombre y puntuación y un índice para el ranking.
- Vista `public.leaderboard` (`security_invoker`): la mejor marca de cada nombre en cada juego, con su posición.
- RLS:
  - `games`: `SELECT` para `anon` y `authenticated`. Sin escritura.
  - `scores`: `SELECT` e `INSERT` para `anon` y `authenticated`. Sin `UPDATE` ni `DELETE`.
  - `INSERT` solo de las columnas `id`, `game_id`, `name` y `score`. `created_at` lo pone siempre la base de datos.
- Migraciones aplicadas con la herramienta MCP `apply_migration`. Tipos regenerados con `generate_typescript_types`.
- ROCAS guarda solo en Supabase. Deja de escribir en `av_scores`.
- Al llegar al GAME OVER con puntos > 0, un cuadro pide el nombre antes de guardar (cambio del 2026-12-22). Sale siempre, con el nombre de `av_user` o «INVITADO» ya escrito. «GUARDAR PUNTUACIÓN» (o `Enter`) guarda y «NO GUARDAR» cierra sin guardar. Mientras está abierto, el motor ignora el teclado.
- GAME OVER de ROCAS con estado de guardado:
  - «GUARDANDO…» mientras dura el insert.
  - «▸ PUNTUACIÓN GUARDADA» si va bien.
  - «ERROR AL GUARDAR · R PARA REINTENTAR» si falla. `R` reintenta el mismo insert, sin duplicar la fila.
  - Con 0 puntos no se pide el nombre, no se guarda ni se muestra ningún estado.
  - Con el cuadro del nombre cerrado, `Espacio` reinicia en cualquier estado y descarta lo no guardado.
- Tras un guardado correcto, el reproductor llama a `router.refresh()` para que el Detalle y el Salón montados por `<Activity>` se vuelvan a renderizar con datos frescos.
- Detalle (`/galeria/[id]`): `<Leaderboard>` con el top 10 real del juego, leído en el servidor dentro de su propio `<Suspense>`, con esqueleto de carga.
- Salón (`/salon`): podio y tabla con el top 12 real de cada juego, leído en el servidor dentro de `<Suspense>`, con esqueleto de carga. Las pestañas cambian de juego sin nueva petición.
- Fila «TU MEJOR MARCA EN …» real: si hay `av_user`, el cliente consulta la vista con ese nombre y el juego de la pestaña. Muestra su posición, puntuación y fecha. Si no tiene marca en ese juego, la fila se oculta.
- Estado vacío cuando un juego no tiene puntuaciones: «SIN PUNTUACIONES» y «SÉ EL PRIMERO EN JUGAR», en el Detalle y en el Salón. En el podio, los huecos sin jugador muestran «---».
- Estado de error de lectura: si la consulta falla, se muestra «RANKING NO DISPONIBLE» en lugar del ranking. La página no se rompe.
- Eliminar `seededScores`, `PLAYERS` y `ScoreRow` de `app/data/mock.ts` (ya no se usan).
- El diseño de los estados vacío, de error y de carga se hace con la skill `/frontend-design`, reutilizando las clases existentes (`.leaderboard`, `.lb-row`, `.podium`, `.hall-table`).

**Fuera de alcance (para specs futuras):**

- Leer el catálogo (Biblioteca, Home, Detalle, `generateStaticParams`) desde la tabla `games`.
- Login real con Supabase Auth y asociar puntuaciones a un usuario.
- Guardar en Supabase las puntuaciones del reproductor simulado (los otros 7 juegos). Sigue guardando en `av_scores` sin cambios.
- Migrar a Supabase las entradas que ya existen en `av_scores`.
- Antitrampas más allá de los `CHECK` (validación en servidor, firma de partidas, límite de frecuencia).
- Estadísticas reales «Partidas» y «Mejor global» del Detalle, y la actividad en vivo y el top de hoy de la Home. Siguen en `mock.ts`.
- Rankings en tiempo real con Supabase Realtime.
- Paginación del ranking, filtros por fecha (diario, semanal) o rankings globales entre juegos.
- Copia de las migraciones en el repo (`supabase/migrations/`) y Supabase CLI.
- Tests automatizados.

---

## Modelo de datos

### Esquema (SQL de las migraciones)

```sql
-- migración: create_games_and_scores
create table public.games (
  id    text primary key,              -- mismo slug que mock.ts ("rocas", "caida", …)
  title text not null
);

create table public.scores (
  id         uuid primary key default gen_random_uuid(), -- el cliente lo genera para que reintentar no duplique
  game_id    text not null references public.games (id),
  name       text not null check (char_length(name) between 1 and 10 and name = upper(name)),
  score      integer not null check (score between 1 and 9999999),
  created_at timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at asc);

-- RLS: ver la sección «Políticas»
-- semilla: los 8 juegos de mock.ts
insert into public.games (id, title) values
  ('bloque-buster', 'BLOQUE BUSTER'), ('caida', 'CAÍDA'), ('serpentina', 'SERPENTINA'),
  ('gloton', 'GLOTÓN'), ('invasores', 'INVASORES'), ('rocas', 'ROCAS'),
  ('ranaria', 'RANARIA'), ('duelo-pixel', 'DUELO PIXEL');
```

```sql
-- migración: create_leaderboard_view
-- Mejor marca por (game_id, name). Empate de puntuación: gana quien la hizo antes.
create view public.leaderboard with (security_invoker = true) as
select game_id, name, score, created_at,
       row_number() over (partition by game_id order by score desc, created_at asc)::int as rank
from (
  select distinct on (game_id, name) game_id, name, score, created_at
  from public.scores
  order by game_id, name, score desc, created_at asc
) best;
```

### Políticas

| Tabla    | Rol                     | Operación | Regla                                                                                          |
| -------- | ----------------------- | --------- | ---------------------------------------------------------------------------------------------- |
| `games`  | `anon`, `authenticated` | `SELECT`  | `using (true)`                                                                                 |
| `scores` | `anon`, `authenticated` | `SELECT`  | `using (true)`                                                                                 |
| `scores` | `anon`, `authenticated` | `INSERT`  | `with check (true)`. Los `CHECK` y la FK validan los datos                                     |
| `scores` | `anon`, `authenticated` | —         | `revoke insert` de la tabla y `grant insert (id, game_id, name, score)`. Sin `UPDATE`/`DELETE` |

### Tipos de la app

```ts
// lib/leaderboard.ts (servidor)
export type LeaderboardRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "dd/mm/aaaa", es-ES, zona UTC
};
export type LeaderboardResult =
  { ok: true; rows: LeaderboardRow[] } | { ok: false };

export async function getGameLeaderboard(
  gameId: string,
  limit: number,
): Promise<LeaderboardResult>; // Detalle, top 10
export async function getHallOfFame(
  limit: number,
): Promise<
  { ok: true; byGame: Record<string, LeaderboardRow[]> } | { ok: false }
>; // Salón, top 12 de cada juego en una sola consulta (rank <= limit)
```

```ts
// lib/scores.ts (cliente) — se añade a lo que ya existe (saveScore y av_scores siguen para el simulado)
export type SubmitScoreInput = {
  id: string;
  gameId: string;
  name: string;
  score: number;
};
export async function submitScore(input: SubmitScoreInput): Promise<boolean>; // insert con el cliente de navegador. Un 23505 (id duplicado) cuenta como éxito
```

```ts
// lib/games/rocas/engine.ts — cambios en la interfaz pública
export type SaveStatus = "none" | "prompt" | "saving" | "saved" | "error"; // "prompt": pidiendo el nombre, sin teclado en el motor

export interface RocasCallbacks {
  onHud: (hud: RocasHud) => void;
  onPhase: (phase: RocasPhase) => void;
  onGameOver: (finalScore: number) => void; // antes devolvía boolean
  onRetrySave: () => void; // tecla R en gameover con estado "error"
}

export class RocasGame {
  // … lo de SPEC 05 …
  setSaveStatus(status: SaveStatus): void; // el componente informa; el motor lo pinta en el overlay GAME OVER
}
```

Convenciones:

- El nombre que se guarda es el que se confirma en el cuadro del GAME OVER: en mayúsculas, sin espacios en los extremos y de 1 a 10 caracteres. Escribirlo no inicia sesión ni cambia `av_user`.
- El `id` de cada partida lo genera el componente con `crypto.randomUUID()` al confirmar el nombre. El reintento reutiliza ese `id` y ese nombre.
- `Database` se regenera tras cada migración. Nunca se edita a mano.

---

## Arquitectura

| Archivo                             | Cambio | Qué hace                                                                                                                                                |
| ----------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proyecto Supabase                   | cambia | Migraciones `create_games_and_scores` y `create_leaderboard_view` aplicadas con `apply_migration`                                                       |
| `lib/supabase/database.types.ts`    | cambia | Regenerado: `games`, `scores` y la vista `leaderboard`                                                                                                  |
| `lib/leaderboard.ts`                | nuevo  | `getGameLeaderboard` y `getHallOfFame` con el cliente de servidor. Formatean la fecha y devuelven `{ ok: false }` si la consulta falla                  |
| `lib/scores.ts`                     | cambia | Añade `submitScore` con el cliente de navegador. `saveScore` y `av_scores` no cambian                                                                   |
| `lib/games/rocas/engine.ts`         | cambia | `onGameOver` sin valor de retorno, `onRetrySave`, `setSaveStatus` y tecla `R`. El overlay GAME OVER pinta el estado de guardado                         |
| `components/games/rocas-player.tsx` | cambia | Pide el nombre en un cuadro, genera el `id`, llama a `submitScore`, informa el estado al motor, reintenta con `R` y llama a `router.refresh()` al guardar. Ya no llama a `saveScore` |
| `components/leaderboard.tsx`        | cambia | Recibe `LeaderboardResult`. Pinta filas, estado vacío o «RANKING NO DISPONIBLE». Nuevo `LeaderboardSkeleton`                                            |
| `app/galeria/[id]/page.tsx`         | cambia | El aside monta un Server Component que llama a `getGameLeaderboard(id, 10)` dentro de su propio `<Suspense>` con el esqueleto                           |
| `components/hall-of-fame.tsx`       | cambia | Recibe `byGame` (o el error). Podio con huecos «---», tabla, estado vacío y fila «tu marca» consultada en cliente con el cliente de navegador           |
| `app/salon/page.tsx`                | cambia | Server Component que llama a `getHallOfFame(12)` dentro de `<Suspense>` con un esqueleto del Salón                                                      |
| `app/data/mock.ts`                  | cambia | Se eliminan `seededScores`, `PLAYERS` y `ScoreRow`                                                                                                      |
| `app/globals.css`                   | cambia | Estilos de esqueleto, estado vacío y estado de error                                                                                                    |

Notas:

- **Cache Components.** `lib/leaderboard.ts` usa el cliente de servidor, que llama a `cookies()`. Por eso solo se llama dentro de `<Suspense>` y nunca dentro de `"use cache"`. El shell estático de `/galeria/[id]` y `/salon` se mantiene. Leer `docs/app/getting-started/caching.md` antes de tocar las páginas.
- **Detalle.** `GameDetail` ya está dentro de un `<Suspense>` por `params`. El ranking va en un `<Suspense>` anidado propio, para que la ficha se pinte antes que el ranking.
- **Salón.** Una sola consulta: `from("leaderboard").select().lte("rank", 12).order("game_id").order("rank")`. Se agrupa por `game_id` en el servidor. Los juegos sin filas quedan con `[]`.
- **Fila «tu marca».** Depende de `av_user`, que solo existe en el navegador. El componente consulta `from("leaderboard").select().eq("game_id", tab).eq("name", user.name).maybeSingle()` al cambiar de pestaña o de usuario. Mientras carga o si falla, la fila no se muestra.
- **Guardado en ROCAS.** En `onGameOver(score)`: si `score === 0`, estado `"none"`. Si no, estado `"prompt"` y se abre el cuadro del nombre. Al confirmar, genera el `id`, pasa a `"saving"` y llama a `submitScore`. Con «NO GUARDAR» vuelve a `"none"`. El resultado solo se aplica si la partida sigue siendo la misma (se compara el `id` guardado en una ref), porque `Espacio` puede reiniciar antes de que responda.
- **Reintento.** `R` solo actúa en `gameover` con estado `"error"`. Vuelve a `"saving"` y repite `submitScore` con el mismo `id`. Si el primer insert sí llegó a la base de datos, el reintento recibe `23505` y cuenta como guardado.
- **Refresco.** `router.refresh()` solo tras un guardado correcto. No reinicia la partida ni el estado del reproductor.

---

## Plan de implementación

1. Aplicar la migración `create_games_and_scores` (tablas, índice, RLS, grants y semilla) con `apply_migration`. Verificación: `list_tables` muestra `games` (8 filas) y `scores` (0 filas). `execute_sql` con un insert válido como `anon` funciona, y uno con nombre en minúsculas, de 11 caracteres, `score = 0` o un `game_id` inexistente falla. Borrar las filas de prueba.
2. Aplicar `create_leaderboard_view` y comprobar con `get_advisors` (seguridad) que no hay avisos nuevos. Verificación: con tres inserts de prueba del mismo nombre, la vista devuelve una sola fila con la mejor marca. Borrar las filas de prueba.
3. Regenerar `lib/supabase/database.types.ts` con `generate_typescript_types`. Verificación: `npx tsc --noEmit` sin errores.
4. Crear `lib/leaderboard.ts` y añadir `submitScore` a `lib/scores.ts`. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
5. Detalle: adaptar `components/leaderboard.tsx` (filas, vacío, error, esqueleto) y montarlo en `app/galeria/[id]/page.tsx` con `getGameLeaderboard` en su `<Suspense>`. Diseño con `/frontend-design`. Verificación: con `npm run dev`, `/galeria/caida` muestra «SIN PUNTUACIONES» y la consola no tiene errores.
6. Salón: `app/salon/page.tsx` con `getHallOfFame(12)` en `<Suspense>` y `components/hall-of-fame.tsx` con datos reales, podio con huecos, vacío, error y fila «tu marca» en cliente. Verificación: `/salon` muestra el estado vacío en todas las pestañas sin errores.
7. Eliminar `seededScores`, `PLAYERS` y `ScoreRow` de `app/data/mock.ts`. Verificación: `npx tsc --noEmit` sin errores.
8. ROCAS: cambiar la interfaz del motor (`onGameOver` sin retorno, `onRetrySave`, `setSaveStatus`, tecla `R` y textos del overlay) y conectar `rocas-player.tsx` con `submitScore` y `router.refresh()`. Verificación: jugar una partida con puntos y ver «GUARDANDO…» y luego «▸ PUNTUACIÓN GUARDADA». La fila aparece en `scores` y `av_scores` no cambia.
9. Probar en el navegador los flujos completos: partida guardada → «SALIR» → el Detalle de ROCAS muestra la marca → `/salon` pestaña ROCAS la muestra en el podio y en «tu marca». Simular fallo de red (Playwright, bloqueando las peticiones a Supabase) para ver «ERROR AL GUARDAR · R PARA REINTENTAR», restaurar la red y pulsar `R`.
10. Ejecutar `npm run lint` y `npm run build` y corregir lo que falle. Incluir `AGENTS.md` en el trabajo si `next dev` lo reescribió.

---

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] El esquema `public` tiene `games` (8 filas, mismos `id` y `title` que `mock.ts`), `scores` y la vista `leaderboard`.
- [ ] `lib/supabase/database.types.ts` incluye `games`, `scores` y `leaderboard`.
- [ ] `get_advisors` (seguridad) no muestra avisos sobre `games`, `scores` ni `leaderboard`.
- [ ] Con la clave publicable (`anon`) se puede insertar una puntuación válida y leer `games`, `scores` y `leaderboard`.
- [ ] Con `anon` falla: insertar con nombre en minúsculas, con más de 10 caracteres, con `score` 0 o mayor que 9.999.999, con un `game_id` inexistente o fijando `created_at`.
- [ ] Con `anon` falla cualquier `UPDATE` o `DELETE` en `scores` y cualquier escritura en `games`.
- [ ] La vista devuelve una sola fila por nombre y juego, con su mejor puntuación, y en empate va primero la más antigua.
- [ ] Una partida de ROCAS con puntos crea exactamente una fila en `scores` con `game_id = 'rocas'`, la puntuación final y el nombre confirmado en el cuadro.
- [ ] Al perder las tres vidas o pulsar «FIN» con puntos, aparece el cuadro con el nombre de `av_user` o «INVITADO» ya escrito. `Espacio`, `R` y las flechas no afectan al juego mientras está abierto.
- [ ] «NO GUARDAR» no crea filas y deja el GAME OVER listo para reiniciar con `Espacio`. Con el nombre vacío no se puede guardar.
- [ ] Una partida de ROCAS no añade nada a `av_scores`.
- [ ] Una partida de ROCAS con 0 puntos no crea filas, no pide el nombre y el GAME OVER no muestra estado de guardado.
- [ ] El GAME OVER muestra «GUARDANDO…» y después «▸ PUNTUACIÓN GUARDADA» cuando el insert va bien.
- [ ] Con las peticiones a Supabase bloqueadas, el GAME OVER muestra «ERROR AL GUARDAR · R PARA REINTENTAR». Al desbloquear y pulsar `R` muestra «▸ PUNTUACIÓN GUARDADA» y `scores` tiene una sola fila de esa partida.
- [ ] `Espacio` durante «GUARDANDO…» o «ERROR AL GUARDAR» empieza una partida nueva, y el resultado tardío del guardado anterior no aparece en el nuevo GAME OVER.
- [ ] Tras guardar y pulsar «SALIR», el leaderboard de `/galeria/rocas` muestra la nueva marca sin recargar la página.
- [ ] El leaderboard de `/galeria/rocas` muestra como máximo 10 filas ordenadas por puntuación descendente, con nombre, fecha `dd/mm/aaaa` y puntuación.
- [ ] `/galeria/<id>` de un juego sin puntuaciones muestra «SIN PUNTUACIONES» y «SÉ EL PRIMERO EN JUGAR».
- [ ] `/salon` muestra en la pestaña ROCAS el podio y la tabla con las marcas reales, como máximo 12 filas.
- [ ] En `/salon`, las pestañas sin puntuaciones muestran el estado vacío, y los huecos del podio sin jugador muestran «---».
- [ ] Cambiar de pestaña en `/salon` no lanza peticiones de ranking (solo la de «tu marca», si hay `av_user`).
- [ ] Con `av_user` con marca en el juego de la pestaña, se ve «TU MEJOR MARCA EN …» con su posición real, puntuación y fecha. Sin marca o sin `av_user`, la fila no aparece.
- [ ] Si la lectura del ranking falla, el Detalle y el Salón muestran «RANKING NO DISPONIBLE» y el resto de la página funciona.
- [ ] Mientras carga el ranking se ve un esqueleto que ocupa el sitio del ranking, sin saltos de layout al llegar los datos.
- [ ] La salida de `npm run build` muestra `/galeria/[id]` y `/salon` con shell estático (prerender parcial), como antes de esta spec.
- [ ] `app/data/mock.ts` ya no exporta `seededScores`, `PLAYERS` ni `ScoreRow`.
- [ ] El reproductor simulado (`/galeria/<id>/jugar` con `id` distinto de `rocas`) sigue guardando en `av_scores` y no escribe en Supabase.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación en `/galeria/rocas`, `/galeria/rocas/jugar` y `/salon`.

---

## Decisiones

- **Sí:** tablas `games` y `scores` en Supabase. La FK impide puntuaciones de juegos inexistentes. Decisión del usuario.
- **No:** solo `scores` con `game_id` libre. Cualquiera podría inventar juegos.
- **No:** «tabla de juego» como solo tabla visual en `localStorage`.
- **Sí:** `games` solo se siembra (`id`, `title`). La app sigue leyendo `mock.ts`. Decisión del usuario.
- **No:** leer el catálogo desde Supabase en esta spec. Toca Biblioteca, Home, Detalle, `generateStaticParams` y la caché. Irá en su propia spec.
- **Sí:** rankings reales en el Detalle y en el Salón. Decisión del usuario.
- **Sí:** insert anónimo con nombre, protegido con `CHECK`, FK y grants por columna. Decisión del usuario.
- **No:** Supabase anonymous sign-in. Mete auth en esta spec.
- **No:** Server Action con clave secreta. SPEC 04 descartó la clave secreta.
- **Sí:** solo ROCAS escribe en Supabase. Es el único juego real. Decisión del usuario.
- **No:** subir las puntuaciones del reproductor simulado. Llenarían el ranking de puntos falsos.
- **Sí:** ranking con la mejor marca por nombre, en una vista SQL. Top 10 en el Detalle y top 12 en el Salón. Decisión del usuario.
- **No:** una fila por partida. Un jugador podría ocupar todo el top.
- **Sí:** empate resuelto por antigüedad (`created_at asc`). Quien llegó primero conserva el puesto.
- **Sí:** vista con `security_invoker = true`. Respeta la RLS de `scores` y evita el aviso de seguridad de vistas `SECURITY DEFINER`.
- **Sí:** estado vacío «SIN PUNTUACIONES · SÉ EL PRIMERO EN JUGAR». Se eliminan los datos falsos. Decisión del usuario.
- **No:** datos falsos de respaldo ni filas ficticias sembradas en `scores`.
- **Sí:** fila «tu marca» real, buscada por nombre en la vista. Decisión del usuario.
- **Sí:** ROCAS guarda solo en Supabase y deja de escribir `av_scores`. Decisión del usuario.
- **No:** doble escritura con `localStorage`.
- **Sí:** pedir el nombre en cada GAME OVER con puntos, como en el reproductor simulado. Decisión del usuario (2026-12-22), sustituye al guardado automático con el nombre de `av_user`.
- **No:** pedirlo solo a quien no ha iniciado sesión. Descartado por el usuario.
- **Sí:** estados de guardado en el GAME OVER y reintento con `R`. Decisión del usuario.
- **Sí:** `id` generado en el cliente para que el reintento sea idempotente. Un `23505` cuenta como éxito.
- **Sí:** `router.refresh()` tras guardar. Decisión del usuario.
- **Sí:** lectura en el servidor, dinámica, dentro de `<Suspense>`, sin caché. El ranking siempre está fresco y el shell estático se conserva. Decisión del usuario.
- **No:** `"use cache"` con `cacheLife`. Retrasaría la aparición de una partida nueva.
- **No:** leer todo en el cliente. Perdería el render en servidor del ranking.
- **Sí:** una sola consulta para el Salón con todos los juegos. Las pestañas no hacen peticiones nuevas.
- **Sí:** fecha formateada en el servidor en `es-ES` con zona UTC. Es determinista entre servidor y cliente y evita desajustes de hidratación.
- **Sí:** migraciones solo con la herramienta MCP `apply_migration`, sin copia en el repo. Decisión del usuario.
- **No:** carpeta `supabase/migrations/` ni Supabase CLI.
- **Sí:** nombre de 1 a 10 caracteres en mayúsculas y puntuación de 1 a 9.999.999. Coincide con lo que deja `/acceso`. Decisión del usuario.
- **Sí:** eliminar `seededScores`, `PLAYERS` y `ScoreRow` de `mock.ts`. Nada más los usa.

---

## Riesgos

| Riesgo                                                                                                          | Mitigación                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Cualquiera con la clave publicable puede insertar puntuaciones falsas                                           | Aceptado hasta la spec de auth. Los `CHECK` acotan nombre y puntuación, y la FK acota el juego. Queda registrado en «fuera de alcance». |
| Dos jugadores con el mismo nombre comparten marca en el ranking                                                 | Aceptado: no hay identidad real. Se resolverá al asociar puntuaciones a usuarios de Supabase Auth.                                      |
| Llamar al cliente de servidor fuera de `<Suspense>` rompe el prerender con Cache Components                     | Cada lectura va en su `<Suspense>`. Criterio de aceptación sobre el shell estático en la salida de `npm run build`.                     |
| El resultado tardío de un guardado se pinta en la partida siguiente                                             | El componente compara el `id` de la partida antes de aplicar el resultado. Criterio de aceptación con `Espacio` durante «GUARDANDO…».   |
| El reintento duplica la fila si el primer insert sí llegó                                                       | Mismo `id` en el reintento. El `23505` cuenta como guardado.                                                                            |
| `router.refresh()` provoca un parpadeo o reinicia el reproductor                                                | Solo se llama tras un guardado correcto. Refresca los datos del servidor y conserva el estado de cliente. Se comprueba en el paso 9.    |
| `distinct on` + `row_number` se vuelve lento con muchas filas                                                   | Índice `(game_id, score desc, created_at asc)`. Con el volumen actual no es un problema. La paginación queda fuera de alcance.          |
| Los textos nuevos del GAME OVER («ERROR AL GUARDAR · R PARA REINTENTAR») no caben en 800 px con la fuente pixel | Ajustar el tamaño de fuente como en SPEC 05. Se comprueba en el paso 9.                                                                 |
| `Database` desactualizado tras una migración                                                                    | Paso 3 regenera los tipos y `npx tsc --noEmit` lo verifica.                                                                             |

---

## Lo que **no** entra en esta spec

- Catálogo leído desde Supabase.
- Login real y puntuaciones asociadas a usuarios.
- Puntuaciones del reproductor simulado en Supabase.
- Migrar `av_scores` existente.
- Antitrampas más allá de los `CHECK`.
- Estadísticas reales del Detalle y de la Home.
- Realtime.
- Paginación, filtros por fecha y ranking global.
- Migraciones en el repo y Supabase CLI.
- Tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
