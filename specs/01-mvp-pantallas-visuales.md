# SPEC 01 — MVP visual de Arcade Vault

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-11
> **Objetivo:** Portar a Next.js App Router las cinco pantallas de `references/templates/` (Biblioteca, Detalle, Reproductor, Acceso y Salón de la Fama) con datos ficticios y sin ningún juego real.

---

## Por qué existe esta spec

El proyecto sigue siendo el scaffold de Create Next App. El tema visual ya está portado a `app/globals.css`, pero ninguna pantalla existe. La plantilla de referencia es una SPA con React por CDN y un router por hash. Esta spec define cómo traducirla a rutas reales de App Router, respetando Cache Components y PPR, sin añadir lógica de negocio.

---

## Alcance

**Entra:**

- Las cinco pantallas de la plantilla, con el mismo marcado y las mismas clases CSS de `app/globals.css`.
- Rutas en español:
  - `/` → Biblioteca.
  - `/juegos/[id]` → Detalle del juego.
  - `/juegos/[id]/jugar` → Reproductor.
  - `/acceso` → Iniciar sesión / Crear cuenta.
  - `/salon` → Salón de la Fama.
- Barra de navegación (escritorio y panel móvil) y pie de página en el layout raíz.
- Datos ficticios en un único archivo `app/data/mock.ts` con tipos TypeScript.
- Biblioteca: búsqueda por nombre y filtro por categoría con estado local de cliente.
- Detalle: portada, etiquetas, descripción, estadísticas, botones de acción y tabla de 10 mejores puntuaciones.
- Reproductor: arena CSS decorativa, HUD con puntuación simulada que sube sola, botones PAUSA/REANUDAR, FIN y SALIR, overlay de pausa y modal «FIN DEL JUEGO» con guardar puntuación, jugar de nuevo y volver al vault.
- Guardar puntuación escribe en `localStorage` bajo la clave `av_scores` (nada la lee en esta spec).
- Acceso mock: el formulario guarda `{ name }` en `localStorage` bajo `av_user` y redirige a `/`. «Jugar como invitado» borra el usuario y redirige a `/`.
- La nav muestra «Iniciar Sesión» sin usuario. Con usuario muestra su nombre con un menú desplegable que contiene «Cerrar sesión».
- Salón de la Fama: pestañas por juego, podio top 3, tabla de 12 filas y fila «TU MEJOR MARCA» si hay usuario.
- Página 404 con estética arcade (`app/not-found.tsx`), usada también por `notFound()` para ids de juego inexistentes.
- Botones de Google/GitHub visibles e inertes.
- Contador «CRÉDITOS · 03» fijo y decorativo.

**Fuera de alcance (para specs futuras):**

- Cualquier juego real o lógica de juego (canvas, controles, colisiones).
- Autenticación real, validación de formularios, contraseñas o sesiones de servidor.
- Base de datos o API. Los datos viven en `app/data/mock.ts`.
- Leer `av_scores` para mezclar puntuaciones guardadas en rankings del Detalle o del Salón.
- Persistir los filtros de la Biblioteca en la URL.
- Lógica de créditos.
- Login social funcional.
- Tests automatizados (el proyecto no tiene framework de tests).

---

## Modelo de datos

Todo vive en `app/data/mock.ts`, portado de `references/templates/data.jsx`. Las constantes se exportan directamente.

```ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;          // slug, p. ej. "bloque-buster"; se usa en la URL
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;       // clase CSS, p. ej. "cover-bricks"
  color: GameColor;
  best: number;
  plays: string;       // ya formateado, p. ej. "12.4K"
}

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string;        // "DD/MM/2026"
}

export const GAMES: Game[];                        // los 8 juegos de la plantilla
export const CATS: ("TODOS" | GameCategory)[];     // ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"]
export const PLAYERS: string[];
export function seededScores(seed: number, count?: number): ScoreRow[];
```

Datos en el navegador (`localStorage`), con la misma forma que la plantilla:

```ts
// clave "av_user"
type StoredUser = { name: string } | null;   // name en mayúsculas, máx. 10 caracteres

// clave "av_scores"
type StoredScore = { game: string; score: number; name: string; at: number }; // array
```

Convenciones:

- Números formateados con `toLocaleString("es-ES")`.
- Semillas de `seededScores` iguales a la plantilla: Detalle `id.length * 17 + 3` (10 filas), Salón `id.length * 23 + 7` (12 filas). Así los rankings son deterministas y no hay desajustes de hidratación.

---

## Arquitectura

- Las páginas son Server Components que importan `app/data/mock.ts`. Solo lo interactivo lleva `"use client"`.
- `app/juegos/[id]/page.tsx` y `app/juegos/[id]/jugar/page.tsx` exportan `generateStaticParams` a partir de `GAMES`. Así los `params` se conocen al prerenderizar, sin `<Suspense>`. Un id desconocido llama a `notFound()`.
- Las props de página usan los helpers globales `PageProps<"/juegos/[id]">` y `PageProps<"/juegos/[id]/jugar">`.
- El estado de usuario vive en un Context de cliente (`components/user-provider.tsx`). Lee `av_user` en un efecto tras montar y expone `user`, `login(name)` y `logout()`.
- Navegación con `<Link>` y `useRouter()` de `next/navigation`. El enlace activo de la nav se calcula con `usePathname()`: «Biblioteca» está activa en `/` y en `/juegos/*`, y «Salón de la Fama» en `/salon`.
- No se exporta `runtime` en ningún segmento.

Archivos que aparecen o cambian:

| Archivo | Tipo | Contenido |
| --- | --- | --- |
| `app/data/mock.ts` | nuevo | Tipos, `GAMES`, `CATS`, `PLAYERS`, `seededScores` |
| `components/user-provider.tsx` | nuevo, cliente | Context de usuario + `useUser()` |
| `components/nav.tsx` | nuevo, cliente | Nav escritorio, panel móvil, menú de usuario |
| `components/footer.tsx` | nuevo | Pie «© 2026 ARCADE VAULT …» |
| `components/game-card.tsx` | nuevo, cliente | Tarjeta con efecto tilt |
| `components/library.tsx` | nuevo, cliente | Búsqueda, chips y grid con estado vacío |
| `components/leaderboard.tsx` | nuevo | Tabla de mejores puntuaciones del Detalle |
| `components/game-player.tsx` | nuevo, cliente | HUD, arena, pausa, modal de fin |
| `components/auth-form.tsx` | nuevo, cliente | Pestañas, formulario, invitado, social |
| `components/hall-of-fame.tsx` | nuevo, cliente | Pestañas por juego, podio, tabla, fila «tú» |
| `app/layout.tsx` | cambia | Envuelve con `UserProvider`, añade `Nav`, `<main className="av-main">` y `Footer` |
| `app/page.tsx` | reemplaza | Hero + `<Library games={GAMES} />` |
| `app/juegos/[id]/page.tsx` | nuevo | Detalle |
| `app/juegos/[id]/jugar/page.tsx` | nuevo | Reproductor |
| `app/acceso/page.tsx` | nuevo | Acceso |
| `app/salon/page.tsx` | nuevo | Salón de la Fama |
| `app/not-found.tsx` | nuevo | 404 arcade |
| `app/globals.css` | cambia (mínimo) | Solo estilos nuevos para el menú de usuario y la 404 |

---

## Plan de implementación

1. Crear `app/data/mock.ts` portando `data.jsx` con los tipos del modelo de datos. Verificación: `npx tsc --noEmit` sin errores.
2. Crear `components/user-provider.tsx` y `components/footer.tsx`. Modificar `app/layout.tsx` para envolver `#root` con `UserProvider`, renderizar `<main className="av-main">{children}</main>` y el `Footer`. Verificación: `npm run dev` arranca y el pie aparece.
3. Crear `components/nav.tsx` con logo, enlaces, contador de créditos, botón de acceso y panel móvil con hamburguesa. Añadirlo al layout. Verificación: la nav se ve en escritorio, y bajo el breakpoint móvil la hamburguesa abre y cierra el panel.
4. Crear `components/game-card.tsx` y `components/library.tsx`. Reemplazar `app/page.tsx` por el hero y la biblioteca. Verificación: `/` muestra 8 tarjetas, la búsqueda y los chips filtran, y «NO HAY RESULTADOS» aparece si no hay coincidencias.
5. Crear `app/not-found.tsx` con la estética arcade y un botón de vuelta a `/`. Verificación: `/ruta-inexistente` muestra la 404.
6. Crear `components/leaderboard.tsx` y `app/juegos/[id]/page.tsx` con `generateStaticParams` y `notFound()`. Verificación: al pulsar una tarjeta se abre su detalle, y `/juegos/no-existe` muestra la 404.
7. Crear `components/game-player.tsx` y `app/juegos/[id]/jugar/page.tsx` con `generateStaticParams` y `notFound()`. Incluye puntuación simulada, pausa, nivel, FIN, modal y guardado en `av_scores`. Verificación: «JUGAR AHORA» abre el reproductor, la puntuación sube, PAUSA la congela, y FIN abre el modal.
8. Crear `components/auth-form.tsx` y `app/acceso/page.tsx`. Conectar `login`/`logout` del provider. Verificación: entrar con «px_kai» redirige a `/` y la nav muestra «PX_KAI».
9. Añadir el menú desplegable de usuario en la nav, con «Cerrar sesión», y sus estilos en `app/globals.css`. En el panel móvil, el enlace pasa a «Cuenta» (lleva a `/acceso`) y se añade «Cerrar sesión». Verificación: cerrar sesión devuelve el botón «Iniciar Sesión».
10. Crear `components/hall-of-fame.tsx` y `app/salon/page.tsx`. Verificación: `/salon` muestra podio y tabla, las pestañas cambian el ranking, y con sesión aparece la fila «TU MEJOR MARCA».
11. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle. Confirmar que `AGENTS.md` está incluido en el trabajo si `next dev` lo reescribió.

---

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] No queda rastro del starter de Create Next App en `app/page.tsx`.
- [ ] `/` muestra el hero «ARCADE VAULT» y exactamente 8 tarjetas de juego.
- [ ] Escribir «caí» en la búsqueda deja solo la tarjeta «CAÍDA».
- [ ] Pulsar el chip «SHOOTER» deja solo «INVASORES» y «ROCAS».
- [ ] Una búsqueda sin coincidencias muestra «NO HAY RESULTADOS».
- [ ] Pulsar una tarjeta o su botón «JUGAR» navega a `/juegos/<id>`.
- [ ] `/juegos/caida` muestra título, descripción larga, 3 estadísticas y 10 filas de puntuaciones.
- [ ] «VOLVER AL VAULT» en el Detalle navega a `/`.
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` muestran la 404 arcade.
- [ ] «JUGAR AHORA» navega a `/juegos/<id>/jugar`.
- [ ] En el Reproductor, la puntuación aumenta sola mientras no está en pausa.
- [ ] «PAUSA» detiene la puntuación y muestra «EN PAUSA». «REANUDAR» la reanuda.
- [ ] «FIN» abre el modal «FIN DEL JUEGO» con la puntuación final.
- [ ] «GUARDAR PUNTUACIÓN» añade una entrada `{ game, score, name, at }` al array `av_scores` de `localStorage` y muestra «PUNTUACIÓN GUARDADA».
- [ ] «JUGAR DE NUEVO» reinicia puntuación a 0, vidas a 3 y nivel a 01.
- [ ] «SALIR» navega a `/juegos/<id>`.
- [ ] En `/acceso`, la pestaña «CREAR CUENTA» muestra el campo de correo, y «INICIAR SESIÓN» lo oculta.
- [ ] Enviar el formulario con usuario «px_kai» guarda `{"name":"PX_KAI"}` en `av_user`, navega a `/` y la nav muestra «PX_KAI».
- [ ] Enviar el formulario con el usuario vacío guarda el nombre «PLAYER1».
- [ ] «JUGAR COMO INVITADO» borra `av_user` y navega a `/`.
- [ ] Con sesión iniciada, el Reproductor muestra el nombre del usuario en el HUD. Sin sesión muestra «INVITADO».
- [ ] El menú de usuario de la nav contiene «Cerrar sesión», y al pulsarlo la nav vuelve a mostrar «Iniciar Sesión».
- [ ] Recargar la página con sesión iniciada mantiene el nombre en la nav.
- [ ] `/salon` muestra 8 pestañas, un podio con los puestos 01, 02 y 03, y una tabla de 12 filas.
- [ ] Cambiar de pestaña en el Salón cambia los nombres del ranking.
- [ ] Con sesión iniciada, el Salón muestra la fila «▸ TU MEJOR MARCA EN <JUEGO>». Sin sesión no la muestra.
- [ ] El enlace «Biblioteca» de la nav está activo en `/` y en `/juegos/*`. «Salón de la Fama» está activo en `/salon`.
- [ ] En un viewport de 375 px de ancho, la hamburguesa abre el panel móvil y pulsar el fondo lo cierra.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación al recorrer las cinco pantallas.

---

## Decisiones

- **Sí:** rutas en español (`/juegos/[id]`, `/juegos/[id]/jugar`, `/acceso`, `/salon`). Coherentes con una UI totalmente en español.
- **No:** router por hash de la plantilla. App Router da URLs reales, prerender y navegación nativa.
- **Sí:** datos ficticios en un único archivo `app/data/mock.ts`, con constantes exportadas. Decisión del usuario. Cuando llegue la base de datos se sustituirá por consultas.
- **No:** getters async ni varios archivos de datos. Se descartan por ahora a favor de la simplicidad.
- **Sí:** componentes compartidos en `components/` en la raíz, importados con `@/components/...`.
- **Sí:** páginas como Server Components y solo lo interactivo como cliente. Aprovecha PPR y el shell estático.
- **Sí:** `generateStaticParams` en las rutas dinámicas. Con Cache Components evita envolver el acceso a `params` en `<Suspense>`.
- **Sí:** auth mock en `localStorage` (`av_user`), igual que la plantilla. Sin validación.
- **No:** auth solo visual. Impediría probar el nombre en la nav y la fila «tú» del Salón.
- **No:** auth mock con validación. Se deja para la spec de autenticación real.
- **Sí:** el Reproductor simula la partida como la plantilla y guarda en `av_scores`. Nada lee esa clave todavía.
- **No:** mezclar `av_scores` en los rankings. Añade lógica de datos que no es visual.
- **Sí:** filtros de la Biblioteca con `useState`. Simples y sin `searchParams`.
- **No:** filtros en la URL. Obligaría a usar `<Suspense>` con `searchParams` bajo Cache Components.
- **Sí:** 404 arcade, menú desplegable de usuario, social login inerte y créditos fijos «03».
- **No:** que pulsar el nombre de usuario cierre la sesión directamente, como en la plantilla. Se sustituye por un menú con «Cerrar sesión».
- **Sí:** semillas deterministas de `seededScores`. Servidor y cliente generan los mismos rankings.

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Desajuste de hidratación al leer `localStorage` durante el render | El provider lee `av_user` en un `useEffect` tras montar. El primer render siempre es «sin usuario». |
| Parpadeo de «Iniciar Sesión» → nombre al recargar con sesión | Aceptado en el MVP. Es la consecuencia directa de la mitigación anterior. |
| Con `<Activity>`, el Reproductor queda montado y oculto al navegar, y su temporizador puede seguir corriendo | El intervalo se limpia en el cleanup del efecto, que React ejecuta al ocultar la ruta. Al volver, el efecto se reanuda. |
| `localStorage` no disponible (modo privado, cuota) | Accesos envueltos en `try/catch`, como en la plantilla. La app sigue funcionando sin persistir. |
| Diferencias de API en Next.js 16.5 respecto a versiones anteriores | Consultar `node_modules/next/dist/docs/` antes de usar `generateStaticParams`, `notFound`, `PageProps` y `next/navigation`. |

---

## Lo que **no** entra en esta spec

- Juegos reales o cualquier lógica de juego.
- Autenticación real, validación o login social funcional.
- Base de datos o API.
- Rankings alimentados por las puntuaciones guardadas en `av_scores`.
- Filtros persistidos en la URL.
- Sistema de créditos.
- Tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
