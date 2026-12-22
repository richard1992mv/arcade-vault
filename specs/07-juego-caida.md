# SPEC 07 — Juego real CAÍDA con leaderboard

> **Estado:** Aprobado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-22
> **Objetivo:** Portar a TypeScript el Tetris de `references/started-games/03-tetris/` y montarlo en `/galeria/caida/jugar` con ranking en Supabase, sobre un reproductor común extraído de ROCAS.

---

## Por qué existe esta spec

ROCAS es el único juego real del vault. La ficha `CAÍDA` (`id: "caida"`, PUZZLE, magenta) ya describe un juego de piezas que caen, pero abre el reproductor simulado. En `references/started-games/03-tetris/` hay un Tetris terminado de unas 330 líneas, sin dependencias.

No se puede cargar tal cual: usa globals, `document.getElementById`, un listener de teclado que nunca se limpia, HUD y overlay propios en HTML y un cambio de tema claro/oscuro.

Es el segundo juego real, así que también toca separar lo que hoy vive dentro de `components/games/rocas-player.tsx` y sirve para cualquier juego: HUD, CRT, pausa, cuadro del nombre y guardado. La SPEC 05 aplazó esa decisión hasta este momento.

---

## Alcance

**Entra:**

- **Reproductor común.** Se extrae de ROCAS a `components/games/engine-player.tsx`, con los tipos en `lib/games/types.ts` y los textos comunes del canvas en `lib/games/canvas-ui.ts`. ROCAS pasa a usarlo sin cambios visibles ni de comportamiento.
- **Motor de CAÍDA** en `lib/games/caida/`, con las reglas de `game.js`:
  - Tablero de 10 columnas × 20 filas.
  - 8 piezas con la misma probabilidad (1/8): I, O, T, S, Z, J, L y la tuerca (N), un cuadro de 3×3 con un hueco central.
  - Una pieza nueva aparece en la fila 0, en la columna `floor(10 / 2) - floor(ancho / 2)` de su matriz.
  - Rotación solo horaria. Si choca, prueba desplazamientos de 0, −1, +1, −2 y +2 columnas, en ese orden. Si ninguno cabe, no rota.
  - Caída automática cada `max(100, 1000 − (nivel − 1) × 90)` ms. Al no poder bajar, la pieza se fija en ese paso, sin margen extra.
  - Bajada suave: 1 fila y 1 punto. Si la pieza ya no puede bajar, se fija.
  - Caída instantánea: 2 puntos por fila recorrida y fijado inmediato.
  - Líneas: 100, 300, 500 u 800 puntos por 1, 2, 3 o 4 líneas, multiplicados por el nivel **anterior** a sumar esas líneas.
  - Nivel: `floor(líneas / 10) + 1`. Empieza en 1 y no tiene tope. La velocidad llega a su máximo en el nivel 11.
  - Las filas completas desaparecen al instante, sin animación.
  - Pieza fantasma en el punto de aterrizaje, con opacidad 0,2.
  - La partida termina cuando la pieza nueva choca al aparecer. No hay vidas ni victoria.
- **Controles:**
  - `←` `→` mover, `↓` bajada suave, `↑` o `X` rotar, `Espacio` caída instantánea, `P` o `Escape` pausa.
  - `←`, `→` y `↓` se repiten al mantenerlas, al ritmo de repetición del sistema operativo.
  - Rotar y caída instantánea actúan una vez por pulsación.
- **Diferencias con el original:**
  - Rotar y `Espacio` no se repiten al mantener la tecla.
  - Celdas de 27 px en lugar de 30.
  - Paleta neón en lugar de tonos pastel.
  - Pantalla de inicio. El original empieza solo.
  - `dt` limitado a 0,05 s, como en ROCAS.
  - La puntuación se detiene en 9.999.999, el máximo que acepta `scores`.
  - Sin cambio de tema ni botón «Reiniciar». Se reinicia con `Espacio`.
- **Disposición en el canvas (800×600):**
  - Tablero de 270×540 centrado, con la esquina superior izquierda en (265, 30), borde y rejilla tenue.
  - A la derecha, el rótulo «SIGUIENTE» y un recuadro de 120×120 en (575, 60) con la pieza siguiente.
- **Estilo neón:** fondo negro, textos con `--pixel` y piezas con halo del mismo color:

| Pieza      | Color                |
| ---------- | -------------------- |
| I          | `--cyan`             |
| O          | `--yellow`           |
| T          | morado `#b14dff`     |
| S          | `--green`            |
| Z          | `--magenta`          |
| J          | azul `#3d7bff`       |
| L          | naranja `#ff8a00`    |
| N (tuerca) | gris claro `#c8cce8` |

- **HUD de React:** «Jugador», «Puntuación», «Líneas» y «Nivel» (dos dígitos). Sin vidas. El canvas no pinta puntuación, líneas ni nivel durante la partida.
- **Pantalla de inicio:** tablero vacío de fondo, título «CAÍDA» en magenta, controles y «PULSA ESPACIO PARA EMPEZAR» parpadeando. `Espacio` o un clic empiezan. Ese `Espacio` no deja caer la primera pieza.
- **GAME OVER:** el tablero fijado queda visible bajo un velo negro con opacidad 0,75. Encima, los mismos textos que ROCAS: «GAME OVER», «PUNTAJE: N», estado de guardado y «ESPACIO PARA REINICIAR».
- **Pausa:** botón del HUD, `P` y `Escape`. Automática al perder el foco, ocultar la pestaña u ocultarse la ruta con `<Activity>`. Nunca se reanuda sola.
- **«FIN»** fuerza el GAME OVER con guardado. **«SALIR»** vuelve a `/galeria/caida` sin guardar.
- **Leaderboard**, igual que ROCAS:
  - Con puntos > 0, un cuadro pide el nombre, con `av_user` o «INVITADO» ya escrito. Mientras está abierto, el motor ignora el teclado.
  - Guarda en Supabase con `submitScore` y `gameId: "caida"`. No escribe en `av_scores`.
  - Estados «GUARDANDO…», «▸ PUNTUACIÓN GUARDADA» y «ERROR AL GUARDAR · R PARA REINTENTAR». `R` reintenta con el mismo `id`.
  - Con 0 puntos no se pide el nombre ni se guarda.
  - `router.refresh()` tras un guardado correcto.
- **Aviso «REQUIERE TECLADO»** en pantallas táctiles.
- `preventDefault` de `Espacio` y las flechas solo con el motor activo y el cuadro del nombre cerrado.
- La interfaz se diseña con `/frontend-design`, reutilizando las clases existentes.

**Fuera de alcance (para specs futuras):**

- Sonido y música.
- Controles táctiles, mando y remapeo de teclas.
- Guardar pieza (hold), rotación antihoraria, reparto por bolsa de 7, margen antes de fijar y animación de líneas.
- Ver más de una pieza siguiente.
- Portar Arkanoid u otros juegos.
- Cambiar los textos, la portada, `best` o `plays` de la ficha CAÍDA.
- Login real, antitrampas y tests automatizados.

---

## Modelo de datos

No cambia el esquema de Supabase. `games` ya tiene `caida` y `scores` y `leaderboard` sirven para cualquier juego. No hay migración ni tipos que regenerar.

### Tipos comunes

```ts
// lib/games/types.ts
export type GamePhase = "ready" | "playing" | "dead" | "paused" | "gameover";
// "dead" solo la usan los juegos con reaparición, como ROCAS

export type SaveStatus = "none" | "prompt" | "saving" | "saved" | "error";

export interface GameTheme {
  cyan: string;
  magenta: string;
  yellow: string;
  green: string;
  ink: string;
  fontPixel: string;
}

export interface GameCallbacks<Hud> {
  onHud: (hud: Hud) => void;
  onPhase: (phase: GamePhase) => void;
  onGameOver: (finalScore: number) => void; // una sola vez por partida
  onRetrySave: () => void;
}

export interface GameEngine {
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  togglePause(): void;
  endGame(): void;
  setSaveStatus(status: SaveStatus): void;
}
```

`RocasGame` y `CaidaGame` implementan `GameEngine`. ROCAS sustituye `RocasPhase`, `RocasTheme`, `RocasCallbacks` y su `SaveStatus` por los comunes.

### Reproductor común

```ts
// components/games/engine-player.tsx
interface EnginePlayerProps<Hud extends { score: number }> {
  game: Game; // game.id es el gameId del guardado y la ruta de «SALIR»
  initialHud: Hud;
  createEngine: (
    canvas: HTMLCanvasElement,
    theme: GameTheme,
    callbacks: GameCallbacks<Hud>,
  ) => GameEngine;
  renderStats: (hud: Hud) => ReactNode; // estadísticas tras Jugador y Puntuación
  canvasLabel: string; // aria-label del canvas
  touchHint: string; // texto bajo «REQUIERE TECLADO»
}
```

### CAÍDA

```ts
// lib/games/caida/engine.ts
export interface CaidaHud {
  score: number; // 0..9999999
  lines: number; // 0..
  level: number; // 1..
}

// lib/games/caida/board.ts
export type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; // 0 vacía, 1–8 pieza
export type Matrix = Cell[][];
export interface Piece {
  type: Exclude<Cell, 0>;
  shape: Matrix;
  x: number; // columna
  y: number; // fila
}
```

| Constante            | Valor                     |
| -------------------- | ------------------------- |
| `COLS`, `ROWS`       | 10, 20                    |
| `BLOCK`              | 27                        |
| `BOARD_X`, `BOARD_Y` | 265, 30                   |
| `LINE_SCORES`        | `[0, 100, 300, 500, 800]` |
| `LINES_PER_LEVEL`    | 10                        |
| `DROP_START_MS`      | 1000                      |
| `DROP_STEP_MS`       | 90                        |
| `DROP_MIN_MS`        | 100                       |
| `KICKS`              | `[0, -1, 1, -2, 2]`       |
| `SOFT_DROP_POINTS`   | 1 por fila                |
| `HARD_DROP_POINTS`   | 2 por fila                |
| `GHOST_ALPHA`        | 0,2                       |
| `MAX_SCORE`          | 9999999                   |
| `MAX_DT`             | 0,05 s                    |

`PIECES` se copia de `game.js` con las mismas matrices, índices y orientación inicial.

---

## Arquitectura

| Archivo                              | Cambio | Qué hace                                                                                                            |
| ------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------- |
| `lib/games/types.ts`                 | nuevo  | Tipos comunes de motor, fases, tema, callbacks y guardado                                                           |
| `lib/games/canvas-ui.ts`             | nuevo  | Texto pixel, parpadeo, estado de guardado y overlay GAME OVER, extraídos de `RocasGame`. Reciben `ctx` y `theme`    |
| `components/games/engine-player.tsx` | nuevo  | HUD, botones, canvas, pausa, aviso táctil, cuadro del nombre, guardado y reintento, extraídos de `rocas-player.tsx` |
| `lib/games/rocas/entities.ts`        | cambia | Usa `GameTheme`                                                                                                     |
| `lib/games/rocas/engine.ts`          | cambia | Implementa `GameEngine` y usa `canvas-ui.ts`. Reglas intactas                                                       |
| `components/games/rocas-player.tsx`  | cambia | Queda como configuración de `<EnginePlayer>`: HUD inicial, motor, Vidas, Nivel y textos                             |
| `lib/games/caida/constants.ts`       | nuevo  | Constantes, matrices de piezas y colores                                                                            |
| `lib/games/caida/board.ts`           | nuevo  | Funciones puras: crear tablero, generar pieza, colisión, rotación, fantasma, fijar y limpiar líneas                 |
| `lib/games/caida/engine.ts`          | nuevo  | `CaidaGame`: fases, bucle, teclado, puntuación y dibujo                                                             |
| `components/games/caida-player.tsx`  | nuevo  | Configuración de `<EnginePlayer>`: Líneas, Nivel y textos                                                           |
| `app/galeria/[id]/jugar/page.tsx`    | cambia | `caida` monta `<CaidaPlayer>`. `rocas` y el resto, igual que hoy                                                    |
| `app/globals.css`                    | cambia | `.rocas-screen`, `.rocas-canvas` y `.rocas-touch-note` pasan a `.game-screen`, `.game-canvas` y `.game-touch-note`  |

Notas:

- **Ciclo de vida.** Se conserva el de ROCAS. El motor vive en un `useRef` y se crea una vez, tras `document.fonts.ready`. El efecto llama a `start()` y el cleanup a `pause()` y `stop()`, ambos idempotentes.
- **Funciones como props.** `createEngine` y `renderStats` no pueden cruzar de servidor a cliente. Por eso cada juego tiene su Client Component, que es el que monta la página. `createEngine` se define fuera del componente para que su identidad sea estable y no relance el efecto.
- **Teclado.** CAÍDA procesa cada acción en el propio `keydown`, no por frame, para no perder repeticiones. `e.repeat` solo se acepta en `ArrowLeft`, `ArrowRight` y `ArrowDown`. En `ready` y `gameover`, `Espacio` con `e.repeat` se ignora, para que una caída instantánea mantenida no reinicie.
- **Tecla mantenida al cambiar de pieza.** Con `↓` pulsada, la bajada sigue con la pieza siguiente, como en el original.
- **Temporizador.** El acumulador de caída vuelve a 0 solo en cada paso automático y al empezar partida, como en el original. La bajada suave y la caída instantánea no lo reinician.
- **Escalado.** 800×600 unidades lógicas con el búfer multiplicado por `devicePixelRatio`, igual que ROCAS.
- **Resultado tardío.** El reproductor común compara el `id` de la partida antes de aplicar el resultado del guardado.
- **Detalle y Salón.** Ya leen cualquier juego de la vista `leaderboard`. No cambian.
- **Next.js.** La página de jugar conserva su `<Suspense>`. Leer la guía correspondiente en `node_modules/next/dist/docs/` antes de tocarla.

---

## Plan de implementación

1. Crear `lib/games/types.ts` y `lib/games/canvas-ui.ts`, y hacer que el motor de ROCAS los use. Verificación: `npx tsc --noEmit` sin errores, y ROCAS muestra igual la pantalla de inicio y el GAME OVER.
2. Extraer `components/games/engine-player.tsx`, reducir `rocas-player.tsx` a su configuración y renombrar las clases CSS. Verificación: una partida de ROCAS con pausa, «FIN», guardado y «SALIR» funciona como antes.
3. Crear `lib/games/caida/constants.ts` y `lib/games/caida/board.ts`. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
4. Crear `lib/games/caida/engine.ts` con fases, bucle, teclado, puntuación y dibujo. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
5. Crear `components/games/caida-player.tsx` y conectarlo en `app/galeria/[id]/jugar/page.tsx`. Verificación: `/galeria/caida/jugar` permite jugar una partida completa, y `/galeria/serpentina/jugar` sigue simulado.
6. Probar en el navegador el guardado y el ranking: nombre, «NO GUARDAR», fallo de red con `R`, Detalle y Salón. Al terminar, borrar de `scores` solo las filas creadas en la prueba, por su `id`.
7. Actualizar en `CLAUDE.md` una línea sobre el reproductor común y los juegos reales. Ejecutar `npm run lint`, `npx tsc --noEmit` y `npm run build`, y corregir lo que falle. Incluir `AGENTS.md` si `next dev` lo reescribió.

---

## Criterios de aceptación

**ROCAS y reproductor común**

- [ ] ROCAS conserva controles, HUD, pantalla de inicio, pausa, GAME OVER, cuadro del nombre y guardado de las specs 05 y 06.
- [ ] `rocas-player.tsx` y `caida-player.tsx` no contienen el cuadro del nombre ni llaman a `submitScore`. Eso está solo en `engine-player.tsx`.
- [ ] No queda ninguna clase `.rocas-screen`, `.rocas-canvas` ni `.rocas-touch-note` en el proyecto.

**Reglas de CAÍDA**

- [ ] El tablero tiene 10 columnas y 20 filas, y se ve entero dentro del CRT.
- [ ] Aparecen las 8 piezas, incluida la tuerca, cada una con su color de la tabla.
- [ ] `←` y `→` mueven, `↑` y `X` rotan en sentido horario, y `↓` baja una fila.
- [ ] Mantener `←`, `→` o `↓` repite la acción. Mantener `↑`, `X` o `Espacio` actúa una sola vez.
- [ ] Una pieza pegada a la pared rota desplazándose como mucho 2 columnas. Si no cabe, no rota.
- [ ] Cada fila de bajada suave suma 1 punto, y cada fila de caída instantánea suma 2.
- [ ] En el nivel 1, completar 1, 2, 3 y 4 líneas suma 100, 300, 500 y 800 puntos. En el nivel 2, el doble.
- [ ] Al llegar a 10 líneas, el HUD pasa a «Nivel 02» y la caída automática pasa de 1000 a 910 ms.
- [ ] Las filas completas desaparecen al instante y las superiores bajan.
- [ ] La pieza fantasma marca dónde cae la pieza actual.
- [ ] El recuadro «SIGUIENTE» muestra la pieza que aparece después.
- [ ] La partida termina cuando una pieza nueva no cabe al aparecer.
- [ ] La puntuación nunca pasa de 9.999.999.

**Plataforma**

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] `lib/games/caida/` no usa estado mutable a nivel de módulo ni `document.getElementById`.
- [ ] `/galeria/caida/jugar` muestra la pantalla de inicio con «CAÍDA» y los controles.
- [ ] `Espacio` o un clic en el canvas empiezan la partida, y la primera pieza empieza arriba.
- [ ] El HUD muestra Jugador, Puntuación, Líneas y Nivel, sin Vidas. El canvas no los duplica durante la partida.
- [ ] El canvas llena el CRT sin deformarse y se ve nítido en pantallas de alta densidad.
- [ ] «PAUSA», `P` y `Escape` pausan y reanudan. En pausa nada se mueve.
- [ ] Cambiar de pestaña o de ventana pausa la partida y al volver sigue en pausa.
- [ ] Navegar a otra ruta y volver con «Atrás» muestra la misma partida en pausa.
- [ ] «FIN» lleva al GAME OVER con guardado. «SALIR» lleva a `/galeria/caida` sin guardar.
- [ ] Las teclas del juego no hacen scroll y no tienen efecto tras salir de la ruta.
- [ ] En pantallas táctiles se ve «REQUIERE TECLADO».
- [ ] Los juegos simulados siguen funcionando igual y guardan en `av_scores`.
- [ ] La consola no muestra errores ni avisos de hidratación.

**Leaderboard**

- [ ] Un GAME OVER con puntos abre el cuadro del nombre. Las teclas escritas en él, incluida la `X`, no afectan al juego.
- [ ] Guardar crea exactamente una fila en `scores` con `game_id = 'caida'`, la puntuación final y el nombre confirmado.
- [ ] «NO GUARDAR» y las partidas con 0 puntos no crean filas.
- [ ] Con Supabase bloqueado se ve «ERROR AL GUARDAR · R PARA REINTENTAR». Al desbloquearlo, `R` guarda una sola fila.
- [ ] Reiniciar durante «GUARDANDO…» no muestra el resultado anterior en la partida nueva.
- [ ] Tras guardar y pulsar «SALIR», `/galeria/caida` muestra la marca sin recargar la página.
- [ ] `/salon` muestra la marca en la pestaña de CAÍDA.
- [ ] Una partida de CAÍDA no añade nada a `av_scores`.

---

## Decisiones

- **Sí:** portar `03-tetris` a la ficha CAÍDA. Su texto ya describe este juego y evita una migración. Decisión del usuario.
- **No:** ficha nueva en el catálogo.
- **Sí:** conservar la tuerca. Está en el código original, aunque su README hable de 7 piezas. Decisión del usuario.
- **Sí:** repetir solo mover y bajar. Evita soltar piezas en cadena al mantener `Espacio`. Decisión del usuario.
- **No:** ritmo de repetición propio. Se usa el del sistema, como el original.
- **Sí:** extraer un reproductor común y pasar ROCAS a él. Con dos juegos reales ya hay duplicación. Decisión del usuario.
- **Sí:** extraer también los textos comunes del canvas. El GAME OVER y el estado de guardado deben verse igual en todos los juegos.
- **No:** clase base para los motores. Bucle y entrada difieren entre los dos juegos, y una interfaz basta.
- **Sí:** tablero centrado con celdas de 27 px. Las esquinas curvas y la viñeta del CRT no tapan filas. Decisión del usuario.
- **Sí:** pieza siguiente en el canvas y estadísticas en el HUD de React. Decisión del usuario.
- **Sí:** 8 tonos neón, 4 del tema y 4 propios de CAÍDA. Con solo 4 colores las piezas se confunden. Decisión del usuario.
- **No:** añadir los 4 tonos nuevos a los tokens globales. Solo los usa este juego.
- **Sí:** líneas eliminadas al instante. Decisión del usuario.
- **Sí:** tope de 9.999.999 puntos. Por encima, el `CHECK` de `scores` rechazaría el guardado.
- **No:** cambio de tema claro/oscuro. La plataforma solo tiene tema oscuro.
- **Sí:** se aplican todos los requisitos comunes de la plantilla de juegos. No hay excepciones.

---

## Riesgos

| Riesgo                                                                         | Mitigación                                                                                                  |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Extraer el reproductor rompe ROCAS                                             | Va en los dos primeros pasos, con una partida completa de ROCAS como verificación antes de empezar CAÍDA    |
| `createEngine` cambia de identidad y el efecto pausa la partida en cada render | Se define a nivel de módulo en cada `*-player.tsx`                                                          |
| Strict Mode ejecuta el efecto dos veces y duplica bucle o listeners            | `start()` y `stop()` idempotentes, como en ROCAS                                                            |
| El `Espacio` que empieza la partida deja caer la primera pieza                 | Ese `keydown` se consume al empezar, y sus repeticiones se ignoran. Tiene criterio de aceptación            |
| La tecla que provoca el GAME OVER escribe en el cuadro del nombre              | El campo ya descarta los espacios iniciales. Se comprueba manteniendo `Espacio` al perder                   |
| Los textos del GAME OVER no se leen sobre piezas de colores                    | Velo negro con opacidad 0,75 entre el tablero y los textos                                                  |
| El halo de hasta 200 celdas ralentiza el dibujo                                | Halo solo en la pieza actual y la siguiente si baja de 60 fps. Las celdas fijadas quedarían con color plano |

---

## Lo que **no** entra en esta spec

- Sonido y música.
- Controles táctiles, mando y remapeo de teclas.
- Hold, rotación antihoraria, bolsa de 7, margen antes de fijar y animación de líneas.
- Más de una pieza siguiente.
- Portar Arkanoid u otros juegos.
- Cambios en la ficha CAÍDA del catálogo.
- Login real, antitrampas y tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
