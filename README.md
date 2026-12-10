# When the Mountain Calls — 9 regions, 3 quests, 11 gear, every encounter priced

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/aam110/makefun-mountain-calls-20261211-0134/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/aam110/makefun-mountain-calls-20261211-0134/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser ASCII roguelike. One adventurer `@` crosses a
seeded mountain pass of **nine connected regions**, one keyboard turn at a
time. Each seed sets a single quest — recover a relic, break a curse, or
drive out a beast — and a **true clue** points the way. The gear you find
gets you past the danger, and **the pass changes when you turn back
through it**. Death ends the run.

## The priced ordinary encounter

Every ordinary encounter shows the foe's telegraphed intent **and three
answers with their exact prices side by side** — HP, stamina, and noise:

- **1. Shove** — 0 HP, +1 stamina, +2 noise (or +1 with Quiet Boots)
- **2. Throw torch** — 0 HP with a Torch, +2 stamina, +0 noise
- **3. Brace** — 2 HP, +0 stamina, −1 noise

Noise is a second resource: loud moves wake the pass, and at noise 10
every foe in the region turns **ALERT**. Gear shapes every decision —
Rope crosses the chasm, Pitons climb the ice wall, the Lantern lights the
dark relic chamber, Quiet Boots muffle your steps.

## Play

Open `game/index.html` in a desktop browser (no network needed) or serve
`game/` with any static server. Arrows / WASD / HJKL move (one turn each),
`M` shows the map of all nine regions, `1–3` answer encounters, `E` eats
rations, `R` starts a new run. Add `?seed=<name>` for a different pass, or
`?shot=0..3` to jump to a staged game state.

## Screenshots

1. `1-cover.jpg` — a priced encounter: Gargoyle Warden, intent STRIKE,
   three answers with exact costs, full side panel.
2. `2-map.jpg` — the nine-region pass, quest, and true clue.
3. `3-return.jpg` — the same region before and after: the bridge fell,
   a rockslide blocks the hall, the patrols moved.
4. `4-end.jpg` — the run's end: relic recovered, run stats, route replay.

## Art

Pure ASCII — no itch.io art used. Every glyph is drawn in code on a
Canvas 2D grid; there are no image, audio, or font files in this game.

## Files

- `game/index.html` + `game/src/rng.js` (seeded random) +
  `game/src/world.js` (nine regions, quests, gear, changed pass) +
  `game/src/render.js` (Canvas ASCII frame, HUD, minimap) +
  `game/src/game.js` (turn loop, priced encounters, win/death)
- `main.ts` — the hand-in program (Node stdlib only)
- `vendor/makefun-game.ts` — the make.fun game library, unchanged
- `screenshots/` — four real renders of the game's own code
