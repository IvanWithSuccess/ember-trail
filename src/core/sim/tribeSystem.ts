import {
  BASE_DEFS,
  createEmptyResourceMap,
  hasResources,
  RESOURCE_LABELS,
  spendCombinedResources,
} from '../data/bases.ts';
import { CREATURE_DEFS } from '../data/entities.ts';
import { TRIBE_DEFS } from '../data/tribes.ts';
import { BiomeKind, ResourceKind, RunState, TribeState } from '../types.ts';
import { pushAlert } from './alertSystem.ts';
import { getActiveBases, getNearestActiveBase } from './baseSystem.ts';
import { dist, findPath } from './pathfinding.ts';

export function getTribeStandingLabel(reputation: number): string {
  if (reputation >= 60) return 'Союз';
  if (reputation >= 25) return 'Настороженность';
  return 'Вражда';
}

export function shiftTribeReputation(
  state: RunState,
  biome: BiomeKind,
  delta: number,
  reason?: string,
): void {
  const tribe = state.tribes.find((t) => t.biome === biome);
  if (!tribe) return;
  const prev = tribe.reputation;
  tribe.reputation = Math.max(0, Math.min(100, Math.round((tribe.reputation + delta) * 10) / 10));

  if (prev >= 25 && tribe.reputation < 25) {
    pushAlert(
      state,
      'tribe_raid',
      'crit',
      reason ?? `Племя «${tribe.name}» объявило войну!`,
      tribe.x,
      tribe.y,
    );
  }
}

export function tradeWithTribe(
  state: RunState,
  tribeId: string,
  give: ResourceKind,
  giveAmount: number,
  get: ResourceKind,
  getAmount: number,
): void {
  const tribe = state.tribes.find((t) => t.id === tribeId);
  if (!tribe) return;

  if (dist(state.hero.x, state.hero.y, tribe.x, tribe.y) > 6.0) {
    state.pendingEvents.push({
      type: 'toast',
      message: `Подойдите ближе к лагерю «${tribe.name}» для обмена.`,
    });
    return;
  }

  if (tribe.reputation < 15) {
    state.pendingEvents.push({
      type: 'toast',
      message: `Племя «${tribe.name}» отказывается торговать из-за вражды.`,
    });
    return;
  }

  if (state.hero.backpack[give] < giveAmount) {
    state.pendingEvents.push({
      type: 'toast',
      message: `В рюкзаке не хватает ресурса: ${RESOURCE_LABELS[give]} (${giveAmount}).`,
    });
    return;
  }

  state.hero.backpack[give] -= giveAmount;
  state.hero.backpack[get] += getAmount;
  tribe.reputation = Math.min(100, tribe.reputation + 8);

  state.pendingEvents.push({
    type: 'tribe_trade',
    message: `Обмен с «${tribe.name}»: +${getAmount} ${RESOURCE_LABELS[get]}.`,
    x: tribe.x,
    y: tribe.y,
  });
}

export function ransomCaptive(state: RunState, tribeId: string): void {
  const tribe = state.tribes.find((t) => t.id === tribeId);
  if (!tribe || tribe.captiveRansomed || !tribe.captiveScientistId) return;

  if (dist(state.hero.x, state.hero.y, tribe.x, tribe.y) > 6.0) {
    state.pendingEvents.push({
      type: 'toast',
      message: `Подойдите к «${tribe.name}», чтобы выкупить пленного!`,
    });
    return;
  }

  if (!hasResources(state.hero.backpack, tribe.captiveCost)) {
    state.pendingEvents.push({
      type: 'toast',
      message: 'Соберите нужный выкуп в рюкзаке Героя.',
    });
    return;
  }

  const dropBase = getNearestActiveBase(state, tribe.x, tribe.y);
  if (!dropBase) return;

  spendCombinedResources(state.hero.backpack, createEmptyResourceMap(), tribe.captiveCost);
  tribe.captiveRansomed = true;
  tribe.reputation = Math.min(100, tribe.reputation + 15);
  state.collapse.cohesion = Math.min(100, state.collapse.cohesion + 8);

  const sci = state.scientists.find((s) => s.id === tribe.captiveScientistId);
  if (sci) {
    sci.captiveOfTribeId = null;
    sci.rescued = true;
    sci.followingHero = false;

    state.workers.push({
      id: `wrk_${sci.id}`,
      name: sci.name,
      x: sci.x,
      y: sci.y,
      hp: 95,
      maxHp: 95,
      warmth: 92,
      hunger: 92,
      baseId: dropBase.id,
      isGuard: false,
      isGuide: false,
      assignedNodeId: null,
      assignedPredatorId: null,
      carrying: null,
      path: findPath(state, sci.x, sci.y, dropBase.x, dropBase.y + 1, 1800),
      workTimer: 0,
      workTotal: 0,
      attackCooldown: 0,
      fleeing: false,
    });

    state.pendingEvents.push({
      type: 'scientist_rescued',
      message: `Учёный ${sci.name} выкуплен у «${tribe.name}» и идёт на базу «${dropBase.name}»!`,
      x: tribe.x,
      y: tribe.y,
    });
  }
}

export function hireTribeGuide(state: RunState, tribeId: string): void {
  const tribe = state.tribes.find((t) => t.id === tribeId);
  if (!tribe) return;
  if (tribe.guidesHired >= tribe.maxGuides) {
    state.pendingEvents.push({
      type: 'toast',
      message: `У племени «${tribe.name}» больше нет свободных проводников.`,
    });
    return;
  }

  if (dist(state.hero.x, state.hero.y, tribe.x, tribe.y) > 6.0) {
    state.pendingEvents.push({
      type: 'toast',
      message: `Подойдите к «${tribe.name}», чтобы нанять проводника.`,
    });
    return;
  }

  if (tribe.reputation < 35) {
    state.pendingEvents.push({
      type: 'toast',
      message: `Слишком низкое доверие племени (нужно >= 35).`,
    });
    return;
  }

  const activeBases = getActiveBases(state).sort((a, b) => {
    const aSame = a.biome === tribe.biome ? 0 : 1;
    const bSame = b.biome === tribe.biome ? 0 : 1;
    if (aSame !== bSame) return aSame - bSame;
    return dist(a.x, a.y, tribe.x, tribe.y) - dist(b.x, b.y, tribe.x, tribe.y);
  });

  const targetBase = activeBases.find((b) => {
    const count = state.workers.filter((w) => w.baseId === b.id).length;
    return count < BASE_DEFS[b.kind].workerCap[b.level];
  });

  if (!targetBase) {
    state.pendingEvents.push({
      type: 'toast',
      message: 'Нет свободных слотов персонала на базах! Улучшите любую базу.',
    });
    return;
  }

  if (!hasResources(state.hero.backpack, tribe.guideCost)) {
    state.pendingEvents.push({
      type: 'toast',
      message: 'Недостаточно ресурсов в рюкзаке для найма проводника.',
    });
    return;
  }

  spendCombinedResources(state.hero.backpack, createEmptyResourceMap(), tribe.guideCost);
  tribe.guidesHired += 1;
  tribe.reputation = Math.min(100, tribe.reputation + 10);

  const def = TRIBE_DEFS[tribe.biome];
  const guideName = `${def.guideNamePrefix}-${tribe.guidesHired}`;
  state.workers.push({
    id: `guide_${tribe.id}_${tribe.guidesHired}`,
    name: guideName,
    x: tribe.x + 1,
    y: tribe.y + 1,
    hp: 125,
    maxHp: 125,
    warmth: 100,
    hunger: 95,
    baseId: targetBase.id,
    isGuard: false,
    isGuide: true,
    homeBiome: tribe.biome,
    assignedNodeId: null,
    assignedPredatorId: null,
    carrying: null,
    path: findPath(state, tribe.x + 1, tribe.y + 1, targetBase.x, targetBase.y + 1, 1800),
    workTimer: 0,
    workTotal: 0,
    attackCooldown: 0,
    fleeing: false,
  });

  state.pendingEvents.push({
    type: 'tribe_trade',
    message: `${guideName} (${tribe.name}) принят на базу «${targetBase.name}»!`,
    x: tribe.x,
    y: tribe.y,
  });
}

function spawnTribeRaid(state: RunState, tribe: TribeState): void {
  const target = getNearestActiveBase(state, tribe.x, tribe.y);
  if (!target) return;
  const route = findPath(state, tribe.x, tribe.y, target.x, target.y, 1800);
  if (route.length === 0 && dist(tribe.x, tribe.y, target.x, target.y) > 6) return;

  const def = CREATURE_DEFS.raider;
  for (let i = 0; i < 2; i += 1) {
    state.creatures.push({
      id: `crt_raider_${Math.round(state.elapsedSec * 100)}_${i}_${state.creatures.length}`,
      kind: 'raider',
      x: tribe.x + (i === 0 ? -1.5 : 1.5),
      y: tribe.y + 1.5,
      homeX: tribe.x,
      homeY: tribe.y,
      hp: def.maxHp,
      maxHp: def.maxHp,
      attackCooldown: 0,
      state: 'raid_base',
      fleeTimer: 0,
      path: [],
      hurtFlash: 0,
    });
  }

  pushAlert(
    state,
    'tribe_raid',
    'crit',
    `Рейд племени «${tribe.name}» на базу «${target.name}»!`,
    target.x,
    target.y,
  );
}

export function tickTribes(state: RunState, dt: number): void {
  if (state.tutorialStep !== 'done' || state.peaceTimerSec > 0) return;

  for (const tribe of state.tribes) {
    // High expansion pressure irritates tribes gradually
    if (state.collapse.pressure >= 55) {
      tribe.reputation = Math.max(0, tribe.reputation - 0.06 * dt);
    }

    if (tribe.reputation < 25) {
      tribe.raidCooldownSec -= dt;
      if (tribe.raidCooldownSec <= 0) {
        tribe.raidCooldownSec = 68;
        if (state.creatures.length < 48) {
          spawnTribeRaid(state, tribe);
        }
      }
    }
  }
}
