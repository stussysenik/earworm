# Spec: ear·worm — `scaffold` · V1
<!-- scope: repo root + apps/mobile skeleton only. No feature logic. Governing ref: docs/specs/CAPABILITY-MAP.md -->

## Objective
The pnpm monorepo skeleton plus a bootable Expo SDK 58 app that every other module plugs into. Success = an Expo Router app with the V1 route skeleton, both theme palettes wired as tokens, and the shared press bar everything interactive inherits — zero feature logic.

## Tech Stack
- pnpm ≥ 9 (workspaces; **no Turborepo yet**; Metro is auto-configured by Expo SDK 52+)
- Node ≥ 20 LTS; TypeScript `strict`
- apps/mobile: expo SDK 58 (RN 0.88, React 19.3), expo-router, `scheme: "earworm"` in app.json
- Styling: plain RN `StyleSheet` + tokens from `@earworm/ui` — no NativeWind, no UI kit
- Tests: `jest-expo` (mobile), `vitest` (packages) · no CI in V1 (private repo, no remote; `pnpm -r typecheck && pnpm -r test` is the gate before any commit)

## Commands
```
Install:      pnpm install
Dev server:   pnpm --filter @earworm/mobile start
Run iOS:      pnpm --filter @earworm/mobile ios        (development build, not Expo Go)
Test:         pnpm -r test
Typecheck:    pnpm -r typecheck
Lint:         pnpm --filter @earworm/mobile lint       (eslint-config-expo, if the template enables it)
```
Agents drive Expo via `npx --yes @expo/agent-cli@latest …`, not raw `npx expo`.

## Project Structure
```
spotify-song-memorizer/
  pnpm-workspace.yaml            packages: apps/*, packages/*
  package.json                   private root · packageManager pnpm@… · engines node>=20 · dev/test/typecheck/lint scripts
  .gitignore                     node_modules, .expo/, dist/, coverage/, *.local, .DS_Store, ios/, android/ (prebuild output — see Boundaries)
  apps/mobile/
    app.json                     { scheme: "earworm" }
    app/
      _layout.tsx                Stack: index, review (fullscreen modal), streak (modal), settings, login
      index.tsx                  deck-overview stub (renders SLEEVE default; data later)
      review.tsx  streak.tsx  settings.tsx  login.tsx   — stubs each rendering screen title only
    src/
      theme.ts                   re-exports @earworm/ui tokens + useTheme()
      components/A11yPressable.tsx
    package.json                 deps: expo, expo-router, react, react-native, @earworm/ui, @earworm/core ("workspace:*")
  packages/
    core/       package.json, tsconfig, src/index.ts (empty exports — fleshed out in SPEC-core)
    spotify/    same skeleton
    ui/         src/tokens.ts (SLEEVE/STAGE hexes from the approved comp, spacing, radius, font sizes; no components yet)
  docs/specs/   CAPABILITY-MAP.md + SPEC-*.md
```
`packages/ui` and `packages/core` typecheck against plain TS; no RN/Expo imports in packages.

## Code Style
```ts
// packages/ui/src/tokens.ts — tokens are the only place hex lives
export const sleeve = { bg: '#F8F4EA', panel: '#FFFDF6', ink: '#26221B', accent: '#0078BF', /* … */ } as const;
export const stage  = { bg: '#1B1916', panel: '#23201B', ink: '#EDE9DD', accent: '#5EC8E5', /* … */ } as const;
export const tokens = { sleeve, stage } as const;

// apps/mobile/src/components/A11yPressable.tsx — the only pressable base in the app
export function A11yPressable({ label, role = 'button', onPress, children, style }: Props) {
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label}
      hitSlop={8} style={({ pressed }) => [style, pressed && { opacity: 0.92 }]} onPress={onPress}>
      {children}
    </Pressable>
  );
}
```
Conventions: named exports only; no `any`; `satisfies` over `: T` where narrowing matters; 2-space, single quotes, trailing commas (Prettier defaults); every interactive element has an `accessibilityLabel` — enforced by review, not hope.

## Testing Strategy
- `packages/*` → vitest; `apps/mobile` → jest-expo.
- Scaffold asserts: token palettes export all required keys (contrast tested here later as `test:contrast` — see SPEC-core Boundaries), `A11yPressable` renders + fires `onPress` under jest-expo, route stubs render without crashing.
- No snapshot tests in V1 (churn without signal).

## Boundaries
- **Always:** `pnpm -r typecheck && pnpm -r test` before any commit; explicit `accessibilityLabel` on interactives; run `npx --yes @expo/agent-cli@latest …` for Expo work.
- **Ask first:** running `expo prebuild` (creates `ios/`+`android/`), adding native modules, installing any dependency not listed in the module spec, changing `scheme` in app.json (breaks the Spotify redirect URI `earworm://spotify-auth-callback`).
- **Never:** commit `.DS_Store`/secrets/env files; publish any package; add analytics/telemetry SDKs; put a client secret in the app bundle (PKCE only).

## Success Criteria
- Fresh clone: `pnpm install` → `pnpm -r typecheck` and `pnpm -r test` both green.
- `pnpm --filter @earworm/mobile ios` boots a dev build; all five routes render stubs; SLEEVE renders on light scheme, STAGE on dark.
- `scheme: "earworm"` present in app.json; no `ios/`/`android/` committed.
- `A11yPressable` is the only pressable base; no bare `Pressable` in `app/`.

## Out of Scope (Deferred)
- index deck-overview UI, review, streak, settings logic — their module specs
- Web target; Turborepo/cache orchestration; CI; EAS linking (needed only for store builds)
- App icon/splash artwork; OTA updates; crash monitoring

## Open Questions
1. Minimum iOS version (proposal: iOS 16+, i.e. Expo SDK default floor)
2. Node version pinned via `.nvmrc`? (proposal: yes, 20.x)
