# Interaction foundation — earworm

Derived from Interaction Design Foundation fundamentals and narrowed to rules that can be tested. One contract for the web app and the mobile app; the mobile screens keep their current pixels while the web app adopts it first.

## Usability goals

An interface is effective (it completes the task), efficient (few steps), engaging (calm and focused), error tolerant (nothing irreversible happens by accident) and easy to learn (the first edit needs no instruction).

## Rules

1. **Visibility of status.** Every async surface has exactly one of five states: idle, loading, empty, error, success. Show the value only when it is true. A failed request never renders a success value.
2. **Match the user's language.** Use the product nouns — deck, card, snippet, review, streak. No internal names leak into copy.
3. **User control.** Every change is reversible or confirmed. A saved tab order has a reset; a graded review has a guarded back.
4. **Consistency.** One token source, one component API, one noun per control across web and mobile.
5. **Error prevention.** Prefer types and disabled states that make an invalid action unrepresentable over a warning after the fact.
6. **Recognition over recall.** An icon carries its noun as an accessible label. A control shows the value it holds.
7. **Minimalist density.** The work takes 60% of the space, the controls 30%, the state 10%. Hairlines and space separate things; cards are a last resort.
8. **Recoverable errors.** An error names the operation that failed, the stated cause when known, and one next action.
9. **Accessibility.** 44px minimum targets, keyboard reach in DOM order, a visible focus ring, labels for every control, reduced motion honoured, Dynamic Type never clamped.

## Copy

A string is a noun, a value, or a command of at most two words. No second person, no instruction, no roadmap state, no apology, no exclamation. Calm lowercase.

`READY · 12 DUE` is right. `You're all set! Let's get started` is wrong.

## Verification

Each rule maps to a scenario in `openspec/changes/platform-v2-monorepo/specs/interaction-foundation/spec.md`. The web app's first page is the proof surface: a real browser screenshot and a keyboard pass ship with the slice. An untested rule is a note, not a guarantee.
