// Last Ember's simulation: the Game class owns the world, the survivor, wildlife, weather,
// the day clock, and every verb — gather, hunt, craft, build, eat, sleep. Rendering (render.js)
// only reads; input arrives through the shared input module and the pointer set by main.js.

import { WORLD_W, WORLD_H, TILE, DAY_SECONDS, TOTAL_DAYS, START_HOUR, TERRAIN, TERRAIN_INFO, seasonOf, darknessOf, SAVE_KEY } from './config.js';
import { makeRng, clamp, dist2 } from './rng.js';
import { generateWorld, tileAt, tileAtPixel } from './worldgen.js';
import { ITEMS, NODE_TYPES, RECIPES, BUILDINGS, ACHIEVEMENTS, GOAL_POOL, buildCodex } from './items.js';
import { ANIMAL_TYPES, makeAnimal, spawnKindFor, updateAnimal } from './animals.js';
import { rollWeather, weatherAt, ambientTemperature, feltTemperature } from './weather.js';
import { sfx, setWindLevel } from './audio.js';

const CODEX = buildCodex();
const CODEX_BY_KEY = new Map(CODEX.map((e) => [e.key, e]));
export const codexEntries = () => CODEX;

const INTERACT_RANGE = 52;
const STATION_RANGE = 110;
const ANIMAL_CAP = 52;

export class Game {
  constructor(seed = 7) {
    this.seed = seed;
    this.rng = makeRng(seed * 7919 + 13);
    this.screen = 'title'; // title | play | over
    this.won = false;
    this.deathCause = '';
    this.panel = 'none'; // none | inventory | craft | build | codex
    this.paused = false;
    this.pointer = { sx: 0, sy: 0, wx: 0, wy: 0 };
    this.clicks = []; // click targets the renderer registered last frame
    this.toasts = [];
    this.message = '';
    this.messageT = 0;
    this.selectedSlot = 0;
    this.craftSel = 0;
    this.buildSel = 0;
    this.codexSel = 0;
    this.placing = null; // building id being placed, or null
    this.attackCd = 0;
    this.gatherCd = 0;
    this.hurtFlash = 0;
    this.lightningT = this.rng.range(4, 9);
    this.lightningFlash = 0;
    this.spawnT = 2;
    this.savedExists = false;
    try {
      this.savedExists = !!window.localStorage.getItem(SAVE_KEY);
    } catch { /* storage may be unavailable; the game still plays */ }
    this.newWorld();
  }

  // ------------------------------------------------------------ world setup
  newWorld() {
    const gen = generateWorld(this.seed);
    this.world = gen;
    this.nodes = gen.nodes;
    this.buildings = [];
    this.animals = [];
    this.explored = new Uint8Array(WORLD_W * WORLD_H);
    this.day = 1;
    this.hour = START_HOUR;
    this.player = {
      x: gen.spawn.x, y: gen.spawn.y, angle: -Math.PI / 2, moving: false,
      health: 100, hunger: 82, thirst: 78, warmth: 96, energy: 92,
      inventory: { stick: 2, berry: 2 },
      lastHurtCause: '',
    };
    this.stats = {
      gathered: 0, crafted: 0, built: 0, cooked: 0, kills: 0, wolfKills: 0, bearKills: 0,
      fishCaught: 0, mealsEaten: 0, nights: 0, daysReached: 1, sleeps: 0, tilesWalked: 0,
      revealPct: 0, codexCount: 0, fullGoalDays: 0,
    };
    this.discovered = new Set();
    this.achievementsDone = new Set();
    this.inspired = false;
    this.camera = { x: this.player.x, y: this.player.y };
    this.startDay(false);
    this.scatterAnimals(44);
    this.discoverTerrain(tileAtPixel(this.world, this.player.x, this.player.y));
  }

  startDay(first = true) {
    this.dayWeather = rollWeather(this.rng, this.day);
    this.dayStartStats = { ...this.stats };
    const goalRng = makeRng(this.seed * 131 + this.day * 17);
    const pool = [...GOAL_POOL];
    this.goals = [];
    for (let i = 0; i < 3 && pool.length > 0; i += 1) {
      const idx = Math.floor(goalRng.next() * pool.length);
      const g = pool.splice(idx, 1)[0];
      this.goals.push({ ...g, done: false });
    }
    this.goalsRewarded = false;
    this.stats.daysReached = Math.max(this.stats.daysReached, this.day);
    if (!first) this.toast(`Day ${this.day} — ${seasonOf(this.day).name}`, this.dayWeatherText());
  }

  dayWeatherText() {
    const w = this.dayWeather;
    const names = { clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', storm: 'Storm', fog: 'Fog', snow: 'Snowfall', blizzard: 'Blizzard', heatwave: 'Heatwave', windy: 'High Wind' };
    return `${names[w.morning]} turning ${names[w.evening].toLowerCase()}`;
  }

  weather() {
    return weatherAt(this.dayWeather, this.hour);
  }

  isNight() {
    return this.hour < 5.6 || this.hour > 18.4;
  }

  // ------------------------------------------------------------ inventory
  inv(id) { return this.player.inventory[id] ?? 0; }
  addItem(id, n = 1) {
    this.player.inventory[id] = this.inv(id) + n;
    if (this.player.inventory[id] <= 0) delete this.player.inventory[id];
  }
  removeItem(id, n = 1) { this.addItem(id, -n); }
  hasItems(cost) { return Object.entries(cost).every(([id, n]) => this.inv(id) >= n); }
  payItems(cost) { for (const [id, n] of Object.entries(cost)) this.removeItem(id, n); }

  /** Usable items for the hotbar: weapons, tools, food, drink, medicine — in a stable order. */
  hotbar() {
    const rank = { weapon: 0, tool: 1, food: 2, drink: 3, medicine: 4, gear: 5 };
    return Object.keys(this.player.inventory)
      .filter((id) => rank[ITEMS[id].kind] !== undefined)
      .sort((a, b) => (rank[ITEMS[a].kind] - rank[ITEMS[b].kind]) || a.localeCompare(b))
      .slice(0, 8);
  }
  selectedItem() {
    const bar = this.hotbar();
    return bar[clamp(this.selectedSlot, 0, Math.max(0, bar.length - 1))] ?? null;
  }
  bestWeapon() {
    const sel = this.selectedItem();
    if (sel && ITEMS[sel].kind === 'weapon') return sel;
    let best = null;
    let bestDmg = 3; // fists
    for (const id of Object.keys(this.player.inventory)) {
      const it = ITEMS[id];
      if (it.kind === 'weapon' && (it.damage ?? 0) > bestDmg) { best = id; bestDmg = it.damage; }
    }
    return best;
  }
  gearLevel() {
    let g = 0;
    for (const id of Object.keys(this.player.inventory)) g = Math.max(g, ITEMS[id].warmthGear ?? 0);
    return g;
  }

  // ------------------------------------------------------------ discovery / progress
  toast(title, sub = '') {
    this.toasts.push({ title, sub, t: 0 });
    if (this.toasts.length > 4) this.toasts.shift();
  }
  say(text) { this.message = text; this.messageT = 3.2; }

  discover(key) {
    if (this.discovered.has(key)) return;
    const entry = CODEX_BY_KEY.get(key);
    if (!entry) return;
    this.discovered.add(key);
    this.stats.codexCount = this.discovered.size;
    this.toast(`Codex: ${entry.name}`, entry.kind);
    sfx.discover();
  }
  discoverTerrain(terrainId) {
    const info = TERRAIN_INFO[terrainId];
    if (info) this.discover(`terrain:${info.id}`);
  }

  checkAchievements() {
    for (const a of ACHIEVEMENTS) {
      if (this.achievementsDone.has(a.id)) continue;
      if ((this.stats[a.metric] ?? 0) >= a.target) {
        this.achievementsDone.add(a.id);
        this.toast(`Achievement: ${a.name}`, a.text);
        sfx.achieve();
      }
    }
  }

  checkGoals() {
    let all = true;
    for (const g of this.goals) {
      if (g.done) continue;
      const progress = (this.stats[g.metric] ?? 0) - (this.dayStartStats[g.metric] ?? 0);
      if (progress >= g.target) {
        g.done = true;
        this.player.energy = clamp(this.player.energy + 12, 0, 100);
        this.toast(`Goal complete: ${g.text}`, '+12 energy');
        sfx.goal();
      } else all = false;
    }
    if (all && !this.goalsRewarded && this.goals.length === 3) {
      this.goalsRewarded = true;
      this.stats.fullGoalDays += 1;
      this.inspired = true;
      this.toast('All goals met', 'Tomorrow, hunger bites less.');
    }
  }

  // ------------------------------------------------------------ animals
  scatterAnimals(count) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const tx = this.rng.int(2, WORLD_W - 3);
      const ty = this.rng.int(2, WORLD_H - 3);
      const terrain = tileAt(this.world, tx, ty);
      const kind = spawnKindFor(this.rng, terrain, this.isNight());
      if (!kind) continue;
      const x = (tx + 0.5) * TILE;
      const y = (ty + 0.5) * TILE;
      if (dist2(x, y, this.player.x, this.player.y) < 200 * 200) continue;
      this.animals.push(makeAnimal(this.rng, kind, x, y));
      placed += 1;
    }
  }

  spawnNearPlayer(kind, distance) {
    for (let tries = 0; tries < 12; tries += 1) {
      const a = this.rng.range(0, Math.PI * 2);
      const x = clamp(this.player.x + Math.cos(a) * distance, TILE, WORLD_W * TILE - TILE);
      const y = clamp(this.player.y + Math.sin(a) * distance, TILE, WORLD_H * TILE - TILE);
      const terrain = tileAtPixel(this.world, x, y);
      if (kind === 'fish' ? terrain === TERRAIN.WATER : terrain !== TERRAIN.WATER) {
        this.animals.push(makeAnimal(this.rng, kind, x, y));
        return;
      }
    }
  }

  // ------------------------------------------------------------ damage & death
  damagePlayer(amount, cause) {
    const p = this.player;
    p.health = clamp(p.health - amount, 0, 100);
    p.lastHurtCause = cause;
    this.hurtFlash = 1;
    sfx.hurt();
    if (p.health <= 0) this.endRun(false, cause);
  }

  endRun(won, cause) {
    this.screen = 'over';
    this.won = won;
    this.deathCause = cause;
    try { window.localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }

  // ------------------------------------------------------------ verbs
  nearestNode(range = INTERACT_RANGE) {
    let best = null;
    let bestD = range * range;
    for (const node of this.nodes) {
      if (node.depleted) continue;
      const d = dist2(node.x, node.y, this.player.x, this.player.y);
      if (d < bestD) { bestD = d; best = node; }
    }
    return best;
  }

  nearestBuilding(range = INTERACT_RANGE + 14) {
    let best = null;
    let bestD = range * range;
    for (const b of this.buildings) {
      const d = dist2(b.x, b.y, this.player.x, this.player.y);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  stationNear(station) {
    if (!station) return true;
    return this.buildings.some((b) => BUILDINGS[b.kind].station === station
      && dist2(b.x, b.y, this.player.x, this.player.y) < STATION_RANGE * STATION_RANGE);
  }

  tryInteract() {
    if (this.gatherCd > 0) return;
    const p = this.player;
    // Buildings first: sleep, collect, fill.
    const building = this.nearestBuilding();
    if (building) {
      const def = BUILDINGS[building.kind];
      if (def.sleep) { this.trySleep(building); return; }
      if ((def.collector || def.garden || def.trap) && building.store > 0) {
        const item = def.collector ? 'cleanWater' : def.garden ? 'berry' : 'rawMeat';
        this.addItem(item, building.store);
        this.say(`${def.name}: collected ${building.store} ${ITEMS[item].name}`);
        building.store = 0;
        sfx.gather();
        this.gatherCd = 0.3;
        return;
      }
    }
    // Water's edge: fill the waterskin.
    const here = tileAtPixel(this.world, p.x, p.y);
    const nearWater = [here, tileAtPixel(this.world, p.x + TILE, p.y), tileAtPixel(this.world, p.x - TILE, p.y),
      tileAtPixel(this.world, p.x, p.y + TILE), tileAtPixel(this.world, p.x, p.y - TILE)].includes(TERRAIN.WATER);
    if (nearWater && this.inv('waterskin') > 0) {
      this.addItem('cleanWater', 1);
      this.say('Filled the waterskin at the shore.');
      sfx.splash();
      this.gatherCd = 0.35;
      return;
    }
    // Gather from a node.
    const node = this.nearestNode();
    if (!node) { this.say('Nothing to gather here.'); return; }
    const def = NODE_TYPES[node.type];
    let power = 1;
    if (def.tool === 'chop' && this.inv('stoneAxe') > 0) power = 2;
    if (def.tool === 'mine' && this.inv('stonePick') > 0) power = 2;
    node.hitsLeft -= power;
    this.stats.gathered += 1;
    if (def.tool === 'mine') sfx.mine(); else if (def.tool === 'chop') sfx.chop(); else sfx.gather();
    for (const [item, lo, hi] of def.yields) {
      const n = this.rng.int(lo, hi);
      if (n > 0) {
        this.addItem(item, n);
        this.say(`Gathered ${ITEMS[item].name} x${n} from ${def.name}`);
      }
    }
    if (def.sting) {
      this.damagePlayer(def.sting, 'Stung to death by bees'); // bees sting; rarely the last word
      sfx.sting();
    }
    this.discover(`node:${node.type}`);
    if (node.hitsLeft <= 0) {
      node.depleted = true;
      node.regrowOnDay = this.day + def.regrowDays;
    }
    this.gatherCd = 0.34;
    this.checkGoals();
    this.checkAchievements();
  }

  tryAttack() {
    if (this.attackCd > 0) return;
    const p = this.player;
    const weaponId = this.bestWeapon();
    const weapon = weaponId ? ITEMS[weaponId] : { damage: 4, reach: 36 };
    this.attackCd = weapon.bow ? 0.55 : 0.42;
    sfx.swing();
    if (weapon.bow) {
      if (this.inv('arrow') <= 0) { this.say('No arrows. Craft some at a workbench.'); return; }
      this.removeItem('arrow', 1);
    }
    const reach = weapon.reach ?? 40;
    let best = null;
    let bestD = reach * reach;
    for (const a of this.animals) {
      if (a.dead) continue;
      const d = dist2(a.x, a.y, p.x, p.y);
      if (d < bestD) { bestD = d; best = a; }
    }
    if (!best) return;
    // Face the target and strike.
    p.angle = Math.atan2(best.y - p.y, best.x - p.x);
    const isFish = best.kind === 'fish';
    if (isFish && !weapon.fishing) { this.say('Fish slip away — you need a fishing spear.'); return; }
    best.hp -= weapon.damage ?? 4;
    best.hitFlash = 1;
    this.discover(`animal:${best.kind}`);
    if (best.hp <= 0) {
      best.dead = true;
      this.stats.kills += 1;
      if (best.kind === 'wolf') this.stats.wolfKills += 1;
      if (best.kind === 'bear') this.stats.bearKills += 1;
      if (isFish) this.stats.fishCaught += 1;
      for (const [item, n] of Object.entries(ANIMAL_TYPES[best.kind].yields)) {
        if (n > 0) this.addItem(item, n);
      }
      this.say(`Down: ${ANIMAL_TYPES[best.kind].name}`);
      sfx.kill();
      this.checkGoals();
      this.checkAchievements();
    } else if (ANIMAL_TYPES[best.kind].temperament === 'prey' || ANIMAL_TYPES[best.kind].temperament === 'skittish') {
      best.state = 'flee';
    } else {
      best.state = 'attack';
    }
  }

  useItem(id) {
    const def = ITEMS[id];
    if (!def || this.inv(id) <= 0) return;
    const p = this.player;
    if (def.kind === 'food' || def.kind === 'drink') {
      this.removeItem(id, 1);
      p.hunger = clamp(p.hunger + (def.food ?? 0), 0, 100);
      p.thirst = clamp(p.thirst + (def.water ?? 0), 0, 100);
      p.health = clamp(p.health + (def.heal ?? 0), 0, 100);
      if (def.kind === 'food') this.stats.mealsEaten += 1;
      if (def.risk && this.rng.chance(def.risk)) {
        p.health = clamp(p.health - 7, 0, 100);
        p.lastHurtCause = 'Bad food, worse luck';
        this.say(`That ${def.name} was off. You feel awful.`);
        if (p.health <= 0) { this.endRun(false, 'Bad food, worse luck'); return; }
      } else {
        this.say(def.kind === 'drink' ? 'You drink deep.' : `You eat the ${def.name}.`);
      }
      if (def.kind === 'drink') sfx.drink(); else sfx.eat();
      this.checkGoals();
    } else if (def.kind === 'medicine') {
      this.removeItem(id, 1);
      p.health = clamp(p.health + (def.heal ?? 0), 0, 100);
      this.say(`You use the ${def.name}.`);
      sfx.eat();
    }
  }

  craft(recipe) {
    if (!this.hasItems(recipe.inputs)) { this.say('Missing materials.'); return false; }
    if (!this.stationNear(recipe.station)) {
      this.say(`Needs a ${recipe.station} nearby.`);
      return false;
    }
    this.payItems(recipe.inputs);
    for (const [id, n] of Object.entries(recipe.outputs)) this.addItem(id, n);
    this.stats.crafted += 1;
    if (['cookedMeat', 'cookedFish', 'trailSoup', 'roastShroom', 'preserve'].includes(recipe.id)) this.stats.cooked += 1;
    this.say(`Crafted ${recipe.name}.`);
    sfx.craft();
    this.checkGoals();
    this.checkAchievements();
    return true;
  }

  canBuildAt(kind, tx, ty) {
    const terrain = tileAt(this.world, tx, ty);
    if (terrain === TERRAIN.WATER) return 'Too wet to build there.';
    if (this.buildings.some((b) => b.tx === tx && b.ty === ty)) return 'Something already stands there.';
    if (this.nodes.some((n) => !n.depleted && n.tx === tx && n.ty === ty)) return 'A gathering spot is in the way.';
    return null;
  }

  placeBuilding(kind, tx, ty) {
    const def = BUILDINGS[kind];
    const problem = this.canBuildAt(kind, tx, ty);
    if (problem) { this.say(problem); return false; }
    if (!this.hasItems(def.cost)) { this.say(`Missing materials for ${def.name}.`); return false; }
    this.payItems(def.cost);
    this.buildings.push({ kind, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, store: 0, builtDay: this.day });
    this.stats.built += 1;
    this.discover(`building:${kind}`);
    if (def.station) this.discover(`station:${def.station}`);
    this.say(`Built: ${def.name}`);
    sfx.build();
    this.checkGoals();
    this.checkAchievements();
    return true;
  }

  trySleep(building) {
    const hour = this.hour;
    if (hour < 17.5 && hour > 5.5) { this.say('Too early to sleep. The valley is still lit.'); return; }
    const def = BUILDINGS[building.kind];
    const quality = def.sleep ?? 0.7;
    sfx.sleep();
    // Night passes: stats settle, traps and gardens do their quiet work.
    this.player.energy = clamp(45 + quality * 55, 0, 100);
    this.player.hunger = clamp(this.player.hunger - 16, 0, 100);
    this.player.thirst = clamp(this.player.thirst - 20, 0, 100);
    this.stats.sleeps += 1;
    this.stats.nights += 1;
    this.overnight();
    this.advanceToMorning();
    this.checkAchievements();
    this.saveGame();
  }

  overnight() {
    for (const b of this.buildings) {
      const def = BUILDINGS[b.kind];
      if (def.trap && this.rng.chance(0.55)) b.store = Math.min(3, b.store + 1);
      if (def.garden) b.store = Math.min(4, b.store + 2);
      if (def.collector && (this.weather().wet > 0)) b.store = Math.min(3, b.store + 1);
    }
    for (const node of this.nodes) {
      if (node.depleted && this.day + 1 >= node.regrowOnDay && node.regrowOnDay < 90) {
        node.depleted = false;
        node.hitsLeft = NODE_TYPES[node.type].hits;
      }
    }
  }

  advanceToMorning() {
    this.day += 1;
    this.hour = 6.5;
    if (this.day > TOTAL_DAYS) {
      this.endRun(true, '');
      return;
    }
    this.startDay();
    this.say(`Dawn of day ${this.day}. ${this.day === TOTAL_DAYS ? 'Rescue comes tomorrow at dawn.' : ''}`);
  }

  // ------------------------------------------------------------ save / load
  saveGame() {
    if (this.screen !== 'play') return;
    try {
      const data = {
        seed: this.seed, day: this.day, hour: this.hour,
        player: { x: this.player.x, y: this.player.y, health: this.player.health, hunger: this.player.hunger, thirst: this.player.thirst, warmth: this.player.warmth, energy: this.player.energy, inventory: this.player.inventory },
        buildings: this.buildings,
        nodes: this.nodes.map((n) => ({ type: n.type, tx: n.tx, ty: n.ty, hitsLeft: n.hitsLeft, depleted: n.depleted, regrowOnDay: n.regrowOnDay })),
        discovered: [...this.discovered],
        achievementsDone: [...this.achievementsDone],
        stats: this.stats,
        inspired: this.inspired,
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      this.savedExists = true;
    } catch { /* storage full or blocked: play on unsaved */ }
  }

  loadGame() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      this.seed = data.seed;
      this.newWorld();
      this.day = data.day;
      this.hour = data.hour;
      Object.assign(this.player, data.player);
      this.buildings = data.buildings ?? [];
      const byKey = new Map(this.nodes.map((n) => [`${n.type}@${n.tx},${n.ty}`, n]));
      for (const saved of data.nodes ?? []) {
        const node = byKey.get(`${saved.type}@${saved.tx},${saved.ty}`);
        if (node) Object.assign(node, { hitsLeft: saved.hitsLeft, depleted: saved.depleted, regrowOnDay: saved.regrowOnDay });
      }
      this.discovered = new Set(data.discovered ?? []);
      this.achievementsDone = new Set(data.achievementsDone ?? []);
      this.stats = { ...this.stats, ...(data.stats ?? {}) };
      this.inspired = !!data.inspired;
      this.startDay();
      this.screen = 'play';
      return true;
    } catch {
      return false;
    }
  }

  // ------------------------------------------------------------ per-frame update
  update(dt, ctl) {
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < 4.5);
    this.messageT = Math.max(0, this.messageT - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2);
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3);

    if (this.screen === 'title') {
      if (ctl.clicked) this.handleClicks(ctl);
      return;
    }
    if (this.screen === 'over') {
      if (ctl.clicked) this.handleClicks(ctl);
      return;
    }
    if (this.paused) {
      if (ctl.pressed('KeyP') || ctl.pressed('Escape')) this.paused = false;
      if (ctl.clicked) this.handleClicks(ctl);
      return;
    }

    this.attackCd = Math.max(0, this.attackCd - dt);
    this.gatherCd = Math.max(0, this.gatherCd - dt);

    // Panels and modes from keys.
    if (ctl.pressed('Tab') || ctl.pressed('KeyI')) this.panel = this.panel === 'inventory' ? 'none' : 'inventory';
    if (ctl.pressed('KeyC')) this.panel = this.panel === 'craft' ? 'none' : 'craft';
    if (ctl.pressed('KeyB')) this.panel = this.panel === 'build' ? 'none' : 'build';
    if (ctl.pressed('KeyM')) this.panel = this.panel === 'codex' ? 'none' : 'codex';
    if (ctl.pressed('KeyP')) { this.paused = true; return; }
    if (ctl.pressed('Escape')) { this.panel = 'none'; this.placing = null; }
    for (let i = 0; i < 8; i += 1) {
      if (ctl.pressed(`Digit${i + 1}`)) this.selectedSlot = i;
    }
    if (ctl.pressed('KeyF')) {
      const sel = this.selectedItem();
      if (sel) this.useItem(sel);
    }
    if (ctl.pressed('KeyE')) this.tryInteract();
    if (ctl.pressed('Space')) this.tryAttack();

    if (ctl.clicked) this.handleClicks(ctl);

    // Movement.
    const p = this.player;
    const mv = ctl.move;
    p.moving = mv.x !== 0 || mv.y !== 0;
    if (p.moving && !this.placing) {
      const terrain = tileAtPixel(this.world, p.x, p.y);
      const tInfo = TERRAIN_INFO[terrain];
      let speed = 122 * (tInfo ? tInfo.speed : 1);
      if (p.energy < 15) speed *= 0.68;
      if (this.weather().name === 'Blizzard') speed *= 0.8;
      const nx = p.x + mv.x * speed * dt;
      const ny = p.y + mv.y * speed * dt;
      if (tileAtPixel(this.world, nx, p.y) !== TERRAIN.WATER) p.x = clamp(nx, 10, WORLD_W * TILE - 10);
      if (tileAtPixel(this.world, p.x, ny) !== TERRAIN.WATER) p.y = clamp(ny, 10, WORLD_H * TILE - 10);
      p.angle = Math.atan2(mv.y, mv.x);
      this.stats.tilesWalked += (speed * dt) / TILE;
    }
    if (ctl.mouseWorld) p.angle = Math.atan2(ctl.mouseWorld.y - p.y, ctl.mouseWorld.x - p.x);

    // Camera follows.
    this.camera.x += (p.x - this.camera.x) * clamp(dt * 5, 0, 1);
    this.camera.y += (p.y - this.camera.y) * clamp(dt * 5, 0, 1);

    // Clock.
    const wasNight = this.isNight();
    this.hour += (dt * 24) / DAY_SECONDS;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.overnight();
      this.advanceToMorning();
      if (this.screen !== 'play') return;
    }
    if (!wasNight && this.isNight() && this.rng.chance(0.65)) {
      this.spawnNearPlayer('wolf', 300);
      this.spawnNearPlayer('wolf', 340);
    }

    this.updateStats(dt);
    if (this.screen !== 'play') return;
    this.updateAnimals(dt);
    this.updateExploration();
    this.checkAchievements();

    // Weather drama.
    const w = this.weather();
    if (w.lightning) {
      this.lightningT -= dt;
      if (this.lightningT <= 0) {
        this.lightningT = this.rng.range(3, 9);
        this.lightningFlash = 1;
        sfx.thunder();
      }
    }
    setWindLevel(w.wind);
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 4;
      if (this.animals.filter((a) => !a.dead).length < ANIMAL_CAP) {
        const kinds = ['rabbit', 'deer', 'crow', 'fox', 'boar', 'fish'];
        this.spawnNearPlayer(this.rng.pick(kinds), this.rng.range(420, 640));
      }
    }
  }

  updateStats(dt) {
    const p = this.player;
    const terrain = tileAtPixel(this.world, p.x, p.y);
    const w = this.weather();
    // Comfort: fires, shelter, clothing against the felt temperature.
    let nearFire = 0;
    let shelter = 0;
    for (const b of this.buildings) {
      const def = BUILDINGS[b.kind];
      if (def.warmth) {
        const d = Math.sqrt(dist2(b.x, b.y, p.x, p.y));
        if (d < def.warmth) nearFire = Math.max(nearFire, 1 - d / def.warmth);
      }
      if (def.shelter && dist2(b.x, b.y, p.x, p.y) < 60 * 60) shelter = Math.max(shelter, def.shelter);
    }
    const wet = w.wet > 0 && shelter === 0;
    const ambient = ambientTemperature(this.day, this.hour, w, terrain);
    const felt = feltTemperature(ambient, { nearFire, shelter, gearLevel: this.gearLevel(), wet, wind: w.wind });
    this.feltTemp = felt;
    this.ambientTemp = ambient;
    const deviation = Math.max(0, 11 - felt) + Math.max(0, felt - 33);
    const target = clamp(100 - deviation * 7, 0, 100);
    p.warmth += clamp(target - p.warmth, -dt * 3.2, dt * 3.2);

    const hungerRate = 100 / 270 * (this.inspired ? 0.8 : 1);
    p.hunger = clamp(p.hunger - hungerRate * dt, 0, 100);
    p.thirst = clamp(p.thirst - (100 / 205) * dt, 0, 100);
    p.energy = clamp(p.energy - (100 / 300) * dt * (p.moving ? 1.25 : 1), 0, 100);

    // Health: recovery in good condition, harm in bad.
    const fed = p.hunger > 35 && p.thirst > 35 && p.warmth > 45 && p.energy > 8;
    if (fed && p.health < 100) p.health = clamp(p.health + 0.32 * dt, 0, 100);
    let cause = null;
    if (p.thirst <= 0) { p.health -= 1.15 * dt; cause = 'Died of thirst within sight of water'; }
    else if (p.hunger <= 0) { p.health -= 0.8 * dt; cause = 'Starved under a wide sky'; }
    else if (p.warmth <= 0 && felt < 11) { p.health -= 1.0 * dt; cause = 'Succumbed to the cold'; }
    else if (p.warmth <= 0 && felt > 33) { p.health -= 1.0 * dt; cause = 'Overcome by the heat'; }
    else if (p.energy <= 0) { p.health -= 0.3 * dt; cause = 'Collapsed from exhaustion'; }
    if (cause) {
      p.lastHurtCause = cause;
      if (p.health <= 0) { this.endRun(false, cause); return; }
    }
    if (p.health <= 0) this.endRun(false, p.lastHurtCause || 'The valley claimed another');
  }

  updateAnimals(dt) {
    const night = this.isNight();
    for (const a of this.animals) {
      const ev = updateAnimal(a, this.world, this.player, dt, night, this.rng);
      if (ev === 'bite') {
        const def = ANIMAL_TYPES[a.kind];
        const cause = a.kind === 'wolf' ? 'Mauled by wolves in the dark'
          : a.kind === 'bear' ? 'Slain by a bear'
            : a.kind === 'boar' ? 'Gored by a boar' : `Bitten by a ${def.name.toLowerCase()}`;
        if (a.kind === 'wolf') sfx.growl();
        this.damagePlayer(def.damage, cause);
        if (this.screen !== 'play') return;
      }
      if (!a.dead && dist2(a.x, a.y, this.player.x, this.player.y) < 135 * 135) this.discover(`animal:${a.kind}`);
    }
    this.animals = this.animals.filter((a) => !a.dead || this.rng.chance(0.5));
    // Corpses fade; keep the array bounded.
    if (this.animals.length > 90) this.animals = this.animals.filter((a) => !a.dead);
  }

  updateExploration() {
    const p = this.player;
    const cx = Math.floor(p.x / TILE);
    const cy = Math.floor(p.y / TILE);
    let changed = false;
    for (let ty = cy - 6; ty <= cy + 6; ty += 1) {
      for (let tx = cx - 6; tx <= cx + 6; tx += 1) {
        if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) continue;
        const idx = ty * WORLD_W + tx;
        if (!this.explored[idx]) { this.explored[idx] = 1; changed = true; }
      }
    }
    if (changed) {
      let count = 0;
      for (let i = 0; i < this.explored.length; i += 1) count += this.explored[i];
      this.stats.revealPct = Math.floor((count / this.explored.length) * 100);
    }
    this.discoverTerrain(tileAtPixel(this.world, p.x, p.y));
    // Nearby nodes enter the codex on sight.
    for (const node of this.nodes) {
      if (!node.depleted && dist2(node.x, node.y, p.x, p.y) < 70 * 70) this.discover(`node:${node.type}`);
    }
  }

  // ------------------------------------------------------------ clicks (targets registered by render)
  handleClicks(ctl) {
    const { sx, sy } = ctl;
    for (let i = this.clicks.length - 1; i >= 0; i -= 1) {
      const c = this.clicks[i];
      if (sx >= c.x && sx <= c.x + c.w && sy >= c.y && sy <= c.y + c.h) {
        this.activate(c);
        return;
      }
    }
    // A click on the world: place a building, or attack toward the point.
    if (this.screen === 'play' && !this.paused && this.panel === 'none') {
      if (this.placing) {
        const tx = Math.floor(ctl.wx / TILE);
        const ty = Math.floor(ctl.wy / TILE);
        if (dist2(ctl.wx, ctl.wy, this.player.x, this.player.y) < 170 * 170) {
          if (this.placeBuilding(this.placing, tx, ty)) this.placing = null;
        } else this.say('Too far to build there.');
      } else if (ctl.wy !== undefined) {
        this.tryAttack();
      }
    }
  }

  activate(c) {
    switch (c.action) {
      case 'newGame':
        this.newWorld();
        this.screen = 'play';
        this.say('You wake beside the wreck. Fifteen days until the rescue plane.');
        break;
      case 'continueGame':
        if (!this.loadGame()) this.say('The saved run could not be read.');
        break;
      case 'restart':
        this.newWorld();
        this.screen = 'play';
        break;
      case 'resume': this.paused = false; break;
      case 'saveAndTitle':
        this.saveGame();
        this.paused = false;
        this.screen = 'title';
        break;
      case 'closePanel': this.panel = 'none'; this.placing = null; break;
      case 'openPanel': this.panel = c.data; break;
      case 'selectSlot': this.selectedSlot = c.data; break;
      case 'useItem': this.useItem(c.data); break;
      case 'craft': {
        const recipe = RECIPES.find((r) => r.id === c.data);
        if (recipe) this.craft(recipe);
        break;
      }
      case 'buildPick': this.placing = c.data; this.panel = 'none'; break;
      case 'codexPick': this.codexSel = c.data; break;
      default: break;
    }
  }
}
