# SPEC 02 — Home (landing) y reorganización de rutas

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-12
> **Objetivo:** Portar el Home de `references/templates/home-about/` a `/home`, mover la Biblioteca a `/biblioteca` y el Detalle a `/galeria/[id]`, y añadir «Inicio» al menú, dejando fuera «Acerca de».

---

## Por qué existe esta spec

La SPEC 01 dejó la Biblioteca en `/` y no hay página de bienvenida. La plantilla `references/templates/home-about/` añade un landing (`home.jsx`) y una página «Acerca de» (`about.jsx`). Esta spec porta solo el landing. Para darle una URL propia, reorganiza las rutas: el usuario quiere `/home`, `/biblioteca` y `/galeria/<juego>`. Eso obliga a actualizar todos los enlaces internos que hoy apuntan a `/` y a `/juegos/...`.

La referencia es el código fuente `home.jsx`, `nav.jsx` y `styles.css` de esa carpeta. `arcade-vault-standalone.html` es el mismo contenido empaquetado y solo sirve para verlo en el navegador.

---

## Alcance

**Entra:**

- Nueva ruta `/home` con todas las secciones de `home.jsx`, con el mismo marcado y las mismas clases CSS:
  1. Hero con siluetas pixel flotantes (8 SVG), eyebrow «▸ INSERTA UNA MONEDA_», título en tres líneas «EL ARCADE / CLÁSICO ESTÁ / DE VUELTA», subtítulo, CTAs «▶ EXPLORAR JUEGOS» y «✦ CREAR CUENTA», e indicador «DESLIZA ▼».
  2. `// 01` «¿POR QUÉ ARCADE VAULT?» con 4 tarjetas de característica e iconos pixel SVG.
  3. `// 02` «JUEGOS DISPONIBLES AHORA» con 6 mini tarjetas (`GAMES.slice(0, 6)`) y el botón «VER TODOS LOS JUEGOS →».
  4. Banda de estadísticas con 3 bloques.
  5. `// 03` «ACTIVIDAD EN VIVO» con el ticker «▸ ÚLTIMAS PUNTUACIONES» (7 filas) y «▸ TOP JUGADORES · HOY» (5 filas con barra) más el enlace «VER SALÓN →».
  6. `// 04` «PRECIOS» con la tarjeta «JUGADOR VAULT · $0 / SIEMPRE», el sello «FREE PLAY» y 3 preguntas frecuentes.
  7. CTA final «¿LISTO PARA JUGAR?» con «INSERTAR MONEDA →».
- Animación de aparición al hacer scroll (`.reveal` → `.reveal.in`) con `IntersectionObserver`, igual que la plantilla. No se adapta a `prefers-reduced-motion`.
- Reorganización de rutas:
  - `/` → redirección permanente a `/home`, declarada en `redirects()` de `next.config.ts`.
  - `/home` → Home (nuevo).
  - `/biblioteca` → Biblioteca. Es el contenido actual de `app/page.tsx` (hero «ARCADE VAULT» + `<Library />`), movido sin cambios visuales.
  - `/galeria/[id]` → Detalle (antes `/juegos/[id]`).
  - `/galeria/[id]/jugar` → Reproductor (antes `/juegos/[id]/jugar`).
  - `/juegos/...` deja de existir y da la 404 arcade.
- Menú (nav de escritorio y panel móvil): «Inicio» (`/home`) · «Biblioteca» (`/biblioteca`) · «Salón de la Fama» (`/salon`). Sin «Acerca de».
- Enlace activo de la nav: «Inicio» en `/home`; «Biblioteca» en `/biblioteca` y `/galeria/*`; «Salón de la Fama» en `/salon`.
- Enlaces internos que hoy van a `/`:
  - A `/home`: logo de la nav y la redirección tras login o «JUGAR COMO INVITADO».
  - A `/biblioteca`: «VOLVER AL VAULT» del Detalle, «VOLVER AL VAULT» del modal del Reproductor, «VOLVER AL VAULT» de la 404 y «VOLVER A LA BIBLIOTECA» del Salón.
- Destinos de los CTAs del Home:
  - «▶ EXPLORAR JUEGOS», «VER TODOS LOS JUEGOS →» e «INSERTAR MONEDA →» → `/biblioteca`.
  - «✦ CREAR CUENTA» y «EMPEZAR GRATIS →» → `/acceso` (tal cual, sin abrir una pestaña concreta).
  - Mini tarjeta → `/galeria/<id>`.
  - «VER SALÓN →» → `/salon`.
- Copy ajustado al catálogo real:
  - Tarjeta «JUEGOS CLÁSICOS»: nombra juegos del vault (Bloque Buster, Caída, Serpentina…) en lugar de Arkanoid, Tetris y Snake.
  - Stat de juegos: `${GAMES.length}+` «JUEGOS · Y CONTANDO» (hoy «8+»), en lugar de «12+».
- Estilos del Home portados desde `references/templates/home-about/styles.css` a `app/globals.css`. Solo se añaden las clases del Home que no existen todavía.

**Fuera de alcance (para specs futuras):**

- Página «Acerca de» (`about.jsx`), su formulario de contacto y su enlace en el menú.
- Datos reales o en vivo para el ticker, el top de jugadores y las estadísticas. Son ficticios y fijos.
- Leer `av_scores` para alimentar «ACTIVIDAD EN VIVO».
- Abrir `/acceso` directamente en la pestaña «CREAR CUENTA» (`?modo=registro`).
- Redirecciones de las URLs viejas `/juegos/...`.
- Adaptar animaciones a `prefers-reduced-motion`.
- Cambios en otros estilos ya portados (nav, botones, tarjetas) aunque difieran en el nuevo `styles.css`.
- Tests automatizados.

---

## Modelo de datos

Se añade a `app/data/mock.ts`, junto a `GAMES`. Los textos y valores son los de `home.jsx`.

```ts
export interface ActivityRow {
  player: string;      // "NEONFOX"
  game: string;        // nombre visible, p. ej. "Caída"
  score: number;       // 184220
  ago: string;         // "hace 2 min", texto fijo
  color: GameColor;    // color neón del nombre
}

export interface TopPlayerRow {
  rank: number;        // 1..5
  name: string;        // "NEONFOX"
  score: number;       // 312840
}

export const RECENT_ACTIVITY: ActivityRow[]; // las 7 filas del ticker de la plantilla
export const TOP_PLAYERS_TODAY: TopPlayerRow[]; // las 5 filas del top de la plantilla
```

Convenciones:

- Las tarjetas de característica, los bloques de estadísticas, la tarjeta de precio y las FAQ son copy de la página. Viven como arrays locales dentro de `components/home/*`, no en `mock.ts`.
- Números formateados con `toLocaleString("es-ES")`, como en la SPEC 01.
- El ancho de la barra del top se calcula igual que la plantilla: `100 - i * 16` por ciento.
- No hay persistencia nueva. No se toca `av_user` ni `av_scores`.

---

## Arquitectura

- `app/home/page.tsx` es un Server Component que compone las secciones. Todo es estático y entra en el shell prerenderizado.
- Solo la animación de scroll necesita cliente: `components/home/reveal.tsx` (`"use client"`) observa los elementos `.reveal` dentro del Home y les añade `.in`. Con `<Activity>`, el efecto se vuelve a ejecutar al mostrar la ruta. Los elementos que ya tienen `.in` se quedan visibles.
- Los CTAs y las mini tarjetas son `<Link>` de `next/link`, no `onClick` con `navigate`.
- Las rutas dinámicas mueven sus archivos de `app/juegos/[id]` a `app/galeria/[id]`. Mantienen `generateStaticParams`, `notFound()` y pasan a usar `PageProps<"/galeria/[id]">` y `PageProps<"/galeria/[id]/jugar">`.
- Esas dos páginas leen `params` dentro de un `<Suspense>`, no en el componente de página. La página es síncrona, pasa la promesa `params` a un componente interno (`GameDetail` y `Player`) que la resuelve y llama a `notFound()`, y el `fallback` reserva el layout (`.av-detail` con `.detail-cover`, y `.av-player`). Motivo: con `partialPrefetching`, leer `params` fuera de `<Suspense>` ata el App Shell a una sola URL y Next avisa en desarrollo (`instant-shell-url-data`). `generateStaticParams` no lo evita. Se añadió al verificar el paso 1. Se descartó `export const instant = false`, que solo desactiva la validación. Consecuencia: un id inexistente (`/galeria/no-existe`) muestra la 404 arcade con estado HTTP 200 y `<meta name="robots" content="noindex">`, porque la página empieza a enviarse antes de saber que no existe. `/juegos/...` sigue devolviendo un 404 real.
- `app/page.tsx` se elimina. La raíz la resuelve la redirección de `next.config.ts`. Consultar `node_modules/next/dist/docs/app/api-reference/config/next-config-js/redirects.md` antes de escribirla.
- No se exporta `runtime` en ningún segmento.

Archivos que aparecen o cambian:

| Archivo | Tipo | Contenido |
| --- | --- | --- |
| `next.config.ts` | cambia | `redirects()` con `/` → `/home`, `permanent: true` |
| `app/page.tsx` | se elimina | Su contenido pasa a `app/biblioteca/page.tsx` |
| `app/biblioteca/page.tsx` | nuevo | Hero «ARCADE VAULT» + `<Library games={GAMES} />` |
| `app/home/page.tsx` | nuevo | Compone las siete secciones del Home |
| `app/juegos/[id]/page.tsx` | se mueve | → `app/galeria/[id]/page.tsx`, con enlaces actualizados y `params` leído dentro de `<Suspense>` |
| `app/juegos/[id]/jugar/page.tsx` | se mueve | → `app/galeria/[id]/jugar/page.tsx`, con `params` leído dentro de `<Suspense>` |
| `app/data/mock.ts` | cambia | Tipos y constantes `RECENT_ACTIVITY` y `TOP_PLAYERS_TODAY` |
| `components/home/reveal.tsx` | nuevo, cliente | `IntersectionObserver` para `.reveal` |
| `components/home/silhouettes.tsx` | nuevo | Las 8 siluetas SVG del hero |
| `components/home/feature-icon.tsx` | nuevo | Iconos pixel GAMEPAD, FREE, TROPHY y ROCKET |
| `components/home/mini-card.tsx` | nuevo | Mini tarjeta enlazada a `/galeria/<id>` |
| `components/home/activity.tsx` | nuevo | Ticker y top de jugadores |
| `components/home/pricing.tsx` | nuevo | Tarjeta de precio y FAQ |
| `components/nav.tsx` | cambia | Enlace «Inicio», nuevas rutas y nueva lógica de enlace activo |
| `components/game-card.tsx` | cambia | `href` → `/galeria/<id>` |
| `components/game-player.tsx` | cambia | «SALIR» → `/galeria/<id>`; «VOLVER AL VAULT» → `/biblioteca` |
| `components/auth-form.tsx` | cambia | `router.push("/home")` tras login e invitado |
| `components/hall-of-fame.tsx` | cambia | Botón de vuelta → `/biblioteca` |
| `app/not-found.tsx` | cambia | Botón → `/biblioteca` |
| `app/globals.css` | cambia | Clases del Home portadas de `home-about/styles.css` |

---

## Plan de implementación

1. Reorganizar rutas sin Home todavía. Crear `app/biblioteca/page.tsx` con el contenido de `app/page.tsx`. Mover `app/juegos/[id]` a `app/galeria/[id]` y actualizar los `PageProps`. Actualizar los `href` y `router.push` de `game-card.tsx`, `game-player.tsx` y del Detalle. Verificación: `/biblioteca` muestra 8 tarjetas, una tarjeta abre `/galeria/<id>`, y «JUGAR AHORA» abre `/galeria/<id>/jugar`.
2. Crear `app/home/page.tsx` con un placeholder mínimo. Eliminar `app/page.tsx` y añadir la redirección `/` → `/home` en `next.config.ts`. Cambiar a `/home` todos los enlaces que iban a `/` (logo, Detalle, Reproductor, 404, Salón, `auth-form.tsx`). Verificación: `localhost:3000` termina en `/home`, y `/juegos/caida` da la 404.
3. Actualizar `components/nav.tsx`: añadir «Inicio» en escritorio y panel móvil, apuntar «Biblioteca» a `/biblioteca` y reescribir `sectionFor` con las nuevas rutas. Verificación: el enlace activo cambia correctamente en `/home`, `/biblioteca`, `/galeria/caida` y `/salon`.
4. Portar a `app/globals.css` las clases del Home desde `references/templates/home-about/styles.css`. Solo clases que no existen todavía. Verificación: `npm run build` compila y los estilos existentes de las otras pantallas no cambian.
5. Crear `components/home/silhouettes.tsx` y el hero en `app/home/page.tsx`, con los dos CTAs enlazados. Verificación: `/home` muestra el título en tres líneas y las siluetas flotando.
6. Crear `components/home/feature-icon.tsx` y la sección `// 01` con el copy ajustado. Crear `components/home/mini-card.tsx` y la sección `// 02`. Verificación: aparecen 4 tarjetas de característica y 6 mini tarjetas, y una mini tarjeta abre su Detalle.
7. Añadir `ActivityRow`, `TopPlayerRow`, `RECENT_ACTIVITY` y `TOP_PLAYERS_TODAY` a `app/data/mock.ts`. Crear la banda de estadísticas y `components/home/activity.tsx` con la sección `// 03`. Verificación: `npx tsc --noEmit` sin errores, el ticker muestra 7 filas y el top 5 filas.
8. Crear `components/home/pricing.tsx` con la sección `// 04` y añadir el CTA final. Verificación: la tarjeta de precio muestra «$0» y el sello «FREE PLAY», y hay 3 FAQ.
9. Crear `components/home/reveal.tsx` y montarlo en `app/home/page.tsx`. Verificación: al hacer scroll, cada sección `.reveal` pasa a visible, y al volver a `/home` desde otra ruta siguen visibles.
10. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle. Confirmar que `AGENTS.md` está incluido en el trabajo si `next dev` lo reescribió.

---

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] Abrir `localhost:3000/` termina en `localhost:3000/home`.
- [ ] `/home` muestra el título «EL ARCADE / CLÁSICO ESTÁ / DE VUELTA» y 8 siluetas SVG en el hero.
- [ ] `/home` muestra las secciones `// 01`, `// 02`, `// 03` y `// 04`, la banda de estadísticas y «¿LISTO PARA JUGAR?».
- [ ] La sección `// 01` tiene 4 tarjetas, y «JUEGOS CLÁSICOS» no menciona Arkanoid, Tetris ni Snake.
- [ ] La banda de estadísticas muestra «8+» y no «12+».
- [ ] La sección `// 02` muestra exactamente 6 mini tarjetas, empezando por «BLOQUE BUSTER».
- [ ] Pulsar la mini tarjeta «CAÍDA» navega a `/galeria/caida`.
- [ ] «▶ EXPLORAR JUEGOS», «VER TODOS LOS JUEGOS →» e «INSERTAR MONEDA →» navegan a `/biblioteca`.
- [ ] «✦ CREAR CUENTA» y «EMPEZAR GRATIS →» navegan a `/acceso`.
- [ ] «VER SALÓN →» navega a `/salon`.
- [ ] El ticker muestra 7 filas, la primera «NEONFOX ▸ Caída +184.220 hace 2 min».
- [ ] El top de jugadores muestra 5 filas, de «#01 NEONFOX 312.840» a «#05 GLITCHA 138.900».
- [ ] Las secciones `.reveal` empiezan ocultas y se hacen visibles al entrar en pantalla.
- [ ] `/biblioteca` muestra el hero «ARCADE VAULT» y 8 tarjetas de juego.
- [ ] Pulsar una tarjeta de la Biblioteca navega a `/galeria/<id>`.
- [ ] «JUGAR AHORA» en `/galeria/caida` navega a `/galeria/caida/jugar`.
- [ ] «SALIR» en el Reproductor navega a `/galeria/<id>`.
- [ ] `/juegos/caida`, `/juegos/caida/jugar`, `/galeria/no-existe` y `/galeria/no-existe/jugar` muestran la 404 arcade.
- [ ] El logo navega a `/home`.
- [ ] «VOLVER AL VAULT» del Detalle, del modal del Reproductor y de la 404, y «VOLVER A LA BIBLIOTECA» del Salón navegan a `/biblioteca`.
- [ ] Iniciar sesión o «JUGAR COMO INVITADO» en `/acceso` navega a `/home`.
- [ ] La nav de escritorio y el panel móvil muestran «Inicio», «Biblioteca» y «Salón de la Fama», y ninguno muestra «Acerca de».
- [ ] «Inicio» está activo en `/home`. «Biblioteca» está activo en `/biblioteca` y en `/galeria/*`. «Salón de la Fama» está activo en `/salon`.
- [ ] En un viewport de 375 px, el Home no tiene scroll horizontal.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación al recorrer `/home`, `/biblioteca`, `/galeria/caida`, `/galeria/caida/jugar`, `/acceso` y `/salon`.

---

## Decisiones

- **Sí:** Home en `/home`, Biblioteca en `/biblioteca` y Detalle en `/galeria/[id]`. Decisión del usuario.
- **Sí:** `/` redirige de forma permanente a `/home` desde `next.config.ts`. Así `localhost:3000` sigue funcionando sin duplicar la página.
- **No:** servir el Home también en `/`. Duplicaría contenido en dos URLs.
- **No:** un `app/page.tsx` que llame a `redirect()`. La redirección en config es declarativa y no genera una página.
- **Sí:** Reproductor en `/galeria/[id]/jugar`. Sigue colgando del Detalle.
- **No:** redirigir `/juegos/...`. El proyecto no está publicado y no hay enlaces externos que proteger.
- **Sí:** el logo y la redirección tras login van a `/home`. «VOLVER AL VAULT» (Detalle, Reproductor y 404) y «VOLVER A LA BIBLIOTECA» (Salón) van a `/biblioteca`. Decisión del usuario, revisada al verificar los criterios: los botones de vuelta llevan a la Biblioteca, que es lo que dice su texto.
- **Sí:** menú «Inicio · Biblioteca · Salón de la Fama». «Acerca de» se omite por estar fuera de alcance.
- **No:** mostrar «Acerca de» deshabilitado. Dejaría un enlace roto o inerte.
- **Sí:** las siete secciones de la plantilla, incluidos Precios y FAQ.
- **Sí:** `RECENT_ACTIVITY` y `TOP_PLAYERS_TODAY` en `app/data/mock.ts`. Coherente con el archivo único de datos de la SPEC 01.
- **No:** meter en `mock.ts` el copy de características, estadísticas, precio y FAQ. Es texto de página, no datos.
- **Sí:** copy ajustado al catálogo real (`GAMES.length` y nombres del vault). Evita cifras falsas y marcas ajenas.
- **Sí:** «CREAR CUENTA» lleva a `/acceso` sin parámetros. Leer `searchParams` obligaría a usar `<Suspense>` con Cache Components.
- **Sí:** `/biblioteca` conserva el hero «ARCADE VAULT» actual.
- **Sí:** animación `.reveal` igual que la plantilla, sin `prefers-reduced-motion`. Decisión del usuario.
- **Sí:** Home como Server Component con una sola isla cliente para el `IntersectionObserver`. Todo el contenido entra en el shell estático.
- **Sí:** en `/galeria/[id]` y `/galeria/[id]/jugar`, leer `params` dentro de `<Suspense>`. Decisión del usuario al revisar el paso 1, para corregir el aviso `instant-shell-url-data`.
- **No:** `export const instant = false` en esas páginas. Silencia el aviso, pero las navegaciones dejan de ser instantáneas.
- **Sí:** portar solo las clases nuevas del Home al CSS. No se reescriben estilos ya portados en la SPEC 01.
- **Sí (excepción, decidida al verificar los criterios):** para que el Home no tenga scroll horizontal a 375 px se ajustan dos cosas. La nav de la SPEC 01 recibe un `@media (max-width: 480px)` que solo reduce huecos y relleno del botón de acceso y de la hamburguesa. `.activity-card` recibe `min-width: 0`. La plantilla original también desbordaba (nav de 396 px y tarjetas de actividad de 340 px).

---

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Quedan enlaces a `/` o `/juegos/...` sin actualizar | Antes de cerrar, buscar `"/"`, `` `/juegos `` y `"/juegos` en `app/` y `components/`. Ninguno debe quedar. |
| Con `.reveal`, el contenido queda invisible si el observer no se ejecuta (JS desactivado o fallo de hidratación) | Aceptado, igual que la plantilla. El efecto se monta en cuanto hidrata la página. |
| Con `<Activity>`, al volver a `/home` el observer se reinicia y podría ocultar secciones ya vistas | El componente solo añade `.in` y nunca la quita. Las secciones ya reveladas se quedan visibles. |
| Clases del nuevo `styles.css` que chocan con las ya portadas | Solo se copian selectores que no existen en `app/globals.css`. Se revisan las otras pantallas tras el paso 4. |
| `redirects()` permanente (308) queda cacheado en el navegador | Aceptado. `/` siempre debe ir a `/home` en esta app. |
| Diferencias de API en Next.js 16.5 | Consultar `redirects.md` y las guías de `PageProps` en `node_modules/next/dist/docs/` antes de escribir código. |

---

## Lo que **no** entra en esta spec

- Página «Acerca de», su formulario de contacto y su enlace en el menú.
- Datos reales o en vivo para la actividad, el top o las estadísticas.
- Leer `av_scores` en el Home.
- Abrir `/acceso` en la pestaña de registro.
- Redirecciones de las URLs viejas `/juegos/...`.
- Soporte de `prefers-reduced-motion`.
- Tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
