// Weather and the temperature model. Weather is rolled per day-part from the season's bias;
// the temperature the survivor's body answers to is built from the season base, the sun's
// curve, the weather, the biome underfoot and the wind — then softened by fires, shelter and
// clothing in game.js.

import { seasonOf, sunAltitude, TERRAIN } from './config.js';
import { clamp } from './rng.js';

export const WEATHERS = {
  clear: { name: 'Clear', tempDelta: 2, wind: 0.2, wet: 0, vis: 1, codex: 'A clear sky. The valley shows its whole hand.' },
  cloudy: { name: 'Cloudy', tempDelta: 0, wind: 0.35, wet: 0, vis: 0.95 },
  rain: { name: 'Rain', tempDelta: -2, wind: 0.45, wet: 1, vis: 0.85 },
  storm: { name: 'Storm', tempDelta: -4, wind: 1, wet: 1, vis: 0.7, lightning: true },
  fog: { name: 'Fog', tempDelta: -1, wind: 0.1, wet: 0.2, vis: 0.45 },
  snow: { name: 'Snowfall', tempDelta: -5, wind: 0.5, wet: 0.3, vis: 0.8, snowing: true },
  blizzard: { name: 'Blizzard', tempDelta: -11, wind: 1, wet: 0.3, vis: 0.4, snowing: true },
  heatwave: { name: 'Heatwave', tempDelta: 9, wind: 0.15, wet: 0, vis: 1 },
  windy: { name: 'High Wind', tempDelta: -2, wind: 0.9, wet: 0, vis: 0.95 },
};

/** Picks the weather for a day, morning and evening halves, from season and rng. */
export function rollWeather(rng, day) {
  const season = seasonOf(day);
  const cold = season.tempBase < 2;
  const roll = (part) => {
    const r = rng.next();
    if (cold) {
      if (r < 0.2) return 'blizzard';
      if (r < 0.48) return 'snow';
      if (r < 0.62) return 'cloudy';
      if (r < 0.72) return 'fog';
      if (r < 0.84) return 'windy';
      return 'clear';
    }
    if (r < season.rainBias * 0.4) return 'storm';
    if (r < season.rainBias) return 'rain';
    if (r < season.rainBias + 0.14) return 'fog';
    if (r < season.rainBias + 0.3) return 'cloudy';
    if (r < season.rainBias + 0.38) return 'windy';
    if (season.tempBase > 15 && r > 0.93) return 'heatwave';
    return 'clear';
  };
  return { morning: roll(0), evening: roll(1) };
}

export function weatherAt(dayWeather, hour) {
  return WEATHERS[hour < 13 ? dayWeather.morning : dayWeather.evening];
}

/**
 * The air temperature in °C at an hour, on a terrain, under a weather. Night drops hard,
 * midday peaks, snowfields and high rock run cold, swamps hold their warmth.
 */
export function ambientTemperature(day, hour, weather, terrain) {
  const season = seasonOf(day);
  const sun = sunAltitude(hour);
  let t = season.tempBase + sun * 7 - (1 - sun) * 4;
  t += weather.tempDelta;
  if (terrain === TERRAIN.SNOW) t -= 5;
  if (terrain === TERRAIN.ROCK) t -= 2;
  if (terrain === TERRAIN.SWAMP) t += 1.5;
  if (terrain === TERRAIN.WATER) t -= 1;
  return t;
}

/** 37°C is comfort; the body stat drifts toward the felt temperature's verdict. */
export function feltTemperature(ambient, { nearFire = 0, shelter = 0, gearLevel = 0, wet = false, wind = 0 } = {}) {
  let felt = ambient;
  felt += nearFire * 9; // standing in a fire's warmth radius
  felt += shelter * 2.5; // a roof and walls against the wind
  felt += gearLevel * 3.5; // fiber wrap, then a hide cloak
  felt -= wind * (wet ? 5 : 2.5); // wind chill, far worse soaked
  if (wet) felt -= 3;
  return clamp(felt, -30, 48);
}
