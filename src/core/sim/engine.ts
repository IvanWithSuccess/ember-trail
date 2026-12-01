import {
  CAMP_UPGRADE_COSTS,
  CAMPFIRE_RADII,
  CAMPFIRE_UPGRADE_COSTS,
  getBackpackUsed,
  hasCombinedResources,
  OBSTACLE_DEFS,
  spendCombinedResources,
} from '../data/islandConfig.ts';
import { PlayerCommand, RunState } from '../types.ts';
import { killBeast, regenBeastsOnNewDay, tickBeasts } from './combatSystem.ts';
import { buildFarmBuilding, collectPen, feedPen, harvestPlot, plantPlot, produceFarmGoods, tickFarm, waterPlot } from './farmSystem.ts';
import { dist, findPath, isTileWalkable, moveEntityAlongPath, revealFog } from './pathfinding.ts';
import { buyAnimal, buySeed, buyUpgrade, tradeGoods } from './tribeSystem.ts';

function depositPackToCamp(state: RunState): number {
  const used = getBackpackUsed(state.hero.backpack);
  if (used <= 0) return 0;
  const bp = state.hero.backpack;
  const st = state.camp.storage;
  st.wood += bp.wood;
  st.stone += bp.stone;
  st.pelts += bp.pelts;
  st.meat += bp.meat;
  st.crops += bp.crops;
  st.feed += bp.feed;
  st.goods += bp.goods;
  bp.wood = 0;
  bp.stone = 0;
  bp.pelts = 0;
  bp.meat = 0;
  bp.crops = 0;
  bp.feed = 0;
  bp.goods = 0;
  return used;
}

function performSleep(state: RunState): void {
  depositPackToCamp(state);
  state.hero.hearts = state.hero.maxHearts;
  state.hero.pendingSleep = false;
  state.dayCount += 1;

  regenBeastsOnNewDay(state);

  // Regrow cleared trees after ~2 days if tile is free
  for (const o of state.obstacles) {
    if (!o.cleared || o.regrowDaysLeft <= 0) continue;
    o.regrowDaysLeft -= 1;
    if (o.regrowDaysLeft <= 0) {
      const heroOn = Math.round(state.hero.x) === o.x && Math.round(state.hero.y) === o.y;
      const beastOn = state.beasts.some((b) => Math.round(b.x) === o.x && Math.round(b.y) === o.y);
      if (!heroOn && !beastOn && dist(o.x, o.y, state.camp.x, state.camp.y) > 3.5) {
        o.cleared = false;
      } else {
        o.regrowDaysLeft = 1;
      }
    }
  }

  state.pendingEvents.push({
    type: 'sleep',
    message: `День ${state.dayCount}: вы отдохнули в палатке. Все сердечки (${state.hero.maxHearts}❤) восстановлены!`,
    x: state.camp.tentX,
    y: state.camp.tentY,
  });
}

export function applyCommand(state: RunState, cmd: PlayerCommand): void {
  if (cmd.type === 'CONTINUE_ENDLESS' && state.phase === 'VICTORY') {
    state.phase = 'PLAYING';
    state.endlessMode = true;
    return;
  }
  if (state.phase !== 'PLAYING') return;

  const h = state.hero;

  switch (cmd.type) {
    case 'MOVE_HERO': {
      h.targetObstacleId = null;
      h.targetBeastId = null;
      h.targetPlotId = null;
      h.pendingSleep = false;
      h.workTimer = 0;
      h.workTotal = 0;
      h.path = findPath(state, h.x, h.y, cmd.x, cmd.y, false);
      break;
    }

    case 'CLEAR_OBSTACLE': {
      const obs = state.obstacles.find((o) => o.id === cmd.obstacleId && !o.cleared);
      if (!obs) return;
      const def = OBSTACLE_DEFS[obs.kind];
      const toolTier = def.category === 'tree' ? h.axeTier : h.shovelTier;
      if (toolTier < def.requiredTier) {
        const toolName = def.category === 'tree' ? 'Топор' : 'Лопата';
        state.pendingEvents.push({
          type: 'toast',
          message: `Нужен ${toolName} Ур.${def.requiredTier} (купите у Племени)!`,
        });
        return;
      }
      if (h.hearts < def.heartCost) {
        state.pendingEvents.push({
          type: 'toast',
          message: `Не хватает сердечек (нужно ${def.heartCost}❤)! Поспите в палатке.`,
        });
        return;
      }
      h.targetBeastId = null;
      h.targetPlotId = null;
      h.pendingSleep = false;
      h.targetObstacleId = obs.id;
      h.workTimer = 0;
      h.path = findPath(state, h.x, h.y, obs.x, obs.y, true);
      if (h.path.length === 0 && dist(h.x, h.y, obs.x, obs.y) > 1.7) {
        state.pendingEvents.push({
          type: 'toast',
          message: 'Путь перекрыт! Расчистите ближние деревья или камни.',
        });
        h.targetObstacleId = null;
      }
      break;
    }

    case 'ATTACK_BEAST': {
      const beast = state.beasts.find((b) => b.id === cmd.beastId);
      if (!beast) return;
      if (h.hearts <= 0) {
        state.pendingEvents.push({ type: 'toast', message: 'Нет сердечек! Поспите в палатке.' });
        return;
      }
      h.targetObstacleId = null;
      h.targetPlotId = null;
      h.pendingSleep = false;
      h.targetBeastId = beast.id;
      h.path = findPath(state, h.x, h.y, beast.x, beast.y, false);
      break;
    }

    case 'SLEEP_IN_TENT': {
      h.targetObstacleId = null;
      h.targetBeastId = null;
      h.targetPlotId = null;
      if (dist(h.x, h.y, state.camp.tentX, state.camp.tentY) <= 2.4) {
        performSleep(state);
      } else {
        h.pendingSleep = true;
        h.path = findPath(state, h.x, h.y, state.camp.tentX, state.camp.tentY + 1, false);
      }
      break;
    }

    case 'DEPOSIT_BACKPACK': {
      if (dist(h.x, h.y, state.camp.x, state.camp.y) > 3.6) {
        state.pendingEvents.push({ type: 'toast', message: 'Подойдите в лагерь, чтобы сдать ресурсы.' });
        return;
      }
      const amt = depositPackToCamp(state);
      if (amt > 0) {
        state.pendingEvents.push({ type: 'toast', message: `Сдано на склад лагеря: ${amt} шт.` });
      }
      break;
    }

    case 'UPGRADE_CAMPFIRE': {
      if (state.camp.campfireLevel >= 4) return;
      const next = (state.camp.campfireLevel + 1) as 2 | 3 | 4;
      const cost = CAMPFIRE_UPGRADE_COSTS[next];
      if (!hasCombinedResources(h.backpack, state.camp.storage, cost)) {
        state.pendingEvents.push({ type: 'toast', message: 'Мало ресурсов для улучшения костра!' });
        return;
      }
      spendCombinedResources(h.backpack, state.camp.storage, cost);
      state.camp.campfireLevel = next;
      state.camp.safeRadius = CAMPFIRE_RADII[next];
      revealFog(state, state.camp.x, state.camp.y, state.camp.safeRadius + 2);
      state.pendingEvents.push({
        type: 'upgrade',
        message: `Костёр Ур.${next}! Безопасная зона расширена.`,
        x: state.camp.x,
        y: state.camp.y,
      });
      break;
    }

    case 'UPGRADE_CAMP': {
      if (state.camp.campLevel >= 3) return;
      const next = (state.camp.campLevel + 1) as 2 | 3;
      const cost = CAMP_UPGRADE_COSTS[next];
      if (!hasCombinedResources(h.backpack, state.camp.storage, cost)) {
        state.pendingEvents.push({ type: 'toast', message: 'Мало ресурсов для развития лагеря!' });
        return;
      }
      spendCombinedResources(h.backpack, state.camp.storage, cost);
      state.camp.campLevel = next;
      state.pendingEvents.push({
        type: 'upgrade',
        message: `Лагерь улучшен до Уровня ${next}!`,
        x: state.camp.x,
        y: state.camp.y,
      });
      break;
    }

    case 'REPAIR_BRIDGE': {
      if (state.bridge.repaired) return;
      if (dist(h.x, h.y, state.bridge.x, state.bridge.y) > 4.5) {
        state.pendingEvents.push({ type: 'toast', message: 'Подойдите к Разрушенному мосту на востоке!' });
        return;
      }
      if (!hasCombinedResources(h.backpack, state.camp.storage, state.bridge.cost)) {
        state.pendingEvents.push({ type: 'toast', message: 'Недостаточно дерева, камня или шкур для моста!' });
        return;
      }
      spendCombinedResources(h.backpack, state.camp.storage, state.bridge.cost);
      state.bridge.repaired = true;
      for (let y = 22; y <= 26; y += 1) {
        for (let x = 40; x <= 45; x += 1) {
          const idx = y * state.mapWidth + x;
          if (state.tiles[idx] === 'bridge_broken') state.tiles[idx] = 'bridge_built';
        }
      }
      revealFog(state, 55, 24, 14);
      state.pendingEvents.push({
        type: 'bridge',
        message: 'Мост восстановлен! Путь на Заброшенную ферму открыт!',
        x: state.bridge.x,
        y: state.bridge.y,
      });
      break;
    }

    case 'BUY_UPGRADE':
      buyUpgrade(state, cmd.target);
      break;
    case 'TRADE_GOODS':
      tradeGoods(state, cmd.kind);
      break;
    case 'BUY_SEED':
      buySeed(state, cmd.crop);
      break;
    case 'BUY_ANIMAL':
      buyAnimal(state, cmd.animal);
      break;

    case 'FARM_INTERACT_PLOT': {
      const plot = state.farmPlots.find((p) => p.id === cmd.plotId);
      if (!plot) return;
      if (plot.ready) harvestPlot(state, plot.id);
      else if (plot.crop && !plot.watered) waterPlot(state, plot.id);
      else if (!plot.crop) plantPlot(state, plot.id, cmd.crop ?? 'potato');
      break;
    }
    case 'PLANT_PLOT':
      plantPlot(state, cmd.plotId, cmd.crop);
      break;
    case 'WATER_PLOT':
      waterPlot(state, cmd.plotId);
      break;
    case 'HARVEST_PLOT':
      harvestPlot(state, cmd.plotId);
      break;
    case 'FEED_PEN':
      feedPen(state, cmd.animal);
      break;
    case 'COLLECT_PEN':
      collectPen(state, cmd.animal);
      break;
    case 'BUILD_FARM_BUILDING':
      buildFarmBuilding(state, cmd.kind);
      break;
    case 'PRODUCE_GOODS':
      produceFarmGoods(state, cmd.kind);
      break;
  }
}

export function stepSimulation(state: RunState, rawDt: number): void {
  if (state.phase !== 'PLAYING') return;
  const dt = Math.min(0.1, Math.max(0, rawDt));
  state.elapsedSec += dt;

  const h = state.hero;
  if (h.attackCooldown > 0) h.attackCooldown = Math.max(0, h.attackCooldown - dt);
  if (h.hurtFlash > 0) h.hurtFlash = Math.max(0, h.hurtFlash - dt);

  // Follow targeted beast
  if (h.targetBeastId) {
    const b = state.beasts.find((x) => x.id === h.targetBeastId);
    if (!b) {
      h.targetBeastId = null;
    } else if (dist(h.x, h.y, b.x, b.y) > (h.weaponTier >= 3 ? 2.6 : 1.55)) {
      if (h.path.length === 0 || dist(h.path[h.path.length - 1].x, h.path[h.path.length - 1].y, b.x, b.y) > 1.4) {
        h.path = findPath(state, h.x, h.y, b.x, b.y, false);
      }
    } else {
      h.path = [];
    }
  }

  if (h.path.length > 0) {
    moveEntityAlongPath(h, h.speed, dt);
    revealFog(state, h.x, h.y, 4.8);
  }

  // Discover Tribe when approaching
  if (!state.tribe.discovered && dist(h.x, h.y, state.tribe.x, state.tribe.y) <= 5.2) {
    state.tribe.discovered = true;
    state.pendingEvents.push({
      type: 'trade',
      message: 'Вы нашли Племя! Теперь можно покупать инструменты и торговать.',
      x: state.tribe.x,
      y: state.tribe.y,
    });
  }

  // Auto-sleep if Hero walked to Tent
  if (h.pendingSleep && dist(h.x, h.y, state.camp.tentX, state.camp.tentY) <= 2.4) {
    performSleep(state);
  }

  // Timed obstacle clearing (costs hearts upon completion)
  if (h.targetObstacleId) {
    const obs = state.obstacles.find((o) => o.id === h.targetObstacleId && !o.cleared);
    if (!obs) {
      h.targetObstacleId = null;
      h.workTimer = 0;
      h.workTotal = 0;
    } else if (dist(h.x, h.y, obs.x, obs.y) <= 1.65) {
      h.path = [];
      const def = OBSTACLE_DEFS[obs.kind];
      if (h.hearts < def.heartCost) {
        h.targetObstacleId = null;
        h.workTimer = 0;
        h.workTotal = 0;
        state.pendingEvents.push({ type: 'toast', message: 'Не хватает сердечек! Поспите в палатке.' });
      } else {
        h.workTotal = def.durationSec;
        h.workTimer += dt;
        if (h.workTimer >= def.durationSec) {
          h.workTimer = 0;
          h.workTotal = 0;
          h.hearts = Math.max(0, h.hearts - def.heartCost);
          obs.cleared = true;
          obs.regrowDaysLeft = def.category === 'tree' ? 2 : 0;
          state.stats.obstaclesCleared += 1;

          const space = Math.max(0, h.backpackCap - getBackpackUsed(h.backpack));
          const gained = Math.min(space, def.yieldAmount);
          if (gained > 0) h.backpack[def.yieldKind] += gained;
          const unit = def.yieldKind === 'wood' ? 'др.' : 'кам.';
          state.pendingEvents.push({
            type: def.category === 'tree' ? 'chop' : 'mine',
            message: `+${gained} ${unit}${gained < def.yieldAmount ? ' (рюкзак полон!)' : ''}`,
            x: obs.x,
            y: obs.y,
          });
          revealFog(state, obs.x, obs.y, 4.0);
          h.targetObstacleId = null;
        }
      }
    } else {
      h.workTimer = 0;
      h.workTotal = 0;
    }
  } else {
    h.workTimer = 0;
    h.workTotal = 0;
  }

  // Hero Combat Strikes
  if (h.targetBeastId && h.attackCooldown <= 0 && h.hearts > 0) {
    const idx = state.beasts.findIndex((b) => b.id === h.targetBeastId);
    if (idx >= 0) {
      const b = state.beasts[idx];
      const range = h.weaponTier >= 3 ? 2.8 : 1.65;
      if (dist(h.x, h.y, b.x, b.y) <= range) {
        h.attackCooldown = h.weaponTier >= 3 ? 0.75 : 0.95;
        b.hearts -= h.weaponTier;
        b.damagedOnDay = state.dayCount;
        b.hurtFlash = 0.28;
        state.pendingEvents.push({
          type: 'combat',
          message: `−${h.weaponTier}❤`,
          x: b.x,
          y: b.y,
        });
        if (b.hearts <= 0) {
          h.targetBeastId = null;
          killBeast(state, idx);
        }
      }
    }
  }

  tickBeasts(state, dt);
  tickFarm(state, dt);

  // Victory Check: Prosperous Island
  if (!state.endlessMode && state.phase === 'PLAYING') {
    const allFarmBuilt = state.farmBuildings.every((b) => b.level >= 1);
    if (allFarmBuilt && state.camp.campLevel >= 3 && state.tribe.level >= 3 && state.bridge.repaired) {
      state.phase = 'VICTORY';
      state.pendingEvents.push({
        type: 'victory',
        message: 'Остров расчищен, ферма и поселение процветают!',
      });
    }
  }
}

export function isWalkableAt(state: RunState, x: number, y: number): boolean {
  return isTileWalkable(state, Math.round(x), Math.round(y));
}
