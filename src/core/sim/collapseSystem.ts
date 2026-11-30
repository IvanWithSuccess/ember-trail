import { CREATURE_DEFS } from '../data/entities.ts';
import { RunState } from '../types.ts';
import { pushAlert } from './alertSystem.ts';
import { getActiveBases } from './baseSystem.ts';
import { dist, isWalkable } from './pathfinding.ts';

export function recordExpansionPressure(state: RunState, amount: number): void {
  state.collapse.pressure = Math.min(100, Math.round((state.collapse.pressure + amount) * 100) / 100);
}

export function markDepletedGround(state: RunState, nx: number, ny: number): void {
  state.collapse.depletedNodesCount += 1;
  const cx = Math.max(2, Math.min(state.mapWidth - 3, Math.round(nx)));
  const cy = Math.max(2, Math.min(state.mapHeight - 3, Math.round(ny)));

  const nearProtected = (tx: number, ty: number) =>
    state.bases.some((b) => dist(b.x, b.y, tx, ty) <= 3.5) ||
    state.tribes.some((t) => dist(t.x, t.y, tx, ty) <= 3.2);

  const tryScorch = (tx: number, ty: number) => {
    if (!isWalkable(state, tx, ty) || nearProtected(tx, ty)) return;
    const idx = ty * state.mapWidth + tx;
    const tile = state.tiles[idx];
    if (
      tile === 'grass' ||
      tile === 'pine_floor' ||
      tile === 'swamp_grass' ||
      tile === 'swamp_mud' ||
      tile === 'snow' ||
      tile === 'sand'
    ) {
      state.tiles[idx] = 'scorched';
      state.collapse.terrainDirty = true;
    }
  };

  tryScorch(cx, cy);
  if (state.collapse.pressure >= 38) {
    tryScorch(cx + 1, cy);
    tryScorch(cx, cy + 1);
  }
}

function spawnZombieHorde(state: RunState): void {
  const active = getActiveBases(state).sort((a, b) => b.level - a.level);
  const target = active[0];
  if (!target) return;

  const count = 1 + Math.min(3, Math.floor(state.collapse.pressure / 30));
  const def = CREATURE_DEFS.zombie;
  let spawned = 0;

  for (let i = 0; i < count; i += 1) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + state.elapsedSec * 0.3;
    const sx = Math.round(target.x + Math.cos(angle) * 12);
    const sy = Math.round(target.y + Math.sin(angle) * 12);
    if (!isWalkable(state, sx, sy)) continue;
    spawned += 1;
    state.creatures.push({
      id: `crt_horde_${Math.round(state.elapsedSec * 100)}_${i}_${state.creatures.length}`,
      kind: 'zombie',
      x: sx,
      y: sy,
      homeX: sx,
      homeY: sy,
      hp: def.maxHp + (state.collapse.pressure >= 70 ? 18 : 0),
      maxHp: def.maxHp + (state.collapse.pressure >= 70 ? 18 : 0),
      attackCooldown: 0,
      state: 'raid_base',
      fleeTimer: 0,
      path: [],
      hurtFlash: 0,
    });
  }

  if (spawned > 0) {
    pushAlert(
      state,
      'horde',
      'crit',
      `Волна заражённых (${spawned}) идёт на «${target.name}»!`,
      target.x,
      target.y,
    );
  }
}

function triggerSchism(state: RunState): void {
  const idx = state.workers.findIndex((w) => !w.isGuide);
  if (idx < 0) return;
  const rebel = state.workers.splice(idx, 1)[0];

  // Clear courier assignment if any
  for (const r of state.couriers) {
    if (r.workerId === rebel.id) r.workerId = null;
  }

  const def = CREATURE_DEFS.marauder;
  state.creatures.push({
    id: `crt_marauder_${Math.round(state.elapsedSec * 100)}_${state.creatures.length}`,
    kind: 'marauder',
    x: rebel.x,
    y: rebel.y,
    homeX: rebel.x,
    homeY: rebel.y,
    hp: def.maxHp,
    maxHp: def.maxHp,
    attackCooldown: 0,
    state: 'raid_base',
    fleeTimer: 0,
    path: [],
    hurtFlash: 0,
  });

  state.collapse.schismsCount += 1;
  state.collapse.cohesion = 48;
  pushAlert(
    state,
    'schism',
    'crit',
    `Раскол в общине! ${rebel.name} поднял мятеж!`,
    rebel.x,
    rebel.y,
  );
}

export function tickCollapse(state: RunState, dt: number): void {
  const activeBases = getActiveBases(state);
  state.collapse.peakBases = Math.max(state.collapse.peakBases, activeBases.length);
  state.collapse.peakWorkers = Math.max(state.collapse.peakWorkers, state.workers.length);

  if (state.tutorialStep !== 'done' || state.peaceTimerSec > 0) return;

  const sumLevels = activeBases.reduce((acc, b) => acc + b.level, 0);
  const passiveGrowth = sumLevels * 0.024 + state.couriers.length * 0.032 + (state.endlessAfterVictory ? 0.09 : 0);
  recordExpansionPressure(state, passiveGrowth * dt);

  // Cohesion rises when bases are lit and stocked; falls when starving, freezing, or over-pressured
  const coldOrHungryWorkers = state.workers.filter((w) => w.warmth < 25 || w.hunger < 25).length;
  const unlitBases = activeBases.filter((b) => !b.hearthLit).length;
  let cohesionDelta = 0.22;
  if (coldOrHungryWorkers > 0) cohesionDelta -= coldOrHungryWorkers * 0.55;
  if (unlitBases > 0) cohesionDelta -= unlitBases * 0.25;
  if (state.collapse.pressure > 65) cohesionDelta -= 0.28;
  state.collapse.cohesion = Math.max(0, Math.min(100, state.collapse.cohesion + cohesionDelta * dt));

  if (state.collapse.cohesion <= 24 && state.workers.length >= 2) {
    triggerSchism(state);
  }

  if (state.collapse.pressure >= 22) {
    state.collapse.nextHordeSec -= dt;
    if (state.collapse.nextHordeSec <= 0) {
      if (state.creatures.length < 48) {
        spawnZombieHorde(state);
      }
      state.collapse.nextHordeSec = Math.max(48, 128 - state.collapse.pressure * 0.72);
    }
  }
}
