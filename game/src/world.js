// World generation: one 72x72 valley grown from a seed. Elevation and moisture noise carve
// out the lake, shore, grassland, two forests, the crags, the snowfield, the fen and the
// meadow; then resource nodes and wildlife are scattered by biome. No DOM, no canvas here.
import { ANIMALS, BIOMES, NODES, T, WORLD_H, WORLD_W } from './config.js';
import { Rng, makeNoise } from './random.js';

export const key = (x, y) => y * WORLD_W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H;

export function generateWorld(seed) {
  const rng = new Rng(seed);
  const elevNoise = makeNoise(new Rng(seed ^ 0x9e3779b9));
  const moistNoise = makeNoise(new Rng(seed ^ 0x85ebca6b));
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const decor = new Uint8Array(WORLD_W * WORLD_H); // per-tile decoration variant 0..7

  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      const dx = (x - WORLD_W / 2) / (WORLD_W / 2);
      const dy = (y - WORLD_H / 2) / (WORLD_H / 2);
      const edge = Math.max(Math.abs(dx), Math.abs(dy));
      const elev = elevNoise(x, y) - edge * 0.16 + (y < WORLD_H * 0.30 ? (WORLD_H * 0.30 - y) * 0.006 : 0);
      const moist = moistNoise(x, y);
      let tile;
      if (elev < 0.34) tile = T.WATER;
      else if (elev < 0.375) tile = T.SHORE;
      else if (elev > 0.78) tile = T.SNOW;
      else if (elev > 0.66) tile = T.CRAG;
      else if (moist < 0.30 && elev < 0.46) tile = T.FEN;
      else if (moist > 0.66) tile = T.PINE;
      else if (moist > 0.52) tile = T.FOREST;
      else if (moist > 0.44 && elev < 0.55) tile = T.MEADOW;
      else tile = T.GRASS;
      tiles[key(x, y)] = tile;
      decor[key(x, y)] = rng.int(0, 7);
    }
  }
  // The map border is a ring of high crags and snow: the valley is a bowl you cannot leave.
  for (let i = 0; i < WORLD_W; i += 1) {
    for (const [x, y] of [[i, 0], [i, 1], [i, WORLD_H - 1], [i, WORLD_H - 2], [0, i], [1, i], [WORLD_W - 1, i], [WORLD_W - 2, i]]) {
      tiles[key(x, y)] = (x + y) % 3 === 0 ? T.SNOW : T.CRAG;
    }
  }

  const tileAt = (x, y) => (inBounds(x, y) ? tiles[key(x, y)] : T.CRAG);
  // A clearing near the middle of the map: the crash site and the natural place to camp.
  let spawn = null;
  outer: for (let r = 0; r < 20; r += 1) {
    for (let y = WORLD_H / 2 - r; y < WORLD_H / 2 + r; y += 1) {
      for (let x = WORLD_W / 2 - r; x < WORLD_W / 2 + r; x += 1) {
        if (tileAt(x, y) === T.GRASS || tileAt(x, y) === T.MEADOW) { spawn = { x, y }; break outer; }
      }
    }
  }
  if (!spawn) spawn = { x: WORLD_W / 2, y: WORLD_H / 2 };
  for (let y = spawn.y - 2; y <= spawn.y + 2; y += 1) {
    for (let x = spawn.x - 2; x <= spawn.x + 2; x += 1) {
      if (inBounds(x, y) && tileAt(x, y) !== T.WATER) tiles[key(x, y)] = T.GRASS;
    }
  }

  // ---- resource nodes, scattered by biome
  const nodes = new Map();
  let nodeId = 1;
  function addNode(kind, x, y) {
    const def = NODES[kind];
    const id = nodeId; nodeId += 1;
    nodes.set(key(x, y), {
      id, kind, x, y, hp: def.hp, maxHp: def.hp, regrowDay: 0, variant: rng.int(0, 3),
    });
  }
  const density = { oak: 0.16, pine: 0.17, birch: 0.06, rock: 0.10, ironRock: 0.13, bush: 0.11, herbPatch: 0.10, shrooms: 0.08, reeds: 0.14, hive: 0.035, nutTree: 0.06 };
  for (let y = 2; y < WORLD_H - 2; y += 1) {
    for (let x = 2; x < WORLD_W - 2; x += 1) {
      if (Math.abs(x - spawn.x) <= 1 && Math.abs(y - spawn.y) <= 1) continue;
      const t = tileAt(x, y);
      if (t === T.WATER) continue;
      for (const [kind, chance] of Object.entries(density)) {
        if (NODES[kind].tiles.includes(t) && rng.chance(chance)) { addNode(kind, x, y); break; }
      }
    }
  }
  // One ruin, somewhere lonely: it holds the Ember Shard.
  const ruinSpots = [];
  for (let y = 4; y < WORLD_H - 4; y += 1) {
    for (let x = 4; x < WORLD_W - 4; x += 1) {
      const t = tileAt(x, y);
      if ((t === T.CRAG || t === T.FEN) && !nodes.has(key(x, y))) ruinSpots.push({ x, y });
    }
  }
  if (ruinSpots.length > 0) {
    const spot = ruinSpots[rng.int(0, ruinSpots.length - 1)];
    addNode('ruins', spot.x, spot.y);
  }
  // A starter grove near spawn so day one always has wood, berries and fiber in reach.
  const starter = [['oak', -3, -2], ['oak', 3, -3], ['bush', 2, 2], ['bush', -2, 3], ['reeds', 4, 1], ['herbPatch', -4, 0], ['rock', 4, -2]];
  for (const [kind, dx, dy] of starter) {
    const x = spawn.x + dx; const y = spawn.y + dy;
    if (inBounds(x, y) && tileAt(x, y) !== T.WATER && !nodes.has(key(x, y))) addNode(kind, x, y);
  }

  // ---- wildlife
  const animals = [];
  let animalId = 1;
  function addAnimal(species, x, y) {
    const def = ANIMALS[species];
    animals.push({
      id: animalId, species, x: x + 0.5, y: y + 0.5, hp: def.hp, maxHp: def.hp,
      state: 'idle', tx: x + 0.5, ty: y + 0.5, wait: rng.range(0, 3), atkCd: 0, hitFlash: 0,
    });
    animalId += 1;
  }
  const population = { rabbit: 16, fox: 7, goose: 8, deer: 12, boar: 8, wolf: 7, bear: 2 };
  const freeTiles = [];
  for (let y = 2; y < WORLD_H - 2; y += 1) {
    for (let x = 2; x < WORLD_W - 2; x += 1) {
      if (tileAt(x, y) !== T.WATER && !nodes.has(key(x, y))) freeTiles.push({ x, y, t: tileAt(x, y) });
    }
  }
  for (const [species, count] of Object.entries(population)) {
    const homes = freeTiles.filter((s) => ANIMALS[species].biomes.includes(s.t));
    for (let i = 0; i < count && homes.length > 0; i += 1) {
      const spot = homes[rng.int(0, homes.length - 1)];
      if (Math.abs(spot.x - spawn.x) < 6 && Math.abs(spot.y - spawn.y) < 6) continue;
      addAnimal(species, spot.x, spot.y);
    }
  }

  return {
    seed, tiles, decor, nodes, animals, spawn,
    tileAt,
    biomeAt(x, y) { return BIOMES[tileAt(x, y)]; },
    addAnimal,
    rng,
  };
}
