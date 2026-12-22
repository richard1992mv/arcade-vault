# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is an online platform for playing games and competing for the highest score. The project is in its early stage: it is still the Create Next App scaffold (`app/page.tsx` is the default starter page, and `layout.tsx` still has the default metadata).

Development follows **Spec Driven Design** using the `/spec` and `/spec-impl` skills from https://github.com/Klerith/fernando-skills (install with `npx skills@latest add Klerith/fernando-skills`). Write a spec before implementing features, then implement against it. `references/` is empty for now and is meant for reference material.

## Stack and non-default configuration

- **Next.js 16.5 (App Router) with React 19.3.** APIs differ from older Next.js versions. Check `node_modules/next/dist/docs/` before using any Next API (see AGENTS.md).
- `next.config.ts` turns on **`cacheComponents: true`** and **`partialPrefetching: true`**. Data fetching is dynamic by default. Caching is opt-in through `"use cache"`, `cacheLife` and `cacheTag`, not the old `fetch`/route-segment caching. Partial Prerendering is the default: each route gets a static shell, and dynamic parts stream in behind `<Suspense>`. Do not export a `runtime` route segment config, because Cache Components needs the Node.js runtime. On client navigation, routes stay mounted but hidden through React `<Activity>`, so their state persists and effects re-run when they are shown again. See `docs/app/api-reference/config/next-config-js/cacheComponents.md` and `docs/app/getting-started/caching.md`.
- **Tailwind CSS v4** is loaded through a custom Turbopack rule (`@tailwindcss/turbopack` loader for `*.css`), not PostCSS. There is no `tailwind.config` file. `app/globals.css` imports only Tailwind's theme and utilities (**no preflight**), so base styles match the template. It holds the Arcade Vault theme ported from `references/templates/styles.css`: tokens (`--bg`, `--ink`, `--cyan`, `--magenta`, `--pixel`, `--mono`, …) and component classes (`.btn`, `.card`, `.crt`, `.av-nav`, …). The tokens are mapped into `@theme inline` for utilities such as `bg-bg-2`, `text-cyan` and `font-pixel`. The theme is dark only.
- Fonts: Press Start 2P, JetBrains Mono and Courier Prime come from `next/font/google` and are exposed as `--font-press-start`, `--font-jetbrains-mono` and `--font-courier-prime`, which feed `--pixel` and `--mono`. The root layout renders the template shell: `.av-bg`, `.av-noise` and `#root`.
- Typed route props: the layout uses the global `LayoutProps<"/">` helper type. Use `PageProps`/`LayoutProps` instead of hand-written prop types.
- The import alias `@/*` maps to the repo root.
- **Supabase** (`@supabase/ssr` + `@supabase/supabase-js`, SPEC 04). Clients live in `lib/supabase/`: `client.ts` for Client Components, `server.ts` (async, uses `cookies()`) for Server Components, Server Actions and Route Handlers, and `proxy.ts` (`updateSession`), which root `proxy.ts` calls on every request to refresh the session cookies (no redirects). Both clients are typed with `Database` from `lib/supabase/database.types.ts`. That file is generated: regenerate it with the Supabase MCP tool `generate_typescript_types` after every schema change, never edit it by hand. Env: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. `npm run db:check` tests the connection. With Cache Components, call the server client inside `<Suspense>` and never inside `"use cache"`.
- **Real games** (SPEC 05, 07 and 08): ROCAS, CAÍDA and BLOQUE BUSTER. Each engine lives in `lib/games/<id>/` and implements `GameEngine` from `lib/games/types.ts`. `components/games/engine-player.tsx` is the shared player (HUD, CRT, pause, name prompt, score saving), and `components/games/<id>-player.tsx` only configures it. `app/galeria/[id]/jugar/page.tsx` picks the player. Every other game still uses the simulated `components/game-player.tsx`. Use `/add-game` to spec a new one. Sound is opt-in: only BLOQUE BUSTER has it. Such a game passes `hasSound` to the player, implements `setMuted`, calls `onToggleMute` on `M` and plays its effects with `SoundPool` from `lib/games/sound.ts`. Files go in `public/sounds/<id>/`, and the mute choice is stored in `av_muted`.
- `experimental.agentFeedback` is enabled. `next dev` rewrites `AGENTS.md`, so commit that file along with your work.

## Skills

Usa siempre /frontend-design para diseñar interfaz de usuario.
