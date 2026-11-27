# earworm

Fifteen seconds of a song, one recall guess, and FSRS decides when you hear it again.

**Reviewed 2026-11-27** · 2026-11-15 → 2026-11-25 · 58 commits

- **What it is** — An Expo mobile app and a Next.js web surface over a pure TypeScript spaced-repetition core.
- **Focus** — Turn aural memory into a daily habit without sending listening data to a server.
- **Learning outcome** — Build a device-local review loop backed by a real Spotify catalog and FSRS scheduling.
- **Innovation** — One shared audio player resolves Spotify excerpt → Deezer ISRC → an explicit unavailable state, so playback never silently fakes a song outside demo cards.
- **Build** — 10 days, 58 commits

## Screenshots / evidence

![Deck-first interaction mock](docs/mocks/2026-11-25-interactivity-duel/shot.png)
Screenshot of a design mock in the repo, not a device capture.

## Run

```bash
pnpm dev
pnpm dev:web
pnpm device
pnpm device:release
pnpm verify
```

## Details

- `packages/core` holds FSRS and queue rules with no I/O; `packages/api` is one Hono app.
- `pnpm structure` checks folder roles; `pnpm test:policy` rejects live I/O, wall clock, and randomness in tests.
- Turso sync stays dormant without its three environment variables.
