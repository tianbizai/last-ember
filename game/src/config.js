// Last Ember — every piece of game data in one place: tiles, biomes, items, recipes,
// buildings, animals, weather, seasons, daily goals, feats and the field guide (codex).
// The engine and renderer read from here; nothing in this file touches the DOM or canvas.

export const VIEW = { w: 1280, h: 720, tile: 44 };
export const WORLD_W = 72;
export const WORLD_H = 72;
/** Real seconds per game minute: a full day takes about six real minutes. */
export const MIN_SECONDS = 0.25;
export const WIN_DAY = 16;

// ---------------------------------------------------------------- tiles & biomes
export const T = { WATER: 0, SHORE: 1, GRASS: 2, FOREST: 3, PINE: 4, CRAG: 5, SNOW: 6, FEN: 7, MEADOW: 8 };

export const BIOMES = {
  [T.WATER]:  { name: 'The Lake',      icon: '🌊', base: '#2e6da8', alt: '#2a64a0', temp: -2, desc: 'Cold, clear water. Fish with a rod from the shore; drink only if desperate — rain collectors are safer.' },
  [T.SHORE]:  { name: 'Shingle Shore', icon: '🏖️', base: '#c9b184', alt: '#bfa878', temp: 0,  desc: 'Pebble beaches around the lake. Flint washes up here, and geese nest in the reeds.' },
  [T.GRASS]:  { name: 'Grassland',     icon: '🌱', base: '#79a84b', alt: '#71a045', temp: 0,  desc: 'Open grassland dotted with berry bushes and herb patches. Rabbits love it; so do wolves.' },
  [T.FOREST]: { name: 'Oakwood',       icon: '🌳', base: '#5d8a3c', alt: '#568237', temp: -1, desc: 'Broadleaf forest. Oak and birch for timber, mushrooms in the shade, deer at dawn.' },
  [T.PINE]:   { name: 'Pinewood',      icon: '🌲', base: '#4a7a45', alt: '#43703f', temp: -2, desc: 'Dark conifer forest climbing toward the crags. Boars root here; the bear dens here.' },
  [T.CRAG]:   { name: 'The Crags',     icon: '⛰️', base: '#8d8578', alt: '#847c6e', temp: -4, desc: 'Bare rock and scree. Stone, flint and iron ore — and wind that cuts through a grass cloak.' },
  [T.SNOW]:   { name: 'Snowfield',     icon: '❄️', base: '#dfe9ee', alt: '#d3e0e8', temp: -9, desc: 'The high snowfield. Beautiful, empty and lethal without furs. Foxes hunt voles under the crust.' },
  [T.FEN]:    { name: 'The Fen',       icon: '🌾', base: '#6f7d3a', alt: '#67743', temp: -1,  desc: 'Boggy reed-beds. Herbs and frogs, leeches and fog. Mind the deep pools.' },
  [T.MEADOW]: { name: 'Wildflower Meadow', icon: '🌼', base: '#8fae4a', alt: '#86a444', temp: 0, desc: 'A flower meadow humming with bees. Honey, herbs and grazing deer.' },
};
BIOMES[T.FEN].alt = '#677436';

// ---------------------------------------------------------------- items
// kind: mat | food | drink | tool | weapon | clothes | med | gear
// food/drink/med carry effects; tool/weapon carry power/damage; clothes carry warmth.
export const ITEMS = {
  wood:       { name: 'Wood',        icon: '🪵', kind: 'mat', desc: 'Timber and branches. The answer to most problems.' },
  stone:      { name: 'Stone',       icon: '🪨', kind: 'mat', desc: 'Heavy, honest building stone.' },
  flint:      { name: 'Flint',       icon: '🔹', kind: 'mat', desc: 'Knapped edges sharper than steel, if you know how.' },
  fiber:      { name: 'Plant Fiber', icon: '🧶', kind: 'mat', desc: 'Twisted bark and reed fiber. Rope, cloth, bandages.' },
  ironOre:    { name: 'Iron Ore',    icon: '🌑', kind: 'mat', desc: 'Dark ore from the crags. A furnace turns it into steel.' },
  hide:       { name: 'Hide',        icon: '🐾', kind: 'mat', desc: 'Animal hide. Warm clothing and good tents start here.' },
  bone:       { name: 'Bone',        icon: '🦴', kind: 'mat', desc: 'Needles, hooks, broth and bragging rights.' },
  feather:    { name: 'Feather',     icon: '🪶', kind: 'mat', desc: 'Soft down. Stuff a cloak with it and winter notices less.' },
  berry:      { name: 'Berries',     icon: '🫐', kind: 'food', satiety: 9,  thirst: 4,  desc: 'Sweet, staining, everywhere in spring.' },
  mushroom:   { name: 'Mushrooms',   icon: '🍄', kind: 'food', satiety: 7,  desc: 'Forest mushrooms. Better roasted than raw.' },
  herb:       { name: 'Wild Herbs',  icon: '🌿', kind: 'mat', desc: 'Bitter greens for tea, salves and tonics.' },
  flower:     { name: 'Wildflowers', icon: '🌼', kind: 'mat', desc: 'Useless, beautiful, and the bees disagree about the order.' },
  honey:      { name: 'Honey',       icon: '🍯', kind: 'food', satiety: 14, desc: 'Stolen sunshine. The bees filed a complaint.' },
  nuts:       { name: 'Hazelnuts',   icon: '🌰', kind: 'food', satiety: 11, desc: 'Autumn gold. Squirrels hide them; you find them.' },
  egg:        { name: 'Goose Egg',   icon: '🥚', kind: 'food', satiety: 12, desc: 'Big, rich, and its mother had opinions.' },
  rawMeat:    { name: 'Raw Meat',    icon: '🥩', kind: 'food', satiety: 16, risk: 0.25, desc: 'Fresh game. Cook it — raw meat bites back.' },
  fish:       { name: 'Lake Fish',   icon: '🐟', kind: 'food', satiety: 13, risk: 0.1, desc: 'Silver and slippery. Grill it over embers.' },
  cookedMeat: { name: 'Roast Meat',  icon: '🍖', kind: 'food', satiety: 30, heal: 4, desc: 'Crisp outside, tender inside. Civilisation, of a sort.' },
  grilledFish:{ name: 'Grilled Fish',icon: '🍢', kind: 'food', satiety: 24, heal: 2, desc: 'Smoky, flaky, gone in four bites.' },
  roastShroom:{ name: 'Roast Mushrooms', icon: '🍡', kind: 'food', satiety: 16, desc: 'Skewered and ember-kissed.' },
  glazedMeat: { name: 'Honey-Glazed Meat', icon: '🍗', kind: 'food', satiety: 38, heal: 6, desc: 'A feast. The valley provides — sometimes.' },
  stew:       { name: 'Wildwood Stew', icon: '🍲', kind: 'food', satiety: 46, heal: 8, warmthBurst: 20, desc: 'Meat, mushroom and herb in one pot. Restores body and morale.' },
  jerky:      { name: 'Dried Jerky', icon: '🥓', kind: 'food', satiety: 22, desc: 'Keeps for weeks and chews like a boot, gloriously.' },
  water:      { name: 'Clean Water', icon: '💧', kind: 'drink', thirst: 42, desc: 'Collected rain or boiled lake water. Safe.' },
  tea:        { name: 'Herb Tea',    icon: '🍵', kind: 'drink', thirst: 30, warmthBurst: 26, heal: 3, desc: 'Hot, bitter, warming to the bone.' },
  bandage:    { name: 'Bandage',     icon: '🩹', kind: 'med', heal: 22, desc: 'Fiber and herb poultice. Stops the leaking.' },
  salve:      { name: 'Healing Salve', icon: '🫙', kind: 'med', heal: 38, desc: 'Honey and herb balm. Smells like a meadow, works like a friend.' },
  tonic:      { name: 'Forest Tonic', icon: '🧪', kind: 'med', heal: 16, staminaBurst: 60, desc: 'Fizzy, green, alarming. You feel unstoppable.' },
  stoneAxe:   { name: 'Stone Axe',   icon: '🪓', kind: 'tool', power: 2, desc: 'Flint head, ash handle. Trees fall twice as fast.' },
  steelAxe:   { name: 'Steel Axe',   icon: '🪓', kind: 'tool', power: 4, desc: 'Forged steel. The forest files a noise complaint.' },
  stonePick:  { name: 'Stone Pick',  icon: '⛏️', kind: 'tool', power: 2, mine: true, desc: 'For stone, flint and the crags’ dark ore.' },
  steelPick:  { name: 'Steel Pick',  icon: '⛏️', kind: 'tool', power: 4, mine: true, desc: 'Rings like a bell in the high rocks.' },
  spear:      { name: 'Flint Spear', icon: '🔱', kind: 'weapon', damage: 16, desc: 'Reach, leverage, and a point that means it.' },
  steelSpear: { name: 'Steel Spear', icon: '🔱', kind: 'weapon', damage: 28, desc: 'A boar thinks twice. A wolf thinks once.' },
  bow:        { name: 'Hunting Bow', icon: '🏹', kind: 'weapon', damage: 22, range: 4.4, desc: 'Strike from four paces. Deer never hear it.' },
  club:       { name: 'Wooden Club', icon: '🏏', kind: 'weapon', damage: 8, desc: 'A branch with ambitions.' },
  fishingRod: { name: 'Fishing Rod', icon: '🎣', kind: 'gear', desc: 'Willow, fiber line, bone hook. The lake provides.' },
  torch:      { name: 'Torch',       icon: '🔦', kind: 'gear', light: 3.4, warmthAura: 6, desc: 'A brand of pitch and fiber. Night shrinks back.' },
  waterskin:  { name: 'Waterskin',   icon: '🍶', kind: 'gear', desc: 'Carry clean water anywhere. Fill it at a collector or the lake shore (boiled, safe).' },
  backpack:   { name: 'Trail Backpack', icon: '🎒', kind: 'gear', desc: 'Hide and fiber. Walking drains half the stamina.' },
  grassCloak: { name: 'Grass Cloak', icon: '🧣', kind: 'clothes', warmth: 8, desc: 'Woven reeds and down. Better than shivering.' },
  furHat:     { name: 'Fur Hat',     icon: '🧢', kind: 'clothes', warmth: 7, desc: 'Warm ears, warm thoughts.' },
  furBoots:   { name: 'Fur Boots',   icon: '🥾', kind: 'clothes', warmth: 7, desc: 'Snow stops being an insult.' },
  furCoat:    { name: 'Fur Coat',    icon: '🧥', kind: 'clothes', warmth: 16, desc: 'A bear’s winter, repurposed. The snowfield becomes a place, not a threat.' },
  emberShard: { name: 'Ember Shard', icon: '🔥', kind: 'gear', desc: 'A coal that never cools, found in the old ruins. They say the valley keeps one warm heart.' },
};

// ---------------------------------------------------------------- recipes
// station: null (hands) | 'fire' | 'bench' | 'furnace' | 'rack'
export const RECIPES = [
  { id: 'club',       gives: 'club',       n: 1, needs: { wood: 2 }, station: null, blurb: 'A branch with ambitions.' },
  { id: 'stoneAxe',   gives: 'stoneAxe',   n: 1, needs: { wood: 2, stone: 1, fiber: 1 }, station: null, blurb: 'Chop twice as fast.' },
  { id: 'stonePick',  gives: 'stonePick',  n: 1, needs: { wood: 2, stone: 2 }, station: null, blurb: 'Mine stone, flint and ore.' },
  { id: 'spear',      gives: 'spear',      n: 1, needs: { wood: 2, flint: 1, fiber: 1 }, station: null, blurb: 'A hunter’s first real argument.' },
  { id: 'torch',      gives: 'torch',      n: 1, needs: { wood: 1, fiber: 2 }, station: null, blurb: 'Light and a little warmth, carried.' },
  { id: 'bandage',    gives: 'bandage',    n: 1, needs: { fiber: 3, herb: 1 }, station: null, blurb: 'Heal 22 health.' },
  { id: 'fishingRod', gives: 'fishingRod', n: 1, needs: { wood: 2, fiber: 2, bone: 1 }, station: null, blurb: 'Fish from any shore.' },
  { id: 'cookedMeat', gives: 'cookedMeat', n: 1, needs: { rawMeat: 1 }, station: 'fire', blurb: 'Roast meat over the fire.' },
  { id: 'grilledFish',gives: 'grilledFish',n: 1, needs: { fish: 1 }, station: 'fire', blurb: 'Grill a fish over embers.' },
  { id: 'roastShroom',gives: 'roastShroom',n: 1, needs: { mushroom: 2 }, station: 'fire', blurb: 'Skewer and roast mushrooms.' },
  { id: 'tea',        gives: 'tea',        n: 1, needs: { herb: 2, water: 1 }, station: 'fire', blurb: 'Hot tea: drink, warmth, a little healing.' },
  { id: 'stew',       gives: 'stew',       n: 1, needs: { rawMeat: 1, mushroom: 2, herb: 1 }, station: 'fire', blurb: 'The full feast: 46 food, heals, warms.' },
  { id: 'glazedMeat', gives: 'glazedMeat', n: 1, needs: { cookedMeat: 1, honey: 1 }, station: 'fire', blurb: 'Glaze roast meat with honey.' },
  { id: 'jerky',      gives: 'jerky',      n: 1, needs: { rawMeat: 1 }, station: 'rack', blurb: 'Dry meat on the rack: keeps forever.' },
  { id: 'waterskin',  gives: 'waterskin',  n: 1, needs: { hide: 1, fiber: 2 }, station: 'bench', blurb: 'Carry water with you.' },
  { id: 'grassCloak', gives: 'grassCloak', n: 1, needs: { fiber: 5, feather: 2 }, station: 'bench', blurb: 'Clothing: +8 warmth.' },
  { id: 'furHat',     gives: 'furHat',     n: 1, needs: { hide: 2, fiber: 1 }, station: 'bench', blurb: 'Clothing: +7 warmth.' },
  { id: 'furBoots',   gives: 'furBoots',   n: 1, needs: { hide: 2, fiber: 2 }, station: 'bench', blurb: 'Clothing: +7 warmth.' },
  { id: 'furCoat',    gives: 'furCoat',    n: 1, needs: { hide: 4, fiber: 3 }, station: 'bench', blurb: 'Clothing: +16 warmth. Winter armour.' },
  { id: 'bow',        gives: 'bow',        n: 1, needs: { wood: 3, fiber: 3, flint: 1 }, station: 'bench', blurb: 'Ranged weapon, damage 22.' },
  { id: 'backpack',   gives: 'backpack',   n: 1, needs: { hide: 3, fiber: 4 }, station: 'bench', blurb: 'Walking drains half stamina.' },
  { id: 'salve',      gives: 'salve',      n: 1, needs: { herb: 2, honey: 1 }, station: 'bench', blurb: 'Heal 38 health.' },
  { id: 'tonic',      gives: 'tonic',      n: 1, needs: { herb: 3, mushroom: 2 }, station: 'bench', blurb: 'Heal 16, restore 60 stamina.' },
  { id: 'steelAxe',   gives: 'steelAxe',   n: 1, needs: { ironOre: 3, wood: 2 }, station: 'furnace', blurb: 'Smelt and forge: chop at power 4.' },
  { id: 'steelPick',  gives: 'steelPick',  n: 1, needs: { ironOre: 3, wood: 2 }, station: 'furnace', blurb: 'Mine at power 4.' },
  { id: 'steelSpear', gives: 'steelSpear', n: 1, needs: { ironOre: 2, wood: 2, flint: 1 }, station: 'furnace', blurb: 'Weapon, damage 28.' },
];
export const STATION_NAMES = { fire: 'Campfire', bench: 'Workbench', furnace: 'Furnace', rack: 'Drying Rack' };

// ---------------------------------------------------------------- buildings
export const BUILDINGS = [
  { id: 'campfire',  name: 'Campfire',    icon: '🔥', needs: { wood: 5, stone: 3 }, station: null, desc: 'Cooking station, warmth aura, light at night. The heart of every camp.' },
  { id: 'leanTo',    name: 'Lean-To',     icon: '⛺', needs: { wood: 6, fiber: 4 }, station: null, desc: 'Sleep here. Modest shelter: +warmth while resting.' },
  { id: 'workbench', name: 'Workbench',   icon: '🛠️', needs: { wood: 8, stone: 2 }, station: null, desc: 'Crafting station for clothing, bows, packs and medicine.' },
  { id: 'rack',      name: 'Drying Rack', icon: '🥓', needs: { wood: 4, fiber: 3 }, station: null, desc: 'Station for drying jerky that never spoils.' },
  { id: 'tent',      name: 'Hide Tent',   icon: '🏕️', needs: { hide: 2, wood: 4, fiber: 4 }, station: null, desc: 'Sleep here. Good shelter, better rest than a lean-to.' },
  { id: 'farm',      name: 'Garden Plot', icon: '🌾', needs: { wood: 3, fiber: 2 }, station: null, desc: 'Grows berries and herbs: harvest something every morning.' },
  { id: 'trap',      name: 'Snare Trap',  icon: '🪤', needs: { wood: 3, fiber: 2 }, station: null, desc: 'Catches rabbits and foxes overnight, now and then.' },
  { id: 'collector', name: 'Rain Collector', icon: '💧', needs: { wood: 4, hide: 1 }, station: null, desc: 'Fills with clean water when it rains; a slow trickle otherwise.' },
  { id: 'furnace',   name: 'Stone Furnace', icon: '🧱', needs: { stone: 12, wood: 4 }, station: null, desc: 'Smelting station: turn iron ore into steel tools.' },
  { id: 'fence',     name: 'Palisade Fence', icon: '🚧', needs: { wood: 6 }, station: null, desc: 'Hostile animals will not cross it. Ring your camp and sleep easier.' },
  { id: 'storage',   name: 'Storage Crate', icon: '📦', needs: { wood: 10 }, station: null, desc: 'Farms, traps and collectors near a crate yield double.' },
  { id: 'cabin',     name: 'Log Cabin',   icon: '🏠', needs: { wood: 30, stone: 10, hide: 4 }, station: 'bench', desc: 'Sleep here. A real home: full shelter, deep rest, winter-proof walls.' },
];

// ---------------------------------------------------------------- animals
export const ANIMALS = {
  rabbit: { name: 'Rabbit', icon: '🐇', hp: 8,  speed: 3.1, temper: 'flee', damage: 0,  loot: { rawMeat: 1, hide: 1 }, biomes: [T.GRASS, T.MEADOW, T.FOREST], desc: 'Fast, timid, delicious. Corner it or use the bow.' },
  fox:    { name: 'Fox',    icon: '🦊', hp: 14, speed: 3.6, temper: 'flee', damage: 0,  loot: { rawMeat: 1, hide: 1, feather: 1 }, biomes: [T.SNOW, T.PINE, T.MEADOW], desc: 'A red ghost in the snow. Its pelt is prized for hats.' },
  goose:  { name: 'Goose',  icon: '🪿', hp: 10, speed: 2.2, temper: 'flee', damage: 2,  loot: { rawMeat: 1, egg: 1, feather: 2 }, biomes: [T.SHORE, T.FEN], desc: 'Nests by the water. Honks like an alarm, lays like a champion.' },
  deer:   { name: 'Deer',   icon: '🦌', hp: 22, speed: 3.9, temper: 'flee', damage: 0,  loot: { rawMeat: 3, hide: 2, bone: 1 }, biomes: [T.FOREST, T.MEADOW, T.GRASS], desc: 'Three meals and a coat, if you can catch it. The bow earns its keep here.' },
  boar:   { name: 'Boar',   icon: '🐗', hp: 34, speed: 2.9, temper: 'bold', damage: 9,  loot: { rawMeat: 3, hide: 2 }, biomes: [T.PINE, T.FOREST, T.FEN], desc: 'Roots in the pinewood and charges anything close. Keep your spear ready.' },
  wolf:   { name: 'Wolf',   icon: '🐺', hp: 30, speed: 3.8, temper: 'hunt', damage: 11, loot: { rawMeat: 2, hide: 2 }, biomes: [T.GRASS, T.PINE, T.SNOW], desc: 'Hunts at dusk and in packs. If one howls, look for the second.' },
  bear:   { name: 'Bear',   icon: '🐻', hp: 85, speed: 3.0, temper: 'hunt', damage: 18, loot: { rawMeat: 6, hide: 4, bone: 2 }, biomes: [T.PINE, T.FOREST], desc: 'The valley’s landlord. Six meals and a coat — or an ending. Choose carefully.' },
  fish:   { name: 'Lake Fish', icon: '🐟', hp: 1, speed: 0, temper: 'flee', damage: 0, loot: { fish: 1 }, biomes: [T.WATER], desc: 'Caught with a rod from the shore, never chased.' },
};

// ---------------------------------------------------------------- weather & seasons
export const WEATHERS = {
  clear:   { name: 'Clear skies', icon: '☀️', temp: 2,  rain: 0, wind: 0.2, desc: 'Sun on the valley.' },
  cloudy:  { name: 'Overcast',    icon: '⛅', temp: 0,  rain: 0, wind: 0.4, desc: 'Grey and calm.' },
  wind:    { name: 'High wind',   icon: '💨', temp: -2, rain: 0, wind: 1,   desc: 'The trees bend and complain.' },
  rain:    { name: 'Rain',        icon: '🌧️', temp: -3, rain: 1, wind: 0.5, desc: 'Collectors fill; cloaks soak.' },
  storm:   { name: 'Storm',       icon: '⛈️', temp: -5, rain: 2, wind: 1.4, desc: 'Thunder over the crags. Stay low, stay warm.' },
  fog:     { name: 'Thick fog',   icon: '🌫️', temp: -1, rain: 0, wind: 0.1, desc: 'The valley hides. So do wolves.' },
  snow:    { name: 'Snowfall',    icon: '❄️', temp: -7, rain: 1, wind: 0.6, desc: 'Soft, silent, and colder than it looks.' },
  blizzard:{ name: 'Blizzard',    icon: '🌨️', temp: -13, rain: 2, wind: 1.6, desc: 'White-out. Only a fool or a cabin-owner goes out.' },
  heat:    { name: 'Heatwave',    icon: '🔥', temp: 9,  rain: 0, wind: 0.2, desc: 'The lake glitters. Drink twice as much.' },
};
export const SEASONS = [
  { name: 'Spring', icon: '🌸', days: [1, 4],  baseTemp: 13, weathers: ['clear', 'clear', 'cloudy', 'rain', 'rain', 'fog', 'wind'] },
  { name: 'Summer', icon: '☀️', days: [5, 8],  baseTemp: 21, weathers: ['clear', 'clear', 'heat', 'cloudy', 'storm', 'rain', 'heat'] },
  { name: 'Autumn', icon: '🍂', days: [9, 12], baseTemp: 9,  weathers: ['clear', 'cloudy', 'rain', 'fog', 'wind', 'storm', 'rain'] },
  { name: 'Winter', icon: '❄️', days: [13, 15], baseTemp: -4, weathers: ['snow', 'clear', 'snow', 'blizzard', 'cloudy', 'snow', 'wind'] },
];
export function seasonOf(day) {
  for (const s of SEASONS) if (day >= s.days[0] && day <= s.days[1]) return s;
  return SEASONS[SEASONS.length - 1];
}

// ---------------------------------------------------------------- resource nodes
export const NODES = {
  oak:      { name: 'Oak Tree',   icon: '🌳', hp: 5, tool: 'axe', yields: { wood: 3 }, tiles: [T.FOREST, T.GRASS], desc: 'Chop for wood.' },
  pine:     { name: 'Pine Tree',  icon: '🌲', hp: 6, tool: 'axe', yields: { wood: 4 }, tiles: [T.PINE, T.SNOW], desc: 'Chop for wood; resinous and straight.' },
  birch:    { name: 'Birch',      icon: '🎋', hp: 3, tool: 'axe', yields: { wood: 2, fiber: 1 }, tiles: [T.FOREST, T.MEADOW], desc: 'Light wood and useful bark fiber.' },
  rock:     { name: 'Boulder',    icon: '🪨', hp: 5, tool: 'pick', yields: { stone: 3, flint: 1 }, tiles: [T.CRAG, T.GRASS, T.PINE], desc: 'Mine for stone and flint.' },
  ironRock: { name: 'Iron Vein',  icon: '🌑', hp: 7, tool: 'pick', yields: { ironOre: 3, stone: 1 }, tiles: [T.CRAG], desc: 'Mine for iron ore. Wants a pick.' },
  bush:     { name: 'Berry Bush', icon: '🫐', hp: 1, tool: 'hand', yields: { berry: 3, fiber: 1 }, tiles: [T.GRASS, T.FOREST, T.MEADOW], desc: 'Pick berries. Regrows in two days.' },
  herbPatch:{ name: 'Herb Patch', icon: '🌿', hp: 1, tool: 'hand', yields: { herb: 2, flower: 1 }, tiles: [T.MEADOW, T.FEN, T.GRASS], desc: 'Gather herbs and flowers.' },
  shrooms:  { name: 'Mushroom Ring', icon: '🍄', hp: 1, tool: 'hand', yields: { mushroom: 3 }, tiles: [T.FOREST, T.PINE, T.FEN], desc: 'Gather mushrooms from the fairy ring.' },
  reeds:    { name: 'Reed Bed',   icon: '🎍', hp: 2, tool: 'hand', yields: { fiber: 3 }, tiles: [T.FEN, T.SHORE], desc: 'Cut reeds for fiber.' },
  hive:     { name: 'Wild Hive',  icon: '🐝', hp: 2, tool: 'hand', yields: { honey: 2 }, sting: true, tiles: [T.MEADOW, T.FOREST], desc: 'Rob the hive. The bees object, briefly.' },
  nutTree:  { name: 'Hazel Coppice', icon: '🌰', hp: 2, tool: 'hand', yields: { nuts: 3 }, tiles: [T.FOREST, T.MEADOW], desc: 'Shake down hazelnuts.' },
  ruins:    { name: 'Old Ruins',  icon: '🏛️', hp: 1, tool: 'hand', yields: { emberShard: 1 }, once: true, tiles: [T.CRAG, T.FEN], desc: 'Someone lived here once. Something warm remains.' },
};

// ---------------------------------------------------------------- daily goals
// check(game) reads game.counters; target is the counter value to reach (delta from day start).
export const GOAL_POOL = [
  { id: 'chop',    icon: '🪵', text: 'Chop or mine 6 times',      counter: 'harvests', target: 6 },
  { id: 'gather',  icon: '🧺', text: 'Gather 10 items',           counter: 'gathered', target: 10 },
  { id: 'berries', icon: '🫐', text: 'Pick 6 berries',            counter: 'berryPicked', target: 6 },
  { id: 'craft',   icon: '🔨', text: 'Craft 2 items',             counter: 'crafted', target: 2 },
  { id: 'build',   icon: '🏕️', text: 'Build 1 structure',         counter: 'built', target: 1 },
  { id: 'hunt',    icon: '🏹', text: 'Hunt 2 animals',            counter: 'kills', target: 2 },
  { id: 'fish',    icon: '🎣', text: 'Catch 2 fish',              counter: 'fishCaught', target: 2 },
  { id: 'cook',    icon: '🍲', text: 'Cook 2 dishes',             counter: 'cooked', target: 2 },
  { id: 'walk',    icon: '🥾', text: 'Walk 220 tiles',            counter: 'steps', target: 220 },
  { id: 'biomes',  icon: '🗺️', text: 'Visit 3 different biomes',  counter: 'biomesToday', target: 3 },
  { id: 'herbs',   icon: '🌿', text: 'Gather 5 herbs or mushrooms', counter: 'herbsGathered', target: 5 },
  { id: 'warm',    icon: '🧥', text: 'End the day warmer than 60', counter: 'warmEnd', target: 1, special: 'warmEnd' },
];

// ---------------------------------------------------------------- feats (achievements)
export const FEATS = [
  { id: 'firstNight', icon: '🌙', name: 'First Night',        desc: 'Survive your first night.', test: (g) => g.day >= 2 },
  { id: 'lumberjack', icon: '🪓', name: 'Lumberjack',         desc: 'Harvest 25 times.', test: (g) => g.counters.harvests >= 25 },
  { id: 'gatherer',   icon: '🧺', name: 'Gatherer',           desc: 'Gather 60 items in total.', test: (g) => g.counters.gathered >= 60 },
  { id: 'chef',       icon: '👨‍🍳', name: 'Camp Chef',          desc: 'Cook 10 dishes.', test: (g) => g.counters.cooked >= 10 },
  { id: 'builder',    icon: '🔨', name: 'Builder',            desc: 'Build 5 structures.', test: (g) => g.counters.built >= 5 },
  { id: 'homestead',  icon: '🏠', name: 'Homestead',          desc: 'Build a log cabin.', test: (g) => g.structures.some((s) => s.kind === 'cabin') },
  { id: 'hunter',     icon: '🏹', name: 'Hunter',             desc: 'Hunt 10 animals.', test: (g) => g.counters.kills >= 10 },
  { id: 'apex',       icon: '🐻', name: 'Apex',               desc: 'Bring down the bear.', test: (g) => g.counters.bearKills >= 1 },
  { id: 'angler',     icon: '🎣', name: 'Angler',             desc: 'Catch 10 fish.', test: (g) => g.counters.fishCaught >= 10 },
  { id: 'craftsman',  icon: '🛠️', name: 'Craftsman',          desc: 'Craft 15 items.', test: (g) => g.counters.crafted >= 15 },
  { id: 'herbalist',  icon: '🌿', name: 'Herbalist',          desc: 'Gather 25 herbs and mushrooms.', test: (g) => g.counters.herbsGathered >= 25 },
  { id: 'warmHeart',  icon: '🧥', name: 'Warm Heart',         desc: 'Wear clothing worth 30+ warmth.', test: (g) => g.clothingWarmth() >= 30 },
  { id: 'ironAge',    icon: '⚒️', name: 'Iron Age',           desc: 'Forge any steel tool.', test: (g) => ['steelAxe', 'steelPick', 'steelSpear'].some((i) => g.hasItem(i)) },
  { id: 'stormRider', icon: '⛈️', name: 'Storm Rider',        desc: 'Live through a storm or blizzard day.', test: (g) => g.flags.stormSurvived === true },
  { id: 'frost',      icon: '❄️', name: 'Into the White',     desc: 'Reach winter (day 13).', test: (g) => g.day >= 13 },
  { id: 'marathon',   icon: '🥾', name: 'Marathon',           desc: 'Walk 2,500 tiles.', test: (g) => g.counters.steps >= 2500 },
  { id: 'gourmand',   icon: '🍲', name: 'Gourmand',           desc: 'Eat a Wildwood Stew.', test: (g) => g.flags.ateStew === true },
  { id: 'trapper',    icon: '🪤', name: 'Trapper',            desc: 'Have traps catch 5 animals.', test: (g) => g.counters.trapCatches >= 5 },
  { id: 'phoenix',    icon: '🔥', name: 'Phoenix',            desc: 'Fall below 10 health and recover past 80.', test: (g) => g.flags.phoenix === true },
  { id: 'legend',     icon: '🏆', name: 'Legend of the Valley', desc: 'Survive all 15 days and be rescued.', test: (g) => g.won === true },
];

// ---------------------------------------------------------------- codex helpers
export const CODEX_SECTIONS = [
  { id: 'biomes', name: 'Places', icon: '🗺️' },
  { id: 'animals', name: 'Wildlife', icon: '🦌' },
  { id: 'items', name: 'Things', icon: '🎒' },
  { id: 'nodes', name: 'Gathering', icon: '🌿' },
];
