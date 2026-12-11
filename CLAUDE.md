# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is an online platform for playing games and competing for the highest score. The project is in its early stage: it is still the Create Next App scaffold (`app/page.tsx` is the default starter page, and `layout.tsx` still has the default metadata).

Development follows **Spec Driven Design** using the `/spec` and `/spec-impl` skills from https://github.com/Klerith/fernando-skills (install with `npx skills@latest add Klerith/fernando-skills`). Write a spec before implementing features, then implement against it. `references/` is empty for now and is meant for reference material.

## Commands

- `npm run dev`: dev server (Turbopack) at http://localhost:3000
- `npm run build`: production build
- `npm run start`: serve the production build
- `npm run lint`: ESLint (flat config: `eslint-config-next` core-web-vitals + typescript)
- `npx tsc --noEmit`: type-check

No test framework is configured yet.

## Stack and non-default configuration

- **Next.js 16.5 (App Router) with React 19.3.** APIs differ from older Next.js versions. Check `node_modules/next/dist/docs/` before using any Next API (see AGENTS.md).
- `next.config.ts` turns on **`cacheComponents: true`** and **`partialPrefetching: true`**. Data fetching is dynamic by default. Caching is opt-in through `"use cache"`, `cacheLife` and `cacheTag`, not the old `fetch`/route-segment caching. Partial Prerendering is the default: each route gets a static shell, and dynamic parts stream in behind `<Suspense>`. Do not export a `runtime` route segment config, because Cache Components needs the Node.js runtime. On client navigation, routes stay mounted but hidden through React `<Activity>`, so their state persists and effects re-run when they are shown again. See `docs/app/api-reference/config/next-config-js/cacheComponents.md` and `docs/app/getting-started/caching.md`.
- **Tailwind CSS v4** is loaded through a custom Turbopack rule (`@tailwindcss/turbopack` loader for `*.css`), not PostCSS. There is no `tailwind.config` file: theme tokens live in `app/globals.css` under `@theme inline` (CSS variables `--background` and `--foreground`, with a dark mode based on `prefers-color-scheme`).
- Fonts: Geist and Geist Mono come from `next/font/google` and are exposed as `--font-geist-sans` and `--font-geist-mono`.
- Typed route props: the layout uses the global `LayoutProps<"/">` helper type. Use `PageProps`/`LayoutProps` instead of hand-written prop types.
- The import alias `@/*` maps to the repo root.
- `experimental.agentFeedback` is enabled. `next dev` rewrites `AGENTS.md`, so commit that file along with your work.
