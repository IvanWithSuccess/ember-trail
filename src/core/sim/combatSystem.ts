import { BEAST_DEFS } from '../data/islandConfig.ts';
import { BeastKind, RunState } from '../types.ts';
import { dist, findPath, isTileWalkable, moveEntityAlongPath } from './pathfinding.ts';

export function isInsideSafeZone(state: RunState, x: number, y: number): boolean {
  return dist(x, y, state.camp.x, state.camp.y) <= state.camp.safeRadius;
}

export function regenBeastsOnNewDay(state: RunState): void {
  for (const b of state.beasts) {
    if (b.damagedOnDay !== null && state.dayCount > b.damagedOnDay) {
      b.hearts = b.maxHearts;
      b.damagedOnDay = null;
    }
  }
}

export function killBeast(state: RunState, index: number): void {
  const b = state.beasts[index];
  if (!b) return;
  const def = BEAST_DEFS[b.kind];
  state.beasts.splice(index, 1);
  state.stats.beastsDefeated += 1;

  state.hero.backpack.pelts += def.peltDrop;
  state.hero.backpack.meat += def.meatDrop;

  state.pendingEvents.push({
    type: 'kill',
    message: `${def.name} побеждён! +${def.peltDrop} шк., +${def.meatDrop} мяс.`,
    x: b.x,
    y: b.y,
  });
}

function tryRespawnBeast(state: RunState): void {
  if (state.beasts.length >= 7) return;
  const candidates: { x: number; y: number }[] = [];
  for (let y = 4; y <= 43; y += 2) {
    for (let x = 4; x <= 39; x += 2) {
      const idx = y * state.mapWidth + x;
      if (!state.explored[idx]) continue;
      if (isInsideSafeZone(state, x, y)) continue;
      if (dist(x, y, state.hero.x, state.hero.y) < 9) continue;
      if (!isTileWalkable(state, x, y)) continue;
      candidates.push({ x, y });
    }
  }
  if (candidates.length === 0) return;
  const pick = candidates[Math.floor((state.elapsedSec * 13 + state.dayCount * 7) % candidates.length)];
  const kind: BeastKind = pick.x > 28 ? 'bear' : pick.y > 28 ? 'fox' : 'wolf';
  const def = BEAST_DEFS[kind];
  state.beasts.push({
    id: `bst_${kind}_${Math.round(state.elapsedSec * 10)}`,
    kind,
    x: pick.x,
    y: pick.y,
    homeX: pick.x,
    homeY: pick.y,
    hearts: def.maxHearts,
    maxHearts: def.maxHearts,
    damagedOnDay: null,
    attackCooldown: 0,
    state: 'patrol',
    path: [],
    hurtFlash: 0,
  });
}

export function tickBeasts(state: RunState, dt: number): void {
  state.beastRespawnTimerSec -= dt;
  if (state.beastRespawnTimerSec <= 0) {
    state.beastRespawnTimerSec = 35;
    tryRespawnBeast(state);
  }

  const hero = state.hero;
  const heroSafe = isInsideSafeZone(state, hero.x, hero.y);

  for (let i = state.beasts.length - 1; i >= 0; i -= 1) {
    const b = state.beasts[i];
    const def = BEAST_DEFS[b.kind];

    if (b.hurtFlash > 0) b.hurtFlash = Math.max(0, b.hurtFlash - dt);
    if (b.attackCooldown > 0) b.attackCooldown = Math.max(0, b.attackCooldown - dt);

    const dHero = dist(b.x, b.y, hero.x, hero.y);
    const inCamp = isInsideSafeZone(state, b.x, b.y);

    if (inCamp || heroSafe) {
      b.state = 'flee';
    } else if (dHero <= def.sightRadius) {
      b.state = 'chase';
    } else {
      b.state = 'patrol';
    }

    if (b.state === 'flee') {
      if (b.path.length === 0 && dist(b.x, b.y, b.homeX, b.homeY) > 2) {
        b.path = findPath(state, b.x, b.y, b.homeX, b.homeY, false, 600);
      }
      moveEntityAlongPath(b, def.speed * 1.15, dt);
      continue;
    }

    if (b.state === 'chase') {
      if (dHero <= 1.35) {
        b.path = [];
        if (b.attackCooldown <= 0) {
          b.attackCooldown = def.attackCooldownSec;
          if (hero.hearts <= 0) {
            state.phase = 'GAME_OVER';
            state.deathReason = `${def.name} добил Героя, когда не осталось ни одного сердечка!`;
            state.pendingEvents.push({ type: 'game_over', message: state.deathReason });
            return;
          }
          hero.hearts = Math.max(0, hero.hearts - def.attackDamage);
          hero.hurtFlash = 0.35;
          state.pendingEvents.push({
            type: 'hurt',
            message: `${def.name} нанёс урон (−${def.attackDamage}❤)!`,
            x: hero.x,
            y: hero.y,
          });
        }
      } else {
        if (
          b.path.length === 0 ||
          dist(b.path[b.path.length - 1].x, b.path[b.path.length - 1].y, hero.x, hero.y) > 1.5
        ) {
          b.path = findPath(state, b.x, b.y, hero.x, hero.y, false, 700);
        }
        moveEntityAlongPath(b, def.speed, dt);
      }
      continue;
    }

    // Patrol around home pocket
    const tx = Math.round(b.homeX + Math.cos(state.elapsedSec * 0.4 + i) * 2.5);
    const ty = Math.round(b.homeY + Math.sin(state.elapsedSec * 0.4 + i) * 2.5);
    if (dist(b.x, b.y, tx, ty) > 1.4 && b.path.length === 0) {
      b.path = findPath(state, b.x, b.y, tx, ty, false, 350);
    }
    moveEntityAlongPath(b, def.speed * 0.55, dt);
  }
}

