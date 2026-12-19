# Sky Rings — Canyon Flight

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/sisyphus-19/sky-rings/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/sisyphus-19/sky-rings/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A complete browser flight game built for the
[make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261219-1200).

Thread **12 glowing rings** down a sunset canyon in a chase view, watch your
altitude, airspeed and heading on lit instruments, manage throttle, fuel and
hull through rising crosswinds — then grease the landing on the home strip.

## Play

Open `game/index.html` through any static server, or:

```sh
node serve.ts        # http://localhost:8080
```

- **← → / A D** bank · **↑ ↓** climb / dive · **W / S** throttle
- **Mouse or touch drag** steers · **Space** boost · **P** pause · **M** mute · **R** restart
- Clean rings build a streak multiplier and top up fuel a touch.
- Scraping the canyon floor costs hull; stall if you fly too slow.
- Land slow and level on the lit runway to finish the sortie and earn a pilot grade.

## Structure

- `game/src/world.js` — canyon terrain, rings, runway, scenery
- `game/src/flight.js` — aircraft physics: bank, pitch, stall, wind, landing
- `game/src/render.js` — chase-camera scene and the aircraft
- `game/src/hud.js` — instrument tapes, compass, guidance, title/debrief screens
- `game/src/input.js` — keyboard, mouse and touch controls
- `game/src/audio.js` — synthesized engine and effects (no audio files)
- `game/src/main.js` — game state, scoring, mission flow
- `main.ts` — writes the hand-in dossier with the kit's `buildDossier`

No build step, no network requests: every file the game loads lives under `game/`.
MIT licensed.
