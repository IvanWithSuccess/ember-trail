import { CREATURE_DEFS } from '../data/entities.ts';
import { RunState } from '../types.ts';
import { pushAlert } from './alertSystem.ts';
import { getActiveBases } from './baseSystem.ts';
import { dist, findPath, moveEntityAlongPath } from './pathfinding.ts';
import { isNightTime } from './survivalSystem.ts';

export function killCreature(state: RunState, index: number): void {
  const c = state.creatures[index];
  if (!c) return;
  const def = CREATURE_DEFS[c.kind];
  state.creatures.splice(index, 1);
  state.stats.creaturesDefeated += 1;

  state.lootDrops.push({
    id: `loot_${Math.round(state.elapsedSec * 100)}_${state.lootDrops.length}`,
    x: c.x,
    y: c.y,
    items: { ...def.loot },
    label: def.lootLabel,
  });

  state.pendingEvents.push({
    type: 'creature_killed',
    message: `${def.name} повержен! Выпало: ${def.lootLabel}`,
    x: c.x,
    y: c.y,
  });
}

export function tickThreats(state: RunState, dt: number): void {
  const night = isNightTime(state);
  const hero = state.hero;
  const activeBases = getActiveBases(state);
  const safePeriod = state.tutorialStep !== 'done' || state.peaceTimerSec > 0;

  for (let i = state.creatures.length - 1; i >= 0; i -= 1) {
    const c = state.creatures[i];
    const def = CREATURE_DEFS[c.kind];

    if (c.hurtFlash > 0) c.hurtFlash = Math.max(0, c.hurtFlash - dt);
    if (c.attackCooldown > 0) c.attackCooldown = Math.max(0, c.attackCooldown - dt);

    if (c.fleeTimer > 0) {
      c.fleeTimer = Math.max(0, c.fleeTimer - dt);
      c.state = 'flee';
      if (c.path.length === 0) {
        c.path = findPath(state, c.x, c.y, c.homeX, c.homeY, 500);
      }
      moveEntityAlongPath(c, def.speed * 1.15, dt);
      continue;
    }

    const dHero = dist(c.x, c.y, hero.x, hero.y);
    const obscured = state.weather.current === 'fog' || state.weather.current === 'sandstorm';
    const effectiveSight = def.sightRadius + (night ? 2.0 : 0) + (obscured ? 1.3 : 0);

    const heroInStrongFire = activeBases.some(
      (b) => b.hearthLit && b.hearthFuel > 20 && dist(hero.x, hero.y, b.x, b.y) <= b.lightRadius * 0.72,
    );

    const isHostileRaider = c.kind === 'zombie' || c.kind === 'raider' || c.kind === 'marauder';

    if (safePeriod) {
      c.state = 'patrol';
    } else if (isHostileRaider) {
      const nearestBase = activeBases
        .filter((b) => dist(c.x, c.y, b.x, b.y) <= 22)
        .sort((a, b) => dist(c.x, c.y, a.x, a.y) - dist(c.x, c.y, b.x, b.y))[0];

      if (dHero <= effectiveSight * 0.85) {
        c.state = 'chase_hero';
      } else if (nearestBase) {
        c.state = 'raid_base';
      } else {
        c.state = 'patrol';
      }
    } else if (c.kind === 'fox') {
      const raidTarget = activeBases.find(
        (b) =>
          b.level < 2 &&
          b.storage.food >= 2 &&
          (night || (state.dayCount >= 2 && (!b.hearthLit || b.hearthFuel < 35))) &&
          dist(c.x, c.y, b.x, b.y) <= 15,
      );

      if (dHero <= effectiveSight && (!heroInStrongFire || hero.hp < 45)) {
        c.state = 'chase_hero';
      } else if (raidTarget) {
        c.state = 'raid_base';
      } else {
        c.state = 'patrol';
      }
    } else {
      // Wolf, Boar, Bear, Scorpion
      if (dHero <= effectiveSight && (!heroInStrongFire || hero.hp < 40)) {
        c.state = 'chase_hero';
      } else if (dHero <= effectiveSight + 2.5 && heroInStrongFire) {
        c.state = 'stalk';
      } else {
        c.state = 'patrol';
      }
    }

    if (c.state === 'chase_hero') {
      if (dHero <= 1.35) {
        c.path = [];
        if (c.attackCooldown <= 0) {
          c.attackCooldown = def.attackCooldownSec;
          hero.hp = Math.max(0, hero.hp - def.attackDamage);
          hero.hurtFlash = 0.35;
          state.pendingEvents.push({
            type: 'hero_hurt',
            message: `${def.name} атаковал Героя!`,
            x: hero.x,
            y: hero.y,
          });
        }
      } else {
        if (
          c.path.length === 0 ||
          dist(c.path[c.path.length - 1].x, c.path[c.path.length - 1].y, hero.x, hero.y) > 1.8
        ) {
          c.path = findPath(state, c.x, c.y, hero.x, hero.y, 650);
        }
        moveEntityAlongPath(c, def.speed, dt);
      }
    } else if (c.state === 'raid_base') {
      const targetBase = [...activeBases].sort(
        (a, b) => dist(c.x, c.y, a.x, a.y) - dist(c.x, c.y, b.x, b.y),
      )[0];
      if (!targetBase) continue;

      if (dist(c.x, c.y, targetBase.x, targetBase.y) <= 2.1) {
        c.path = [];
        if (c.kind === 'fox') {
          const stolen = Math.min(2, targetBase.storage.food);
          targetBase.storage.food -= stolen;
          c.fleeTimer = 11;
          c.path = findPath(state, c.x, c.y, c.homeX, c.homeY, 500);
          state.pendingEvents.push({
            type: 'toast',
            message: `Лиса утащила еду с базы «${targetBase.name}»!`,
            x: targetBase.x,
            y: targetBase.y,
          });
        } else if (c.attackCooldown <= 0) {
          c.attackCooldown = def.attackCooldownSec;
          const dmg = targetBase.level >= 3 ? 5 : targetBase.level === 2 ? 8 : 10;
          targetBase.hp = Math.max(0, targetBase.hp - dmg);
          pushAlert(
            state,
            'base_attack',
            'crit',
            `На базу «${targetBase.name}» напал ${def.name}!`,
            targetBase.x,
            targetBase.y,
          );
          // Level 3 watchtower fires back at raiders!
          if (targetBase.level >= 3) {
            c.hp -= 6;
            c.hurtFlash = 0.2;
            if (c.hp <= 0) {
              killCreature(state, i);
            }
          }
        }
      } else {
        if (c.path.length === 0) {
          c.path = findPath(state, c.x, c.y, targetBase.x, targetBase.y, 700);
        }
        moveEntityAlongPath(c, def.speed * 0.92, dt);
      }
    } else if (c.state === 'stalk') {
      const nearest = [...activeBases].sort(
        (a, b) => dist(c.x, c.y, a.x, a.y) - dist(c.x, c.y, b.x, b.y),
      )[0];
      if (!nearest) continue;
      const angle = Math.atan2(c.y - nearest.y, c.x - nearest.x) + 0.55;
      const ringR = Math.max(4.5, nearest.lightRadius + 0.8);
      const tx = Math.round(nearest.x + Math.cos(angle) * ringR);
      const ty = Math.round(nearest.y + Math.sin(angle) * ringR);
      if (c.path.length === 0) {
        c.path = findPath(state, c.x, c.y, tx, ty, 350);
      }
      moveEntityAlongPath(c, def.speed * 0.72, dt);
    } else {
      const wanderX = Math.round(c.homeX + Math.cos(state.elapsedSec * 0.35 + i) * 3.0);
      const wanderY = Math.round(c.homeY + Math.sin(state.elapsedSec * 0.35 + i) * 3.0);
      if (dist(c.x, c.y, wanderX, wanderY) > 1.5 && c.path.length === 0) {
        c.path = findPath(state, c.x, c.y, wanderX, wanderY, 280);
      }
      moveEntityAlongPath(c, def.speed * 0.6, dt);
    }
  }
}
