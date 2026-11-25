# Design record — 2026-11-25 interactivity and duel mock

Direction: Scandinavian **Quiet**, applied inside the app's existing token names.
Not a rebrand. `mock.html` switches between the current chrome and the proposed
direction; `shot.png` (desktop) and `shot-mobile.png` (390px) show the proposal.

## Decisions

- Canvas and surface become `#ffffff`; primary ink `#000000`; supporting ink is
  alpha black (64% / 56%) instead of the current warm-neutral hex steps.
- The blue accent is demoted to ink for the active segment and scrub head.
  Grade state colours stay in production: they encode FSRS state, not decoration.
- One hairline per relationship; no boxed cards, shadows or gradients. Grouping
  is by spacing at 8px rhythm with 4px adjustments.
- Corner radius 6px on controls; 44pt targets and the 56pt numeral stay.
- Chrome copy is sentence case. Data values keep the casing they shipped with
  (artist names, track titles, genre facets).

## Interactions in the mock

- Click any region: role, contents and invariant are printed in the sticky bar.
- Drag the review waveform: the scrub head and window label follow the pointer.
- Direction switch at the top compares current against proposed.

## What this gates

Production edits to deck criteria, review/waveform, Scandinavian token cleanup
and the duel screens wait for the owner's yes against `shot.png`. Bug fixes and
pure core logic are already landed separately.
