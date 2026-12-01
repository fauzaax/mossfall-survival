[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/fauzaax/mossfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/fauzaax/mossfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Mossfall — Survive the Hollow

A 2D top-down survival game in a forest hollow that forgets the sun. Gather
wood, stone and berries by day, build a campfire before dark, and survive five
nights of wolves.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). No build step, no network — every file the game loads
is under `game/`.

- **WASD / arrows** — move
- **Mouse** — aim, **click** — chop, mine, gather, fight
- **Q** — eat the best food you carry
- **1** campfire (3 wood + 2 stone) · **2** spike wall (4 wood) · **3** spear (2 wood + 1 stone) · **4** torch (1 wood + 1 fiber)
- **P** pause · **M** mute · **R** restart after the end

Stand near a lit campfire with raw food and it cooks itself. Feed a fire wood
(click it) to keep it burning — its light is what holds the wolves back.

## The game

- A full day/night cycle: daylight for gathering, dusk to get to firelight,
  nights when hollow wolves hunt in packs.
- Health and hunger readouts, a small inventory (wood, stone, fiber, berries,
  mushrooms, meat, cooked meals), and a day counter: survive 5 nights to win.
- Gathering that leads to crafting that answers a danger: trees give wood,
  rocks give stone, bushes give berries, and a campfire's light repels wolves
  while a spear ends them.
- Original art, sounds and names, drawn and synthesized in code.

## Layout

- `game/` — the playable game as static files (`index.html` + `src/*.js`)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game's own code (see `shots.json`)
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from the kit

## License

MIT — see `LICENSE`.
