# 阳光菜圃 Sunny Patch

[![best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200/)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/1556301539-dot/gardening-game-20261202/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200/)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/1556301539-dot/gardening-game-20261202/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200/)

A complete original gardening game for the [best-gardening-game-20261201-2200](https://make.fun/c/best-gardening-game-20261201-2200/) bounty. It plays offline in a desktop browser from its own static files — no network requests, no libraries.

## The game

You run a four-bed garden across 40 days and four seasons. Till the grass, sow seeds, water every day, harvest what's ripe, and sell it at the daily market. Crops pay off on different schedules — lettuce is quick cash in two days, a pumpkin takes five but pays best — and every crop has a season where it grows twice as fast and sells for 40% more. Rain waters everything for free; a sunny spell dries the beds out. Reach **800 gold by the end of day 40** to win.

- **4 beds × 6 plots**, crops at four growth stages: seed, sprout, growing, mature
- **4 crops**: lettuce (2 days), carrot (3), tomato (4), pumpkin (5)
- **Tools**: hoe, seeds, watering can (8 charges a day), harvest basket
- **Season calendar** with the day marked, weather forecast, daily market prices
- **A clean day end**: every evening shows what matured and what's coming tomorrow
- Original canvas art and WebAudio synth sounds, all drawn and played by the game's own code

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

Mouse and keyboard (1–4 switch tools, E ends the day, S sells the basket, M mutes).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library.

## Layout

- `game/index.html` — the page
- `game/src/main.js` — boot, loop, input wiring, `?shot=` hook
- `game/src/config.js` — crops, seasons, prices, board geometry, palette
- `game/src/state.js` — the whole game in one object
- `game/src/sim.js` — the rules: till, sow, water, harvest, sell, day end
- `game/src/render.js` — every pixel: beds, plants, calendar, sidebar, screens
- `game/src/input.js` — pointer and keyboard
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/shots.js` — staged screenshot scenes played by a real autopilot
- `game/src/random.js` — seeded RNG

## License

MIT — see [LICENSE](LICENSE).
