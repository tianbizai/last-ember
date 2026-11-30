// Last Ember's shared constants: the valley's size, the day clock, the terrain table and the
// season calendar. Everything else imports from here so the world's rules live in one place.

export const WORLD_W = 72;
export const WORLD_H = 72;
export const TILE = 32; // world units per tile; entities move in world units
export const DAY_SECONDS = 240; // one full in-game day of real time
export const TOTAL_DAYS = 15; // rescue arrives at dawn on day 16
export const START_HOUR = 8; // the crash survivor wakes at 08:00 on day 1

// Terrain ids. The order is the codex order for biomes.
export const TERRAIN = {
  WATER: 0,
  SAND: 1,
  GRASS: 2,
  MEADOW: 3,
  FOREST: 4,
  PINE: 5,
  ROCK: 6,
  SNOW: 7,
  SWAMP: 8,
};

export const TERRAIN_INFO = [
  { id: 0, name: 'Coldwater Lake', walkable: false, speed: 0, base: '#2e5f7a', alt: '#2a5872', codex: 'A deep, cold lake. Fish drift in the shallows; the water itself is impassable.' },
  { id: 1, name: 'Sand Shore', walkable: true, speed: 1.0, base: '#cbb37a', alt: '#c2a96e', codex: 'Pale sand along the water. Reeds and clay gather where the shore stays wet.' },
  { id: 2, name: 'Valley Grass', walkable: true, speed: 1.0, base: '#5d8a3c', alt: '#568136', codex: 'Open grassland, easy walking. Berry bushes dot the edges.' },
  { id: 3, name: 'Wildflower Meadow', walkable: true, speed: 1.0, base: '#77a047', alt: '#6f9740', codex: 'Flower-thick meadow. Herbs and mushrooms hide in the long grass.' },
  { id: 4, name: 'Broadleaf Forest', walkable: true, speed: 0.92, base: '#47703a', alt: '#416634', codex: 'Oak and beech shade. Timber, mushrooms and the odd beehive.' },
  { id: 5, name: 'Pinewoods', walkable: true, speed: 0.92, base: '#3a6242', alt: '#355a3c', codex: 'Dark pine stands on the higher ground. Straight trunks, resinous wood.' },
  { id: 6, name: 'Broken Rock', walkable: true, speed: 0.8, base: '#7d7a72', alt: '#74716a', codex: 'Scree and outcrops. Stone and flint for the taking, slow going underfoot.' },
  { id: 7, name: 'Snowfield', walkable: true, speed: 0.85, base: '#dfe7ea', alt: '#d3dde1', codex: 'The high north stays snowbound all year. Beautiful, and it kills the unwary.' },
  { id: 8, name: 'Fen Swamp', walkable: true, speed: 0.62, base: '#4d6b46', alt: '#476340', codex: 'Black water and reeds. Rich pickings, miserable walking, leech-warm air.' },
];

// The year in miniature: 15 days across four seasons.
export const SEASONS = [
  { name: 'Spring', fromDay: 1, toDay: 4, tempBase: 9, rainBias: 0.34 },
  { name: 'Summer', fromDay: 5, toDay: 8, tempBase: 19, rainBias: 0.16 },
  { name: 'Autumn', fromDay: 9, toDay: 12, tempBase: 8, rainBias: 0.3 },
  { name: 'Winter', fromDay: 13, toDay: 15, tempBase: -6, rainBias: 0.22 },
];

export function seasonOf(day) {
  for (let i = 0; i < SEASONS.length; i += 1) {
    if (day >= SEASONS[i].fromDay && day <= SEASONS[i].toDay) return { ...SEASONS[i], index: i };
  }
  return { ...SEASONS[SEASONS.length - 1], index: SEASONS.length - 1 };
}

/** Sun altitude in [0,1]: 0 at night, peaking at 13:00. Drives light, temperature and spawns. */
export function sunAltitude(hour) {
  const t = (hour - 6) / 12; // sunrise 06:00, sunset 18:00 in the valley's simple sky
  if (t <= 0 || t >= 1) return 0;
  return Math.sin(t * Math.PI);
}

/** How dark the world is, 0 (full day) to 1 (deep night), with soft dawn/dusk shoulders. */
export function darknessOf(hour) {
  const sun = sunAltitude(hour);
  if (sun > 0.45) return 0;
  if (sun <= 0) return 1;
  return 1 - sun / 0.45;
}

export const SAVE_KEY = 'last-ember-save-v1';
