# Web surface — real-surface proof, 2026-11-22

This folder is a verification asset, not a prototype mock. `shot.png` was captured from the running Next build at `http://127.0.0.1:3100/` with Chrome DevTools; `snapshot.txt` is the accessibility tree of the same view.

## What the view proves

- The page loads and the Hono health route is reachable through the Next catch-all. The status line reads the live payload, not a hardcoded value.
- The status surface names all five honest states in code: idle, loading, empty, error, success. No success value is shown while a request is pending or failed.
- The check button is keyboard reachable with a visible focus ring and a 44px target. `snapshot.txt` shows a labelled `region`, a `live="polite"` status line and a `button "Check again"`.
- Reduced motion and focus styles live in `apps/web/app/globals.css`; no colour literal is defined outside the token module.

## Interaction language

One line per value: `Service status`, `earworm ok`, `Check again`. Nouns and commands only; no second person, exclamation or instruction.
