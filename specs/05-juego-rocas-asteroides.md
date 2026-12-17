# SPEC 05 — Juego real ROCAS (asteroides) en el reproductor

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-16
> **Objetivo:** Portar a TypeScript el juego de asteroides de `references/started-games/02-asteroids/` y montarlo en `/galeria/rocas/jugar` con el estilo neón de Arcade Vault, el HUD de React y guardado de la puntuación en `av_scores`, dejando el resto de juegos con el reproductor simulado.

---

## Por qué existe esta spec

Hoy ningún juego del vault es jugable: `components/game-player.tsx` simula la puntuación con un `setInterval` y pinta una escena falsa en CSS. En `references/started-games/02-asteroids/` hay un juego de asteroides terminado (canvas 2D de 800×600, un solo `game.js` con globals, sin dependencias), con nave, balas, asteroides que se parten, partículas, 3 vidas, niveles y un power-up de triple disparo.

El catálogo ya tiene la ficha que le corresponde: `ROCAS` (`id: "rocas"`, SHOOTER, amarillo). Esta spec convierte esa ficha en el primer juego real. El código original usa globals y listeners de `window` que nunca se limpian, así que no se puede cargar tal cual en una app con navegación de cliente y `<Activity>`: hay que portarlo a un motor encapsulado.

La referencia es `references/started-games/02-asteroids/game.js`. Las reglas de juego (física, velocidades, puntos, colisiones, power-up, niveles) se copian sin cambios.

---

## Alcance

**Entra:**

- Port de `game.js` a TypeScript en `lib/games/rocas/`, sin globals: un motor que recibe un `<canvas>`, gestiona su propio bucle `requestAnimationFrame` y sus listeners de teclado, y se puede pausar, reanudar y destruir.
- Mismas reglas que el original:
  - Controles: `←` `→` rotar, `↑` propulsar, `Espacio` disparar.
  - Puntos: grande 20, mediano 50, pequeño 100.
  - 3 vidas, invencibilidad de 3 s con parpadeo al reaparecer, 2 s de espera tras morir.
  - Nivel 1 con 4 asteroides grandes, nivel N con `3 + N`. Zona segura de 130 px alrededor del centro al generar.
  - Power-up de triple disparo: 15 % por destrucción, garantizado a la 5.ª, máximo uno por nivel, dura 5 s, desaparece a los 12 s.
  - Espacio toroidal, `dt` limitado a 0,05 s.
- Estilo neón dentro del canvas, con los colores del tema leídos de las variables CSS (`--cyan`, `--magenta`, `--yellow`, `--green`):
  - Nave y vidas: cian. Llama del propulsor: magenta.
  - Asteroides: amarillo. Partículas de explosión: amarillo con desvanecido.
  - Balas: magenta.
  - Power-up «3x»: verde, igual que el indicador de triple disparo.
  - Textos del canvas con la fuente pixel (`--pixel`, Press Start 2P).
  - Fondo negro. Las scanlines y la viñeta los pone el `.crt-screen` existente.
- Nuevo componente cliente `<RocasPlayer>` que reutiliza el marcado y las clases del reproductor actual (`.av-player`, `.player-hud`, `.hud-stat`, `.hud-actions`, `.crt`, `.crt-screen`, `.crt-bottom`), con el canvas dentro de `.crt-screen` en lugar de `.game-arena`.
- HUD en React, alimentado por eventos del motor: «Jugador» (`user.name` o «INVITADO»), «Puntuación», «Vidas» (`♥` por vida) y «Nivel» (dos dígitos). El canvas deja de pintar SCORE, NIVEL y las vidas. Solo conserva, arriba a la izquierda, el indicador «3x · N.Ns» mientras dura el triple disparo.
- Pantalla de inicio en el canvas: título «ROCAS», resumen de controles y «PULSA ESPACIO PARA EMPEZAR» parpadeando. La partida empieza al pulsar `Espacio` o al hacer clic en el canvas. Los asteroides ya se ven moviéndose detrás, sin nave.
- Pausa:
  - Botón «PAUSA»/«REANUDAR» del HUD, y teclas `P` y `Escape` para alternar.
  - Pausa automática al ocultarse la pestaña (`visibilitychange`), al perder el foco la ventana (`blur`) y al ocultarse la ruta con `<Activity>`.
  - La pausa automática nunca reanuda sola: al volver se ve el overlay y hay que reanudar a mano.
  - Overlay «EN PAUSA» / «PULSA REANUDAR PARA CONTINUAR» en React, el mismo `.crt-content` que usa el reproductor actual, con el texto ampliado a «PULSA P O REANUDAR PARA CONTINUAR».
  - Pausar solo es posible con la partida en curso (no en la pantalla de inicio ni en GAME OVER).
- Fin de partida en el canvas, como el original: al perder la última vida se dibuja «GAME OVER», «PUNTAJE: N», «▸ PUNTUACIÓN GUARDADA» (solo si se guardó) y «ESPACIO PARA REINICIAR». `Espacio` empieza una partida nueva desde cero.
- Botón «FIN» del HUD: fuerza el GAME OVER de la partida en curso, con el mismo guardado y el mismo overlay. Deshabilitado fuera de una partida en curso.
- Botón «SALIR» del HUD: vuelve a `/galeria/rocas`, igual que hoy. Si había una partida en curso, no se guarda.
- Guardado automático en `localStorage` (`av_scores`, mismo formato de hoy: `{ game, score, name, at }`) al llegar al GAME OVER, una sola vez por partida, con `game: "rocas"` y el nombre del usuario de `av_user` o «INVITADO». Las partidas con 0 puntos no se guardan.
- `saveScore` se extrae de `components/game-player.tsx` a `lib/scores.ts` y lo usan ambos reproductores. El reproductor simulado no cambia de comportamiento.
- La página `/galeria/[id]/jugar` monta `<RocasPlayer>` si `id === "rocas"` y `<GamePlayer>` (simulado, sin cambios) para el resto.
- Canvas con 800×600 unidades lógicas que escala para ocupar todo el `.crt-screen` (que ya es 4:3). El búfer del canvas se multiplica por `devicePixelRatio` para que se vea nítido.
- Aviso en pantallas táctiles sin teclado (`(hover: none) and (pointer: coarse)`): un mensaje «REQUIERE TECLADO» sobre el CRT. El juego no se bloquea; solo se avisa.
- Mientras el reproductor de ROCAS está visible, `Espacio` y las flechas no hacen scroll de la página (`preventDefault` solo para esas teclas y solo con el motor activo).
- Pie del CRT: «ROCAS · CRT-83 · 60 HZ», igual que hoy.

**Fuera de alcance (para specs futuras):**

- Controles táctiles.
- Sonido y música.
- Guardar puntuaciones en Supabase o mostrar las de `av_scores` en el Salón de la Fama o en el Detalle.
- Pedir iniciales al terminar o mostrar la mejor marca personal y «NUEVO RÉCORD».
- Generalizar el reproductor para otros motores (Tetris, Arkanoid de `references/started-games/`).
- OVNIs, hiperespacio u otras mecánicas que el original no tiene.
- Cambiar el copy de la ficha ROCAS en `mock.ts` (su texto largo menciona OVNIs que el juego no tiene), su portada o sus estadísticas `best` y `plays`.
- Remapeo de teclas o soporte de mando.
- Tests automatizados.

---

## Modelo de datos

No hay datos persistentes nuevos. `av_scores` mantiene su formato:

```ts
// lib/scores.ts
export const SCORES_KEY = "av_scores";
export type StoredScore = {
  game: string;
  score: number;
  name: string;
  at: number;
};
// Mismo código que hoy en game-player.tsx, pero devuelve true si escribió y false si localStorage falló.
// El reproductor simulado ignora el valor devuelto.
export function saveScore(entry: Omit<StoredScore, "at">): boolean;
```

Interfaz del motor (TypeScript, en memoria):

```ts
// lib/games/rocas/engine.ts
export type RocasPhase = "ready" | "playing" | "dead" | "paused" | "gameover";
// ready    → pantalla de inicio
// playing  → partida en curso
// dead     → nave destruida, esperando reaparecer (2 s)
// paused   → pausa (desde playing o dead; recuerda a cuál volver)
// gameover → overlay GAME OVER

export interface RocasHud {
  score: number;
  lives: number; // 0..3
  level: number; // 1..
}

export interface RocasCallbacks {
  onHud: (hud: RocasHud) => void; // cada vez que cambia score, lives o level
  onPhase: (phase: RocasPhase) => void; // cada cambio de fase
  onGameOver: (finalScore: number) => boolean; // el componente guarda y devuelve si se guardó, para pintar «▸ PUNTUACIÓN GUARDADA»
}

export interface RocasTheme {
  cyan: string;
  magenta: string;
  yellow: string;
  green: string;
  ink: string; // textos secundarios del canvas
  fontPixel: string; // font-family resuelta de --pixel
}

export class RocasGame {
  constructor(
    canvas: HTMLCanvasElement,
    theme: RocasTheme,
    callbacks: RocasCallbacks,
  );
  start(): void; // engancha listeners y arranca el rAF en fase "ready"
  pause(): void; // no-op si no está en playing/dead
  resume(): void; // vuelve a la fase anterior a la pausa
  togglePause(): void;
  endGame(): void; // fuerza gameover (botón FIN)
  stop(): void; // quita listeners y para el rAF sin perder el estado (cleanup de efecto / <Activity>)
}
```

Entidades internas (`Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`) y constantes (`RADII`, `SPEEDS`, `POINTS`, `POWERUP_*`, `TRIPLE_SPREAD`, `W = 800`, `H = 600`) se portan con los mismos nombres y valores. El dibujo deja de usar un `ctx` global: cada `draw` recibe `ctx` y `theme`. Las teclas se guardan por instancia (`keys`, `justPressed`), no a nivel de módulo.

---

## Arquitectura

| Archivo                             | Cambio | Qué hace                                                                                                                                         |
| ----------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/games/rocas/constants.ts`      | nuevo  | `W`, `H`, `RADII`, `SPEEDS`, `POINTS`, constantes del power-up y de la nave, con los valores de `game.js`                                        |
| `lib/games/rocas/entities.ts`       | nuevo  | Clases `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle` y utilidades `wrap`, `dist`, `rand`, `randInt`. Dibujan con `ctx` y `theme` recibidos |
| `lib/games/rocas/engine.ts`         | nuevo  | `RocasGame`: estado, fases, bucle, entrada de teclado, colisiones, niveles, pantalla de inicio y overlay GAME OVER                               |
| `lib/scores.ts`                     | nuevo  | `SCORES_KEY`, `StoredScore` y `saveScore`, extraídos de `game-player.tsx`                                                                        |
| `components/games/rocas-player.tsx` | nuevo  | Client Component: HUD, botones, canvas, overlay de pausa y aviso táctil. Crea el motor y lo conecta con React                                    |
| `components/game-player.tsx`        | cambia | Importa `saveScore` de `lib/scores.ts`. Nada más                                                                                                 |
| `app/galeria/[id]/jugar/page.tsx`   | cambia | `id === "rocas"` → `<RocasPlayer game={game} />`; resto → `<GamePlayer game={game} />`                                                           |
| `app/globals.css`                   | cambia | Clases nuevas: canvas que llena `.crt-screen` y aviso «REQUIERE TECLADO» con su media query                                                      |

Notas:

- **Ciclo de vida con `<Activity>`.** La instancia de `RocasGame` vive en un `useRef` y se crea una sola vez. El `useEffect` de montaje llama a `start()` y su cleanup llama a `pause()` y luego a `stop()`. Como `<Activity>` ejecuta el cleanup al ocultar la ruta y vuelve a ejecutar el efecto al mostrarla, la partida queda pausada y se conserva, y al volver se ve el overlay «EN PAUSA». Al desmontar de verdad, la referencia se descarta.
- **Tema.** El componente lee `--cyan`, `--magenta`, `--yellow`, `--green`, `--ink` y `--pixel` con `getComputedStyle(document.documentElement)` y se los pasa al motor. Antes de arrancar espera a `document.fonts.ready` para que el primer texto del canvas ya salga en Press Start 2P.
- **Escalado.** El `<canvas>` ocupa el 100 % del `.crt-screen` por CSS. El motor fija `canvas.width = 800 * dpr` y `canvas.height = 600 * dpr` y aplica `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`, así que toda la lógica sigue en 800×600.
- **Teclado.** Listeners `keydown`/`keyup` en `window`, añadidos en `start()` y quitados en `stop()`. `preventDefault` solo para `Space`, `ArrowUp`, `ArrowDown`, `ArrowLeft` y `ArrowRight`. Se ignoran los eventos con `e.repeat` para `justPressed`, igual que el original. Al pausar se vacían `keys` para que la nave no siga rotando al reanudar.
- **Foco.** El canvas tiene `tabIndex={0}` y recibe el foco al hacer clic, para que los botones del HUD no se queden con el foco y `Espacio` no los active. Los botones del HUD llaman a `blur()` tras pulsarse por el mismo motivo.
- **Guardado.** `onGameOver` del componente llama a `saveScore({ game: "rocas", score, name })` solo si `score > 0` y devuelve `true` si guardó. El motor garantiza que `onGameOver` se llama una sola vez por partida.
- **Pausa y HUD.** El componente refleja la fase en estado de React: `paused` para el overlay y el texto del botón, y `playing` para habilitar «PAUSA» y «FIN».
- **Cache Components.** La página ya lee `params` dentro de `<Suspense>`. La rama nueva no añade datos dinámicos ni cambia el shell.

---

## Plan de implementación

1. Extraer `saveScore` a `lib/scores.ts` y hacer que `components/game-player.tsx` lo importe. Verificación: `npx tsc --noEmit` sin errores y en `/galeria/caida/jugar` «FIN» → «GUARDAR PUNTUACIÓN» sigue añadiendo la entrada a `av_scores`.
2. Portar constantes y entidades a `lib/games/rocas/constants.ts` y `lib/games/rocas/entities.ts`, con dibujo parametrizado por `ctx` y `theme`. Verificación: `npx tsc --noEmit` sin errores.
3. Escribir `lib/games/rocas/engine.ts` con fases, bucle, teclado, colisiones, niveles, pantalla de inicio, overlay GAME OVER e indicador «3x». Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
4. Crear `components/games/rocas-player.tsx` y las clases nuevas de `app/globals.css`, y conectar la rama `rocas` en `app/galeria/[id]/jugar/page.tsx`. Verificación: con `npm run dev`, `/galeria/rocas/jugar` muestra la pantalla de inicio en el CRT, y `/galeria/caida/jugar` sigue con el reproductor simulado.
5. Probar en el navegador la partida completa: arrancar, disparar, partir asteroides, recoger el power-up, perder vidas, pasar de nivel, pausar por botón, por tecla y al cambiar de pestaña, «FIN», GAME OVER, reinicio con `Espacio` y «SALIR». Navegar a otra ruta a mitad de partida y volver: sigue pausada. Comprobar que `av_scores` recibe una entrada por partida con puntos.
6. Ejecutar `npm run lint` y `npm run build` y corregir lo que falle. Incluir `AGENTS.md` en el trabajo si `next dev` lo reescribió.

---

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] Existen `lib/games/rocas/constants.ts`, `lib/games/rocas/entities.ts`, `lib/games/rocas/engine.ts`, `lib/scores.ts` y `components/games/rocas-player.tsx`.
- [ ] `lib/games/rocas/` no usa variables a nivel de módulo con estado mutable ni `document.getElementById`.
- [ ] `/galeria/rocas/jugar` muestra en el CRT la pantalla de inicio con «ROCAS», los controles y «PULSA ESPACIO PARA EMPEZAR».
- [ ] `Espacio` o un clic en el canvas empiezan la partida con 4 asteroides grandes y la nave en el centro.
- [ ] `←` `→` rotan, `↑` propulsa y `Espacio` dispara, con los mismos valores que `game.js`.
- [ ] Destruir un asteroide grande, uno mediano y uno pequeño suma 20, 50 y 100 en el HUD de React.
- [ ] Un asteroide grande se parte en dos medianos y un mediano en dos pequeños.
- [ ] Perder una vida descuenta un `♥` en el HUD y la nave reaparece a los 2 s parpadeando.
- [ ] Al destruir todos los asteroides, el HUD pasa a «Nivel 02» y aparecen 5 asteroides grandes.
- [ ] El power-up «3x» aparece como mucho una vez por nivel. Al recogerlo, la nave dispara tres balas durante 5 s y el canvas muestra el indicador con la cuenta atrás.
- [ ] El canvas no pinta SCORE, NIVEL ni iconos de vidas.
- [ ] Nave, asteroides, balas y power-up usan los colores cian, amarillo, magenta y verde del tema, y los textos del canvas salen en Press Start 2P.
- [ ] El canvas llena el `.crt-screen` en escritorio y en una ventana estrecha, sin deformarse, y se ve nítido en pantallas de alta densidad.
- [ ] «PAUSA», `P` y `Escape` pausan y reanudan. Con la partida en pausa se ve el overlay «EN PAUSA» y nada se mueve.
- [ ] Cambiar de pestaña o de ventana pausa la partida y al volver sigue en pausa.
- [ ] Navegar a otra ruta a mitad de partida y volver con «Atrás» muestra la misma partida en pausa, con la misma puntuación.
- [ ] Al perder la última vida, el canvas muestra «GAME OVER», «PUNTAJE: N», «▸ PUNTUACIÓN GUARDADA» y «ESPACIO PARA REINICIAR».
- [ ] «FIN» durante la partida lleva al mismo GAME OVER. «FIN» y «PAUSA» están deshabilitados en la pantalla de inicio y en GAME OVER.
- [ ] Tras un GAME OVER con puntos, `av_scores` tiene exactamente una entrada nueva con `game: "rocas"`, la puntuación final y el nombre de `av_user` o «INVITADO».
- [ ] Un GAME OVER con 0 puntos no añade nada a `av_scores` ni muestra «▸ PUNTUACIÓN GUARDADA».
- [ ] `Espacio` tras el GAME OVER empieza una partida nueva con puntuación 0, 3 vidas y nivel 01.
- [ ] «SALIR» lleva a `/galeria/rocas` y no guarda la partida en curso.
- [ ] Con el juego en pantalla, `Espacio` y las flechas no hacen scroll de la página.
- [ ] Tras salir de `/galeria/rocas/jugar`, pulsar `Espacio` o las flechas en otra página no tiene ningún efecto del juego (los listeners se quitaron).
- [ ] Con emulación táctil (`hover: none`, `pointer: coarse`) se ve el aviso «REQUIERE TECLADO».
- [ ] El resto de juegos (`/galeria/<id>/jugar` con `id` distinto de `rocas`) siguen con el reproductor simulado y su modal de guardado, sin cambios visibles.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación en `/galeria/rocas/jugar`.

---

## Decisiones

- **Sí:** conectar el juego a la ficha existente `rocas`. Encaja con su descripción y no hay que tocar el catálogo. Decisión del usuario.
- **No:** ficha nueva en el catálogo.
- **Sí:** port a TypeScript en módulos sin globals, con un motor que se arranca, pausa y destruye. Decisión del usuario.
- **No:** copiar `game.js` a `public/` y cargarlo con `<Script>`. Sus listeners y su bucle no se limpian y chocan con la navegación de cliente y `<Activity>`.
- **Sí:** HUD en React (`.player-hud`) alimentado por eventos del motor. Decisión del usuario.
- **No:** HUD dentro del canvas. Duplicaría el del reproductor.
- **Sí:** el indicador «3x» del triple disparo se queda en el canvas. Es efímero y no tiene hueco en el HUD actual.
- **Sí:** estilo neón con los colores del tema y fuente pixel, manteniendo las formas vectoriales. Decisión del usuario.
- **No:** look blanco sobre negro del original.
- **Sí:** GAME OVER dibujado en el canvas con «ESPACIO PARA REINICIAR», como el original. Decisión del usuario.
- **No:** reutilizar el modal «FIN DEL JUEGO» del reproductor simulado en ROCAS.
- **Sí:** guardado automático en `av_scores` con el nombre de `av_user` o «INVITADO», sin pedir iniciales. Decisión del usuario.
- **Sí:** no guardar partidas con 0 puntos. Evita llenar `av_scores` de entradas vacías al entrar y salir.
- **Sí:** «FIN» fuerza el GAME OVER con guardado. Decisión del usuario.
- **Sí:** «SALIR» no guarda. Abandonar no cuenta como partida terminada.
- **Sí:** overlay de GAME OVER con puntaje, «▸ PUNTUACIÓN GUARDADA» y «ESPACIO PARA REINICIAR», sin mejor marca. Decisión del usuario.
- **Sí:** pausa por botón, `P`/`Escape` y automática al ocultar pestaña, perder foco u ocultarse la ruta. Nunca se reanuda sola. Decisión del usuario.
- **Sí:** pantalla de inicio «PULSA ESPACIO PARA EMPEZAR». Evita empezar sin foco de teclado. Decisión del usuario.
- **No:** arranque inmediato como el original.
- **Sí:** canvas de 800×600 lógicos escalado al CRT, que ya es 4:3, con búfer multiplicado por `devicePixelRatio`. Decisión del usuario.
- **Sí:** aviso «REQUIERE TECLADO» en táctil, sin controles táctiles. Decisión del usuario.
- **Sí:** componente propio `<RocasPlayer>` y rama por `id` en la página de jugar. Decisión del usuario.
- **No:** generalizar `GamePlayer` con motores enchufables. Se decidirá cuando llegue el segundo juego real.
- **Sí:** extraer `saveScore` a `lib/scores.ts`. Ambos reproductores escriben el mismo formato y así no se duplica.
- **Sí:** la instancia del motor en `useRef` y `stop()` en el cleanup en lugar de destruirla. Así `<Activity>` conserva la partida.

---

## Riesgos

| Riesgo                                                                                                   | Mitigación                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| El efecto se ejecuta dos veces en desarrollo (Strict Mode) y se crean dos bucles o se duplican listeners | `start()` y `stop()` son idempotentes: `start()` no hace nada si el bucle ya corre, y `stop()` cancela el `rAF` y quita los listeners guardados. |
| `<Activity>` oculta la ruta y el bucle sigue corriendo en segundo plano                                  | El cleanup del efecto llama a `pause()` y `stop()`. Criterio de aceptación de navegar y volver.                                                  |
| La fuente pixel no está cargada al primer frame y el canvas pinta con la fuente por defecto              | Esperar a `document.fonts.ready` antes de `start()`. La `font-family` se resuelve desde `--pixel`, no se escribe a mano.                         |
| `Espacio` activa el botón del HUD que tiene el foco en vez de disparar                                   | Foco en el canvas al hacer clic y `blur()` en los botones tras pulsarlos. `preventDefault` de `Space` con el motor activo.                       |
| Teclas «pegadas» al pausar o al perder foco (la nave sigue girando al reanudar)                          | Vaciar `keys` y `justPressed` al pausar.                                                                                                         |
| El `dt` acumulado tras una pausa larga mete un salto en la física                                        | `lastTime` se reinicia al reanudar y `dt` sigue limitado a 0,05 s, como en el original.                                                          |
| Los textos en Press Start 2P son más anchos que el `monospace` original y no caben en 800 px             | Reducir el tamaño de fuente de los textos del canvas hasta que quepan. Se comprueba en el paso 5.                                                |
| `localStorage` no disponible o lleno                                                                     | `saveScore` ya lo captura y devuelve sin romper. En ese caso el overlay no muestra «▸ PUNTUACIÓN GUARDADA» (`saveScore` debe indicar si guardó). |

---

## Lo que **no** entra en esta spec

- Controles táctiles.
- Sonido y música.
- Puntuaciones en Supabase o en el Salón de la Fama.
- Iniciales, mejor marca personal y «NUEVO RÉCORD».
- Reproductor genérico para otros juegos (Tetris, Arkanoid).
- Mecánicas nuevas (OVNIs, hiperespacio).
- Cambios en la ficha ROCAS del catálogo.
- Remapeo de teclas y mando.
- Tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
