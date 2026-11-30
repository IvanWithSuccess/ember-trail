import {
  BASE_DEFS,
  CANOPY_COST,
  createEmptyResourceMap,
  GEAR_RECIPES,
  getTotalCount,
  hasCombinedResources,
  hasResources,
  spendCombinedResources,
} from '../data/bases.ts';
import { SeededRng } from '../rng.ts';
import { PlayerCommand, ResourceKind, RunState } from '../types.ts';
import { dismissAlert, tickAlerts } from './alertSystem.ts';
import { addToResourceMap, getActiveBases, getNearestActiveBase, tickBases } from './baseSystem.ts';
import { tickCollapse } from './collapseSystem.ts';
import {
  addCourierRoute,
  getRemainingCrossingCost,
  openCrossingTiles,
  removeCourierRoute,
  tickCouriers,
} from './courierSystem.ts';
import { tickHero } from './heroSystem.ts';
import { tickOrdersAndWorkers } from './orderSystem.ts';
import { dist, findPath, revealFog } from './pathfinding.ts';
import { tickSurvival } from './survivalSystem.ts';
import { tickThreats } from './threatSystem.ts';
import { hireTribeGuide, ransomCaptive, tickTribes, tradeWithTribe } from './tribeSystem.ts';
import { tickTutorial } from './tutorialSystem.ts';
import { tickWeather } from './weatherSystem.ts';

export function applyCommand(state: RunState, cmd: PlayerCommand): void {
  if (cmd.type === 'CONTINUE_ENDLESS' && state.phase === 'VICTORY') {
    state.phase = 'PLAYING';
    state.endlessAfterVictory = true;
    state.collapse.pressure = Math.max(state.collapse.pressure, 42);
    state.pendingEvents.push({
      type: 'toast',
      message: 'Эпоха экспансии продолжается! Орды и давление мира растут.',
    });
    return;
  }

  if (state.phase !== 'PLAYING') return;
  const hero = state.hero;

  switch (cmd.type) {
    case 'MOVE_HERO': {
      hero.targetNodeId = null;
      hero.targetTouristId = null;
      hero.targetPredatorId = null;
      hero.targetLootId = null;
      hero.gatherProgress = 0;
      hero.gatherTotal = 0;
      hero.path = findPath(state, hero.x, hero.y, cmd.x, cmd.y);
      break;
    }

    case 'RECALL_HERO': {
      const target = getNearestActiveBase(state, hero.x, hero.y);
      if (!target) return;
      hero.targetNodeId = null;
      hero.targetTouristId = null;
      hero.targetPredatorId = null;
      hero.targetLootId = null;
      hero.gatherProgress = 0;
      hero.gatherTotal = 0;
      hero.path = findPath(state, hero.x, hero.y, target.x, target.y + 1.5);
      break;
    }

    case 'HERO_GATHER': {
      const node = state.nodes.find((n) => n.id === cmd.nodeId && n.amount > 0);
      if (!node) return;
      hero.targetTouristId = null;
      hero.targetPredatorId = null;
      hero.targetLootId = null;
      hero.targetNodeId = node.id;
      hero.gatherProgress = 0;
      hero.path = findPath(state, hero.x, hero.y, node.x, node.y);
      break;
    }

    case 'HERO_RESCUE': {
      const s = state.scientists.find(
        (tr) => tr.id === cmd.scientistId && !tr.rescued && !tr.captiveOfTribeId,
      );
      if (!s) return;
      hero.targetNodeId = null;
      hero.targetPredatorId = null;
      hero.targetLootId = null;
      hero.targetTouristId = s.id;
      hero.path = findPath(state, hero.x, hero.y, s.x, s.y);
      break;
    }

    case 'HERO_ATTACK': {
      const crt = state.creatures.find((pr) => pr.id === cmd.creatureId);
      if (!crt) return;
      hero.targetNodeId = null;
      hero.targetTouristId = null;
      hero.targetLootId = null;
      hero.targetPredatorId = crt.id;
      hero.path = findPath(state, hero.x, hero.y, crt.x, crt.y);
      break;
    }

    case 'HERO_LOOT': {
      const drop = state.lootDrops.find((l) => l.id === cmd.lootId);
      if (!drop) return;
      hero.targetNodeId = null;
      hero.targetTouristId = null;
      hero.targetPredatorId = null;
      hero.targetLootId = drop.id;
      hero.path = findPath(state, hero.x, hero.y, drop.x, drop.y);
      break;
    }

    case 'SELECT_BASE': {
      if (state.bases.some((b) => b.id === cmd.baseId)) {
        state.selectedBaseId = cmd.baseId;
      }
      break;
    }

    case 'SELECT_TRIBE': {
      if (state.tribes.some((t) => t.id === cmd.tribeId)) {
        state.selectedTribeId = cmd.tribeId;
      }
      break;
    }

    case 'FEED_BASE_HEARTH': {
      const base = state.bases.find((b) => b.id === cmd.baseId && b.level >= 1);
      if (!base) return;
      if (base.storage.wood >= 1) {
        base.storage.wood -= 1;
      } else if (hero.backpack.wood >= 1 && dist(hero.x, hero.y, base.x, base.y) <= 4.5) {
        hero.backpack.wood -= 1;
      } else {
        state.pendingEvents.push({ type: 'toast', message: 'Нет дров на базе или в рюкзаке!' });
        return;
      }
      base.hearthLit = true;
      base.hearthFuel = Math.min(base.maxHearthFuel, base.hearthFuel + 42);
      state.pendingEvents.push({
        type: 'fire_lit',
        message: `В очаг базы «${base.name}» добавлены дрова.`,
        x: base.x,
        y: base.y,
      });
      break;
    }

    case 'BUILD_BASE_CANOPY': {
      const base = state.bases.find((b) => b.id === cmd.baseId && b.level >= 1 && !b.hasCanopy);
      if (!base) return;
      const heroNear = dist(hero.x, hero.y, base.x, base.y) <= 4.8;
      const canPay = heroNear
        ? hasCombinedResources(base.storage, hero.backpack, CANOPY_COST)
        : hasResources(base.storage, CANOPY_COST);
      if (!canPay) {
        state.pendingEvents.push({ type: 'toast', message: 'Недостаточно ресурсов для навеса над очагом.' });
        return;
      }
      if (heroNear) spendCombinedResources(base.storage, hero.backpack, CANOPY_COST);
      else spendCombinedResources(base.storage, createEmptyResourceMap(), CANOPY_COST);

      base.hasCanopy = true;
      state.pendingEvents.push({
        type: 'base_upgraded',
        message: `Навес защищает очаг базы «${base.name}» от непогоды!`,
        x: base.x,
        y: base.y,
      });
      break;
    }

    case 'CAPTURE_OR_UPGRADE_BASE': {
      const base = state.bases.find((b) => b.id === cmd.baseId);
      if (!base || base.level >= 3) return;
      const def = BASE_DEFS[base.kind];

      if (base.level === 0) {
        if (dist(hero.x, hero.y, base.x, base.y) > 4.8) {
          state.pendingEvents.push({ type: 'toast', message: `Подойдите к «${base.name}», чтобы восстановить базу!` });
          return;
        }
        if (!hasResources(hero.backpack, def.captureCost)) {
          state.pendingEvents.push({ type: 'toast', message: 'Не хватает ресурсов в рюкзаке для восстановления.' });
          return;
        }
        spendCombinedResources(hero.backpack, createEmptyResourceMap(), def.captureCost);
        base.level = 1;
        base.hearthLit = true;
        base.hearthFuel = 65;
        base.hp = base.maxHp;
        state.selectedBaseId = base.id;
        state.stats.basesCaptured += 1;
        state.collapse.pressure = Math.min(100, state.collapse.pressure + 4);
        if (base.kind === 'crashed_plane') {
          for (const s of state.scientists) revealFog(state, s.x, s.y, 4);
          for (const c of state.crossings) revealFog(state, c.x, c.y, 5);
          for (const t of state.tribes) revealFog(state, t.x, t.y, 5);
        }
        state.pendingEvents.push({
          type: 'base_captured',
          message: `База «${base.name}» восстановлена!`,
          x: base.x,
          y: base.y,
        });
        return;
      }

      const cost = base.level === 1 ? def.upgradeCostLv2 : def.upgradeCostLv3;
      const heroNear = dist(hero.x, hero.y, base.x, base.y) <= 4.8;
      const canPay = heroNear
        ? hasCombinedResources(base.storage, hero.backpack, cost)
        : hasResources(base.storage, cost);
      if (!canPay) {
        state.pendingEvents.push({ type: 'toast', message: 'Недостаточно ресурсов для улучшения базы.' });
        return;
      }
      if (heroNear) spendCombinedResources(base.storage, hero.backpack, cost);
      else spendCombinedResources(base.storage, createEmptyResourceMap(), cost);

      base.level = (base.level + 1) as 2 | 3;
      base.maxHp += 50;
      base.hp = base.maxHp;
      state.collapse.pressure = Math.min(100, state.collapse.pressure + 5);
      state.pendingEvents.push({
        type: 'base_upgraded',
        message: `База «${base.name}» улучшена до Ур. ${base.level}!`,
        x: base.x,
        y: base.y,
      });
      break;
    }

    case 'REPAIR_CROSSING': {
      const crossing = state.crossings.find((c) => c.id === cmd.crossingId && !c.repaired);
      if (!crossing) return;
      if (dist(hero.x, hero.y, crossing.x, crossing.y) > 5.2) {
        state.pendingEvents.push({ type: 'toast', message: `Подойдите ближе к объекту «${crossing.name}».` });
        return;
      }
      const remainingCost = getRemainingCrossingCost(crossing);
      if (!hasResources(hero.backpack, remainingCost)) {
        state.pendingEvents.push({ type: 'toast', message: 'Принесите нужные материалы в рюкзаке или отправьте курьера!' });
        return;
      }
      spendCombinedResources(hero.backpack, createEmptyResourceMap(), remainingCost);
      crossing.delivered = { ...crossing.cost };
      crossing.repaired = true;
      openCrossingTiles(state, crossing);
      state.pendingEvents.push({
        type: 'crossing_repaired',
        message: `${crossing.name} восстановлен!`,
        x: crossing.x,
        y: crossing.y,
      });
      break;
    }

    case 'ADD_BASE_ORDER': {
      const base = state.bases.find((b) => b.id === cmd.baseId && b.level >= 1);
      if (!base || base.orders.length >= 4) return;
      base.orders.push({
        id: `ord_${Math.round(state.elapsedSec * 100)}_${base.orders.length}`,
        kind: cmd.kind,
        targetAmount: cmd.amount,
        completedAmount: 0,
      });
      break;
    }

    case 'REMOVE_BASE_ORDER': {
      const base = state.bases.find((b) => b.id === cmd.baseId);
      if (!base) return;
      base.orders = base.orders.filter((o) => o.id !== cmd.orderId);
      break;
    }

    case 'SHIFT_BASE_GUARDS': {
      const base = state.bases.find((b) => b.id === cmd.baseId && b.level >= 1);
      if (!base) return;
      const count = state.workers.filter((w) => w.baseId === base.id && !w.courierRouteId).length;
      base.guardCount = Math.max(0, Math.min(count, base.guardCount + cmd.delta));
      break;
    }

    case 'TRANSFER_WORKER': {
      const worker = state.workers.find((w) => w.id === cmd.workerId);
      const targetBase = state.bases.find((b) => b.id === cmd.toBaseId && b.level >= 1);
      if (!worker || !targetBase) return;
      const cap = BASE_DEFS[targetBase.kind].workerCap[targetBase.level];
      const current = state.workers.filter((w) => w.baseId === targetBase.id).length;
      if (current >= cap) {
        state.pendingEvents.push({ type: 'toast', message: `База «${targetBase.name}» заполнена (макс. ${cap}).` });
        return;
      }
      if (worker.courierRouteId) removeCourierRoute(state, worker.courierRouteId);
      worker.baseId = targetBase.id;
      worker.assignedNodeId = null;
      worker.assignedPredatorId = null;
      worker.carrying = null;
      worker.path = findPath(state, worker.x, worker.y, targetBase.x, targetBase.y, 1600);
      state.pendingEvents.push({ type: 'toast', message: `${worker.name} направлен на базу «${targetBase.name}».` });
      break;
    }

    case 'ADD_COURIER_ROUTE': {
      addCourierRoute(state, cmd.fromBaseId, cmd.toTargetId, cmd.targetType, cmd.resource);
      break;
    }

    case 'REMOVE_COURIER_ROUTE': {
      removeCourierRoute(state, cmd.routeId);
      break;
    }

    case 'TRADE_TRIBE': {
      tradeWithTribe(state, cmd.tribeId, cmd.give, cmd.giveAmount, cmd.get, cmd.getAmount);
      break;
    }

    case 'RANSOM_CAPTIVE': {
      ransomCaptive(state, cmd.tribeId);
      break;
    }

    case 'HIRE_TRIBE_GUIDE': {
      hireTribeGuide(state, cmd.tribeId);
      break;
    }

    case 'DISMISS_ALERT': {
      dismissAlert(state, cmd.alertId);
      break;
    }

    case 'DEPOSIT_BACKPACK': {
      const base = state.bases.find((b) => b.id === cmd.baseId && b.level >= 1);
      if (!base) return;
      if (dist(hero.x, hero.y, base.x, base.y) > 4.8) {
        state.pendingEvents.push({ type: 'toast', message: `Подойдите к базе «${base.name}», чтобы сдать груз.` });
        return;
      }
      if (getTotalCount(hero.backpack) === 0) return;
      addToResourceMap(base.storage, hero.backpack);
      hero.backpack = createEmptyResourceMap();
      state.pendingEvents.push({ type: 'toast', message: `Добыча сдана на склад «${base.name}».` });
      break;
    }

    case 'WITHDRAW_TO_BACKPACK': {
      const base = state.bases.find((b) => b.id === cmd.baseId && b.level >= 1);
      if (!base) return;
      if (dist(hero.x, hero.y, base.x, base.y) > 4.8) {
        state.pendingEvents.push({ type: 'toast', message: `Подойдите к базе «${base.name}», чтобы взять припасы.` });
        return;
      }
      const space = hero.backpackCapacity - getTotalCount(hero.backpack);
      const take = Math.min(cmd.amount, base.storage[cmd.kind], space);
      if (take <= 0) return;
      base.storage[cmd.kind] -= take;
      hero.backpack[cmd.kind] += take;
      break;
    }

    case 'EAT_RATION': {
      const nearBase = getNearestActiveBase(state, hero.x, hero.y);
      const onBase = nearBase && dist(hero.x, hero.y, nearBase.x, nearBase.y) <= 4.8 ? nearBase : null;
      if (hero.hunger >= 95 && hero.hp >= hero.maxHp) return;
      if (hero.backpack.food >= 1) {
        hero.backpack.food -= 1;
      } else if (onBase && onBase.storage.food >= 1) {
        onBase.storage.food -= 1;
      } else {
        state.pendingEvents.push({ type: 'toast', message: 'Нет еды в рюкзаке или рядом на базе!' });
        return;
      }
      hero.hunger = Math.min(hero.maxHunger, hero.hunger + 38);
      hero.hp = Math.min(hero.maxHp, hero.hp + 10);
      state.pendingEvents.push({ type: 'toast', message: 'Герой перекусил (+Сытость, +HP).' });
      break;
    }

    case 'CRAFT_GEAR': {
      if (hero.gear[cmd.gear]) return;
      const recipe = GEAR_RECIPES[cmd.gear];
      const nearBase = getNearestActiveBase(state, hero.x, hero.y);
      const onBase = nearBase && dist(hero.x, hero.y, nearBase.x, nearBase.y) <= 4.8 ? nearBase : null;
      const canPay = onBase
        ? hasCombinedResources(hero.backpack, onBase.storage, recipe.cost)
        : hasResources(hero.backpack, recipe.cost);
      if (!canPay) {
        state.pendingEvents.push({ type: 'toast', message: `Мало ресурсов для: ${recipe.name}.` });
        return;
      }
      if (onBase) spendCombinedResources(hero.backpack, onBase.storage, recipe.cost);
      else spendCombinedResources(hero.backpack, createEmptyResourceMap(), recipe.cost);

      hero.gear[cmd.gear] = true;
      if (cmd.gear === 'heavy_pack') {
        hero.backpackCapacity = 40;
      }
      state.pendingEvents.push({ type: 'gear_crafted', message: `Скрафчено: ${recipe.name}!` });
      break;
    }

    case 'UI_OPEN_BASE': {
      break;
    }

    case 'SKIP_TUTORIAL': {
      if (state.tutorialStep !== 'done') {
        state.tutorialStep = 'done';
        state.peaceTimerSec = Math.min(state.peaceTimerSec, 20);
        state.pendingEvents.push({
          type: 'toast',
          message: 'Обучение пропущено. Через 20 сек мир оживёт!',
        });
      }
      break;
    }
  }
}

export function stepSimulation(state: RunState, rng: SeededRng, rawDt: number): void {
  if (state.phase !== 'PLAYING') return;
  const dt = Math.min(0.1, Math.max(0, rawDt));

  state.elapsedSec += dt;
  if (state.tutorialStep === 'done' && state.peaceTimerSec > 0) {
    state.peaceTimerSec = Math.max(0, state.peaceTimerSec - dt);
  }

  state.dayTimeSec += dt;
  if (state.dayTimeSec >= state.dayDurationSec) {
    state.dayTimeSec -= state.dayDurationSec;
    state.dayCount += 1;
    state.pendingEvents.push({ type: 'toast', message: `Наступил День ${state.dayCount}.` });
  }

  tickBases(state, dt);
  tickWeather(state, rng, dt);
  tickHero(state, dt);
  tickOrdersAndWorkers(state, dt);
  tickCouriers(state, dt);
  tickTribes(state, dt);
  tickThreats(state, dt);
  tickSurvival(state, dt);
  tickCollapse(state, dt);
  tickAlerts(state);
  tickTutorial(state);

  const activeBasesNow = getActiveBases(state);

  // Society collapse & Hero fall
  if (state.hero.hp <= 0) {
    const fallbackBase = getNearestActiveBase(state, state.hero.x, state.hero.y);
    if (!fallbackBase) {
      const scorched =
        state.collapse.pressure >= 18 || state.stats.basesCaptured >= 2 || state.endlessAfterVictory;
      state.phase = scorched ? 'SCORCHED_EARTH' : 'GAME_OVER';
      state.deathReason = scorched
        ? 'Последний очаг погас, а Главный герой пал среди выжженной земли.'
        : 'Все базы пали, а Главный герой погиб.';
      state.pendingEvents.push({ type: 'game_over', message: state.deathReason });
      return;
    }

    state.hero.backpack = createEmptyResourceMap();
    state.hero.x = fallbackBase.x;
    state.hero.y = fallbackBase.y + 1.5;
    state.hero.path = [];
    state.hero.targetNodeId = null;
    state.hero.targetPredatorId = null;
    state.hero.hp = 68;
    state.hero.warmth = 85;
    state.hero.hunger = 75;
    state.stats.heroFalls += 1;
    state.pendingEvents.push({
      type: 'hero_respawn',
      message: `Герой очнулся на базе «${fallbackBase.name}», потеряв содержимое рюкзака!`,
      x: fallbackBase.x,
      y: fallbackBase.y,
    });
  } else if (
    activeBasesNow.length === 0 &&
    (state.endlessAfterVictory || state.collapse.pressure >= 18 || state.stats.basesCaptured >= 2)
  ) {
    state.workers = [];
    state.couriers = [];
    state.phase = 'SCORCHED_EARTH';
    state.deathReason = 'Сеть убежищ и община пали. На выжженной земле остался только Главный герой.';
    state.pendingEvents.push({ type: 'game_over', message: state.deathReason });
    return;
  }

  if (!state.endlessAfterVictory) {
    const allRescued = state.scientists.every((s) => s.rescued);
    const allCrossingsOpen = state.crossings.every((c) => c.repaired);
    const allBasesBuilt = state.bases.every((b) => b.level >= 1);
    if (allRescued && allCrossingsOpen && allBasesBuilt) {
      state.phase = 'VICTORY';
      state.pendingEvents.push({
        type: 'victory',
        message: 'Все 4 ореола объединены, экспедиция спасена и общество достигло расцвета!',
      });
    }
  }
}

export function getActiveBasesCount(state: RunState): number {
  return getActiveBases(state).length;
}

export function getGlobalInventorySummary(state: RunState): Record<ResourceKind, number> {
  const total = createEmptyResourceMap();
  addToResourceMap(total, state.hero.backpack);
  for (const b of state.bases) {
    if (b.level >= 1) addToResourceMap(total, b.storage);
  }
  return total;
}
