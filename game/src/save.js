// Save / load: the whole run serialized to localStorage. The world is regenerated from its
// seed and then the recorded changes (harvested nodes, animal positions, structures) are
// laid back over it, so a save stays small.
import { Game } from './engine.js';
import { GOAL_POOL, NODES } from './config.js';
import { key } from './world.js';

const SAVE_KEY = 'last-ember.save.v1';

export function saveGame(game) {
  try {
    const data = {
      seed: game.seed,
      day: game.day,
      minute: game.minute,
      weatherId: game.weatherId,
      player: { ...game.player, swing: 0, fishT: 0, atkCd: 0, hurtT: 0 },
      inv: [...game.inv.entries()],
      equip: game.equip,
      structures: game.structures,
      structureSeq: game.structureSeq,
      counters: game.counters,
      dayStart: game.dayStart,
      biomesToday: [...game.biomesToday],
      goalIds: game.goals.map((g) => g.id),
      goalsRewarded: game.goalsRewarded,
      codex: [...game.codex],
      feats: [...game.feats],
      flags: game.flags,
      nodes: [...game.world.nodes.values()].map((n) => [n.x, n.y, n.kind, n.hp, n.regrowDay]),
      animals: game.world.animals.map((a) => ({ species: a.species, x: a.x, y: a.y, hp: a.hp })),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch { return false; }
}

export function loadGame() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const game = new Game(data.seed);
    game.day = data.day;
    game.minute = data.minute;
    game.weatherId = data.weatherId;
    Object.assign(game.player, data.player);
    game.inv = new Map(data.inv);
    game.equip = data.equip;
    game.structures = data.structures;
    game.structureSeq = data.structureSeq;
    game.counters = data.counters;
    game.dayStart = data.dayStart;
    game.biomesToday = new Set(data.biomesToday);
    game.goalsRewarded = data.goalsRewarded;
    game.codex = new Set(data.codex);
    game.feats = new Set(data.feats);
    game.flags = data.flags;
    // goals: re-pick deterministically is not possible (rng has moved on), so rebuild from ids
    game.goals = data.goalIds.map((id) => GOAL_POOL.find((g) => g.id === id)).filter(Boolean);
    game.world.nodes.clear();
    for (const [x, y, kind, hp, regrowDay] of data.nodes) {
      game.world.nodes.set(key(x, y), { id: 0, kind, x, y, hp, maxHp: NODES[kind]?.hp ?? hp, regrowDay, variant: 0 });
    }
    game.world.animals = data.animals.map((a, i) => ({
      id: 1000 + i, species: a.species, x: a.x, y: a.y, hp: a.hp, maxHp: a.hp,
      state: 'idle', tx: a.x, ty: a.y, wait: 1, atkCd: 0, hitFlash: 0,
    }));
    game.events = [];
    return game;
  } catch { return null; }
}

export function clearSave() {
  try { window.localStorage.removeItem(SAVE_KEY); } catch { /* storage off */ }
}

export function peekSaveDay() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw).day ?? null;
  } catch { return null; }
}
