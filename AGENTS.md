# earworm — agent notes

Project delta file: it outranks `stussysenik/ULTIMATE.md` (the global mandate,
loaded through `~/.config/opencode/AGENTS.md`) and carries repo deltas only.

pnpm workspace: `apps/mobile` (Expo SDK 58 / RN 0.88 / expo-router, routes in `src/app`),
`packages/core` (FSRS + zod domain logic), `packages/spotify`, `packages/ui`.

Expo-specific rules live in `apps/mobile/AGENTS.md` — read it before touching the app.

## Commands

```bash
pnpm install
pnpm dev              # Metro (plain)
pnpm dev:mcp          # Metro + local MCP bridge (needed for device automation tools)
pnpm typecheck        # tsc --noEmit across packages
pnpm test             # vitest across packages
cd apps/mobile && npx expo-doctor
```

## MCP servers (project: `opencode.json`)

| server | what it is for |
| --- | --- |
| `expo-local` | Expo Router sitemap, JS/native log collection, DevTools, tap/screenshot/find-view by `testID` on a running dev build. Needs `pnpm dev:mcp` for everything except the sitemap. |
| `expo` | Hosted Expo MCP: docs search, EAS builds/workflows, TestFlight + store data, cloud simulators. Requires `npx expo login` **and** `opencode mcp auth expo`. |
| `context7` | Version-accurate docs for Expo/RN/expo-router and any other library. Prefer over guessing APIs. |
| `chrome-devtools` | Chrome debugging for the `react-native-web` target (`pnpm --filter @earworm/mobile web`). |
| `maestro` | Device-level E2E flows (`maestro test`), independent of the dev server. |

Inherited from the global config: `fff` (file search) and `argent` (iOS sim / Android emulator).

Mobbin MCP (`https://api.mobbin.com/mcp`) is **not** configured — it needs the owner's Mobbin account.

## Skills

Project (`.agents/skills`, 25): official Expo skills. `expo-overview` is the entry point;
it routes to `expo-router`, `expo-ui`, `expo-native-ui`, `expo-animation`, `expo-data-fetching`,
`eas-app-stores`, `eas-update`, and friends. Refresh with `npx skills update expo/skills`.

Global (`~/.agents/skills` + `~/.gemini/skills`, ~137 loaded):

- `obra/superpowers` — `brainstorming`, `writing-plans`, `executing-plans`, `subagent-driven-development`,
  `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `using-git-worktrees`.
  Its `test-driven-development` variant is intentionally **not** installed; Addy Osmani's version owns that name.
- `anthropics/skills` — `mcp-builder`, `webapp-testing`, `skill-creator`, `frontend-design`, doc formats.
- Addy Osmani (`~/.gemini/skills`) — `spec-driven-development`, `planning-and-task-breakdown`,
  `incremental-implementation`, `code-review-and-quality`, `security-and-hardening`, and friends.
- Plus the Vercel, Stripe, Swift and design/impeccable libraries.

## Env

`.env.example` lists both keys. Missing keys are fine: the app falls back to the demo library
with generated tones. Never commit `.env.local`.

## Guardrails

- `ios/` and `android/` are generated (CNG). Configure native behaviour in `app.json` / config
  plugins, never by editing those directories.
- Install Expo packages with `npx expo install`, not raw pnpm add.
- Keep **at most 2 simulator devices**. Delete extras with `xcrun simctl delete <UDID>`
  in the same task that created them. Four orphaned sims held 8.7 GB on 2026-11-16;
  after deletion the OS-update snapshot kept the space from showing as free.
- Spotify auth and OTA are a **native-only testing exception**. The `earworm://` redirect
  and `expo-secure-store` have no web equivalent, so web is demo-only. Validate auth and
  OTA on a device build; a store release is itself native, so end users sign in normally.
- `JOURNAL.md` is append-only; add entries, never rewrite them.
