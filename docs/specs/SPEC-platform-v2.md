# Spec: ear·worm — `platform-v2` · V2

> House-format summary. The canonical, testable requirement set is the OpenSpec
> change `openspec/changes/platform-v2-monorepo/specs/` — nine capabilities,
> each with WHEN/THEN scenarios. This file carries the repo's spec convention;
> OpenSpec carries the executable contract.

<!-- scope: whole monorepo. Governing refs: CAPABILITY-MAP.md, SPEC-scaffold.md. status: PROPOSED 2026-11-22 -->

## Objective

Make `~/Desktop/earworm` the one scalable monorepo for the product: web, mobile and API share a domain core, one schema and one token source. The three old prototype repos stay external references (see `docs/research/2026-11-22-old-repos-audit.md`).

## Supersession (owner ask, 2026-11-22)

- `CAPABILITY-MAP.md`: "Turborepo deferred until builds hurt" — superseded; Turborepo now orchestrates the workspace.
- `CAPABILITY-MAP.md`: "Web target deferred" — superseded; a Next.js app joins the workspace.
- `SPEC-scaffold.md`: "no Turborepo yet", "plain StyleSheet + tokens — no UI kit" — superseded for V2 only; mobile keeps its current screens in this slice.
- `tasks/todo.md`: "Cross-device sync / Turso (local-first until the owner asks)" — the owner has asked; Turso is added as an opt-in replica, not a default.

V1 behaviour, FSRS scheduling, Spotify PKCE and the existing SQLite tables are unchanged by this spec.

## Target layout

```
earworm/                     Turborepo root
  apps/mobile/               Expo SDK 58 — unchanged screens this slice
  apps/web/                  Next.js — UnoCSS + Tamagui, Hono mounted at /api
  packages/core/             FSRS, queue, zod (existing, pure)
  packages/spotify/          Spotify PKCE + Web API (existing, pure)
  packages/ui/               tokens + Tamagui config + UnoCSS theme (one source)
  packages/db/               Drizzle schema + local/remote libSQL clients
  packages/api/              Hono app, one set of routes
  packages/config/           shared tsconfig + eslint preset
```

## Division of labour

| layer | technology | owns | why |
| --- | --- | --- | --- |
| orchestration | Turborepo 2 + pnpm 12 | `typecheck`, `test`, `lint`, `build` pipeline | one command, cached, per-package |
| mobile | Expo SDK 58 / expo-router | iOS, Android | existing working app |
| web | Next.js App Router | browser surface | replaces the broken expo-web bundle (`expo-sqlite` wasm) |
| UI | Tamagui | cross-platform primitives and config | one component contract for web and mobile |
| web styling | UnoCSS (`@unocss/postcss`) | utility classes in `apps/web` | owner-selected; theme derived from the same tokens |
| API | Hono (`@hono/vercel`) | HTTP routes | one app, mounted in Next and callable from mobile |
| data | Drizzle + libSQL / Turso | one schema, local file first, remote replica opt-in | preserves local-first; no server holds user data by default |

No second token source: `packages/ui/src/tokens.ts` stays canonical; Tamagui config and the UnoCSS theme derive from it. No second schema: `packages/db/src/schema.ts` is canonical, and the mobile SQL migrations stay untouched in this slice.

## Data contract

- Local file remains the source of truth on device. Remote Turso is an opt-in replica with explicit push/pull, never an automatic background write.
- `packages/db` exports Drizzle table definitions matching the existing `apps/mobile/src/lib/schema.ts` columns. No migration, no column rename, no behaviour change in V2 slice 1.
- Credentials (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`) are owner-provided. No account creation, no database provisioning by the agent.

## Boundaries

- **Always:** `pnpm turbo run typecheck test` green before a commit; strict TS, no `any`; SDK-pinned Expo docs before touching Expo APIs; append `JOURNAL.md` with each shipping change.
- **Ask first:** any Turso account/database action, any visual swap on existing mobile screens (needs mock + owner yes per the design contract), adding native modules, changing the `earworm://` scheme.
- **Never:** auto-sync, committing `.env.local` or credentials, editing generated `ios/`/`android/`, publishing packages, EAS build/submit without an announcement.

## Success criteria

- `pnpm turbo run typecheck test` green from a clean install.
- `pnpm --filter @earworm/web build` green; `GET /api/health` on the web app returns 200.
- Mobile typecheck, tests and iOS bundle unchanged from the V1 baseline.
- One schema module, one token module; no duplicated colour or table definitions.
- Old repos appear only in `docs/research/`, never in the workspace.
