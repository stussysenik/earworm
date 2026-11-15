# ear·worm — design.md · implicit state machines & motion decision
<!-- companion to mock.html/shot.png (riso/ink attempt 3) · 2026-11-15 · throwaway: nothing production imports this -->

Records the audit the owner asked for: find the implicit state machines in the app as designed, and choose decisions that elevate **UX** (what the player feels), **DX** (how humans change this later), **AX** (how an agent reads and edits it without drifting) — without breaking anything designed so far. Grounded in the refs the owner named: IxDF interface/UX fundamentals (paywalled — applied at the level of its stable curriculum: hierarchy, feedback, consistency, cognitive load), Laws of UX (lawsofux.com, fetched), patterns.dev (fetched), Apple HIG (stable), Checklist Design (fetch returned nothing — treated as the IxDF/Checklist overlap: AA contrast, targets, all states designed), growth.design case studies (fetched — Duolingo retention, Spotify Wrapped psychology, Zeigarnik, Labor Perception Bias).

Not the spec. The spec comes only after owner approves direction.

## 0 · The motion ambition — named honestly

- **Framer Motion is web-only.** This is an Expo/React Native app. Production motion = **Reanimated 4** (layout work) + **@shopify/react-native-skia** (the "WebGL-ish" layer: the full-song waveform as one 60fps canvas — real gradient/envelope data, not pre-rendered bars). `motion`/Framer Motion applies only if an Expo **web** build ships later.
- The waveform arc in frame 03/04 is exactly the Skia candidate: full-track envelope at 15% opacity, snippet window stroke, played-fill tween 47%→100% in real time, recall dots below baseline. One canvas, compositor-equivalent perf, `useReducedMotion()` respected.
- Patterns.dev names what this leans on: compositor-only animation (transform/opacity), list virtualization (already flagged in frame 02 for 1,240 rows), PRPL-style loading sequence on first paint.
- Peak-End Rule (Laws of UX): the session's Peak = reveal moment; End = stamp inked on the summary screen. Both are where the motion budget is spent. Anything else stays still — IxDF's "motion serves hierarchy, not decoration."
- Growth.design: Duolingo shows the streak mechanic must *anticipate* completion, not just record it (goal-gradient effect — frame 06's dashed "today" ring is that anticipation); Labor Perception Bias — the brief "importing your library…" step should show visible work (naming tracks), not a bare spinner.

## 1 · The implicit state machines

Each machine below exists in the design already, mostly as implicit UI. Decisions name what "elevated" looks like.

### M1 · Review session (the core loop — frame 03/04)
States: `idle → entering (audio buffering) → listening → ready-to-reveal → revealed (grading) → next-or-session-end`. Implicit today: audio-buffering, buffer-failed, skip-without-reveal, interrupt (call/ app backgrounded), resume.
- **UX:** leave/re-enter mid-card must restore 47% fill, not restart at 0 (Doherty Threshold — no dead spinner); skip must exist because Choice Overload (Hick) says the grading decision must stay cheap; error state = "card failed to load → next card", never a dead end. Patterns: skeleton-free — the arc IS the loading state (Zeigarnik: visible unfilled window pulls forward).
- **DX:** one `ReviewSession` machine, transitions typed; components may not set phase directly — they dispatch `PLAY(1.0) | REVEAL | GRADE(again|hard|good|easy) | SKIP | END`. Grading with interval preview disables all four buttons until reveal (matches the mock).
- **AX:** machine registry file (`state/machines/reviewSession.ts` as discriminated union + tests of every legal edge) means an agent can grep "REVEAL" and find exactly the reveal contract — no boolean flag archaeology.

### M2 · FSRS card lifecycle (under the review screen)
States: `New → Learning(6m) → Learning(10m) → Review(1d…) → Lapsed → Review`. Implicit in the four grade buttons + interval previews.
- **UX:** the interval preview (6M/1D/4D/2W) is Postel's Law applied — liberal input, conservative output: user always sees what their grade *means*; Amnesia prevention: nothing in the UI reveals the answer pre-reveal (von Restorff only for the accent verb).
- **DX:** FSRS scheduler is pure functions (`nextReview(card, grade, now) → (card, interval)`); zero I/O — enables deterministic tests and replay; "without breaking anything" = existing card state is never mutated, only advanced.
- **AX:** intervals derived from FSRS-4.5/5 weights, serialized with the card; an agent can recompute `fsrsWeights` invariants in tests and never guess at scheduling from the UI.

### M3 · Library sync (frame 02 "SYNCED 2H AGO")
States: `never → importing (progress: n/1,838 tracks) → synced(fresh) → stale(>2h) → syncing → failed(backoff 2m/10m/2h) → synced`.
- **UX:** always-visible freshness ("Synced 2h ago"), manual "Sync now" in settings — visible system status (IxDF #1 heuristic, Nielsen mirror). Stale sync never blocks study (offline-first, M9).
- **DX:** sync is a background queue, idempotent, cursor-based (last-modified album/track), no polling loops in the UI.
- **AX:** sync writes to a `sync_log` (cursor, delta counts, errors); an agent debugging "why is my deck wrong" reads one table instead of reverse-engineering the store.

### M4 · Audio source resolution (the riskiest hidden machine — frame 05)
States: `resolve(YouTube best-match) → matched(≥threshold) → lowConfidence → userFlag (wrong audio) → reMatch / fallback (Spotify 30s preview) → hardFailed (skip card, report)`.
- **UX:** never silently play the wrong song — the mock's "best match" needs a flag affordance pre-reveal ("wrong song?" tiny, tertiary). Jakob's Law: users know a report button; Cheeky surprise (growth.design/invisible-failure) is the worst outcome for a *memory* training tool.
- **DX:** matcher is isolated (`lib/audio/resolve.ts`) with a confidence score on the result type — UI reads `confidence`, not a boolean. Fallback chain lives in one place, not sprinkled through playback.
- **AX:** `audio_matches` table (trackId → youtubeId, score, source, flagged) — an agent auditing mismatch rate can query it, and the design gate ("no sub-threshold auto-play") is a type-level invariant, not a convention.

### M5 · Streak / stamp card (frame 06/07 — the peak-end)
States: `dayOpen → goalInProgress (dashed today ring) → stamped` (goal graded ≥20 cards) → `milestoneHit(7|30|100)` → `freezeConsumed` / `streakLost (best retained)` → `dayOpen`.
- **UX:** Zeigarnik + Goal-Gradient — the 60%-filled November grid is the motivator; milestone moments are brief, singular, haptic (Apple HIG: meaningful feedback; no confetti). Freeze is one tap, no upsell — ethical (growth.design: Zeigarnik, Labor Perception Bias; Scarcity-ethics: freeze info is free and honest).
- **DX:** streak = pure reducer from `review_log` (no denormalized counter to drift: `streakDays = distinct graded-days backward from today`); the visual stamp grid is a projection, never stored.
- **AX:** reducer + projection are unit-testable against fixture logs; an agent recomputing a user's streak after a bugfix cannot desync the stored counter — there isn't one.

### M6 · Onboarding / Spotify OAuth (frame 01)
States: `loggedOut → connecting → connected → importing (metadata; audio pre-resolve M4 lazy) → ready`. Implicit today: `denied` (user rejects scopes), `expiredToken`, `emptyLibrary`, `partialImport`.
- **UX:** denied/expired states are first-class screens ("What ear·worm can/can't see") — IxDF consistency: every flow has an honest dead-end with a way forward. Empty library = teaching moment, not a blank list.
- **DX:** auth is a thin `SpotifyAuth` module behind an interface — mockable offline, no token in component state.
- **AX:** OAuth scopes enumerated in one constants file; an agent adding a feature reads the exact permission set before coding a new API call.

### M7 · Segment strategy switch (frame 05 — "One per song" vs "All segments")
States: `current(strategy) → confirmingSwitch (shows new deck count + what happens to history) → recomputing (n cards) → applied`. Implicit today: is history kept? Does an in-flight deck session survive?
- **UX:** switching is destructive-ish (6,980-card deck changes review pacing) → Confirm with preview of impact (IxDF: error prevention). "Keeps grading history" (mock copy) must be literal — flag if not.
- **DX:** strategy is a stored preference + derived deck projection; switch is a recompute job, not a data migration. FSRS history is strategy-agnostic (it's per-song, not per-segment) — pin this in the spec.
- **AX:** the invariant "FSRS history is per song" is stated once, in the spec and the machine test — an agent cannot introduce per-segment scheduling without a red test.

### M8 · Theme mode (SLEEVE / STAGE)
States: `system → stage|sleeve (manual override) → system`. Implicit: entry point exists? Follows OS schedule?
- **UX:** default = system, one tap to flip; both palettes AA-measured (board 00). Apple HIG: respect the user's appearance setting by default.
- **DX:** semantic tokens only (`--bg`, `--panel`, `--ink`, `--accent`…) — components never see hex.
- **AX:** token registry in one file; contrast ratios verified by a test script (`pnpm test:contrast`) — the board's printed numbers stop being hand math and become CI.

### M9 · Offline review queue
States: `online → offline(study continues; grades queued with grade-time) → reconnecting → flushing (order by grade-time) → online`. FSRS depends on grade order — flush must be monotonic by *when graded*, not *when synced*.
- **UX:** never block study on network; pill in review screen shows "Offline — reviews saved locally".
- **DX:** queue = append-only local event log, idempotent flush, last-write-wins none (FSRS state advances forward only).
- **AX:** the event log shape is the audit trail — replayable; an agent can reconstruct any review session from it.

### M10 · Accessibility as a machine
States: `default → increased-contrast / reduced-motion / VoiceOver-opaque-audio (narrate "snippet playing, 7 of 15 seconds", announce reveal) → restore`.
- **UX:** the core game is *audio* — VoiceOver users need spoken timing + reveal cues (IxDF/ Apple HIG: every visual affordance has a spoken equivalent); reduced-motion: Skia waveform stops tweening, fill jumps; stamp card renders static circles.
- **DX:** all motion gated behind one `useReducedMotion` hook; all interactive elements through one `Pressable` wrapper that wires accessibilityLabel/Role — no raw Pressable in screens.
- **AX:** a11y lint rule (no `accessibilityLabel`-less interactives) in CI — an agent adding a control fails lint before it's wrong in VoiceOver.

## 2 · What "without breaking anything" means here
- Everything above is **additive to the mock and the spec**; nothing designed (tokens, layout, FSRS mapping, grading weights, 1,838-song scale story) is removed or respecified.
- The one risky carryover (YouTube audio source) is explicitly unresolved and belongs on the spec's first page, not buried.
- Attempt 2 (SLEEVE/STAGE zine) stays committed at `1b0e667` — reversible any time.

## 3 · Open decisions for the owner
1. Skia+Reanimated as the motion stack (web target: `motion`) — or native-only for now?
2. Does the YouTube-audio plan stay, with the ToS risk named on the spec's first page — or does audio move to a licensed API before build?
3. Green light to draft the spec at `docs/superpowers/specs/2026-11-15-earworm-design.md` from this audit + the approved comp?
