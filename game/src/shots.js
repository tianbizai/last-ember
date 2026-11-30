// Screenshot scenes behind ?shot=cover|camp|storm|winter (with &seed=N). Each stages a real
// game in progress — a built camp, stocked pack, placed wildlife — so the frame is what play
// actually looks like, and the same seed always gives the same frame.
import { T } from './config.js';
import { key } from './world.js';

function stock(game, items) {
  for (const [id, n] of Object.entries(items)) game.addItem(id, n, true);
}
function place(game, kind, dx, dy) {
  const x = Math.floor(game.player.x) + dx; const y = Math.floor(game.player.y) + dy;
  if (game.world.tileAt(x, y) === T.WATER) return;
  game.world.nodes.delete(key(x, y));
  game.structures.push({ id: 900 + game.structures.length, kind, x, y });
}
function bringAnimal(game, species, dx, dy) {
  const a = game.world.animals.find((an) => an.species === species);
  if (a) { a.x = game.player.x + dx; a.y = game.player.y + dy; }
}
function clearAround(game, r = 3) {
  for (let y = Math.floor(game.player.y) - r; y <= Math.floor(game.player.y) + r; y += 1) {
    for (let x = Math.floor(game.player.x) - r; x <= Math.floor(game.player.x) + r; x += 1) {
      game.world.nodes.delete(key(x, y));
    }
  }
}

export function setupShot(game, ui, name) {
  const p = game.player;
  if (name === 'cover') {
    // Sunset over a fresh camp, seen behind the title card.
    clearAround(game);
    place(game, 'campfire', 1, 1);
    place(game, 'leanTo', -2, 0);
    game.minute = 15 * 60 + 30;
    game.weatherId = 'clear';
    bringAnimal(game, 'deer', 6, -3);
    bringAnimal(game, 'rabbit', -5, 3);
    return 'title';
  }
  if (name === 'camp') {
    // Day 6, high summer: a working homestead, pack open.
    game.day = 6; game.minute = 10 * 60 + 20; game.weatherId = 'clear';
    clearAround(game, 4);
    place(game, 'campfire', 0, 2);
    place(game, 'tent', -3, 0);
    place(game, 'workbench', 2, -1);
    place(game, 'farm', 3, 2);
    place(game, 'collector', -2, 2);
    place(game, 'rack', 3, 0);
    place(game, 'fence', -1, -2); place(game, 'fence', 0, -2); place(game, 'fence', 1, -2);
    stock(game, {
      wood: 24, stone: 11, fiber: 9, berry: 7, rawMeat: 3, cookedMeat: 2, fish: 2, hide: 3,
      herb: 5, mushroom: 4, water: 3, stoneAxe: 1, spear: 1, fishingRod: 1, waterskin: 1, bandage: 1,
    });
    game.equip.tool = 'stoneAxe'; game.equip.weapon = 'spear';
    game.counters.built = 7; game.counters.gathered = 86; game.counters.cooked = 5;
    p.satiety = 72; p.thirst = 64; p.warmth = 88;
    bringAnimal(game, 'deer', 7, 3);
    bringAnimal(game, 'rabbit', -6, -3);
    ui.open('inventory');
    return 'play';
  }
  if (name === 'storm') {
    // Day 8, night storm at the lake: wolves close in, crafting by firelight.
    game.day = 8; game.minute = 20 * 60 + 45; game.weatherId = 'storm';
    clearAround(game);
    place(game, 'campfire', 1, 0);
    place(game, 'tent', -2, -1);
    place(game, 'workbench', 0, 2);
    stock(game, {
      wood: 14, stone: 6, fiber: 6, hide: 4, herb: 3, mushroom: 5, rawMeat: 2, water: 2,
      steelSpear: 0, spear: 1, bow: 1, torch: 1, furHat: 1, bandage: 2, tonic: 1,
    });
    game.inv.delete('steelSpear');
    game.equip.weapon = 'bow'; game.equip.clothes = ['furHat'];
    p.hp = 78; p.satiety = 55; p.thirst = 47; p.warmth = 52;
    bringAnimal(game, 'wolf', 4, 1);
    bringAnimal(game, 'wolf', 5, -2);
    bringAnimal(game, 'boar', -6, 3);
    ui.open('craft');
    return 'play';
  }
  // winter: Day 14, a cabin in the snow, field guide open.
  game.day = 14; game.minute = 11 * 60 + 5; game.weatherId = 'snow';
  // Winter has buried the home valley by day 14: repaint the camp's neighbourhood as
  // snowfield (the lake stays open water), so the frame reads as deep winter wherever the
  // seed put the camp. A few pines go in for silhouette.
  const cx = Math.floor(p.x); const cy = Math.floor(p.y);
  for (let y = cy - 15; y <= cy + 15; y += 1) {
    for (let x = cx - 15; x <= cx + 15; x += 1) {
      if (x < 2 || y < 2 || x > 69 || y > 69) continue;
      if (game.world.tileAt(x, y) !== T.WATER) game.world.tiles[y * 72 + x] = T.SNOW;
    }
  }
  for (const [dx, dy] of [[-6, -4], [5, -5], [7, 3], [-8, 2], [-4, 6], [9, -2]]) {
    const x = cx + dx; const y = cy + dy;
    if (!game.world.nodes.has(key(x, y))) {
      game.world.nodes.set(key(x, y), { id: 500 + x, kind: 'pine', x, y, hp: 6, maxHp: 6, regrowDay: 0, variant: 1 });
    }
  }
  clearAround(game, 4);
  place(game, 'cabin', -3, -1);
  place(game, 'campfire', 1, 1);
  place(game, 'furnace', 3, -1);
  place(game, 'storage', 3, 1);
  place(game, 'trap', -2, 2);
  stock(game, {
    wood: 31, stone: 18, ironOre: 5, jerky: 6, stew: 2, cookedMeat: 3, water: 4, honey: 2,
    steelAxe: 1, steelSpear: 1, furCoat: 1, furHat: 1, furBoots: 1, salve: 1, emberShard: 1,
  });
  game.equip.tool = 'steelAxe'; game.equip.weapon = 'steelSpear';
  game.equip.clothes = ['furCoat', 'furHat', 'furBoots'];
  game.counters.kills = 14; game.counters.built = 11; game.counters.gathered = 240;
  for (const s of ['biomes', 'animals', 'items', 'nodes']) { /* codex seeded below */ }
  for (const b of ['2', '3', '4', '6', '8']) game.discover('biomes', b);
  for (const a of ['rabbit', 'deer', 'boar', 'wolf', 'fox', 'goose', 'fish']) game.discover('animals', a);
  for (const n of ['oak', 'pine', 'rock', 'bush', 'herbPatch', 'shrooms', 'ironRock']) game.discover('nodes', n);
  game.events = game.events.filter((e) => e.kind !== 'toast');
  p.warmth = 84; p.satiety = 68;
  bringAnimal(game, 'fox', 5, -2);
  bringAnimal(game, 'wolf', -7, 2);
  ui.open('codex');
  return 'play';
}
