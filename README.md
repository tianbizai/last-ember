# last-ember

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/tianbizai/last-ember/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/tianbizai/last-ember/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Last Ember — 15 Days in the Wildwood** is a complete wilderness survival game in vanilla
JavaScript and canvas, with zero dependencies. Your plane went down in a valley that appears on
no map. Rescue flies out at dawn on **Day 16** — if you are still breathing. Chop, hunt, build
and endure: spring rains, summer storms, autumn frosts, and a winter that does not forgive the
unprepared.

## The world

- **One living valley, 72×72 tiles**, procedurally grown from a seed (value-noise elevation and
  moisture): lake and shore, grassland, oakwood, pinewood, crags, snowfield, fen and meadow —
  9 biome types with their own ambient temperatures, resources and dangers.
- **12 kinds of resource nodes** — oaks, pines, boulders, flint seams, ore veins, berry bushes,
  mushroom rings, herb patches, reeds, bee nests, clay pits and one ancient ruin that still
  holds ember shards. Harvested spots regrow after two days.
- **8 animal species** with distinct behaviour: rabbits and geese flee, deer graze, boars charge
  when cornered, wolves hunt in packs at night, and the bear hunts back. Fish school in the lake
  for anyone patient with a rod.

## The survival loop

- **Five stats** — health, food, water, warmth, stamina — drain against a real temperature
  model: season, time of day, weather, biome, wet clothing, wind chill and the warmth of fires
  and shelters all feed in. Freezing, starving or parched all kill, each with its own named end.
- **Day/night cycle** (a day is about six minutes) with true darkness: torches, campfires and
  furnaces carve pools of light out of the night, and storms bring lightning.
- **9 kinds of weather** — clear, rain, storm, fog, heatwave, frost, snowfall, blizzard, overcast —
  re-rolled daily with seasonal weights.
- **A 4-season calendar** across the 15 days: spring (1–4), summer (5–8), autumn (9–12) and
  winter (13–15), each announced as it turns.
- **Daily survival goals**: three fresh goals every morning (hunt, gather, cook, build, explore…)
  with supply-cache rewards for finishing all three.

## Crafting and building

- **25 recipes across 5 stations** — by hand, at the campfire, the workbench, the furnace and
  the drying rack: stone and steel tools, spears, a bow path through bone and sinew, torches,
  bandages and tonics, cooked dishes and trail rations, a waterskin, and four pieces of clothing
  whose warmth stacks for winter.
- **12 buildable structures**: campfire, lean-to, tent, log cabin, workbench, furnace, garden
  plot (grows berries overnight), drying rack, animal trap (catches game overnight), rain
  collector, wooden fence and storage chest — placed freely on the map with a live ghost preview.

## Progression and records

- **Field-guide codex with 46 entries** — places, resources, wildlife, recipes and structures,
  each discovered in play and logged with its own note.
- **20 feats** (achievements): first fire, first hunt, steel, a cabin of your own, ten fish,
  a bear, a blizzard survived, all four seasons seen, and more.
- **A real ending**: survive to the dawn of Day 16 for rescue, or fall earlier and read exactly
  how you did — days survived, distance walked, game hunted, fish caught, things crafted and
  built, discoveries and feats.
- **Save and continue**: the run autosaves to the browser and can be resumed from the title.
- **Procedural sound**: every chop, cast, craft and storm is synthesized with WebAudio — no
  audio files, no libraries, no network requests. The whole game is the static `game/` folder.

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | Move (Shift to sprint, at a stamina cost) |
| E | Interact — gather, chop, mine, fish, sleep, use a station |
| F | Attack the nearest animal |
| 1–6 | Quick-use the first pack items (eat / drink / heal) |
| I / C / B | Pack / Crafting / Building |
| X / T / H | Field guide / Feats / Help |
| Mouse | Aim building placement; click to build |
| Esc | Close panel / cancel placement |

## Run it

```sh
node serve.ts            # then open http://localhost:8080
```

Any static file server pointed at `game/` works just as well — it is plain HTML and ES modules.
To hand the entry in (copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` beside them):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The four screenshots show the title over a sunset camp, a day-6 homestead with the pack open,
a night storm with crafting by firelight, and a winter cabin camp with the field guide open.

---

<sub>Entered on [make.fun](https://make.fun/?ref=8xgy2v7r&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
