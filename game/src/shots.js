// Staged scenes for the store screenshots, chosen with ?shot=<name>&seed=<n>. Each scene is
// built by driving the real Game — placing buildings, stocking the pack, setting the clock
// and weather — so a screenshot is a true render of the shipped game, not a mock-up.

import { TILE, TERRAIN } from './config.js';
import { tileAt } from './worldgen.js';
import { makeAnimal } from './animals.js';
import { ACHIEVEMENTS } from './items.js';

function freeTileNear(game, tx, ty, radius = 6) {
  for (let r = 0; r <= radius; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const x = tx + dx;
        const y = ty + dy;
        if (x < 1 || y < 1 || x >= 71 || y >= 71) continue;
        if (tileAt(game.world, x, y) === TERRAIN.WATER) continue;
        if (game.buildings.some((b) => b.tx === x && b.ty === y)) continue;
        if (game.nodes.some((n) => !n.depleted && n.tx === x && n.ty === y)) continue;
        return { tx: x, ty: y };
      }
    }
  }
  return null;
}

function build(game, kind, nearTx, nearTy, store = 0) {
  const spot = freeTileNear(game, nearTx, nearTy);
  if (!spot) return null;
  const b = { kind, tx: spot.tx, ty: spot.ty, x: (spot.tx + 0.5) * TILE, y: (spot.ty + 0.5) * TILE, store, builtDay: game.day };
  game.buildings.push(b);
  return b;
}

function stock(game, items) {
  for (const [id, n] of Object.entries(items)) game.addItem(id, n);
}

function explore(game, radiusTiles) {
  const cx = Math.floor(game.player.x / TILE);
  const cy = Math.floor(game.player.y / TILE);
  for (let ty = cy - radiusTiles; ty <= cy + radiusTiles; ty += 1) {
    for (let tx = cx - radiusTiles; tx <= cx + radiusTiles; tx += 1) {
      if (tx < 0 || ty < 0 || tx >= 72 || ty >= 72) continue;
      game.explored[ty * 72 + tx] = 1;
    }
  }
}

function buildCamp(game) {
  const st = game.world.spawnTile;
  build(game, 'campfire', st.tx + 1, st.ty);
  build(game, 'leanTo', st.tx - 2, st.ty - 1);
  build(game, 'workbench', st.tx + 2, st.ty + 1);
  build(game, 'storageBox', st.tx - 1, st.ty + 2);
}

const SCENES = {
  // 1 — the cover: morning light on a young camp, the survivor at the fire, game in reach.
  cover(game) {
    game.day = 1;
    game.hour = 9.6;
    game.dayWeather = { morning: 'clear', evening: 'cloudy' };
    buildCamp(game);
    stock(game, { log: 6, stone: 4, berry: 5, fiber: 3, stoneAxe: 1, cleanWater: 2, waterskin: 1 });
    game.stats.gathered = 14;
    const deer = makeAnimal(game.rng, 'deer', game.player.x + 150, game.player.y - 90);
    game.animals.push(deer);
    explore(game, 16);
    game.say('Day 1. The wreck is behind you; the valley is not.');
  },

  // 2 — camp life on day 4: the pack open over a stocked camp, garden and rack producing.
  camp(game) {
    game.day = 4;
    game.hour = 15.2;
    game.dayWeather = { morning: 'clear', evening: 'rain' };
    buildCamp(game);
    const st = game.world.spawnTile;
    build(game, 'dryingRack', st.tx + 3, st.ty - 1);
    build(game, 'gardenPlot', st.tx - 3, st.ty + 1, 3);
    build(game, 'snareTrap', st.tx + 1, st.ty + 3, 1);
    build(game, 'bed', st.tx - 2, st.ty + 2);
    build(game, 'rainCollector', st.tx + 3, st.ty + 2, 2);
    stock(game, {
      log: 14, stone: 9, flint: 3, fiber: 8, clay: 4, scrap: 2, feather: 3, hide: 2,
      berry: 9, mushroom: 4, herb: 5, honey: 1, rawMeat: 3, cookedMeat: 2, driedMeat: 2,
      cleanWater: 4, stoneAxe: 1, stonePick: 1, woodSpear: 1, waterskin: 1, bandage: 1, fiberWrap: 1,
    });
    game.stats.gathered = 86;
    game.stats.crafted = 11;
    game.stats.built = 8;
    game.panel = 'inventory';
    explore(game, 18);
  },

  // 3 — the storm night: rain, lightning weather, firelight against the dark, wolf at the edge.
  storm(game) {
    game.day = 9;
    game.hour = 21.4;
    game.dayWeather = { morning: 'rain', evening: 'storm' };
    buildCamp(game);
    const st = game.world.spawnTile;
    build(game, 'torchPost', st.tx + 2, st.ty - 2);
    build(game, 'shelterFrame', st.tx - 3, st.ty);
    stock(game, { log: 9, berry: 4, cookedMeat: 2, cleanWater: 2, stoneAxe: 1, simpleBow: 1, arrow: 7, torch: 1, waterskin: 1, hideCloak: 1 });
    game.player.health = 88;
    game.player.hunger = 58;
    game.player.warmth = 47;
    const wolf = makeAnimal(game.rng, 'wolf', game.player.x + 104, game.player.y + 34);
    wolf.state = 'wander'; // circling the firelight, in plain sight, not yet committed
    wolf.stateTime = 999;
    wolf.attackCooldown = 999; // it closes in and looms; it does not lunge mid-portrait
    wolf.angle = Math.PI * 0.55;
    game.animals.push(wolf);
    const wolf2 = makeAnimal(game.rng, 'wolf', game.player.x - 168, game.player.y - 118);
    wolf2.state = 'wander';
    wolf2.stateTime = 999;
    wolf2.attackCooldown = 999;
    game.animals.push(wolf2);
    explore(game, 16);
    game.say('Something is circling the firelight.');
  },

  // 4 — deep winter: day 14 on the snowfield, cloaked, the last camp before rescue.
  winter(game) {
    game.day = 14;
    game.hour = 11.3;
    game.dayWeather = { morning: 'snow', evening: 'snow' };
    // Move the survivor north into a real snowfield: the snowiest 7x7 patch in the
    // northern half, so the camp sits in open white rather than on a stray drift.
    let best = null;
    for (let ty = 4; ty < 40; ty += 1) {
      for (let tx = 6; tx < 66; tx += 1) {
        if (tileAt(game.world, tx, ty) !== TERRAIN.SNOW) continue;
        let snow = 0;
        for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) {
          if (tileAt(game.world, tx + dx, ty + dy) === TERRAIN.SNOW) snow += 1;
        }
        const drift = Math.abs(tx - 34) + Math.abs(ty - 12);
        const score = snow * 10 - drift;
        if (!best || score > best.score) best = { tx, ty, score };
      }
    }
    if (best) {
      game.player.x = (best.tx + 0.5) * TILE;
      game.player.y = (best.ty + 0.5) * TILE;
      game.camera.x = game.player.x;
      game.camera.y = game.player.y;
      build(game, 'campfire', best.tx + 1, best.ty);
      build(game, 'shelterFrame', best.tx - 2, best.ty - 1);
      build(game, 'storageBox', best.tx + 2, best.ty + 1);
    } else {
      buildCamp(game);
    }
    stock(game, { log: 11, driedMeat: 4, preserve: 2, cookedMeat: 3, cleanWater: 3, stoneAxe: 1, simpleBow: 1, arrow: 9, hideCloak: 1, waterskin: 1, bandage: 2 });
    game.player.warmth = 63;
    game.player.hunger = 66;
    game.stats.gathered = 240;
    game.stats.built = 14;
    const fox = makeAnimal(game.rng, 'fox', game.player.x + 130, game.player.y + 60);
    game.animals.push(fox);
    explore(game, 16);
    game.say('Day 14. Two more dawns. The cold is done negotiating.');
  },
};

export function applyShot(game, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  game.screen = 'play';
  game.toasts.length = 0;
  game.messageT = 0;
  scene(game);
  // Goals were rolled for day 1 at construction; rebase their progress to the staged
  // totals so the HUD shows honest partial progress instead of overflow.
  game.dayStartStats = { ...game.stats };
  const first = game.goals[0];
  if (first) game.stats[first.metric] = (game.stats[first.metric] ?? 0) + Math.ceil(first.target / 2);
  for (const a of ACHIEVEMENTS) {
    if ((game.stats[a.metric] ?? 0) >= a.target) game.achievementsDone.add(a.id);
  }
  return true;
}
