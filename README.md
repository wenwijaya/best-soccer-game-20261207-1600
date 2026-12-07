# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/wenwijaya/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/wenwijaya/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunset Strikers — a five-a-side soccer game under the lights. Ember FC take on Azure Rovers in a two-minute Sunset Cup Final: pass, sprint, shoot, and beat the keeper before the full-time whistle. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — the game is plain static files under `game/`.

## How to play

- **WASD / arrow keys** — move your player (gold ring)
- **SHIFT** — sprint (drains stamina, shown bottom-left)
- **SPACE** — pass to the teammate nearest your mouse
- **CLICK** — shoot toward the click point (shots rise off the grass)
- **TAB / Q** — switch to the teammate nearest the ball
- **P** — pause · **R** — restart · **M** — mute

Two minutes on the clock, goals reset to a kick-off, and the match ends with a full-time screen. The crowd jumps when a goal goes in, confetti falls, and every sound is synthesised live with WebAudio — no audio files shipped.

## Layout

- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` — the page
- `game/src/config.js` — pitch, teams, timings and tuning
- `game/src/audio.js` — synthesised whistle, kicks, cheers
- `game/src/physics.js` — ball, dribbling, passing, shooting, posts
- `game/src/ai.js` — formations, pressing, marking, goalkeepers
- `game/src/match.js` — clock, score, phases, celebrations, scenes
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — stadium, pitch, players, scoreboard, banners
- `game/src/main.js` — boot and game loop
- `serve.ts` — tiny static server for local play
- `screenshots/` — real renders of the game in headless Chromium

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
