# Plantilla de la spec de un juego

La consulta `/add-game` al escribir la spec. Sale de las specs 05 (ROCAS) y 06 (leaderboard). Las reglas generales de redacción son las de `.claude/skills/spec/template.md`.

- Sustituye `<id>` (slug de la ficha, p. ej. `caida`), `<Nombre>` (PascalCase, p. ej. `Caida`) y `<TÍTULO>`.
- Los puntos marcados como **comunes** van en todas las specs, adaptados al juego.
- No dejes huecos `<…>` ni TODOs en la spec guardada.

---

## Cabecera

```markdown
# SPEC NN — Juego real <TÍTULO> con leaderboard

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** AAAA-MM-DD
> **Objetivo:** Una sola frase: qué juego es, de dónde sale y dónde se juega.
```

## Por qué existe esta spec

- Origen: `references/started-games/<carpeta>/` o diseño nuevo.
- Ficha del catálogo: existente o nueva.
- Con referencia, qué impide cargarla tal cual (globals, listeners sin limpiar, HUD propio).

## Alcance

**Entra**, en este orden:

- **Reglas del juego**, con valores exactos: controles, movimiento, colisiones, puntos, vidas si las hay, niveles, dificultad y final.
- **Diferencias con el original**, solo con referencia. Si no hay, se dice: «Mismas reglas que el original».
- **Estilo neón:** color del tema (`--cyan`, `--magenta`, `--yellow`, `--green`, `--ink`) de cada elemento. Textos del canvas con `--pixel`. Fondo negro.
- **HUD:** qué estadísticas muestra y en qué formato.
- **Ficha:** cuál se usa o los campos completos de la nueva.
- **Requisitos comunes** (sección siguiente).

**Fuera de alcance:** lo aplazado en las preguntas. Suele incluir sonido, controles táctiles, mando, login real, antitrampas y tests automatizados.

### Requisitos comunes

**Motor** (`lib/games/<id>/`)

- TypeScript, sin estado mutable a nivel de módulo ni `document.getElementById`. Recibe el `<canvas>`, el tema y los callbacks.
- Bucle `requestAnimationFrame` propio, con `dt` limitado y `lastTime` reiniciado al reanudar.
- `start()` y `stop()` idempotentes. `stop()` quita todos los listeners y para el bucle sin perder el estado.
- 800×600 unidades lógicas (4:3) con el búfer multiplicado por `devicePixelRatio`. Un tablero con otra proporción se centra dentro sin deformarse.
- Pantalla de inicio con título, controles y «PULSA ESPACIO PARA EMPEZAR». `Espacio` o un clic empiezan.
- `preventDefault` solo para las teclas del juego que hacen scroll.
- `onGameOver` se llama una sola vez por partida.

**Pausa**

- Botón del HUD, `P` y `Escape`. Automática al perder el foco, ocultar la pestaña u ocultarse la ruta con `<Activity>`. Nunca se reanuda sola.
- Al pausar se vacían las teclas pulsadas.

**Reproductor**

- Reutiliza el reproductor común si existe. Si no, sigue a `components/games/rocas-player.tsx`.
- Marcado y clases existentes: `.av-player`, `.player-hud`, `.crt`, `.crt-screen`, `.crt-bottom`, `.modal`.
- El motor vive en un `useRef`. El efecto espera a `document.fonts.ready` y llama a `start()`. El cleanup llama a `pause()` y `stop()`.
- «FIN» fuerza el GAME OVER con guardado. «SALIR» vuelve a `/galeria/<id>` sin guardar.
- Aviso «REQUIERE TECLADO» en pantallas táctiles.
- La interfaz nueva se diseña con `/frontend-design`.

**Leaderboard**

- Con puntos > 0, el GAME OVER abre el cuadro del nombre con `av_user` o «INVITADO» ya escrito. Mientras está abierto, el motor ignora el teclado.
- Guarda con `submitScore({ id, gameId: "<id>", name, score })`. El `id` sale de `crypto.randomUUID()` y el reintento lo reutiliza.
- Estados en el canvas: «GUARDANDO…», «▸ PUNTUACIÓN GUARDADA» y «ERROR AL GUARDAR · R PARA REINTENTAR».
- Con 0 puntos no se pide nombre ni se guarda. No se escribe en `av_scores`.
- Un resultado tardío no se pinta en la partida siguiente.
- `router.refresh()` solo tras un guardado correcto.
- El Detalle y el Salón ya leen cualquier juego de la vista `leaderboard`. No necesitan cambios.

## Modelo de datos

- Tipos públicos del motor: `<Nombre>Phase`, `<Nombre>Hud`, `<Nombre>Callbacks` y `<Nombre>Game`, o los comunes si existen.
- Estructuras propias del juego: tablero, piezas, entidades y niveles.
- Tabla de constantes con nombre y valor exacto.
- Supabase:
  - Ficha existente: «No cambia el esquema. `games` ya tiene `<id>`».
  - Ficha nueva: migración con `apply_migration` que inserta `id` y `title` en `public.games`. Sin esa fila, la FK rechaza las puntuaciones. No cambian los tipos generados, porque el esquema es el mismo.

## Arquitectura

Tabla de archivos con «nuevo» o «cambia». Base habitual:

```markdown
| Archivo                            | Cambio | Qué hace                                             |
| ---------------------------------- | ------ | ---------------------------------------------------- |
| `lib/games/<id>/constants.ts`      | nuevo  | Constantes de las reglas                             |
| `lib/games/<id>/entities.ts`       | nuevo  | Entidades y su dibujo con `ctx` y `theme`            |
| `lib/games/<id>/engine.ts`         | nuevo  | Fases, bucle, entrada, reglas y pantallas del canvas |
| `components/games/<id>-player.tsx` | nuevo  | HUD, canvas, cuadro del nombre y guardado            |
| `app/galeria/[id]/jugar/page.tsx`  | cambia | Monta el reproductor del juego                       |
| `app/globals.css`                  | cambia | Solo si hacen falta clases nuevas                    |
```

Añade según el caso: `app/data/mock.ts`, la portada en `app/globals.css`, la migración, los recursos en `public/` o el reproductor común con los cambios en ROCAS.

## Plan de implementación

Pasos numerados, cada uno funcional y con su «Verificación». Orden recomendado:

1. Reproductor común extraído de ROCAS, si se decidió. Verificación: ROCAS se juega y guarda igual que antes.
2. Ficha nueva y fila en `games`, si hace falta.
3. Constantes y entidades.
4. Motor.
5. Reproductor y conexión con la página de jugar.
6. Guardado y ranking.
7. Partida completa en el navegador. Borrar después las puntuaciones de prueba, solo las creadas en la prueba.
8. `npm run lint`, `npx tsc --noEmit` y `npm run build`. Incluir `AGENTS.md` si `next dev` lo reescribió.

## Criterios de aceptación

Primero los propios del juego: un criterio por cada regla, con su valor. Después los comunes:

```markdown
- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] `lib/games/<id>/` no usa estado mutable a nivel de módulo ni `document.getElementById`.
- [ ] `/galeria/<id>/jugar` muestra la pantalla de inicio con «<TÍTULO>» y los controles.
- [ ] `Espacio` o un clic en el canvas empiezan la partida.
- [ ] El HUD de React muestra los valores correctos y el canvas no los duplica.
- [ ] El canvas llena el CRT sin deformarse y se ve nítido en pantallas de alta densidad.
- [ ] «PAUSA», `P` y `Escape` pausan y reanudan. En pausa nada se mueve.
- [ ] Cambiar de pestaña o de ventana pausa la partida y al volver sigue en pausa.
- [ ] Navegar a otra ruta y volver con «Atrás» muestra la misma partida en pausa.
- [ ] «FIN» lleva al GAME OVER con guardado. «SALIR» lleva a `/galeria/<id>` sin guardar.
- [ ] Las teclas del juego no hacen scroll y no tienen efecto tras salir de la ruta.
- [ ] Un GAME OVER con puntos abre el cuadro del nombre. Las teclas escritas en él no afectan al juego.
- [ ] Guardar crea exactamente una fila en `scores` con `game_id = '<id>'`, la puntuación final y el nombre confirmado.
- [ ] «NO GUARDAR» y las partidas con 0 puntos no crean filas.
- [ ] Con Supabase bloqueado se ve «ERROR AL GUARDAR · R PARA REINTENTAR». Al desbloquearlo, `R` guarda una sola fila.
- [ ] Reiniciar durante «GUARDANDO…» no muestra el resultado anterior en la partida nueva.
- [ ] Tras guardar y pulsar «SALIR», `/galeria/<id>` muestra la marca sin recargar la página.
- [ ] `/salon` muestra la marca en la pestaña de <TÍTULO>.
- [ ] Una partida no añade nada a `av_scores`.
- [ ] En pantallas táctiles se ve «REQUIERE TECLADO».
- [ ] ROCAS y los juegos simulados siguen funcionando igual.
- [ ] La consola no muestra errores ni avisos de hidratación.
```

## Decisiones

Lista de **Sí** y **No** con su motivo. Marca con «Decisión del usuario» lo que eligió en las preguntas. Registra siempre: origen, ficha, diferencias con el original, reproductor común o propio, y requisitos comunes que no aplican.

## Riesgos

Tabla de riesgo y mitigación, solo con los reales del juego. Revisa: doble arranque en Strict Mode, fuente sin cargar, teclas pegadas, salto de `dt` tras la pausa, colisiones a alta velocidad y recursos que tardan en cargar.

## Lo que **no** entra en esta spec

Repite lo que quedó fuera. Cierra con: «Cada uno de estos puntos, si llega, irá en su propia spec».
