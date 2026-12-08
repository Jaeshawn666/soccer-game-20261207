# Neon Cup Soccer

![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Jaeshawn666/soccer-game-20261207/rank.svg)
![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Jaeshawn666/soccer-game-20261207/reward.svg)

Entry for the make.fun bounty
[best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600)
($100, 50 paid places, closes 2026-12-08 16:00 UTC / Dec 9 00:00 CST).

Repository: `Jaeshawn666 / soccer-game-20261207`.

## The game

Top-down 2D arcade soccer, 5v5, 120 seconds: **Azure FC** (blue, you) vs
**Crimson FC** (red, AI) in the Neon Cup final. Everything is drawn with
canvas vector shapes and tiny WebAudio beeps — no network, no libraries,
no external assets — so it plays offline from static files.

- **Move** with WASD or the arrow keys. You always control the blue
  outfield player nearest the ball (white pulsing ring).
- **Aim** with the mouse, **shoot** with click or Space, **pass** with
  Shift or J (to the furthest-upfield teammate).
- **Enter** kicks off from the title screen; **R** restarts from full time.
- Dribbling, shooting from the attacking third, a keeper who tracks the
  line, comes off it to smother slow balls and punts clear, goal
  celebrations with a jumping crowd, and a full-time whistle with
  confetti and the result.

## Play it

Serve it locally with `node serve.ts`, then open http://localhost:8080
— or open `game/index.html` directly in a desktop browser.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `game/` — the playable game as static files (`index.html` plus ES
  modules under `src/`).
- `game/src/` — one job each: `config.js` (tuning, palette, teams),
  `random.js` (seeded RNG), `input.js` (keyboard + mouse),
  `physics.js` (ball, dribbling, shooting, goals),
  `ai.js` (formations, keeper, chasing and shooting),
  `render.js` (pitch, crowd, players, scoreboard, overlays),
  `shots.js` (deterministic `?shot=` scenes),
  `main.js` (title / playing / goal / full-time state machine).
- `screenshots/` — real renders of the game's own code, via
  `?shot=start|play|goal|end&seed=1`.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
