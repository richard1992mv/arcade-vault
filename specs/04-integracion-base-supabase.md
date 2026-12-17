# SPEC 04 — Integración base con Supabase

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-16
> **Objetivo:** Conectar la app de Next.js con el proyecto de Supabase (clientes de servidor y navegador, refresco de sesión en `proxy.ts`, tipos y un script de comprobación) para que las specs futuras de base de datos, auth, Realtime y Edge Functions partan de una integración lista.

---

## Por qué existe esta spec

Hoy el usuario vive en `localStorage` (`av_user`), las puntuaciones también (`av_scores`) y el catálogo está en `app/data/mock.ts`. El proyecto de Supabase ya existe y está conectado por MCP (`.mcp.json`), pero su esquema `public` está vacío y la app no tiene ningún código de Supabase.

Esta spec solo pone la fontanería. No crea tablas, no añade login y no migra datos. Cada una de esas piezas irá en su propia spec, y todas reutilizarán los clientes y el proxy que se crean aquí.

---

## Alcance

**Entra:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Cliente de navegador en `lib/supabase/client.ts` (`createBrowserClient`).
- Cliente de servidor en `lib/supabase/server.ts` (`createServerClient` con `cookies()` de `next/headers`), para Server Components, Server Actions y Route Handlers.
- Refresco de sesión de Supabase Auth en `proxy.ts` (raíz del repo), con la lógica en `lib/supabase/proxy.ts` (`updateSession`). Solo refresca cookies: no redirige ni protege rutas.
- Tipos del esquema en `lib/supabase/database.types.ts`, generados desde el proyecto. Hoy el esquema está vacío, así que el tipo `Database` no tiene tablas. Ambos clientes se tipan con `Database`.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.local` y documentadas en `.env.example`.
- Script `npm run db:check` (`scripts/db-check.mjs`) que comprueba la conexión con Auth y con la API REST e imprime `OK` o el error.
- Nota breve en `CLAUDE.md` (sección de stack) sobre dónde viven los clientes y cómo se regeneran los tipos.

**Fuera de alcance (para specs futuras):**

- Crear tablas, políticas RLS o cualquier migración. No hay plan de migraciones en esta spec.
- Migrar `av_user`, `av_scores` o el catálogo de `mock.ts` a Supabase.
- Login, registro o cierre de sesión con Supabase Auth en `/acceso`, y proteger rutas.
- Realtime.
- Edge Functions.
- Cliente admin con la clave secreta (`SUPABASE_SECRET_KEY`).
- Supabase CLI en el repo, carpeta `supabase/` y desarrollo local con Docker.
- Ruta de salud (`/api/health`) o cualquier indicador visible de la conexión.
- Tests automatizados.

---

## Modelo de datos

Esta spec no introduce tablas ni estructuras de la app. Solo añade configuración.

Variables de entorno, en `.env.local` (ignorado por git por la regla `.env*`):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co   # URL del proyecto
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx      # clave publicable; segura en el navegador con RLS
```

`SUPABASE_DB_PASSWORD`, que ya existe en `.env.local` y `.env.example`, no se toca. La app no la lee.

Tipos generados (forma actual, con el esquema vacío):

```ts
// lib/supabase/database.types.ts — generado, no editar a mano
export type Database = {
  public: {
    Tables: { [_ in never]: never };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
```

El contenido exacto es el que devuelva el generador. Se regenera cada vez que una spec futura cambie el esquema.

---

## Arquitectura

| Archivo                              | Cambio | Qué hace                                                                                                                                                                                                     |
| ------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `package.json` / `package-lock.json` | cambia | Dependencias `@supabase/supabase-js` y `@supabase/ssr`. Script `db:check`                                                                                                                                    |
| `lib/supabase/client.ts`             | nuevo  | `createClient()` para Client Components, con `createBrowserClient<Database>`                                                                                                                                 |
| `lib/supabase/server.ts`             | nuevo  | `async createClient()` para el servidor, con `createServerClient<Database>` y `await cookies()`. `setAll` va en `try/catch`, porque un Server Component no puede escribir cookies y el proxy ya las refresca |
| `lib/supabase/proxy.ts`              | nuevo  | `updateSession(request)`: crea un cliente sobre las cookies de la petición, llama a `supabase.auth.getClaims()` y devuelve la respuesta con las cookies actualizadas                                         |
| `proxy.ts`                           | nuevo  | Exporta `proxy` que llama a `updateSession`, y un `config.matcher` que excluye `_next/static`, `_next/image`, `favicon.ico` e imágenes                                                                       |
| `lib/supabase/database.types.ts`     | nuevo  | Tipo `Database` generado con la herramienta MCP `generate_typescript_types`                                                                                                                                  |
| `scripts/db-check.mjs`               | nuevo  | Comprobación de conexión. Se ejecuta con `node --env-file=.env.local`                                                                                                                                        |
| `.env.example`                       | cambia | Bloque de Supabase con las dos variables nuevas y valores de ejemplo                                                                                                                                         |
| `CLAUDE.md`                          | cambia | Nota en la sección de stack                                                                                                                                                                                  |

Notas:

- **Next.js 16.5.** El antiguo `middleware.ts` se llama ahora `proxy.ts` y exporta `proxy`. Antes de escribirlo, leer `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` y `node_modules/next/dist/docs/messages/middleware-to-proxy.md`.
- **Cache Components.** `cookies()` hace dinámico lo que lo llama. En esta spec ninguna página llama al cliente de servidor, así que ninguna ruta pierde su shell estático. Las specs futuras deben llamar al cliente de servidor dentro de `<Suspense>` y nunca dentro de `"use cache"`.
- **`@supabase/ssr`.** Usar solo `getAll`/`setAll` para las cookies, como pide la guía oficial. Consultar los tipos del paquete instalado antes de escribir código.
- **`db:check`.** El script:
  1. Falla con un mensaje claro si falta alguna de las dos variables.
  2. Pide `GET <URL>/auth/v1/health` con la cabecera `apikey`. Espera `200`.
  3. Hace `supabase.from("__db_check__").select()` con `supabase-js`. Como la tabla no existe, la respuesta correcta es el error de PostgREST de tabla inexistente (`PGRST205`). Eso prueba que la API REST responde y acepta la clave. Un `401`, un error de clave inválida o un fallo de red cuentan como fallo.
  4. Imprime `OK` y sale con código `0`, o imprime qué falló y sale con código `1`.

---

## Plan de implementación

1. Instalar `@supabase/supabase-js` y `@supabase/ssr`. Añadir `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` a `.env.local` con los valores del proyecto (herramientas MCP `get_project_url` y `get_publishable_keys`) y documentarlas en `.env.example`. Verificación: `npm run build` compila y `git status` no muestra `.env.local`.
2. Generar `lib/supabase/database.types.ts` con la herramienta MCP `generate_typescript_types`. Verificación: `npx tsc --noEmit` sin errores.
3. Crear `lib/supabase/client.ts` y `lib/supabase/server.ts`, ambos tipados con `Database`. Verificación: `npx tsc --noEmit` sin errores y `npm run build` compila.
4. Crear `lib/supabase/proxy.ts` y `proxy.ts`. Verificación: con `npm run dev`, `/home`, `/biblioteca`, `/galeria/<id>`, `/salon`, `/acerca` y `/acceso` cargan igual que antes, y la consola del servidor no muestra errores del proxy.
5. Crear `scripts/db-check.mjs` y el script `db:check` en `package.json`. Verificación: `npm run db:check` imprime `OK`. Con una clave publicable falsa, imprime el error y sale con código `1`.
6. Añadir la nota en `CLAUDE.md`. Ejecutar `npm run lint` y `npm run build` y corregir lo que falle. Confirmar que `AGENTS.md` está incluido en el trabajo si `next dev` lo reescribió.

---

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores.
- [ ] `npx tsc --noEmit` termina sin errores.
- [ ] `package.json` declara `@supabase/supabase-js` y `@supabase/ssr` en `dependencies`.
- [ ] Existen `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/proxy.ts`, `lib/supabase/database.types.ts` y `proxy.ts`.
- [ ] Ambos clientes usan el genérico `Database` de `lib/supabase/database.types.ts`.
- [ ] No existe `middleware.ts` en el repo.
- [ ] `npm run db:check` imprime `OK` y sale con código `0` con `.env.local` válido.
- [ ] `npm run db:check` sale con código `1` y dice qué variable falta si falta `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- [ ] `npm run db:check` sale con código `1` con una clave publicable inválida.
- [ ] Con `npm run dev`, todas las rutas existentes cargan sin errores en la consola del navegador ni en la del servidor.
- [ ] La salida de `npm run build` muestra las mismas rutas con shell estático que antes de esta spec.
- [ ] Las peticiones a `/_next/static/*` no pasan por el proxy (excluidas por el `matcher`).
- [ ] `.env.example` contiene las dos variables nuevas con valores de ejemplo, no reales.
- [ ] `git status` no muestra `.env.local`.
- [ ] El esquema `public` del proyecto de Supabase sigue sin tablas.
- [ ] `av_user` y `av_scores` siguen funcionando igual: login falso, partida y Salón de la Fama.

---

## Decisiones

- **Sí:** spec solo de integración. Base de datos, auth, Realtime y Edge Functions irán en specs propias. Decisión del usuario.
- **Sí:** `@supabase/ssr` con `@supabase/supabase-js`. Es el patrón oficial para App Router y guarda la sesión en cookies, así que el servidor verá al usuario cuando llegue la auth. Decisión del usuario.
- **No:** solo `supabase-js`. Sin cookies, el servidor no ve la sesión.
- **Sí:** refresco de sesión en `proxy.ts` desde ya. La spec de auth solo tendrá que añadir login y registro. Decisión del usuario.
- **No:** redirecciones ni rutas protegidas en el proxy. No hay login real todavía.
- **Sí:** clave publicable (`sb_publishable_…`) con `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Es el formato nuevo de claves de Supabase. Decisión del usuario.
- **No:** anon key legacy.
- **No:** cliente admin con la clave secreta. Nada lo necesita y es un secreto menos que proteger. Decisión del usuario.
- **Sí:** tipos en `lib/supabase/database.types.ts`. Decisión del usuario.
- **Sí:** generar y regenerar los tipos con la herramienta MCP `generate_typescript_types`. Evita añadir Supabase CLI y su login solo para esto.
- **No:** plan de migraciones ni carpeta `supabase/migrations`. Llegará con la primera spec que cree tablas. Decisión del usuario.
- **No:** migrar los datos de `localStorage` o de `mock.ts`. Decisión del usuario.
- **Sí:** verificación con `npm run db:check`. No expone nada en producción. Decisión del usuario.
- **No:** ruta `/api/health`. Quedaría pública en producción.
- **Sí:** consultar una tabla inexistente en `db:check` y aceptar `PGRST205` como éxito. Con el esquema vacío no hay nada real que consultar, y ese error solo llega si la API acepta la clave.
- **Sí:** `node --env-file=.env.local` en el script. Node lo trae de serie y no hace falta `dotenv`.

---

## Riesgos

| Riesgo                                                                                                                  | Mitigación                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Un Server Component futuro llama al cliente de servidor fuera de `<Suspense>` y rompe el prerender con Cache Components | Nota en Arquitectura y en `CLAUDE.md`. En esta spec ninguna página lo llama.                                                                  |
| El proxy añade latencia a cada petición                                                                                 | `matcher` que excluye estáticos e imágenes. `getClaims()` valida el JWT en local cuando el proyecto usa claves asimétricas.                   |
| Diferencias de API entre la guía de `@supabase/ssr` y Next.js 16.5 (`proxy` en lugar de `middleware`)                   | Leer las guías de `node_modules/next/dist/docs/` citadas en Arquitectura y los tipos del paquete instalado antes de escribir código.          |
| El código de error de tabla inexistente cambia en otra versión de PostgREST                                             | `db:check` imprime el error recibido completo, así que un falso fallo se diagnostica al instante.                                             |
| La URL o la clave publicable acaban en un archivo versionado                                                            | Solo van en `.env.local`. `.env.example` lleva valores de ejemplo. Criterio de aceptación con `git status`.                                   |
| Variables ausentes en producción                                                                                        | `createClient` falla al primer uso con un error de Supabase. Aceptado: ninguna página lo usa todavía. La spec de auth decidirá cómo degradar. |

---

## Lo que **no** entra en esta spec

- Tablas, RLS y migraciones.
- Migrar `av_user`, `av_scores` o el catálogo.
- Login, registro y rutas protegidas.
- Realtime.
- Edge Functions.
- Cliente admin con la clave secreta.
- Supabase CLI y desarrollo local.
- Indicador visible de la conexión o `/api/health`.
- Tests automatizados.

Cada uno de estos puntos, si llega, irá en su propia spec.
