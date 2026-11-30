// World generation: one seeded valley of 72x72 tiles. Two fbm fields (elevation, moisture),
// a north-south cold gradient and a bowl-shaped rim decide the nine terrains; then the twelve
// gatherable node kinds are scattered on the terrains they belong to, and the crash site is
// cleared on open grass with the wreckage the survivor picks through on day 1.

import { WORLD_W, WORLD_H, TILE, TERRAIN } from './config.js';
import { makeNoise2D, hash2 } from './rng.js';
import { NODE_TYPES } from './items.js';

const NODE_DENSITY = {
  berryBush: 0.055, oakTree: 0.34, pineTree: 0.34, rockPile: 0.16, flintSeam: 0.1,
  herbPatch: 0.09, mushroomRing: 0.07, reedBed: 0.3, clayBank: 0.14, beehive: 0.02,
  carcass: 0.006, wreckScrap: 0,
};

function shapeTerrain(elev, moist, tx, ty) {
  const north = 1 - ty / WORLD_H; // 1 at the top edge: the cold end of the valley
  if (elev < 0.335) return TERRAIN.WATER;
  if (elev < 0.365) return TERRAIN.SAND;
  if (elev > 0.72 || (north > 0.78 && elev > 0.52)) return TERRAIN.SNOW;
  if (elev > 0.63) return TERRAIN.ROCK;
  if (elev < 0.44 && moist > 0.6) return TERRAIN.SWAMP;
  if (moist > 0.56 && elev > 0.45) return TERRAIN.PINE;
  if (moist > 0.47) return TERRAIN.FOREST;
  if (moist > 0.38 && hash2(tx, ty, 77) > 0.45) return TERRAIN.MEADOW;
  return TERRAIN.GRASS;
}

/** Generates { tiles, nodes, spawn } for a seed. Pure: the same seed always gives this valley. */
export function generateWorld(seed) {
  const elevNoise = makeNoise2D(seed * 3 + 11);
  const moistNoise = makeNoise2D(seed * 7 + 41);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  for (let ty = 0; ty < WORLD_H; ty += 1) {
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const dx = (tx - cx) / cx;
      const dy = (ty - cy) / cy;
      const rim = Math.max(0, Math.sqrt(dx * dx + dy * dy) - 0.72) * 0.55; // mountains wall the valley in
      const elev = elevNoise.fbm(tx / 15, ty / 15, 4) * 0.82 + rim + hash2(tx, ty, 5) * 0.03;
      const moist = moistNoise.fbm(tx / 11 + 40, ty / 11 + 40, 3);
      tiles[ty * WORLD_W + tx] = shapeTerrain(elev, moist, tx, ty);
    }
  }

  // The crash site: open grass a little south of centre, with a clearing kept node-free.
  let spawnTx = Math.floor(cx);
  let spawnTy = Math.floor(cy + 6);
  outer: for (let r = 0; r < 20; r += 1) {
    for (let ty = Math.floor(cy) - r; ty < cy + 14; ty += 1) {
      for (let tx = Math.floor(cx) - r; tx < cx + r; tx += 1) {
        if (tx < 3 || ty < 3 || tx >= WORLD_W - 3 || ty >= WORLD_H - 3) continue;
        if (tiles[ty * WORLD_W + tx] === TERRAIN.GRASS) {
          spawnTx = tx;
          spawnTy = ty;
          break outer;
        }
      }
    }
  }
  for (let ty = spawnTy - 2; ty <= spawnTy + 2; ty += 1) {
    for (let tx = spawnTx - 2; tx <= spawnTx + 2; tx += 1) {
      if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) continue;
      const t = tiles[ty * WORLD_W + tx];
      if (t !== TERRAIN.WATER) tiles[ty * WORLD_W + tx] = TERRAIN.GRASS;
    }
  }

  // Scatter nodes on their home terrains, never on the crash clearing or in deep water.
  const nodes = [];
  for (let ty = 1; ty < WORLD_H - 1; ty += 1) {
    for (let tx = 1; tx < WORLD_W - 1; tx += 1) {
      if (Math.abs(tx - spawnTx) <= 2 && Math.abs(ty - spawnTy) <= 2) continue;
      const terrain = tiles[ty * WORLD_W + tx];
      for (const [type, def] of Object.entries(NODE_TYPES)) {
        if (!def.terrains.includes(terrain)) continue;
        const density = NODE_DENSITY[type] ?? 0.03;
        if (hash2(tx, ty, 1000 + type.length * 131 + type.charCodeAt(0)) < density) {
          nodes.push(makeNode(type, tx, ty));
          break; // one node per tile
        }
      }
    }
  }
  // The wreck itself: four scrap piles and a carcass around the clearing.
  const wreckOffsets = [[-2, -1], [2, 0], [-1, 2], [1, -2]];
  for (const [ox, oy] of wreckOffsets) nodes.push(makeNode('wreckScrap', spawnTx + ox, spawnTy + oy));
  nodes.push(makeNode('carcass', spawnTx + 3, spawnTy + 3));

  return {
    tiles,
    nodes,
    spawn: { x: (spawnTx + 0.5) * TILE, y: (spawnTy + 0.5) * TILE },
    spawnTile: { tx: spawnTx, ty: spawnTy },
  };
}

function makeNode(type, tx, ty) {
  const def = NODE_TYPES[type];
  return {
    type,
    tx,
    ty,
    x: (tx + 0.5) * TILE,
    y: (ty + 0.5) * TILE,
    hitsLeft: def.hits,
    depleted: false,
    regrowOnDay: 0,
    sway: hash2(tx, ty, 31) * Math.PI * 2,
  };
}

export const tileAt = (world, tx, ty) => {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TERRAIN.ROCK;
  return world.tiles[ty * WORLD_W + tx];
};
export const tileAtPixel = (world, x, y) => tileAt(world, Math.floor(x / TILE), Math.floor(y / TILE));
