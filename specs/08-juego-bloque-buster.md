# SPEC 08 — Juego real BLOQUE BUSTER con leaderboard

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-22
> **Objetivo:** Portar a TypeScript el Arkanoid de `references/started-games/04-arkanoid/` y montarlo en `/galeria/bloque-buster/jugar` con sonido y ranking en Supabase, sobre el reproductor común.

---

## Por qué existe esta spec

La ficha `BLOQUE BUSTER` (`id: "bloque-buster"`, ARCADE, cian) ya describe un juego de pala, pelota y bloques, pero abre el reproductor simulado. En `references/started-games/04-arkanoid/` hay un Arkanoid terminado, con 5 niveles y sin dependencias.

No se puede cargar tal cual: usa globals, `document.getElementById`, listeners que nunca se limpian, HUD y pausa propios en el canvas y un selector de nivel que permitiría falsear el ranking.

Además, dos reglas del original no sirven para competir:

- Los 5 niveles suman 208 bloques a 10 puntos. El máximo es 2.080, y todo el que complete el juego empataría.
- La pelota rebota en la pala siempre con el mismo ángulo. El jugador no puede apuntar, y algunas trayectorias pueden repetirse sin llegar a los últimos bloques.

Es también el primer juego con sonido, así que el reproductor común gana un control de silencio.

---

## Alcance

**Entra:**

- **Motor** en `lib/games/bloque-buster/`, con estas reglas:
  - Campo de 800×600. Rebotan las paredes izquierda, derecha y superior. La inferior está abierta.
  - Pala de 81×14 en `y = 560`, limitada a los bordes. Empieza centrada.
  - Pelota de 16×16. Las colisiones usan su caja, como el original.
  - Velocidad base de la pelota: `hypot(200, 300)` ≈ 360,6 px/s, multiplicada por el factor del nivel.
  - **Rebote en la pala:** ocurre si la pelota baja, se solapa en horizontal con la pala y su borde inferior está entre `y = 560` e `y = 582`. Sale con un ángulo de `impacto × 60°` respecto a la vertical. `impacto` es la distancia entre los centros de pelota y pala dividida entre media pala, limitada a −1…1. La velocidad total no cambia.
  - **Bloques:** rejilla de 10 columnas × 6 filas con origen en (80, 80). Cada bloque mide 64×24 y se rompe de un golpe.
  - Al romper un bloque se invierte la velocidad vertical, también en los golpes laterales, como en el original. Se rompe como máximo un bloque por subpaso.
  - **Puntos:** `10 × nivel` por bloque. No hay otros puntos.
  - **Vidas:** 3. Se pierde una cuando la pelota pasa de `y = 600`. Los bloques rotos siguen rotos y la pala no se mueve. No se ganan vidas.
  - **Saque:** la pelota queda pegada al centro de la pala al empezar, al cambiar de nivel y al perder una vida. Al sacar, sale hacia arriba a la derecha en la dirección (200, −300), a unos 34° de la vertical.
  - **Niveles:** al romper todos los bloques se carga el siguiente. Hay 5 patrones, y el nivel `n` usa el patrón `(n − 1) % 5`. No hay último nivel.
  - La partida termina al perder la última vida. No hay victoria.
- **Niveles y velocidad:**

| Nivel         | Patrón                                   | Bloques | Velocidad                 |
| ------------- | ---------------------------------------- | ------- | ------------------------- |
| 1             | Parrilla completa                        | 60      | ×1                        |
| 2             | Pirámide                                 | 40      | ×1,1                      |
| 3             | Ajedrez                                  | 30      | ×1,21                     |
| 4             | Filas con huecos                         | 39      | ×1,33                     |
| 5             | Marco y cruz                             | 39      | ×1,46                     |
| 6 en adelante | Se repiten del 1 al 5, en el mismo orden | Igual   | `min(2, 1,1^(nivel − 1))` |

Resultado: ×1,61 en el nivel 6, ×1,77 en el 7, ×1,95 en el 8 y ×2 (≈ 721 px/s) desde el 9.

- **Controles:**
  - `←` `→` mueven la pala a 400 px/s mientras se mantienen.
  - El ratón centra la pala en su posición horizontal, solo mientras se mueve sobre el canvas.
  - `Espacio` o un clic en el canvas sacan la pelota.
  - `P` o `Escape` pausan. `M` activa o silencia el sonido.
- **Diferencias con el original:**
  - Rebote según el punto de impacto, en lugar de ángulo fijo.
  - Puntos por nivel, en lugar de 10 fijos.
  - Los niveles se repiten, en lugar de terminar en «¡Completaste el juego!».
  - Pelota pegada hasta sacar, en lugar de salir sola.
  - Sin selector de nivel en la pausa.
  - Dibujo vectorial neón, en lugar del spritesheet.
  - `dt` limitado a 0,05 s y movimiento en subpasos de 8 px como máximo.
  - Pantalla de inicio y control de silencio.
  - La puntuación se detiene en 9.999.999, el máximo que acepta `scores`.
- **Sonido:**
  - `ball-bounce.mp3` al rebotar en una pared o en la pala. `break-sound.mp3` al romper un bloque.
  - Botón «SONIDO: SÍ» / «SONIDO: NO» en el HUD, solo en los juegos con sonido. La tecla `M` hace lo mismo.
  - La elección se guarda en `localStorage` con la clave `av_muted` (`"1"` o `"0"`). Por defecto hay sonido.
  - Si un sonido no carga o el navegador lo bloquea, el juego sigue sin él y sin errores en consola.
- **Estilo neón:** fondo negro, textos con `--pixel` y formas con halo de su color. Pala `--cyan` y pelota `--ink`. Bloques, con el nombre de color de `levels.js`:

| Color en `levels.js` | Color neón           |
| -------------------- | -------------------- |
| `red`                | `--magenta`          |
| `yellow`             | `--yellow`           |
| `cyan`               | `--cyan`             |
| `green`              | `--green`            |
| `magenta`            | morado `#b14dff`     |
| `hotpink`            | naranja `#ff8a00`    |
| `gray`               | gris claro `#c8cce8` |

- **Explosión:** al romperse, el bloque se divide en 8 fragmentos (4×2) de su color, que se separan hasta 12 px y se desvanecen en 150 ms. No afecta al juego.
- **HUD de React:** «Jugador», «Puntuación», «Vidas» (`♥` por vida) y «Nivel» (dos dígitos). El canvas no pinta ninguno de esos valores durante la partida.
- **Pantalla de inicio:** bloques del nivel 1, pala y pelota de fondo. Debajo de los bloques, título «BLOQUE BUSTER» en cian, controles y «PULSA ESPACIO PARA EMPEZAR» parpadeando. `Espacio` o un clic empiezan, y hace falta otra pulsación para sacar.
- **Aviso de saque:** con la pelota pegada, el canvas muestra «ESPACIO PARA SACAR» parpadeando.
- **GAME OVER:** el campo queda visible bajo un velo negro con opacidad 0,75. Encima, los textos comunes de `drawGameOver`. `Espacio` reinicia.
- **Pausa:** botón del HUD, `P` y `Escape`. Automática al perder el foco, ocultar la pestaña u ocultarse la ruta con `<Activity>`. Nunca se reanuda sola. Al pausar se vacían las teclas pulsadas.
- **«FIN»** fuerza el GAME OVER con guardado. **«SALIR»** vuelve a `/galeria/bloque-buster` sin guardar.
- **Leaderboard**, con el reproductor común sin cambios en el guardado:
  - Con puntos > 0, un cuadro pide el nombre, con `av_user` o «INVITADO» ya escrito. Mientras está abierto, el motor ignora el teclado, incluida la `M`.
  - Guarda en Supabase con `submitScore` y `gameId: "bloque-buster"`. No escribe en `av_scores`.
  - Estados «GUARDANDO…», «▸ PUNTUACIÓN GUARDADA» y «ERROR AL GUARDAR · R PARA REINTENTAR». `R` reintenta con el mismo `id`.
  - Con 0 puntos no se pide el nombre ni se guarda.
  - `router.refresh()` tras un guardado correcto.
- **Aviso «REQUIERE TECLADO»** en pantallas táctiles.
- `preventDefault` de `Espacio` y las flechas solo con el motor activo y el cuadro del nombre cerrado.
- La interfaz se diseña con `/frontend-design`, reutilizando las clases existentes.

**Fuera de alcance (para specs futuras):**

- Sonido en ROCAS y CAÍDA, música, control de volumen y efectos nuevos.
- Controles táctiles, mando y remapeo de teclas.
- Power-ups, bloques de varios golpes o indestructibles, varias pelotas, enemigos y vidas extra.
- Niveles nuevos y selector de nivel.
- Cambiar los textos, la portada, `best` o `plays` de la ficha.
- Portar otros juegos.
- Login real, antitrampas y tests automatizados.

---

## Modelo de datos

No cambia el esquema de Supabase. `games` ya tiene `bloque-buster`. No hay migración ni tipos que regenerar.

### Tipos comunes

Se añaden dos miembros opcionales. ROCAS y CAÍDA no los implementan.

```ts
// lib/games/types.ts
export interface GameCallbacks<Hud> {
  // … lo que ya existe …
  onToggleMute?: () => void; // tecla M, solo juegos con sonido
}
export interface GameEngine {
  // … lo que ya existe …
  setMuted?(muted: boolean): void; // solo juegos con sonido
}
```

```ts
// components/games/engine-player.tsx: prop nueva
hasSound?: boolean; // muestra el botón de sonido; por defecto false
```

```ts
// lib/games/sound.ts
export const MUTED_KEY = "av_muted";
export function readMuted(): boolean; // false si no hay valor o falla localStorage
export function writeMuted(muted: boolean): void; // no lanza nunca
export class SoundPool {
  constructor(src: string, size?: number); // 4 elementos <audio> por defecto
  play(): void; // usa el siguiente elemento desde el principio; ignora los rechazos
}
```

### BLOQUE BUSTER

```ts
// lib/games/bloque-buster/engine.ts
export interface BloqueBusterHud {
  score: number; // 0..9999999
  lives: number; // 0..3
  level: number; // 1..
}
// export class BloqueBusterGame implements GameEngine

// lib/games/bloque-buster/levels.ts
export type BlockColor =
  "red" | "yellow" | "cyan" | "green" | "magenta" | "hotpink" | "gray";
export interface BlockDef {
  col: number; // 0..9
  row: number; // 0..5
  color: BlockColor;
}
export const PATTERNS: readonly (readonly BlockDef[])[]; // 5 patrones
export function patternFor(level: number): readonly BlockDef[];
export function speedFor(level: number): number;
```

Entidades internas en `entities.ts`: `Paddle`, `Ball` (con `stuck: boolean`), `Block` y `Explosion`. Los patrones se copian de `levels.js` con las mismas columnas, filas y colores.

| Constante                   | Valor                         |
| --------------------------- | ----------------------------- |
| `PADDLE_W`, `PADDLE_H`      | 81, 14                        |
| `PADDLE_Y`                  | 560                           |
| `PADDLE_SPEED`              | 400 px/s                      |
| `PADDLE_CATCH`              | 8 px bajo la pala             |
| `BALL_SIZE`                 | 16                            |
| `SERVE_VX`, `SERVE_VY`      | 200, −300                     |
| `MAX_BOUNCE_ANGLE`          | 60°                           |
| `BLOCK_COLS`, `BLOCK_ROWS`  | 10, 6                         |
| `BLOCK_W`, `BLOCK_H`        | 64, 24                        |
| `BLOCKS_X`, `BLOCKS_Y`      | 80, 80                        |
| `POINTS_PER_BLOCK`          | 10, multiplicado por el nivel |
| `START_LIVES`               | 3                             |
| `LEVEL_SPEEDS`              | `[1, 1.1, 1.21, 1.33, 1.46]`  |
| `SPEED_GROWTH`, `MAX_SPEED` | 1,1 y 2                       |
| `EXPLOSION_MS`              | 150                           |
| `MAX_STEP`                  | 8 px por subpaso              |
| `MAX_DT`                    | 0,05 s                        |
| `MAX_SCORE`                 | 9999999                       |

---

## Arquitectura

| Archivo                                     | Cambio | Qué hace                                                              |
| ------------------------------------------- | ------ | --------------------------------------------------------------------- |
| `public/sounds/bloque-buster/rebote.mp3`    | nuevo  | Copia de `ball-bounce.mp3`                                            |
| `public/sounds/bloque-buster/rotura.mp3`    | nuevo  | Copia de `break-sound.mp3`                                            |
| `proxy.ts`                                  | cambia | Añade `mp3` a las extensiones excluidas del `matcher`                 |
| `lib/games/types.ts`                        | cambia | `onToggleMute` y `setMuted`, opcionales                               |
| `lib/games/sound.ts`                        | nuevo  | `SoundPool` y lectura y escritura de `av_muted`                       |
| `components/games/engine-player.tsx`        | cambia | Prop `hasSound`, estado de silencio y botón «SONIDO»                  |
| `lib/games/bloque-buster/constants.ts`      | nuevo  | Constantes de las reglas y colores de los bloques                     |
| `lib/games/bloque-buster/levels.ts`         | nuevo  | Los 5 patrones, `patternFor` y `speedFor`                             |
| `lib/games/bloque-buster/entities.ts`       | nuevo  | Pala, pelota, bloques y explosiones, con su dibujo                    |
| `lib/games/bloque-buster/engine.ts`         | nuevo  | `BloqueBusterGame`: fases, bucle, entrada, reglas, sonido y pantallas |
| `components/games/bloque-buster-player.tsx` | nuevo  | Configuración de `<EnginePlayer>`: Vidas, Nivel, textos y `hasSound`  |
| `app/galeria/[id]/jugar/page.tsx`           | cambia | `bloque-buster` monta `<BloqueBusterPlayer>`. El resto, igual que hoy |
| `CLAUDE.md`                                 | cambia | Lista de juegos reales y una línea sobre el sonido                    |

Notas:

- **Ciclo de vida.** El del reproductor común: motor en un `useRef`, creado tras `document.fonts.ready`. El efecto llama a `start()` y el cleanup a `pause()` y `stop()`, ambos idempotentes. `createEngine` se define fuera del componente.
- **Fases.** Usa `ready`, `playing`, `paused` y `gameover`. No usa `dead`: la pelota pegada es un estado de la pelota dentro de `playing`, así que «PAUSA» y «FIN» siguen activos.
- **Entrada.** Las flechas se leen por frame. `Espacio`, `P`, `Escape`, `M` y `R` actúan en el `keydown` e ignoran `e.repeat`. La pulsación que empieza la partida no saca.
- **Ratón.** El canvas escucha `pointermove` y solo acepta `pointerType === "mouse"`. La posición se convierte a unidades lógicas con `getBoundingClientRect()`. Solo mueve la pala en `playing`. Los listeners del canvas se quitan en `stop()`.
- **Subpasos.** En cada frame, el movimiento se divide en `ceil(velocidad × dt / 8)` partes iguales. En cada una se mueve la pelota y se comprueban paredes, pala, bloques y pérdida, en ese orden. Si se completa el nivel o se pierde la pelota, se descartan los subpasos restantes.
- **Fin de nivel.** Como en el original, al cargar un nivel se borran las explosiones en curso.
- **Silencio.** El estado vive en el reproductor. El primer render usa «con sonido» y el valor de `av_muted` se lee tras montar, para no romper la hidratación. El reproductor llama a `setMuted` al crear el motor y en cada cambio. `M` llega por `onToggleMute`.
- **Carga del sonido.** Los `<audio>` se crean en el constructor del motor, que solo se ejecuta en el navegador. El juego no espera a que carguen.
- **Proxy.** Hoy el `matcher` excluye imágenes, pero no audio. Sin el cambio, cada petición de un mp3 refrescaría la sesión de Supabase.
- **Escalado.** 800×600 unidades lógicas con el búfer multiplicado por `devicePixelRatio`, como los demás juegos.
- **Detalle y Salón.** Ya leen cualquier juego de la vista `leaderboard`. No cambian.
- **Next.js.** Leer las guías correspondientes en `node_modules/next/dist/docs/` antes de tocar `proxy.ts` y la página de jugar, que conserva su `<Suspense>`.

---

## Plan de implementación

1. Copiar los dos mp3 a `public/sounds/bloque-buster/` y excluir `mp3` en `proxy.ts`. Verificación: con `npm run dev`, `/sounds/bloque-buster/rebote.mp3` responde 200 con tipo de audio.
2. Crear `lib/games/sound.ts`, ampliar `lib/games/types.ts` y añadir `hasSound` a `engine-player.tsx`. Verificación: `npx tsc --noEmit` sin errores, y ROCAS y CAÍDA se juegan igual y sin botón de sonido.
3. Crear `constants.ts`, `levels.ts` y `entities.ts` en `lib/games/bloque-buster/`. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores, y los patrones tienen 60, 40, 30, 39 y 39 bloques.
4. Crear `lib/games/bloque-buster/engine.ts`. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
5. Crear `components/games/bloque-buster-player.tsx` y conectarlo en `app/galeria/[id]/jugar/page.tsx`. Verificación: `/galeria/bloque-buster/jugar` permite jugar una partida completa, y `/galeria/serpentina/jugar` sigue simulado.
6. Probar en el navegador el sonido, el silencio, el guardado y el ranking: nombre, «NO GUARDAR», fallo de red con `R`, Detalle y Salón. Al terminar, borrar de `scores` solo las filas creadas en la prueba, por su `id`.
7. Actualizar `CLAUDE.md`. Ejecutar `npm run lint`, `npx tsc --noEmit` y `npm run build`, y corregir lo que falle. Incluir `AGENTS.md` si `next dev` lo reescribió.

---

## Criterios de aceptación

**Reglas de BLOQUE BUSTER**

- [ ] `←` y `→` mueven la pala a 400 px/s, y nunca sale del campo.
- [ ] Mover el ratón sobre el canvas centra la pala en el cursor, también con el CRT a otro tamaño.
- [ ] Al empezar, al cambiar de nivel y al perder una vida, la pelota sigue a la pala hasta pulsar `Espacio` o hacer clic.
- [ ] La pelota sale siempre hacia arriba a la derecha, en la dirección (200, −300).
- [ ] Un golpe en el centro de la pala devuelve la pelota en vertical. Uno en el extremo la envía a 60° hacia ese lado.
- [ ] La velocidad total de la pelota no cambia dentro de un nivel.
- [ ] La pelota rebota en las paredes izquierda, derecha y superior.
- [ ] Los niveles 1 a 5 tienen 60, 40, 30, 39 y 39 bloques, con la forma y los colores de `levels.js` según la tabla.
- [ ] Cada bloque se rompe de un golpe y suma 10 puntos en el nivel 1, 20 en el 2 y 60 en el 6.
- [ ] Completar el nivel 1 suma 600 puntos en total y pasa a «Nivel 02».
- [ ] Tras el nivel 5, el nivel 6 usa el patrón del 1 a velocidad ×1,61. La velocidad no pasa de ×2.
- [ ] Perder la pelota quita un `♥` y conserva los bloques ya rotos y la posición de la pala.
- [ ] La partida termina al perder la tercera vida.
- [ ] Un bloque roto deja una explosión de fragmentos de su color que dura 150 ms.
- [ ] A velocidad ×2 y con frames de 50 ms, la pelota no atraviesa la pala ni los bloques.
- [ ] La puntuación nunca pasa de 9.999.999.

**Sonido**

- [ ] Suena el rebote en paredes y pala, y la rotura en cada bloque.
- [ ] El botón «SONIDO» y la tecla `M` alternan el sonido y el botón muestra el estado actual.
- [ ] El silencio se conserva al recargar la página.
- [ ] Escribir una «M» en el cuadro del nombre no cambia el sonido.
- [ ] Con los mp3 bloqueados, el juego funciona igual y no hay excepciones ni promesas rechazadas sin capturar.
- [ ] ROCAS y CAÍDA no muestran el botón «SONIDO».

**Plataforma**

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] `lib/games/bloque-buster/` no usa estado mutable a nivel de módulo ni `document.getElementById`.
- [ ] `/galeria/bloque-buster/jugar` muestra la pantalla de inicio con «BLOQUE BUSTER» y los controles, sin tapar los bloques.
- [ ] `Espacio` o un clic en el canvas empiezan la partida, y esa pulsación no saca la pelota.
- [ ] El HUD muestra Jugador, Puntuación, Vidas y Nivel con valores correctos. El canvas no los duplica durante la partida.
- [ ] El canvas llena el CRT sin deformarse y se ve nítido en pantallas de alta densidad.
- [ ] «PAUSA», `P` y `Escape` pausan y reanudan. En pausa nada se mueve, tampoco con el ratón.
- [ ] La pausa no ofrece ningún selector de nivel.
- [ ] Cambiar de pestaña o de ventana pausa la partida y al volver sigue en pausa.
- [ ] Navegar a otra ruta y volver con «Atrás» muestra la misma partida en pausa.
- [ ] «FIN» lleva al GAME OVER con guardado. «SALIR» lleva a `/galeria/bloque-buster` sin guardar.
- [ ] Las teclas del juego no hacen scroll y no tienen efecto tras salir de la ruta.
- [ ] En pantallas táctiles se ve «REQUIERE TECLADO».
- [ ] ROCAS, CAÍDA y los juegos simulados siguen funcionando igual.
- [ ] La consola no muestra errores ni avisos de hidratación.

**Leaderboard**

- [ ] Un GAME OVER con puntos abre el cuadro del nombre. Las teclas escritas en él no afectan al juego.
- [ ] Guardar crea exactamente una fila en `scores` con `game_id = 'bloque-buster'`, la puntuación final y el nombre confirmado.
- [ ] «NO GUARDAR» y las partidas con 0 puntos no crean filas.
- [ ] Con Supabase bloqueado se ve «ERROR AL GUARDAR · R PARA REINTENTAR». Al desbloquearlo, `R` guarda una sola fila.
- [ ] Reiniciar durante «GUARDANDO…» no muestra el resultado anterior en la partida nueva.
- [ ] Tras guardar y pulsar «SALIR», `/galeria/bloque-buster` muestra la marca sin recargar la página.
- [ ] `/salon` muestra la marca en la pestaña de BLOQUE BUSTER.
- [ ] Una partida de BLOQUE BUSTER no añade nada a `av_scores`.

---

## Decisiones

- **Sí:** portar `04-arkanoid` a la ficha BLOQUE BUSTER. Su texto y su portada ya describen este juego y evita una migración. Decisión del usuario.
- **No:** ficha nueva en el catálogo.
- **Sí:** repetir los 5 patrones sin final. Con victoria, el ranking tendría un techo. Decisión del usuario.
- **Sí:** `10 × nivel` por bloque. Llegar lejos pesa más y hay menos empates. Decisión del usuario.
- **Sí:** rebote según el punto de impacto, hasta 60°. Permite apuntar y salir de trayectorias repetidas. Decisión del usuario.
- **Sí:** pelota pegada hasta sacar. Decisión del usuario.
- **Sí:** ángulo de saque del original. Decisión del usuario.
- **Sí:** velocidad ×1,1 por nivel desde el 6, con tope ×2. Decisión del usuario.
- **Sí:** teclado y ratón, como el original. Decisión del usuario. El ratón mueve la pala más rápido que las flechas, y ambos comparten ranking.
- **Sí:** incluir los dos sonidos. Decisión del usuario.
- **Sí:** botón de sonido y tecla `M`, con la elección guardada. Decisión del usuario.
- **Sí:** clave `av_muted` común a la plataforma. Los juegos que ganen sonido respetarán la misma elección.
- **No:** sonido en ROCAS y CAÍDA. Un juego por spec.
- **Sí:** cuatro elementos `<audio>` por sonido en lugar de clonar uno en cada golpe, como hacía el original. Evita crear elementos sin límite.
- **Sí:** dibujo vectorial neón con la paleta de CAÍDA. Decisión del usuario.
- **No:** spritesheet original. Se ve distinto al resto y exige mostrar créditos.
- **Sí:** conservar la inversión vertical en los golpes laterales. Es la regla del original.
- **Sí:** subpasos de 8 px. A ×2 con `dt` de 0,05 s la pelota avanza 36 px, más que los 22 px en los que la pala la detecta.
- **No:** selector de nivel en la pausa. Permitiría puntuar sin jugar los niveles anteriores.
- **Sí:** reutilizar el reproductor común de la SPEC 07. Solo gana el control de sonido.
- **Sí:** se aplican todos los requisitos comunes de la plantilla de juegos. No hay excepciones.

---

## Riesgos

| Riesgo                                                                  | Mitigación                                                                                          |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| La referencia no indica el origen ni la licencia de los dos mp3         | Confirmarlos antes de publicar la plataforma. Cambiarlos solo exige sustituir los archivos          |
| La pelota atraviesa la pala o un bloque a alta velocidad                | Subpasos de 8 px. Tiene criterio de aceptación                                                      |
| El navegador bloquea el audio o el archivo no carga                     | La partida empieza con una pulsación o un clic, y `SoundPool` ignora los rechazos de `play()`       |
| El cambio en el reproductor común rompe ROCAS o CAÍDA                   | Prop y métodos opcionales. El paso 2 comprueba ambos juegos antes de seguir                         |
| Leer `av_muted` en el primer render provoca un desajuste de hidratación | Se lee tras montar, como `av_user`                                                                  |
| La pulsación que empieza la partida también saca la pelota              | Una pulsación hace una sola acción y `e.repeat` se ignora. Tiene criterio de aceptación             |
| Strict Mode ejecuta el efecto dos veces y duplica bucle o listeners     | `start()` y `stop()` idempotentes, como en los demás juegos                                         |
| La pala sigue moviéndose al reanudar o tras cerrar el cuadro del nombre | Las teclas pulsadas se vacían al pausar y en `setSaveStatus`                                        |
| «BLOQUE BUSTER» no cabe o tapa los bloques en la pantalla de inicio     | Título de 44 px como máximo (13 letras ≈ 572 px), por debajo de `y = 224`, donde acaban los bloques |
| El halo de 60 bloques ralentiza el dibujo                               | Pintar cada color una vez en un canvas auxiliar y reutilizarlo, como hace CAÍDA con sus celdas      |

---

## Lo que **no** entra en esta spec

- Sonido en ROCAS y CAÍDA, música, control de volumen y efectos nuevos.
- Controles táctiles, mando y remapeo de teclas.
- Power-ups, bloques especiales, varias pelotas, enemigos y vidas extra.
- Niveles nuevos y selector de nivel.
- Cambios en la ficha BLOQUE BUSTER del catálogo.
- Portar otros juegos.
- Login real, antitrampas y tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
