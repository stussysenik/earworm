# Journal

Append-only. A changed mind is a new entry marking the old one superseded.

## 2026-11-15 — Mock attempt 2: SLEEVE & STAGE system (supersedes attempt 1)

- Attempt 1 (single dark "listening room", Fraunces + green accent) is superseded. Owner asked for: light AND dark mode, proper design system + typography, personality like Bandcamp / a custom SoundCloud — via skills.
- New direction: riso-zine indie radio — warm paper (SLEEVE #F6F1E7/#FFFDF6) and espresso listening room (STAGE #16110D/#1F1A15), one tangerine accent (#FF4F04 light / #FF6A1F dark) on the single primary action, grading hues only on grading buttons. Type: Bricolage Grotesque (display) · Spline Sans (UI) · Space Mono (tape labels). Fingerprints: ink grain overlay, rotated dashed tape labels, hard offset shadows in Sleeve, soft depth in Stage.
- Deliverable: `docs/mocks/2026-11-15-spotify-memorizer/mock.html` + `shot.png` — frame 00 system board (both palettes, type scale, atoms, 5 principles) + frames 01–05 (login/overview/review×2/settings), each screen shown in one mode to prove re-skinning.
- Skills used: `refactoring-ui` (hierarchy/one-accent/grey checks) + `frontend-design` (bold direction, anti-generic).
- Caveat recorded: not every screen is rendered in both modes in one comp; tokens are declared twice via .sleeve/.stage classes to make the re-skin mechanical.
- Undo: delete `docs/mocks/2026-11-15-spotify-memorizer/`.

## 2026-11-15 — Mock: Earworm mobile interface (attempt 1)

- Deliverable: throwaway HTML comp of the app direction, pre-production — `docs/mocks/2026-11-15-spotify-memorizer/mock.html` + `shot.png`.
- Context: prior art `stussysenik/spotify-music-memorizer` (Next.js web, next-auth + Spotify, NEW/AGAIN/GOOD SM-lite decks) and `stussysenik/spotify-lyrics-game` (SvelteKit multiplayer, unrelated). This comp re-platforms that concept to Expo + FSRS.
- Direction chosen by owner: dark "listening room" (direction A) — near-black stage, artwork-led, accent #1DB954 on the single primary action. Direction B (warm paper "study deck") considered and set aside by owner pick-by-omission; revisitable.
- Screens shown: 01 login, 02 deck overview (1,240-song scale, virtualized list), 03 review — listening, 04 review — reveal & grade (FSRS four buttons with interval previews), 05 settings — segment strategy ("one per song" vs "all segments", live card counts).
- Tokens proposed, not adopted: bg #0E0F11, panel #16181B, ink #F4F2EC, muted #9A9DA3, Fraunces italic display + Inter UI + JetBrains Mono labels.
- Open before production: YouTube-as-audio path vs ToS/App-Store risk; Spotify OAuth scope flow; whether mock tokens get adopted as the app's real tokens.
- Undo: delete `docs/mocks/2026-11-15-spotify-memorizer/`.
