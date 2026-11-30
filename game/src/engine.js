// Last Ember — the simulation. Time, weather, the five survival stats, gathering, hunting,
// crafting, building, sleeping, daily goals, feats and the codex. No DOM and no canvas:
// the engine talks to the UI through an event queue (log lines, toasts, sounds, panel opens).
import {
  ANIMALS, BIOMES, BUILDINGS, FEATS, GOAL_POOL, ITEMS, MIN_SECONDS, NODES, RECIPES,
  SEASONS, STATION_NAMES, T, WEATHERS, WIN_DAY, seasonOf,
} from './config.js';
import { generateWorld, inBounds, key } from './world.js';
import { Rng } from './random.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Game {
  constructor(seed) { this.reset(seed); }

  reset(seed) {
    this.seed = seed;
    this.world = generateWorld(seed);
    this.rng = new Rng(seed ^ 0x51ab27);
    this.day = 1;
    this.minute = 8 * 60;
    this.over = false;
    this.won = false;
    this.cause = '';
    this.weatherId = this.rollWeather();
    this.yesterdayWeather = null;
    const s = this.world.spawn;
    this.player = {
      x: s.x + 0.5, y: s.y + 0.5, dir: 'down', hp: 100, satiety: 84, thirst: 80,
      warmth: 80, stamina: 100, swing: 0, swingTool: '', atkCd: 0, fishT: 0, hurtT: 0,
    };
    this.inv = new Map();
    this.equip = { tool: null, weapon: null, clothes: [] };
    this.structures = [];
    this.structureSeq = 1;
    this.counters = {
      harvests: 0, gathered: 0, berryPicked: 0, crafted: 0, built: 0, kills: 0,
      fishCaught: 0, cooked: 0, steps: 0, herbsGathered: 0, bearKills: 0, trapCatches: 0,
    };
    this.dayStart = { ...this.counters };
    this.biomesToday = new Set();
    this.goals = [];
    this.goalsRewarded = false;
    this.pickGoals();
    this.codex = new Set();
    this.feats = new Set();
    this.flags = {};
    this.events = [];
    this.tempC = this.ambientTemp();
    this.discover('biomes', String(this.world.tileAt(s.x, s.y)));
    this.log('You wake beside the wreckage. Rescue comes at dawn on Day 16.');
    this.log('Gather wood and berries near camp. Press H for help.');
  }

  // ------------------------------------------------------------ events & helpers
  log(text) { this.events.push({ kind: 'log', text }); }
  toast(title, sub = '') { this.events.push({ kind: 'toast', title, sub }); }
  sound(name) { this.events.push({ kind: 'sound', name }); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  count(id) { return this.inv.get(id) ?? 0; }
  hasItem(id) { return this.count(id) > 0; }
  addItem(id, n = 1, quiet = false) {
    this.inv.set(id, this.count(id) + n);
    this.discover('items', id);
    if (!quiet) this.counters.gathered += n;
  }
  removeItem(id, n = 1) {
    const left = this.count(id) - n;
    if (left <= 0) {
      this.inv.delete(id);
      if (this.equip.tool === id) this.equip.tool = null;
      if (this.equip.weapon === id) this.equip.weapon = null;
      this.equip.clothes = this.equip.clothes.filter((c) => c !== id);
    } else this.inv.set(id, left);
  }
  discover(section, id) {
    const k = `${section}:${id}`;
    if (this.codex.has(k)) return;
    this.codex.add(k);
    const names = {
      biomes: (v) => BIOMES[v]?.name, animals: (v) => ANIMALS[v]?.name,
      items: (v) => ITEMS[v]?.name, nodes: (v) => NODES[v]?.name,
    };
    const name = names[section]?.(id);
    if (name) this.toast('📖 Codex: ' + name, 'New entry in your field guide');
  }

  // ------------------------------------------------------------ weather & temperature
  rollWeather() {
    const season = seasonOf(this.day);
    return this.rng.pick(season.weathers);
  }
  weather() { return WEATHERS[this.weatherId]; }
  season() { return seasonOf(this.day); }
  clockText() {
    const h = Math.floor(this.minute / 60); const m = Math.floor(this.minute % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  isNight() { return this.minute < 330 || this.minute >= 1140; }
  ambientTemp() {
    const season = this.season();
    const diurnal = Math.sin(((this.minute - 540) / 1440) * Math.PI * 2) * 5.5;
    const biome = BIOMES[this.world.tileAt(Math.floor(this.player.x), Math.floor(this.player.y))]?.temp ?? 0;
    return Math.round(season.baseTemp + diurnal + this.weather().temp + biome);
  }
  clothingWarmth() {
    return this.equip.clothes.reduce((sum, id) => sum + (ITEMS[id]?.warmth ?? 0), 0);
  }
  nearStructure(kind, range) {
    return this.structures.find((s) => s.kind === kind && dist(s, this.player) <= range) ?? null;
  }
  stationAvailable(station) {
    if (!station) return true;
    const kind = { fire: 'campfire', bench: 'workbench', furnace: 'furnace', rack: 'rack' }[station];
    return this.nearStructure(kind, 3.4) !== null;
  }
  warmthTarget() {
    const amb = this.ambientTemp();
    let target = 58 + (amb - 12) * 2.0 + this.clothingWarmth() * 1.6;
    if (this.nearStructure('campfire', 2.8)) target += 26;
    if (this.hasItem('torch')) target += 7;
    if (this.nearStructure('leanTo', 2.2)) target += 9;
    if (this.nearStructure('tent', 2.2)) target += 14;
    if (this.nearStructure('cabin', 2.6)) target += 24;
    if (this.weather().rain > 0 && !this.nearStructure('cabin', 2.6)) target -= 6 * this.weather().rain;
    return clamp(target, 0, 100);
  }

  // ------------------------------------------------------------ goals
  pickGoals() {
    const pool = [...GOAL_POOL];
    this.rng.shuffle(pool);
    this.goals = pool.slice(0, 3).map((g) => ({ ...g }));
    this.goalsRewarded = false;
  }
  goalProgress(goal) {
    if (goal.special === 'warmEnd') return this.flags.warmEndToday ? 1 : 0;
    if (goal.counter === 'biomesToday') return this.biomesToday.size;
    return (this.counters[goal.counter] ?? 0) - (this.dayStart[goal.counter] ?? 0);
  }
  goalDone(goal) { return this.goalProgress(goal) >= goal.target; }
  checkGoalReward() {
    if (this.goalsRewarded || this.goals.length === 0) return;
    if (this.goals.every((g) => this.goalDone(g))) {
      this.goalsRewarded = true;
      const cache = [['berry', 2], ['water', 1], ['nuts', 2], ['bandage', 1], ['herb', 2]];
      const [id, n] = this.rng.pick(cache);
      this.addItem(id, n, true);
      this.toast('🎁 All daily goals complete!', `A supply cache washes ashore: +${n} ${ITEMS[id].name}`);
      this.sound('feat');
    }
  }

  // ------------------------------------------------------------ feats
  checkFeats() {
    for (const feat of FEATS) {
      if (this.feats.has(feat.id)) continue;
      let ok = false;
      try { ok = feat.test(this); } catch { ok = false; }
      if (ok) {
        this.feats.add(feat.id);
        this.toast(`🏆 Feat: ${feat.name}`, feat.desc);
        this.sound('feat');
      }
    }
  }

  // ------------------------------------------------------------ movement
  blocked(x, y, forAnimal = false) {
    const tx = Math.floor(x); const ty = Math.floor(y);
    if (!inBounds(tx, ty)) return true;
    const t = this.world.tileAt(tx, ty);
    if (t === T.WATER) return true;
    if (this.world.nodes.has(key(tx, ty))) return true;
    for (const s of this.structures) {
      if (s.x === tx && s.y === ty) {
        if (forAnimal) return true;
        return s.kind !== 'farm'; // you can walk the garden rows; nothing else
      }
    }
    return false;
  }
  movePlayer(dx, dy, dt, sprint) {
    if (this.over) return;
    const p = this.player;
    const len = Math.hypot(dx, dy);
    if (len === 0) return;
    dx /= len; dy /= len;
    if (Math.abs(dx) > Math.abs(dy)) p.dir = dx > 0 ? 'right' : 'left';
    else p.dir = dy > 0 ? 'down' : 'up';
    let speed = 4.3;
    if (this.weather().wind > 1.2) speed *= 0.85;
    if (sprint && p.stamina > 5) { speed *= 1.55; p.stamina = clamp(p.stamina - 16 * dt, 0, 100); }
    const stepCost = this.hasItem('backpack') ? 0.5 : 1;
    const nx = p.x + dx * speed * dt;
    const ny = p.y + dy * speed * dt;
    const r = 0.32;
    if (!this.blocked(nx + Math.sign(dx) * r, p.y) && !this.blocked(nx + Math.sign(dx) * r, p.y - r * 0.7) && !this.blocked(nx + Math.sign(dx) * r, p.y + r * 0.7)) p.x = nx;
    if (!this.blocked(p.x, ny + Math.sign(dy) * r) && !this.blocked(p.x - r * 0.7, ny + Math.sign(dy) * r) && !this.blocked(p.x + r * 0.7, ny + Math.sign(dy) * r)) p.y = ny;
    const moved = Math.hypot(p.x - (this._px ?? p.x), p.y - (this._py ?? p.y));
    this.counters.steps += moved * stepCost;
    this._px = p.x; this._py = p.y;
    const tile = this.world.tileAt(Math.floor(p.x), Math.floor(p.y));
    this.discover('biomes', String(tile));
    if (!this.biomesToday.has(tile)) { this.biomesToday.add(tile); }
  }

  // ------------------------------------------------------------ interaction
  weaponRange() {
    const w = this.equip.weapon ? ITEMS[this.equip.weapon] : null;
    return w?.range ?? 1.9;
  }
  weaponDamage() {
    const w = this.equip.weapon ? ITEMS[this.equip.weapon] : null;
    return w?.damage ?? 4;
  }
  toolPower(toolKind) {
    const t = this.equip.tool ? ITEMS[this.equip.tool] : null;
    if (!t) return 1;
    if (toolKind === 'axe' && !t.mine) return t.power ?? 1;
    if (toolKind === 'pick' && t.mine) return t.power ?? 1;
    return 1;
  }
  target() {
    const p = this.player;
    let best = null;
    const consider = (cand) => { if (!best || cand.d < best.d) best = cand; };
    // nodes
    for (let ty = Math.floor(p.y) - 2; ty <= Math.floor(p.y) + 2; ty += 1) {
      for (let tx = Math.floor(p.x) - 2; tx <= Math.floor(p.x) + 2; tx += 1) {
        const node = this.world.nodes.get(key(tx, ty));
        if (!node || node.hp <= 0) continue;
        const d = Math.hypot(node.x + 0.5 - p.x, node.y + 0.5 - p.y);
        if (d <= 1.9) consider({ kind: 'node', ref: node, d, label: `${NODES[node.kind].icon} ${NODES[node.kind].name}` });
      }
    }
    // animals
    for (const a of this.world.animals) {
      const d = dist(a, p);
      if (d <= Math.max(1.9, this.weaponRange())) consider({ kind: 'animal', ref: a, d, label: `${ANIMALS[a.species].icon} ${ANIMALS[a.species].name}` });
    }
    // structures
    for (const s of this.structures) {
      const d = Math.hypot(s.x + 0.5 - p.x, s.y + 0.5 - p.y);
      if (d > 2.1) continue;
      const def = BUILDINGS.find((b) => b.id === s.kind);
      if (s.kind === 'campfire' || s.kind === 'workbench' || s.kind === 'furnace' || s.kind === 'rack') {
        consider({ kind: 'station', ref: s, d, label: `${def.icon} ${def.name} — craft` });
      } else if (s.kind === 'leanTo' || s.kind === 'tent' || s.kind === 'cabin') {
        consider({ kind: 'sleep', ref: s, d, label: `${def.icon} Sleep in ${def.name}` });
      } else if (s.kind === 'collector') {
        consider({ kind: 'collect', ref: s, d, label: '💧 Collect clean water' });
      }
    }
    // open water: fishing or drinking
    for (let ty = Math.floor(p.y) - 1; ty <= Math.floor(p.y) + 1; ty += 1) {
      for (let tx = Math.floor(p.x) - 1; tx <= Math.floor(p.x) + 1; tx += 1) {
        if (this.world.tileAt(tx, ty) !== T.WATER) continue;
        const d = Math.hypot(tx + 0.5 - p.x, ty + 0.5 - p.y);
        if (d <= 1.9) {
          if (this.hasItem('fishingRod')) consider({ kind: 'fish', ref: { x: tx, y: ty }, d, label: '🎣 Cast a line' });
          else if (this.hasItem('waterskin')) consider({ kind: 'fill', ref: { x: tx, y: ty }, d, label: '🍶 Fill waterskin (+2 water)' });
          else consider({ kind: 'drink', ref: { x: tx, y: ty }, d, label: '🌊 Drink from the lake (risky)' });
        }
      }
    }
    return best;
  }

  interact() {
    if (this.over || this.player.atkCd > 0) return;
    const t = this.target();
    if (!t) return;
    const p = this.player;
    if (t.kind === 'node') this.harvest(t.ref);
    else if (t.kind === 'animal') this.attack(t.ref);
    else if (t.kind === 'station') this.events.push({ kind: 'openPanel', panel: 'craft' });
    else if (t.kind === 'sleep') this.sleep();
    else if (t.kind === 'collect') { this.addItem('water', 2, true); this.counters.gathered += 2; this.log('Collected 2 clean water from the rain collector.'); this.sound('drink'); }
    else if (t.kind === 'fill') { this.addItem('water', 2, true); this.counters.gathered += 2; this.log('Filled the waterskin at the shore: +2 water.'); this.sound('drink'); }
    else if (t.kind === 'drink') {
      p.thirst = clamp(p.thirst + 34, 0, 100);
      if (this.rng.chance(0.14)) { p.hp = clamp(p.hp - 9, 0, 100); this.log('The lake water fights back. You feel ill. (-9 health)'); }
      else this.log('You drink deep from the cold lake.');
      this.sound('drink');
    } else if (t.kind === 'fish') {
      if (p.fishT <= 0) { p.fishT = 1.6; this.log('You cast the line and wait…'); this.sound('cast'); }
    }
    this.checkGoalReward();
  }

  harvest(node) {
    const p = this.player;
    const def = NODES[node.kind];
    const power = def.tool === 'hand' ? 1 : this.toolPower(def.tool);
    node.hp -= power;
    p.swing = 0.28; p.swingTool = def.tool;
    p.stamina = clamp(p.stamina - 3, 0, 100);
    p.atkCd = 0.24;
    this.sound(def.tool === 'axe' ? 'chop' : def.tool === 'pick' ? 'mine' : 'gather');
    this.discover('nodes', node.kind);
    if (def.sting && this.rng.chance(0.5)) { p.hp = clamp(p.hp - 4, 0, 100); this.log('Bees! Stung for 4 health.'); }
    if (node.hp > 0) return;
    // harvested: pay out
    this.counters.harvests += 1;
    const got = [];
    for (const [item, n] of Object.entries(def.yields)) {
      this.addItem(item, n);
      got.push(`${ITEMS[item].icon}×${n}`);
      if (item === 'berry') this.counters.berryPicked += n;
      if (item === 'herb' || item === 'mushroom') this.counters.herbsGathered += n;
    }
    this.log(`${def.name}: +${got.join(' ')}`);
    this.sound('pickup');
    const regrowable = ['bush', 'herbPatch', 'shrooms', 'reeds', 'hive', 'nutTree'].includes(node.kind);
    if (regrowable) { node.hp = 0; node.regrowDay = this.day + 2; }
    else this.world.nodes.delete(key(node.x, node.y));
    this.checkFeats();
  }

  attack(animal) {
    const p = this.player;
    if (!animal || p.atkCd > 0) return;
    const d = dist(animal, p);
    if (d > this.weaponRange() + 0.4) return;
    p.atkCd = 0.42; p.swing = 0.28; p.swingTool = 'weapon';
    p.stamina = clamp(p.stamina - 4, 0, 100);
    const dmg = this.weaponDamage() + this.rng.int(0, 4);
    animal.hp -= dmg;
    animal.hitFlash = 0.18;
    animal.state = 'aggro';
    this.sound('hit');
    this.discover('animals', animal.species);
    if (animal.hp > 0) return;
    // kill: loot and remove
    this.world.animals = this.world.animals.filter((a) => a !== animal);
    this.counters.kills += 1;
    if (animal.species === 'bear') this.counters.bearKills += 1;
    const got = [];
    for (const [item, n] of Object.entries(ANIMALS[animal.species].loot)) { this.addItem(item, n); got.push(`${ITEMS[item].icon}×${n}`); }
    this.log(`Down goes the ${ANIMALS[animal.species].name}: +${got.join(' ')}`);
    this.sound('kill');
    this.checkFeats();
  }

  attackNearest() {
    let best = null;
    for (const a of this.world.animals) {
      const d = dist(a, this.player);
      if (d <= this.weaponRange() + 0.4 && (!best || d < best.d)) best = { a, d };
    }
    if (best) this.attack(best.a);
  }

  // ------------------------------------------------------------ crafting & building
  craft(recipeId) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    if (!this.stationAvailable(recipe.station)) {
      this.log(`Needs a ${STATION_NAMES[recipe.station]} nearby.`);
      return false;
    }
    for (const [item, n] of Object.entries(recipe.needs)) {
      if (this.count(item) < n) { this.log(`Not enough ${ITEMS[item].name}.`); return false; }
    }
    for (const [item, n] of Object.entries(recipe.needs)) this.removeItem(item, n);
    this.addItem(recipe.gives, recipe.n, true);
    this.counters.crafted += 1;
    if (recipe.station === 'fire' || recipe.station === 'rack') this.counters.cooked += 1;
    this.log(`Crafted ${ITEMS[recipe.gives].icon} ${ITEMS[recipe.gives].name}.`);
    this.sound('craft');
    this.checkFeats();
    this.checkGoalReward();
    return true;
  }

  canBuildAt(kind, tx, ty) {
    if (!inBounds(tx, ty)) return false;
    const t = this.world.tileAt(tx, ty);
    if (t === T.WATER) return false;
    if (this.world.nodes.has(key(tx, ty))) return false;
    if (this.structures.some((s) => s.x === tx && s.y === ty)) return false;
    if (Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y) > 6.5) return false;
    return true;
  }
  build(kind, tx, ty) {
    const def = BUILDINGS.find((b) => b.id === kind);
    if (!def || !this.canBuildAt(kind, tx, ty)) return false;
    if (def.station && !this.stationAvailable(def.station)) { this.log(`The cabin needs a ${STATION_NAMES[def.station]} nearby to build.`); return false; }
    for (const [item, n] of Object.entries(def.needs)) {
      if (this.count(item) < n) { this.log(`Not enough ${ITEMS[item].name}.`); return false; }
    }
    for (const [item, n] of Object.entries(def.needs)) this.removeItem(item, n);
    this.structures.push({ id: this.structureSeq, kind, x: tx, y: ty });
    this.structureSeq += 1;
    this.counters.built += 1;
    this.log(`Built ${def.icon} ${def.name}.`);
    this.sound('build');
    this.checkFeats();
    this.checkGoalReward();
    return true;
  }

  // ------------------------------------------------------------ using items
  useItem(id) {
    const def = ITEMS[id];
    if (!def || this.count(id) <= 0) return;
    const p = this.player;
    if (def.kind === 'food' || def.kind === 'drink' || def.kind === 'med') {
      this.removeItem(id, 1);
      if (def.satiety) p.satiety = clamp(p.satiety + def.satiety, 0, 100);
      if (def.thirst) p.thirst = clamp(p.thirst + def.thirst, 0, 100);
      if (def.heal) p.hp = clamp(p.hp + def.heal, 0, 100);
      if (def.warmthBurst) p.warmth = clamp(p.warmth + def.warmthBurst, 0, 100);
      if (def.staminaBurst) p.stamina = clamp(p.stamina + def.staminaBurst, 0, 100);
      if (def.risk && this.rng.chance(def.risk)) {
        p.hp = clamp(p.hp - 8, 0, 100);
        this.log(`The raw ${def.name.toLowerCase()} was a mistake. (-8 health)`);
      } else this.log(`Used ${def.icon} ${def.name}.`);
      if (id === 'stew') this.flags.ateStew = true;
      this.sound(def.kind === 'drink' ? 'drink' : 'eat');
      this.checkFeats();
      return;
    }
    if (def.kind === 'tool') { this.equip.tool = this.equip.tool === id ? null : id; this.sound('equip'); return; }
    if (def.kind === 'weapon') { this.equip.weapon = this.equip.weapon === id ? null : id; this.sound('equip'); return; }
    if (def.kind === 'clothes') {
      const i = this.equip.clothes.indexOf(id);
      if (i >= 0) this.equip.clothes.splice(i, 1); else this.equip.clothes.push(id);
      this.sound('equip');
      this.checkFeats();
    }
  }

  // ------------------------------------------------------------ sleeping & days
  sleep() {
    const shelter = this.nearStructure('cabin', 2.4) ?? this.nearStructure('tent', 2.4) ?? this.nearStructure('leanTo', 2.4);
    if (!shelter) return;
    const quality = shelter.kind === 'cabin' ? 3 : shelter.kind === 'tent' ? 2 : 1;
    const p = this.player;
    if (p.satiety > 25 && p.thirst > 20) p.hp = clamp(p.hp + quality * 7, 0, 100);
    p.stamina = 100;
    p.warmth = clamp(p.warmth + quality * 9, 0, 100);
    this.log(`You sleep in the ${BUILDINGS.find((b) => b.id === shelter.kind).name}. Dawn comes.`);
    this.sound('sleep');
    this.newDay(true);
    this.minute = 360;
  }

  newDay(slept = false) {
    if (this.player.warmth >= 60) this.flags.warmEndToday = true;
    if (this.weatherId === 'storm' || this.weatherId === 'blizzard') this.flags.stormSurvived = true;
    this.yesterdayWeather = this.weatherId;
    this.day += 1;
    if (this.day >= WIN_DAY) {
      this.won = true; this.over = true; this.cause = 'rescued';
      this.checkFeats();
      return;
    }
    this.weatherId = this.rollWeather();
    const seasonBefore = SEASONS.findIndex((s) => s.days[0] <= this.day - 1 && this.day - 1 <= s.days[1]);
    const seasonAfter = SEASONS.findIndex((s) => s.days[0] <= this.day && this.day <= s.days[1]);
    // regrow nodes
    for (const node of this.world.nodes.values()) {
      if (node.hp <= 0 && node.regrowDay > 0 && this.day >= node.regrowDay) node.hp = node.maxHp;
    }
    // overnight yields: farms, traps, collectors (doubled near a storage crate)
    const hasStorage = this.structures.some((s) => s.kind === 'storage');
    const mult = hasStorage ? 2 : 1;
    for (const s of this.structures) {
      if (s.kind === 'farm') {
        const crop = this.rng.pick(['berry', 'herb', 'mushroom']);
        this.addItem(crop, mult, true);
        this.log(`🌾 The garden plot yields ${ITEMS[crop].icon}×${mult}.`);
      } else if (s.kind === 'trap' && this.rng.chance(0.55)) {
        this.addItem('rawMeat', mult, true); this.addItem('hide', 1, true);
        this.counters.trapCatches += 1;
        this.log('🪤 The snare caught something overnight: meat and hide.');
      } else if (s.kind === 'collector') {
        const n = (this.yesterdayWeather && WEATHERS[this.yesterdayWeather].rain > 0 ? 3 : 1) * mult;
        this.addItem('water', n, true);
        this.log(`💧 The rain collector holds ${n} clean water.`);
      }
    }
    // wildlife tops back up a little
    const counts = {};
    for (const a of this.world.animals) counts[a.species] = (counts[a.species] ?? 0) + 1;
    const caps = { rabbit: 16, fox: 7, goose: 8, deer: 12, boar: 8, wolf: 8, bear: 2 };
    for (const [species, cap] of Object.entries(caps)) {
      if ((counts[species] ?? 0) < cap && this.rng.chance(0.6)) {
        for (let tries = 0; tries < 12; tries += 1) {
          const x = this.rng.int(3, 68); const y = this.rng.int(3, 68);
          const t = this.world.tileAt(x, y);
          if (ANIMALS[species].biomes.includes(t) && !this.world.nodes.has(key(x, y))) { this.world.addAnimal(species, x, y); break; }
        }
      }
    }
    this.dayStart = { ...this.counters };
    this.biomesToday = new Set();
    this.flags.warmEndToday = false;
    this.pickGoals();
    const season = this.season();
    if (seasonAfter !== seasonBefore && seasonAfter >= 0) {
      this.toast(`${season.icon} ${season.name} arrives`, `Day ${this.day} of 15 · ${this.weather().icon} ${this.weather().name}`);
    } else {
      this.toast(`Day ${this.day} — ${this.weather().icon} ${this.weather().name}`, `${season.icon} ${season.name} · forecast high ${this.ambientTemp()}°C`);
    }
    this.sound('day');
    this.checkFeats();
  }

  // ------------------------------------------------------------ per-frame update
  update(dt) {
    if (this.over) return;
    const p = this.player;
    const minutes = dt / MIN_SECONDS;
    this.minute += minutes;
    if (this.minute >= 1440) { this.minute -= 1440; this.newDay(false); if (this.over) return; }
    this.tempC = this.ambientTemp();

    // stat drift, per game minute
    p.satiety = clamp(p.satiety - minutes * 0.058, 0, 100);
    p.thirst = clamp(p.thirst - minutes * (this.weatherId === 'heat' ? 0.115 : 0.082), 0, 100);
    const wTarget = this.warmthTarget();
    p.warmth += clamp(wTarget - p.warmth, -minutes * 0.55, minutes * 0.55);
    p.warmth = clamp(p.warmth, 0, 100);
    if (this._moving) p.stamina = clamp(p.stamina - minutes * 0.1, 0, 100);
    else p.stamina = clamp(p.stamina + minutes * 0.9, 0, 100);

    // health: regen when comfortable, drain when anything is empty
    const empty = (p.satiety <= 0 ? 1 : 0) + (p.thirst <= 0 ? 1 : 0) + (p.warmth <= 12 ? 1 : 0);
    if (empty > 0) {
      p.hp = clamp(p.hp - minutes * 0.55 * empty, 0, 100);
      if (p.hp < 30 && Math.random() < dt * 0.5) this.log(p.warmth <= 12 ? 'You are freezing. Find fire, shelter, furs.' : p.thirst <= 0 ? 'Your throat is sand. Drink.' : 'Hunger gnaws. Eat something.');
    } else if (p.satiety > 35 && p.thirst > 35 && p.warmth > 35) {
      p.hp = clamp(p.hp + minutes * 0.22, 0, 100);
    }
    if (p.hp < 10) this.flags.droppedLow = true;
    if (this.flags.droppedLow && p.hp >= 80) this.flags.phoenix = true;
    if (p.hp <= 0) {
      this.over = true;
      this.cause = p.warmth <= 12 ? 'cold' : p.thirst <= 0 ? 'thirst' : p.satiety <= 0 ? 'hunger' : 'wounds';
      return;
    }
    if (p.atkCd > 0) p.atkCd -= dt;
    if (p.swing > 0) p.swing -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;

    // fishing resolves
    if (p.fishT > 0) {
      p.fishT -= dt;
      if (p.fishT <= 0) {
        if (this.rng.chance(0.78)) {
          this.addItem('fish', 1);
          this.counters.fishCaught += 1;
          this.log('🐟 Caught a lake fish!');
          this.sound('pickup');
          this.discover('animals', 'fish');
          this.checkFeats();
        } else { this.log('The fish slips the hook.'); }
        this.checkGoalReward();
      }
    }

    this.updateAnimals(dt);
    this.checkGoalReward();
  }

  updateAnimals(dt) {
    const p = this.player;
    for (const a of this.world.animals) {
      const def = ANIMALS[a.species];
      if (a.hitFlash > 0) a.hitFlash -= dt;
      if (a.atkCd > 0) a.atkCd -= dt;
      const d = dist(a, p);
      let wantMove = false;
      let mx = 0; let my = 0;
      const hostile = def.temper === 'hunt' || (def.temper === 'bold' && (a.state === 'aggro' || d < 1.5));
      if (def.temper === 'flee' && d < 3.4) {
        mx = a.x - p.x; my = a.y - p.y; wantMove = true;
      } else if (hostile && d < (this.isNight() && a.species === 'wolf' ? 8.5 : 6.5)) {
        if (d > 1.25) { mx = p.x - a.x; my = p.y - a.y; wantMove = true; }
        else if (a.atkCd <= 0 && def.damage > 0) {
          a.atkCd = 1.3;
          p.hp = clamp(p.hp - def.damage, 0, 100);
          p.hurtT = 0.3;
          this.log(`${def.icon} The ${def.name.toLowerCase()} hits you for ${def.damage}!`);
          this.sound('hurt');
          if (p.hp <= 0) { this.over = true; this.cause = 'beast'; }
        }
      } else {
        a.wait -= dt;
        if (a.wait <= 0) {
          a.wait = this.rng.range(1.5, 4.5);
          const ang = this.rng.range(0, Math.PI * 2);
          a.tx = a.x + Math.cos(ang) * this.rng.range(1, 4);
          a.ty = a.y + Math.sin(ang) * this.rng.range(1, 4);
        }
        if (Math.hypot(a.tx - a.x, a.ty - a.y) > 0.3) { mx = a.tx - a.x; my = a.ty - a.y; wantMove = true; }
      }
      if (wantMove) {
        const len = Math.hypot(mx, my) || 1;
        const speed = def.speed * (def.temper === 'flee' && d < 3.4 ? 1.05 : 0.8);
        const nx = a.x + (mx / len) * speed * dt;
        const ny = a.y + (my / len) * speed * dt;
        if (!this.blocked(nx, a.y, true)) a.x = nx;
        if (!this.blocked(a.x, ny, true)) a.y = ny;
      }
    }
  }

  // ------------------------------------------------------------ stats for the end screen
  summary() {
    return {
      days: this.day,
      gathered: this.counters.gathered,
      kills: this.counters.kills,
      crafted: this.counters.crafted,
      built: this.counters.built,
      fish: this.counters.fishCaught,
      feats: this.feats.size,
      codex: this.codex.size,
      steps: Math.round(this.counters.steps),
    };
  }
}
