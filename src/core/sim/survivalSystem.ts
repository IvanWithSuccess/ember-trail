import { BIOME_DEFS } from '../data/biomes.ts';
import { RunState } from '../types.ts';
import { getNearestActiveBase, getWarmthRegenAt } from './baseSystem.ts';
import { dist, getBiomeAt } from './pathfinding.ts';

export function isNightTime(state: RunState): boolean {
  const frac = state.dayTimeSec / state.dayDurationSec;
  return frac >= 0.58;
}

export function tickSurvival(state: RunState, dt: number): void {
  const night = isNightTime(state);
  const wKind = state.weather.current;
  const rainOrBlizzard = wKind === 'rain' || wKind === 'blizzard';

  const hero = state.hero;
  const biome = getBiomeAt(state, hero.x, hero.y);
  let biomeCold = BIOME_DEFS[biome].coldMultiplier;
  if (biome === 'swamp' && hero.gear.swamp_boots) biomeCold = 1.0;

  const heroWarmthRegen = getWarmthRegenAt(state, hero.x, hero.y);
  let heroColdDrain = (night ? 1.7 : 0.58) * biomeCold;
  if (rainOrBlizzard) heroColdDrain += wKind === 'blizzard' ? 1.65 : 1.25;
  if (hero.gear.cloak) heroColdDrain *= 0.6;
  if (hero.gear.torch) heroColdDrain *= 0.72;

  if (heroWarmthRegen > 0) {
    hero.warmth = Math.min(hero.maxWarmth, hero.warmth + heroWarmthRegen * dt);
  } else {
    hero.warmth = Math.max(0, hero.warmth - heroColdDrain * dt);
  }

  const sandDrain = wKind === 'sandstorm' || biome === 'desert' ? 0.66 : 0.48;
  hero.hunger = Math.max(0, hero.hunger - sandDrain * dt);

  if (hero.warmth <= 0) hero.hp = Math.max(0, hero.hp - 3.6 * dt);
  if (hero.hunger <= 0) hero.hp = Math.max(0, hero.hp - 1.8 * dt);

  const nearBase = getNearestActiveBase(state, hero.x, hero.y);
  if (
    nearBase &&
    nearBase.hearthLit &&
    dist(hero.x, hero.y, nearBase.x, nearBase.y) <= 4.5 &&
    hero.warmth > 45 &&
    hero.hunger > 35 &&
    hero.hp < hero.maxHp
  ) {
    const campBonus = nearBase.kind === 'camp' ? 1.5 : 1.0;
    const healRate = (1.1 + nearBase.level * 0.65) * campBonus;
    hero.hp = Math.min(hero.maxHp, hero.hp + healRate * dt);
  }

  if (hero.hurtFlash > 0) hero.hurtFlash = Math.max(0, hero.hurtFlash - dt);

  // Workers survival
  for (let i = state.workers.length - 1; i >= 0; i -= 1) {
    const w = state.workers[i];
    const base = state.bases.find((b) => b.id === w.baseId && b.level >= 1);
    const wBiome = getBiomeAt(state, w.x, w.y);
    const guideImmune = w.isGuide && w.homeBiome === wBiome;
    const wWarmthRegen = getWarmthRegenAt(state, w.x, w.y);
    let wColdDrain = (night ? 1.35 : 0.42) * (guideImmune ? 0.5 : BIOME_DEFS[wBiome].coldMultiplier * 0.75);
    if (rainOrBlizzard && !(base && base.level >= 3) && !guideImmune) {
      wColdDrain += wKind === 'blizzard' ? 1.15 : 0.85;
    }

    if (wWarmthRegen > 0) {
      w.warmth = Math.min(100, w.warmth + wWarmthRegen * dt);
    } else {
      w.warmth = Math.max(0, w.warmth - wColdDrain * dt);
    }

    w.hunger = Math.max(0, w.hunger - (guideImmune ? 0.25 : 0.36) * dt);

    if (w.hunger < 38 && base && base.storage.food >= 1) {
      base.storage.food -= 1;
      w.hunger = Math.min(100, w.hunger + 44);
    }

    if (w.warmth <= 0) w.hp -= 2.3 * dt;
    if (w.hunger <= 0) w.hp -= 1.3 * dt;

    if (base && base.hearthLit && dist(w.x, w.y, base.x, base.y) <= 5 && w.warmth > 40 && w.hunger > 30 && w.hp < w.maxHp) {
      w.hp = Math.min(w.maxHp, w.hp + (1.0 + base.level * 0.5) * dt);
    }

    if (w.hp <= 0) {
      for (const route of state.couriers) {
        if (route.workerId === w.id) route.workerId = null;
      }
      state.workers.splice(i, 1);
      state.collapse.cohesion = Math.max(0, state.collapse.cohesion - 12);
      state.pendingEvents.push({
        type: 'toast',
        message: `${w.name} погиб! Сплочённость упала.`,
        x: w.x,
        y: w.y,
      });
    }
  }
}
