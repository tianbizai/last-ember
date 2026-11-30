// Wildlife: the eight animal kinds, their temperaments, and the steering that brings them
// to life — wander, graze, flee, charge, stalk. Animals are simple state machines updated by
// game.js; this file owns their definitions and per-frame movement decisions.

import { TILE, TERRAIN } from './config.js';
import { angleLerp, clamp, dist2 } from './rng.js';
import { tileAtPixel } from './worldgen.js';

// temperament: prey (flees), skittish (flees far), charger (rushes when close),
// hunter (stalks the player, bolder at night), neutral (ignores, fights back if struck),
// aquatic (lives in water, caught with a fishing spear from the shore)
export const ANIMAL_TYPES = {
  rabbit: { name: 'Rabbit', hp: 8, speed: 118, temperament: 'prey', damage: 0, yields: { rawMeat: 1 }, color: '#b8a88f', size: 7 },
  deer: { name: 'Deer', hp: 26, speed: 128, temperament: 'skittish', damage: 0, yields: { rawMeat: 3, hide: 1 }, color: '#a07a4e', size: 12 },
  boar: { name: 'Boar', hp: 38, speed: 112, temperament: 'charger', damage: 9, yields: { rawMeat: 2, hide: 1 }, color: '#6e5646', size: 11 },
  wolf: { name: 'Wolf', hp: 34, speed: 138, temperament: 'hunter', damage: 11, yields: { rawMeat: 1, hide: 1 }, color: '#5d6068', size: 11 },
  fox: { name: 'Fox', hp: 14, speed: 142, temperament: 'prey', damage: 3, yields: { rawMeat: 1, feather: 0 }, color: '#c07a3a', size: 8 },
  bear: { name: 'Bear', hp: 90, speed: 104, temperament: 'charger', damage: 18, yields: { rawMeat: 4, hide: 2 }, color: '#4f4136', size: 16 },
  crow: { name: 'Crow', hp: 6, speed: 150, temperament: 'skittish', damage: 0, yields: { feather: 2 }, color: '#26262c', size: 6, flies: true },
  fish: { name: 'Trout', hp: 4, speed: 46, temperament: 'aquatic', damage: 0, yields: { rawFish: 1 }, color: '#7fa8b8', size: 6 },
};

let nextAnimalId = 1;
export function makeAnimal(rng, kind, x, y) {
  const def = ANIMAL_TYPES[kind];
  return {
    id: nextAnimalId++,
    kind,
    x,
    y,
    hp: def.hp,
    maxHp: def.hp,
    angle: rng.range(0, Math.PI * 2),
    state: 'wander',
    stateTime: rng.range(1, 3),
    homeX: x,
    homeY: y,
    hitFlash: 0,
    attackCooldown: 0,
    dead: false,
  };
}

/** Spawn table by terrain and time: what a tile would hold if the valley restocked it. */
export function spawnKindFor(rng, terrain, isNight) {
  const r = rng.next();
  switch (terrain) {
    case TERRAIN.WATER: return r < 0.8 ? 'fish' : null;
    case TERRAIN.GRASS: return r < 0.3 ? 'rabbit' : r < 0.42 ? 'deer' : r < 0.5 ? 'crow' : null;
    case TERRAIN.MEADOW: return r < 0.3 ? 'deer' : r < 0.5 ? 'rabbit' : r < 0.58 ? 'crow' : null;
    case TERRAIN.FOREST: return r < 0.22 ? 'boar' : r < 0.36 ? 'fox' : r < 0.44 ? 'deer' : r < 0.5 ? 'bear' : null;
    case TERRAIN.PINE: return r < 0.24 ? 'fox' : r < 0.36 ? 'deer' : (isNight && r < 0.52 ? 'wolf' : null);
    case TERRAIN.ROCK: return r < 0.16 ? 'bear' : r < 0.3 ? 'crow' : null;
    case TERRAIN.SNOW: return isNight && r < 0.3 ? 'wolf' : r < 0.38 ? 'fox' : null;
    case TERRAIN.SWAMP: return r < 0.25 ? 'boar' : r < 0.4 ? 'crow' : null;
    default: return null;
  }
}

const SENSE = 150; // how far an animal notices the player
const ATTACK_RANGE = 26;

/**
 * Advances one animal. Returns an event string when something notable happens:
 * 'bite' (it damaged the player), 'fled' (it left its home range), or null.
 * `world` is the generated world; `player` has x/y; `isNight` emboldens hunters.
 */
export function updateAnimal(animal, world, player, dt, isNight, rng) {
  const def = ANIMAL_TYPES[animal.kind];
  if (animal.dead) return null;
  animal.stateTime -= dt;
  animal.hitFlash = Math.max(0, animal.hitFlash - dt * 5);
  animal.attackCooldown = Math.max(0, animal.attackCooldown - dt);
  const d2 = dist2(animal.x, animal.y, player.x, player.y);
  const near = d2 < SENSE * SENSE;
  const home2 = dist2(animal.x, animal.y, animal.homeX, animal.homeY);
  let speed = 0;
  let want = animal.angle;
  let event = null;

  const fleeFrom = (fx, fy) => {
    want = Math.atan2(animal.y - fy, animal.x - fx);
    speed = def.speed;
    animal.state = 'flee';
  };
  const chaseTo = (tx, ty, spd) => {
    want = Math.atan2(ty - animal.y, tx - animal.x);
    speed = spd;
  };

  switch (def.temperament) {
    case 'aquatic': {
      if (animal.stateTime <= 0) {
        animal.stateTime = rng.range(1.5, 4);
        want = rng.range(0, Math.PI * 2);
      }
      speed = def.speed * 0.5;
      break;
    }
    case 'prey':
    case 'skittish': {
      const senseR = def.temperament === 'skittish' ? SENSE * 1.25 : SENSE * 0.8;
      if (d2 < senseR * senseR) fleeFrom(player.x, player.y);
      else if (animal.stateTime <= 0) {
        animal.stateTime = rng.range(1.5, 4.5);
        animal.state = rng.chance(0.6) ? 'wander' : 'graze';
        want = rng.range(0, Math.PI * 2);
      }
      if (animal.state === 'wander') speed = def.speed * 0.3;
      break;
    }
    case 'charger': {
      if (animal.state === 'attack' || (near && d2 < 110 * 110)) {
        animal.state = 'attack';
        chaseTo(player.x, player.y, def.speed);
        if (d2 < ATTACK_RANGE * ATTACK_RANGE && animal.attackCooldown <= 0) {
          animal.attackCooldown = 1.1;
          event = 'bite';
        }
        if (d2 > 260 * 260) animal.state = 'wander';
      } else if (animal.stateTime <= 0) {
        animal.stateTime = rng.range(2, 5);
        want = rng.range(0, Math.PI * 2);
        animal.state = 'wander';
      }
      if (animal.state === 'wander') speed = def.speed * 0.32;
      break;
    }
    case 'hunter': {
      const bold = isNight || animal.hp < animal.maxHp;
      const huntRange = bold ? 300 : 170;
      if (d2 < huntRange * huntRange) {
        animal.state = 'attack';
        chaseTo(player.x, player.y, def.speed);
        if (d2 < ATTACK_RANGE * ATTACK_RANGE && animal.attackCooldown <= 0) {
          animal.attackCooldown = 0.9;
          event = 'bite';
        }
      } else if (animal.stateTime <= 0) {
        animal.stateTime = rng.range(2, 5);
        animal.state = 'wander';
        // drift toward home, then prowl around it
        want = home2 > 200 * 200 ? Math.atan2(animal.homeY - animal.y, animal.homeX - animal.x) : rng.range(0, Math.PI * 2);
      }
      if (animal.state === 'wander') speed = def.speed * 0.4;
      break;
    }
    default: {
      if (animal.stateTime <= 0) {
        animal.stateTime = rng.range(2, 4);
        want = rng.range(0, Math.PI * 2);
      }
      speed = def.speed * 0.3;
    }
  }

  animal.angle = angleLerp(animal.angle, want, clamp(dt * 6, 0, 1));
  if (speed > 0) {
    const nx = animal.x + Math.cos(animal.angle) * speed * dt;
    const ny = animal.y + Math.sin(animal.angle) * speed * dt;
    const terrain = tileAtPixel(world, nx, ny);
    const waterOk = def.temperament === 'aquatic';
    const blocked = waterOk ? terrain !== TERRAIN.WATER : terrain === TERRAIN.WATER;
    if (!blocked) {
      animal.x = nx;
      animal.y = ny;
    } else {
      animal.angle += Math.PI * 0.6; // turn away from the shore / the bank
    }
    animal.x = clamp(animal.x, 8, 72 * TILE - 8);
    animal.y = clamp(animal.y, 8, 72 * TILE - 8);
  }
  return event;
}
