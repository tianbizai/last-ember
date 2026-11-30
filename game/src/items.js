// Last Ember's catalogue: every item, gatherable node, recipe, building, codex entry,
// achievement and daily goal. Pure data plus small lookup helpers; the simulation lives in
// game.js, the drawing in render.js.

// ---------------------------------------------------------------- items
// kind: material | food | drink | tool | weapon | gear | medicine
// food/drink/medicine carry the stat changes eating or using them applies.
export const ITEMS = {
  log: { name: 'Log', kind: 'material', color: '#8a6844' },
  stick: { name: 'Stick', kind: 'material', color: '#a8834f' },
  stone: { name: 'Stone', kind: 'material', color: '#9a978c' },
  flint: { name: 'Flint', kind: 'material', color: '#5c6068' },
  fiber: { name: 'Plant Fiber', kind: 'material', color: '#b5c26b' },
  plank: { name: 'Plank', kind: 'material', color: '#bd9257' },
  charcoal: { name: 'Charcoal', kind: 'material', color: '#33343a' },
  clay: { name: 'Clay', kind: 'material', color: '#b0714f' },
  scrap: { name: 'Wreck Scrap', kind: 'material', color: '#7f8b99' },
  hide: { name: 'Hide', kind: 'material', color: '#a5714b' },
  bone: { name: 'Bone', kind: 'material', color: '#e3ddc8' },
  feather: { name: 'Feather', kind: 'material', color: '#cfd6da' },
  rope: { name: 'Rope', kind: 'material', color: '#c2a165' },
  cloth: { name: 'Cloth', kind: 'material', color: '#d8cfb4' },
  berry: { name: 'Wild Berries', kind: 'food', color: '#7d3b69', food: 8, water: 4 },
  herb: { name: 'Bitter Herb', kind: 'food', color: '#5f9e52', food: 2, heal: 3 },
  mushroom: { name: 'Mushroom', kind: 'food', color: '#c9b18c', food: 6, risk: 0.25 },
  honey: { name: 'Wild Honey', kind: 'food', color: '#e0a92e', food: 12, water: 2 },
  rawMeat: { name: 'Raw Meat', kind: 'food', color: '#b04a4a', food: 10, risk: 0.35 },
  rawFish: { name: 'Raw Fish', kind: 'food', color: '#7fa8b8', food: 8, risk: 0.2 },
  cookedMeat: { name: 'Cooked Meat', kind: 'food', color: '#8a4f2c', food: 30, heal: 4 },
  cookedFish: { name: 'Cooked Fish', kind: 'food', color: '#a87f4f', food: 24, heal: 2 },
  driedMeat: { name: 'Dried Meat', kind: 'food', color: '#7c4433', food: 20 },
  driedFish: { name: 'Dried Fish', kind: 'food', color: '#8d97a3', food: 16 },
  roastShroom: { name: 'Roast Mushrooms', kind: 'food', color: '#a37f52', food: 14 },
  preserve: { name: 'Berry Preserve', kind: 'food', color: '#8e2f56', food: 22, heal: 3 },
  soup: { name: 'Trail Soup', kind: 'food', color: '#c07f3a', food: 26, water: 30, heal: 6 },
  cleanWater: { name: 'Clean Water', kind: 'drink', color: '#5f9ec9', water: 40 },
  waterskin: { name: 'Waterskin', kind: 'tool', color: '#96683f' },
  torch: { name: 'Torch', kind: 'tool', color: '#e08a3a', light: 130 },
  stoneAxe: { name: 'Stone Axe', kind: 'tool', color: '#6f6e66', chop: 2 },
  stonePick: { name: 'Stone Pick', kind: 'tool', color: '#757a80', mine: 2 },
  woodSpear: { name: 'Wooden Spear', kind: 'weapon', color: '#b08b57', damage: 14, reach: 46 },
  warSpear: { name: 'Scrap-tipped Spear', kind: 'weapon', color: '#8b93a0', damage: 24, reach: 52 },
  fishSpear: { name: 'Fishing Spear', kind: 'weapon', color: '#9db87f', damage: 8, reach: 44, fishing: true },
  simpleBow: { name: 'Simple Bow', kind: 'weapon', color: '#8a6844', damage: 18, reach: 170, bow: true },
  arrow: { name: 'Arrow', kind: 'material', color: '#d8d2c0' },
  fiberWrap: { name: 'Fiber Wrap', kind: 'gear', color: '#a9bd6d', warmthGear: 1 },
  hideCloak: { name: 'Hide Cloak', kind: 'gear', color: '#8a5f3d', warmthGear: 2 },
  bandage: { name: 'Bandage', kind: 'medicine', color: '#e8e2d2', heal: 18 },
  herbPoultice: { name: 'Herb Poultice', kind: 'medicine', color: '#6d9e57', heal: 32 },
};
export const itemName = (id) => (ITEMS[id] ? ITEMS[id].name : id);

// ---------------------------------------------------------------- gather nodes
// yields: [itemId, min, max] rolled per hit; hits = E presses to deplete; regrowDays until back.
export const NODE_TYPES = {
  berryBush: { name: 'Berry Bush', terrains: [2, 3], hits: 2, regrowDays: 1, yields: [['berry', 1, 2], ['fiber', 0, 1]], codex: 'Sweet dark berries. Pick gently and the bush fruits again tomorrow.' },
  oakTree: { name: 'Oak Tree', terrains: [4], hits: 4, regrowDays: 3, tool: 'chop', yields: [['log', 1, 1], ['stick', 0, 2]], codex: 'Broadleaf timber. An axe makes short work of it; hands make slow work.' },
  pineTree: { name: 'Pine Tree', terrains: [5], hits: 4, regrowDays: 3, tool: 'chop', yields: [['log', 1, 1], ['stick', 0, 1]], codex: 'Straight pine trunks, resin in the bark. Good building wood.' },
  rockPile: { name: 'Rock Pile', terrains: [6, 2], hits: 3, regrowDays: 2, tool: 'mine', yields: [['stone', 1, 2]], codex: 'Loose scree. A pick doubles what each swing frees.' },
  flintSeam: { name: 'Flint Seam', terrains: [6], hits: 3, regrowDays: 2, tool: 'mine', yields: [['flint', 1, 1], ['stone', 0, 1]], codex: 'Dark flint knapped by frost out of the rock face. Edges, sparks, tools.' },
  herbPatch: { name: 'Herb Patch', terrains: [3], hits: 2, regrowDays: 1, yields: [['herb', 1, 2], ['fiber', 0, 1]], codex: 'Bitter green herbs. Chewed raw they help a little; poulticed, a lot.' },
  mushroomRing: { name: 'Mushroom Ring', terrains: [4, 8], hits: 2, regrowDays: 1, yields: [['mushroom', 1, 2]], codex: 'A fairy ring of pale caps. Cook them — raw is a gamble.' },
  reedBed: { name: 'Reed Bed', terrains: [1, 8], hits: 2, regrowDays: 1, yields: [['fiber', 2, 3]], codex: 'Tall shore reeds. Fiber for rope, cloth and wraps, by the armful.' },
  clayBank: { name: 'Clay Bank', terrains: [1, 8], hits: 3, regrowDays: 2, yields: [['clay', 1, 2]], codex: 'Red clay in the bank. Furnaces and repairs want it.' },
  beehive: { name: 'Beehive', terrains: [4], hits: 1, regrowDays: 2, sting: 4, yields: [['honey', 1, 2]], codex: 'A wild hive in a hollow oak. The honey is worth the stings. Mostly.' },
  carcass: { name: 'Old Carcass', terrains: [2, 3, 6], hits: 2, regrowDays: 99, yields: [['rawMeat', 1, 1], ['bone', 0, 1], ['hide', 0, 1]], codex: 'Something died here before you arrived. Waste nothing.' },
  wreckScrap: { name: 'Wreck Scrap', terrains: [2], hits: 2, regrowDays: 99, yields: [['scrap', 1, 2]], codex: 'Twisted aluminium from your own plane. The valley gives back, a little.' },
};

// ---------------------------------------------------------------- recipes (25)
// station: null = by hand, otherwise the building id whose station must be near.
export const RECIPES = [
  { id: 'rope', name: 'Rope', station: null, inputs: { fiber: 3 }, outputs: { rope: 1 } },
  { id: 'torch', name: 'Torch', station: null, inputs: { stick: 1, fiber: 1 }, outputs: { torch: 1 } },
  { id: 'bandage', name: 'Bandage', station: null, inputs: { cloth: 1 }, outputs: { bandage: 2 } },
  { id: 'poultice', name: 'Herb Poultice', station: null, inputs: { herb: 2, cloth: 1 }, outputs: { herbPoultice: 1 } },
  { id: 'stoneAxe', name: 'Stone Axe', station: null, inputs: { stick: 2, flint: 1, rope: 1 }, outputs: { stoneAxe: 1 } },
  { id: 'woodSpear', name: 'Wooden Spear', station: null, inputs: { stick: 2, flint: 1 }, outputs: { woodSpear: 1 } },
  { id: 'fiberWrap', name: 'Fiber Wrap', station: null, inputs: { fiber: 6 }, outputs: { fiberWrap: 1 } },
  { id: 'knapFlint', name: 'Knap Flint from Stone', station: null, inputs: { stone: 1 }, outputs: { flint: 1 } },
  { id: 'cloth', name: 'Cloth', station: 'workbench', inputs: { fiber: 4 }, outputs: { cloth: 1 } },
  { id: 'planks', name: 'Saw Planks', station: 'workbench', inputs: { log: 1 }, outputs: { plank: 2 } },
  { id: 'stonePick', name: 'Stone Pick', station: 'workbench', inputs: { stick: 2, stone: 2, rope: 1 }, outputs: { stonePick: 1 } },
  { id: 'fishSpear', name: 'Fishing Spear', station: 'workbench', inputs: { stick: 3, rope: 1 }, outputs: { fishSpear: 1 } },
  { id: 'simpleBow', name: 'Simple Bow', station: 'workbench', inputs: { stick: 3, rope: 2 }, outputs: { simpleBow: 1 } },
  { id: 'arrows', name: 'Arrows (3)', station: 'workbench', inputs: { stick: 1, feather: 1, flint: 1 }, outputs: { arrow: 3 } },
  { id: 'hideCloak', name: 'Hide Cloak', station: 'workbench', inputs: { hide: 3, rope: 2 }, outputs: { hideCloak: 1 } },
  { id: 'waterskin', name: 'Waterskin', station: 'workbench', inputs: { hide: 2, rope: 1 }, outputs: { waterskin: 1 } },
  { id: 'cookedMeat', name: 'Cook Meat', station: 'campfire', inputs: { rawMeat: 1 }, outputs: { cookedMeat: 1 } },
  { id: 'cookedFish', name: 'Cook Fish', station: 'campfire', inputs: { rawFish: 1 }, outputs: { cookedFish: 1 } },
  { id: 'trailSoup', name: 'Trail Soup', station: 'campfire', inputs: { mushroom: 1, herb: 1, cleanWater: 1 }, outputs: { soup: 1 } },
  { id: 'roastShroom', name: 'Roast Mushrooms', station: 'campfire', inputs: { mushroom: 2 }, outputs: { roastShroom: 1 } },
  { id: 'preserve', name: 'Berry Preserve', station: 'campfire', inputs: { berry: 3, honey: 1 }, outputs: { preserve: 1 } },
  { id: 'driedMeat', name: 'Dry Meat', station: 'dryingRack', inputs: { rawMeat: 1 }, outputs: { driedMeat: 1 } },
  { id: 'driedFish', name: 'Dry Fish', station: 'dryingRack', inputs: { rawFish: 1 }, outputs: { driedFish: 1 } },
  { id: 'charcoal', name: 'Burn Charcoal', station: 'furnace', inputs: { log: 2 }, outputs: { charcoal: 2 } },
  { id: 'warSpear', name: 'Scrap-tipped Spear', station: 'shelterFrame', inputs: { woodSpear: 1, scrap: 1, rope: 1 }, outputs: { warSpear: 1 } },
];

// ---------------------------------------------------------------- buildings (12)
// station: the crafting station this building provides, if any. light/warmth radii in world units.
export const BUILDINGS = {
  campfire: { name: 'Campfire', cost: { stone: 5, stick: 3 }, station: 'campfire', light: 150, warmth: 120, codex: 'Fire: cooks food, warms hands, and pushes the dark — and the wolves — back.' },
  leanTo: { name: 'Lean-to', cost: { stick: 4, log: 3, fiber: 4 }, sleep: 0.75, shelter: 1, codex: 'A slanted roof of branches and leaves. Sleep here; wake stiff but alive.' },
  workbench: { name: 'Workbench', cost: { log: 2, plank: 2, stone: 2 }, station: 'workbench', codex: 'A flat stone-topped bench. Tools, cloth and weapons are made here.' },
  dryingRack: { name: 'Drying Rack', cost: { stick: 4, rope: 2 }, station: 'dryingRack', codex: 'Meat and fish dry here into food that keeps for days.' },
  furnace: { name: 'Clay Furnace', cost: { stone: 8, clay: 2 }, station: 'furnace', light: 90, warmth: 80, codex: 'A clay-and-stone furnace. Burns charcoal and works scrap.' },
  shelterFrame: { name: 'Shelter Frame', cost: { plank: 4, log: 4, rope: 2 }, station: 'shelterFrame', sleep: 0.9, shelter: 2, codex: 'A real frame of sawn timber — the bones of a cabin, and a bench for fine work.' },
  bed: { name: 'Cloth Bed', cost: { plank: 2, cloth: 3, fiber: 2 }, sleep: 1.0, shelter: 1, codex: 'A raised bed with a cloth mattress. Sleep properly; wake ready.' },
  storageBox: { name: 'Storage Box', cost: { plank: 2, rope: 1 }, codex: 'A lidded box that keeps the camp tidy and the crows out of the food.' },
  torchPost: { name: 'Torch Post', cost: { stick: 1, torch: 1 }, light: 130, codex: 'A torch on a post. A ring of these makes a camp feel like a place, not a pause.' },
  rainCollector: { name: 'Rain Collector', cost: { plank: 2, cloth: 1 }, collector: true, codex: 'Cloth stretched to catch the rain. In wet weather it fills with clean water.' },
  snareTrap: { name: 'Snare Trap', cost: { stick: 2, rope: 1 }, trap: true, codex: 'A bent-sapling snare. Check it in the morning; rabbits are careless at dawn.' },
  gardenPlot: { name: 'Garden Plot', cost: { log: 2, fiber: 4 }, garden: true, codex: 'Turned earth and berry cuttings. Slow, but it feeds you where you sleep.' },
};
export const STATION_NAMES = { campfire: 'Campfire', workbench: 'Workbench', dryingRack: 'Drying Rack', furnace: 'Furnace', shelterFrame: 'Shelter Frame' };

// ---------------------------------------------------------------- codex (46)
// 9 biomes + 12 nodes + 8 animals + 12 buildings + 5 stations = 46 discoveries.
export const ANIMAL_CODEX = {
  rabbit: 'Rabbits bolt at the first footstep. Corner one, or let a snare do the patience.',
  deer: 'Deer graze the meadows at dawn. A bow, a steady hand, a lot of meat.',
  boar: 'Boars charge what startles them. Sidestep the rush, then strike.',
  wolf: 'Wolves own the night. Firelight is a wall they respect — mostly.',
  fox: 'Foxes slip through the pines, quick and curious. Feathers, if you are quicker.',
  bear: 'A bear is a landslide with opinions. Fight only fed, armed and desperate.',
  crow: 'Crows follow the survivor, hoping. Their feathers fletch fine arrows.',
  fish: 'Trout hold in the shallows. A fishing spear, patience, and supper.',
};

export function buildCodex() {
  const entries = [];
  for (const t of Object.values(TERRAIN_LOOKUP)) entries.push({ key: `terrain:${t.id}`, kind: 'Biome', name: t.name, text: t.codex });
  for (const [id, n] of Object.entries(NODE_TYPES)) entries.push({ key: `node:${id}`, kind: 'Gathering', name: n.name, text: n.codex });
  for (const [id, text] of Object.entries(ANIMAL_CODEX)) entries.push({ key: `animal:${id}`, kind: 'Wildlife', name: id[0].toUpperCase() + id.slice(1), text });
  for (const [id, b] of Object.entries(BUILDINGS)) entries.push({ key: `building:${id}`, kind: 'Building', name: b.name, text: b.codex });
  for (const [id, name] of Object.entries(STATION_NAMES)) entries.push({ key: `station:${id}`, kind: 'Workstation', name, text: `The ${name.toLowerCase()} unlocks its own shelf of recipes when you stand near it.` });
  return entries;
}
// Filled by config.js import below (kept here to avoid a second terrain table).
import { TERRAIN_INFO } from './config.js';
const TERRAIN_LOOKUP = {};
for (const t of TERRAIN_INFO) TERRAIN_LOOKUP[t.id] = t;

// ---------------------------------------------------------------- achievements (20)
export const ACHIEVEMENTS = [
  { id: 'firstGather', name: 'First Pickings', text: 'Gather from a node.', metric: 'gathered', target: 1 },
  { id: 'gather50', name: 'Valley Harvest', text: 'Gather 50 times.', metric: 'gathered', target: 50 },
  { id: 'firstCraft', name: 'Made, Not Found', text: 'Craft an item.', metric: 'crafted', target: 1 },
  { id: 'craft15', name: 'Workshop Regular', text: 'Craft 15 items.', metric: 'crafted', target: 15 },
  { id: 'firstBuild', name: 'Raised by Hand', text: 'Build a structure.', metric: 'built', target: 1 },
  { id: 'build8', name: 'Homesteader', text: 'Build 8 structures.', metric: 'built', target: 8 },
  { id: 'firstNight', name: 'One Night Down', text: 'Survive a full night.', metric: 'nights', target: 1 },
  { id: 'day5', name: 'Halfway Season', text: 'Reach day 5.', metric: 'daysReached', target: 5 },
  { id: 'day10', name: 'Deep In', text: 'Reach day 10.', metric: 'daysReached', target: 10 },
  { id: 'day15', name: 'The Last Day', text: 'Reach day 15.', metric: 'daysReached', target: 15 },
  { id: 'hunter5', name: 'Hunter', text: 'Kill 5 animals.', metric: 'kills', target: 5 },
  { id: 'wolfSlayer', name: 'Wolf Slayer', text: 'Kill a wolf.', metric: 'wolfKills', target: 1 },
  { id: 'bearSlayer', name: 'Bear Slayer', text: 'Kill a bear.', metric: 'bearKills', target: 1 },
  { id: 'chef10', name: 'Camp Chef', text: 'Cook 10 meals.', metric: 'cooked', target: 10 },
  { id: 'fisher5', name: 'Trout Hand', text: 'Catch 5 fish.', metric: 'fishCaught', target: 5 },
  { id: 'explorer', name: 'Cartographer', text: 'Reveal 60% of the valley.', metric: 'revealPct', target: 60 },
  { id: 'codex25', name: 'Field Notes', text: 'Discover 25 codex entries.', metric: 'codexCount', target: 25 },
  { id: 'walker', name: 'Long Miles', text: 'Walk 2,500 tiles.', metric: 'tilesWalked', target: 2500 },
  { id: 'rested5', name: 'Well Rested', text: 'Sleep 5 times.', metric: 'sleeps', target: 5 },
  { id: 'goalStreak', name: 'Purposeful', text: 'Complete all 3 goals in a day.', metric: 'fullGoalDays', target: 1 },
];

// ---------------------------------------------------------------- daily goals
// metric/target read against the day's starting counters, so progress is "since dawn".
export const GOAL_POOL = [
  { id: 'gather8', text: 'Gather 8 times', metric: 'gathered', target: 8 },
  { id: 'gather15', text: 'Gather 15 times', metric: 'gathered', target: 15 },
  { id: 'craft2', text: 'Craft 2 items', metric: 'crafted', target: 2 },
  { id: 'craft4', text: 'Craft 4 items', metric: 'crafted', target: 4 },
  { id: 'build1', text: 'Build 1 structure', metric: 'built', target: 1 },
  { id: 'cook2', text: 'Cook 2 meals', metric: 'cooked', target: 2 },
  { id: 'hunt1', text: 'Hunt 1 animal', metric: 'kills', target: 1 },
  { id: 'hunt3', text: 'Hunt 3 animals', metric: 'kills', target: 3 },
  { id: 'fish2', text: 'Catch 2 fish', metric: 'fishCaught', target: 2 },
  { id: 'walk300', text: 'Walk 300 tiles', metric: 'tilesWalked', target: 300 },
  { id: 'discover2', text: 'Discover 2 new codex entries', metric: 'codexCount', target: 2 },
  { id: 'eat3', text: 'Eat 3 meals', metric: 'mealsEaten', target: 3 },
];
