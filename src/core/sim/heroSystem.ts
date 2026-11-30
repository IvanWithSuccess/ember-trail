import { getTotalCount, RESOURCE_LABELS } from '../data/bases.ts';
import { ResourceKind, ResourceNodeState, RunState } from '../types.ts';
import { addToResourceMap, getNearestActiveBase } from './baseSystem.ts';
import { markDepletedGround, recordExpansionPressure } from './collapseSystem.ts';
import { dist, findPath, getTileMoveFactor, moveEntityAlongPath, revealFog } from './pathfinding.ts';
import { killCreature } from './threatSystem.ts';
import { shiftTribeReputation } from './tribeSystem.ts';

function nodeToResource(
  node: ResourceNodeState,
  doubleHerbs: boolean,
): { kind: ResourceKind; amount: number } {
  switch (node.kind) {
    case 'twigs':
      return { kind: 'wood', amount: 2 };
    case 'tree':
      return { kind: 'wood', amount: 3 };
    case 'berry_bush':
      return { kind: 'food', amount: 3 };
    case 'stone':
      return { kind: 'materials', amount: 3 };
    case 'scrap':
      return { kind: 'materials', amount: 4 };
    case 'herb_patch':
      return { kind: 'herbs', amount: doubleHerbs ? 4 : 2 };
    case 'iron_vein':
      return { kind: 'iron', amount: 3 };
    case 'relic_ruin':
      return { kind: 'relics', amount: 1 };
  }
}

export function harvestNodeOnce(
  state: RunState,
  node: ResourceNodeState,
  doubleHerbs = false,
): { kind: ResourceKind; amount: number } | null {
  if (node.amount <= 0) return null;
  const yieldInfo = nodeToResource(node, doubleHerbs);
  const taken = Math.min(node.amount, yieldInfo.amount);
  node.amount -= taken;

  if (state.tutorialStep === 'done' && state.peaceTimerSec <= 0) {
    recordExpansionPressure(state, node.amount <= 0 ? 0.65 : 0.22);
    const nearTribe = state.tribes.some((t) => t.biome === node.biome && dist(node.x, node.y, t.x, t.y) <= 18);
    if (nearTribe && (node.kind === 'tree' || node.kind === 'iron_vein' || node.kind === 'relic_ruin')) {
      shiftTribeReputation(state, node.biome, -1.2);
    }
  }

  if (node.amount <= 0) {
    markDepletedGround(state, node.x, node.y);
  }
  return { kind: yieldInfo.kind, amount: taken };
}

export function tickHero(state: RunState, dt: number): void {
  const hero = state.hero;
  const fogFactor =
    state.weather.current === 'fog' || state.weather.current === 'sandstorm' ? 0.68 : 1;
  const vision = (hero.gear.torch ? 6.0 : 4.6) * fogFactor;
  revealFog(state, hero.x, hero.y, vision);

  if (hero.attackCooldown > 0) {
    hero.attackCooldown = Math.max(0, hero.attackCooldown - dt);
  }

  // Chase targeted creature
  if (hero.targetPredatorId) {
    const crt = state.creatures.find((p) => p.id === hero.targetPredatorId);
    if (!crt || crt.hp <= 0) {
      hero.targetPredatorId = null;
    } else if (dist(hero.x, hero.y, crt.x, crt.y) > (hero.gear.spear ? 2.0 : 1.45)) {
      if (hero.path.length === 0 || dist(hero.path[hero.path.length - 1].x, hero.path[hero.path.length - 1].y, crt.x, crt.y) > 1.5) {
        hero.path = findPath(state, hero.x, hero.y, crt.x, crt.y);
      }
    } else {
      hero.path = [];
    }
  }

  const moveFactor = getTileMoveFactor(state, hero.x, hero.y, hero.gear.swamp_boots);
  let effectiveSpeed = hero.speed * moveFactor;
  if (hero.hunger <= 0) effectiveSpeed *= 0.72;
  if ((state.weather.current === 'rain' || state.weather.current === 'blizzard') && !hero.gear.cloak) {
    effectiveSpeed *= 0.88;
  }

  if (hero.path.length > 0) {
    moveEntityAlongPath(hero, effectiveSpeed, dt);
    revealFog(state, hero.x, hero.y, vision);
  }

  // Auto-light nearby unlit active base hearth if Hero carries wood or base has wood
  for (const b of state.bases) {
    if (b.level < 1 || b.hearthLit) continue;
    if (dist(hero.x, hero.y, b.x, b.y) <= 2.2) {
      if (hero.backpack.wood >= 1) {
        hero.backpack.wood -= 1;
        b.hearthLit = true;
        b.hearthFuel = 65;
        state.pendingEvents.push({
          type: 'fire_lit',
          message: `Очаг на базе «${b.name}» зажжён!`,
          x: b.x,
          y: b.y,
        });
      } else if (b.storage.wood >= 1) {
        b.storage.wood -= 1;
        b.hearthLit = true;
        b.hearthFuel = 65;
        state.pendingEvents.push({
          type: 'fire_lit',
          message: `Очаг на базе «${b.name}» зажжён!`,
          x: b.x,
          y: b.y,
        });
      }
    }
  }

  // Auto-pick up nearby ground LootDrops
  for (let i = state.lootDrops.length - 1; i >= 0; i -= 1) {
    const drop = state.lootDrops[i];
    if (dist(hero.x, hero.y, drop.x, drop.y) <= 1.35) {
      const capLeft = hero.backpackCapacity - getTotalCount(hero.backpack);
      if (capLeft <= 0) {
        if (hero.targetLootId === drop.id) {
          hero.targetLootId = null;
          state.pendingEvents.push({ type: 'toast', message: 'Рюкзак полон! Сдайте груз на любую базу.' });
        }
        continue;
      }
      addToResourceMap(hero.backpack, drop.items);
      state.lootDrops.splice(i, 1);
      if (hero.targetLootId === drop.id) hero.targetLootId = null;
      state.pendingEvents.push({
        type: 'loot_picked',
        message: `Подобрано: ${drop.label}`,
        x: drop.x,
        y: drop.y,
      });
    }
  }

  // Gather targeted node into backpack
  if (hero.targetNodeId) {
    const node = state.nodes.find((n) => n.id === hero.targetNodeId);
    if (!node || node.amount <= 0) {
      hero.targetNodeId = null;
      hero.gatherProgress = 0;
      hero.gatherTotal = 0;
    } else if (dist(hero.x, hero.y, node.x, node.y) <= 1.6) {
      hero.path = [];
      if (getTotalCount(hero.backpack) >= hero.backpackCapacity) {
        hero.targetNodeId = null;
        hero.gatherProgress = 0;
        hero.gatherTotal = 0;
        state.pendingEvents.push({ type: 'toast', message: 'Рюкзак полон! Сдайте добычу на любую базу.' });
      } else {
        const baseNeed = node.kind === 'twigs' ? 0.85 : node.kind === 'berry_bush' ? 1.2 : 1.65;
        const workNeeded = hero.gear.heavy_pack && (node.kind === 'iron_vein' || node.kind === 'stone')
          ? baseNeed * 0.65
          : baseNeed;
        hero.gatherTotal = workNeeded;
        hero.gatherProgress += dt;
        if (hero.gatherProgress >= workNeeded) {
          hero.gatherProgress = 0;
          const gained = harvestNodeOnce(state, node);
          if (gained) {
            hero.backpack[gained.kind] += gained.amount;
            state.pendingEvents.push({
              type: 'resource_gained',
              message: `+${gained.amount} ${RESOURCE_LABELS[gained.kind]}`,
              x: node.x,
              y: node.y,
            });
          }
          if (node.amount <= 0) {
            hero.targetNodeId = null;
            hero.gatherTotal = 0;
          }
        }
      }
    } else {
      hero.gatherTotal = 0;
      hero.gatherProgress = 0;
    }
  } else {
    hero.gatherTotal = 0;
    hero.gatherProgress = 0;
  }

  // Rescue non-captive lost scientists and settle them into nearest active base
  for (const s of state.scientists) {
    if (s.captiveOfTribeId) continue;
    if (!s.rescued && !s.followingHero && dist(hero.x, hero.y, s.x, s.y) <= 1.65) {
      s.followingHero = true;
      hero.targetTouristId = null;
      state.pendingEvents.push({
        type: 'toast',
        message: `Учёный ${s.name} найден! Доведите его до любой активной базы.`,
        x: s.x,
        y: s.y,
      });
    }

    if (!s.rescued && s.followingHero) {
      const followDist = dist(s.x, s.y, hero.x, hero.y);
      if (followDist > 1.2) {
        if (s.path.length === 0 || dist(s.path[s.path.length - 1].x, s.path[s.path.length - 1].y, hero.x, hero.y) > 1.5) {
          s.path = findPath(state, s.x, s.y, hero.x, hero.y, 800);
        }
        moveEntityAlongPath(s, hero.speed * 0.96, dt);
      }

      const dropBase = getNearestActiveBase(state, s.x, s.y);
      if (dropBase && dist(s.x, s.y, dropBase.x, dropBase.y) <= 4.5) {
        s.rescued = true;
        s.followingHero = false;
        state.workers.push({
          id: `wrk_${s.id}`,
          name: s.name,
          x: s.x,
          y: s.y,
          hp: 95,
          maxHp: 95,
          warmth: 90,
          hunger: 90,
          baseId: dropBase.id,
          isGuard: false,
          isGuide: false,
          courierRouteId: null,
          assignedNodeId: null,
          assignedPredatorId: null,
          carrying: null,
          path: [],
          workTimer: 0,
          workTotal: 0,
          attackCooldown: 0,
          fleeing: false,
        });
        state.pendingEvents.push({
          type: 'scientist_rescued',
          message: `${s.name} теперь работает на базе «${dropBase.name}»!`,
          x: dropBase.x,
          y: dropBase.y,
        });
      }
    }
  }

  // Hero combat auto-attack
  const atkRange = hero.gear.spear ? 2.15 : 1.55;
  const atkDmg = hero.gear.spear ? 20 : 12;
  if (hero.attackCooldown <= 0) {
    let victimIdx = hero.targetPredatorId
      ? state.creatures.findIndex((p) => p.id === hero.targetPredatorId)
      : -1;
    if (victimIdx < 0 || dist(hero.x, hero.y, state.creatures[victimIdx].x, state.creatures[victimIdx].y) > atkRange) {
      victimIdx = state.creatures.findIndex((p) => dist(hero.x, hero.y, p.x, p.y) <= atkRange);
    }
    if (victimIdx >= 0) {
      hero.attackCooldown = 0.9;
      const victim = state.creatures[victimIdx];
      victim.hp -= atkDmg;
      victim.hurtFlash = 0.25;
      if (victim.hp <= 0) {
        if (hero.targetPredatorId === victim.id) hero.targetPredatorId = null;
        killCreature(state, victimIdx);
      }
    }
  }
}
