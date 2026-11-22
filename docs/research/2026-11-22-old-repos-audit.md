# Old repos audit — 2026-11-22

Read-only shallow-clone audit of the three URLs the owner listed. No code migrated.

Three URLs were given; two are unique (`spotify-lyrics-game` was listed twice).

| repo | stack at HEAD | state | overlap with earworm |
| --- | --- | --- | --- |
| `spotify-music-memorizer` | Next 15.2.4, Tailwind 4, Zustand 5, next-auth 4, framer-motion, vitest | one commit, full web prototype | same product, web-only, reimplemented in `apps/mobile` |
| `spotify-lyrics-game` | SvelteKit 2, Vite 8, UnoCSS 66, XState 5, Pusher | one commit, config + shell only | scaffold; no feature source at `6f482f7` |

## spotify-music-memorizer (`bf51e47`)

- Screens: `landing-screen`, `deck-overview`, `review-card`, `answer-buttons`, `play-button`, `progress-bar`, `empty-state`, `dev-log`, `toast`.
- Logic: `lib/store.ts` + `lib/store.test.ts`, `lib/log-store.ts`, `lib/spotify.ts`.
- PRD material: `PRD/Spotify Music Memorizer - Comprehensive PRD.md`, `PRD/FEATURE.md`.
- earworm already implements deck/review/FSRS/Spotify on mobile. The store tests are a useful spec for queue behaviour; the PRD wording and card information hierarchy are worth reading before the web UI is designed.
- Code is not portable as-is: Next 15 + Tailwind + Zustand + next-auth fights the target stack (Tamagui + UnoCSS + Hono + Drizzle).

## spotify-lyrics-game (`6f482f7`)

- Config only: `uno.config.ts`, `biome.json`, `svelte.config.js`, `vite.config.ts`, `src/app.css`, `src/app.html`, `src/app.d.ts`.
- No routes or feature source in the clone. UnoCSS presets (`presetUno`, `attributify`, `icons`) and the explicit XState review machine are the only reusable ideas.
- earworm's `/session` (config once) vs `/review` (locked loop) split already encodes that machine in code.

## Decision

Reference only. Keep the URLs and this audit as the record; fold distinct ideas into specs; migrate no code. Rationale: earworm is already the consolidated implementation, and importing prototype code would import a stack this monorepo is deliberately replacing.

Undo: delete this file. No other repo content was touched by the audit.
