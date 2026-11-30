import { ALL_RESOURCE_KINDS, BASE_DEFS } from '../data/bases.ts';
import { BaseState, ResourceKind, RunState } from '../types.ts';
import { pushAlert } from './alertSystem.ts';
import { dist, revealFog } from './pathfinding.ts';

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  warmthRegen: number;
}

export function getActiveBases(state: RunState): BaseState[] {
  return state.bases.filter((b) => b.level >= 1);
}

export function getNearestActiveBase(state: RunState, x: number, y: number): BaseState | null {
  let best: BaseState | null = null;
  let bestD = Infinity;
  for (const b of state.bases) {
    if (b.level < 1) continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function getNearestBaseAny(state: RunState, x: number, y: number): BaseState | null {
  let best: BaseState | null = null;
  let bestD = Infinity;
  for (const b of state.bases) {
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function getLightSources(state: RunState): LightSource[] {
  const sources: LightSource[] = [];
  const obscured = state.weather.current === 'fog' || state.weather.current === 'sandstorm';
  const fogScale = obscured ? 0.68 : 1;

  for (const b of state.bases) {
    if (b.level >= 1 && b.hearthLit && b.lightRadius > 0) {
      sources.push({
        x: b.x,
        y: b.y,
        radius: b.lightRadius * fogScale,
        warmthRegen: 14 + b.level * 2,
      });
    }
  }

  if (state.hero.gear.torch) {
    sources.push({
      x: state.hero.x,
      y: state.hero.y,
      radius: 3.6 * fogScale,
      warmthRegen: 3.5,
    });
  }

  return sources;
}

export function getWarmthRegenAt(state: RunState, x: number, y: number): number {
  let best = 0;
  for (const src of getLightSources(state)) {
    if (dist(x, y, src.x, src.y) <= src.radius) {
      best = Math.max(best, src.warmthRegen);
    }
  }
  return best;
}

export function tickBases(state: RunState, dt: number): void {
  const isStorm = state.weather.current === 'rain' || state.weather.current === 'blizzard';

  for (const b of state.bases) {
    if (b.level < 1) continue;

    if (b.hearthLit) {
      const def = BASE_DEFS[b.kind];
      let drain = 0.72 * def.fuelBurnMultiplier * (b.level >= 3 ? 0.75 : 1);
      if (isStorm && !b.hasCanopy && b.level < 3) {
        drain *= 2.3;
      }
      b.hearthFuel = Math.max(0, b.hearthFuel - drain * dt);
      if (b.hearthFuel <= 0) {
        b.hearthLit = false;
        b.lightRadius = 0;
        state.pendingEvents.push({
          type: 'fire_out',
          message: `Погас очаг на базе «${b.name}»!`,
          x: b.x,
          y: b.y,
        });
      } else {
        const baseR = 5.4 + (b.level - 1) * 1.2;
        const ratio = Math.max(0.45, b.hearthFuel / b.maxHearthFuel);
        b.lightRadius = baseR * (0.65 + 0.35 * ratio);
      }
    } else {
      b.lightRadius = 0;
    }

    if (b.hp <= 0) {
      b.level = 0;
      b.hearthLit = false;
      b.hearthFuel = 0;
      b.orders = [];
      state.collapse.cohesion = Math.max(0, state.collapse.cohesion - 20);
      for (const r of state.couriers) {
        if (r.fromBaseId === b.id || (r.targetType === 'base' && r.toTargetId === b.id)) {
          const w = state.workers.find((x) => x.id === r.workerId);
          if (w) w.courierRouteId = null;
        }
      }
      state.couriers = state.couriers.filter(
        (r) => r.fromBaseId !== b.id && !(r.targetType === 'base' && r.toTargetId === b.id),
      );
      pushAlert(state, 'base_attack', 'crit', `База «${b.name}» разрушена врагами!`, b.x, b.y);
    }
  }

  for (const src of getLightSources(state)) {
    revealFog(state, src.x, src.y, src.radius + 1.5);
  }
}

export function addToResourceMap(
  target: Record<ResourceKind, number>,
  items: Partial<Record<ResourceKind, number>>,
): void {
  for (const k of ALL_RESOURCE_KINDS) {
    if (items[k]) target[k] += items[k]!;
  }
}
