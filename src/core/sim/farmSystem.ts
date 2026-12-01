import {
  CROP_DEFS,
  FARM_BUILDING_DEFS,
  getBackpackUsed,
  hasCombinedResources,
  LIVESTOCK_DEFS,
  spendCombinedResources,
} from '../data/islandConfig.ts';
import { CropKind, FarmBuildingKind, LivestockKind, RunState } from '../types.ts';

function addCropOrGoods(state: RunState, kind: 'crops' | 'meat' | 'goods', amount: number): void {
  const space = Math.max(0, state.hero.backpackCap - getBackpackUsed(state.hero.backpack));
  const toPack = Math.min(space, amount);
  state.hero.backpack[kind] += toPack;
  const rem = amount - toPack;
  if (rem > 0) state.camp.storage[kind] += rem;
}

export function plantPlot(state: RunState, plotId: string, crop: CropKind): void {
  if (!state.bridge.repaired) {
    state.pendingEvents.push({ type: 'toast', message: 'Сначала почините мост на остров с фермой!' });
    return;
  }
  const plot = state.farmPlots.find((p) => p.id === plotId);
  if (!plot || plot.crop !== null) return;
  if (state.seeds[crop] <= 0) {
    state.pendingEvents.push({ type: 'toast', message: `Нет семян (${CROP_DEFS[crop].name}). Купите у Племени!` });
    return;
  }
  state.seeds[crop] -= 1;
  plot.crop = crop;
  plot.watered = false;
  plot.growthSec = 0;
  plot.growthTotalSec = CROP_DEFS[crop].growSec;
  plot.ready = false;
  state.pendingEvents.push({
    type: 'farm',
    message: `Посажена ${CROP_DEFS[crop].name}. Полейте грядку!`,
    x: plot.x,
    y: plot.y,
  });
}

export function waterPlot(state: RunState, plotId: string): void {
  const plot = state.farmPlots.find((p) => p.id === plotId);
  if (!plot || !plot.crop || plot.watered || plot.ready) return;
  plot.watered = true;
  state.pendingEvents.push({ type: 'farm', message: 'Грядка полита!', x: plot.x, y: plot.y });
}

export function harvestPlot(state: RunState, plotId: string): void {
  const plot = state.farmPlots.find((p) => p.id === plotId);
  if (!plot || !plot.crop || !plot.ready) return;
  const barn = state.farmBuildings.find((b) => b.kind === 'barn');
  const bonus = barn ? barn.level * 2 : 0;
  const total = CROP_DEFS[plot.crop].harvestYield + bonus;

  addCropOrGoods(state, 'crops', total);
  state.stats.harvests += 1;
  state.pendingEvents.push({
    type: 'farm',
    message: `Собран урожай: +${total} ур.!`,
    x: plot.x,
    y: plot.y,
  });

  plot.crop = null;
  plot.watered = false;
  plot.growthSec = 0;
  plot.growthTotalSec = 0;
  plot.ready = false;
}

export function feedPen(state: RunState, animal: LivestockKind): void {
  if (!state.bridge.repaired) return;
  const pen = state.pens.find((p) => p.kind === animal);
  if (!pen || pen.owned <= 0 || pen.fed) return;
  if (!hasCombinedResources(state.hero.backpack, state.camp.storage, { crops: 1 })) {
    state.pendingEvents.push({ type: 'toast', message: 'Нужен 1 урожай, чтобы покормить скот!' });
    return;
  }
  spendCombinedResources(state.hero.backpack, state.camp.storage, { crops: 1 });
  pen.fed = true;
  pen.prodTimerSec = LIVESTOCK_DEFS[animal].prodSec;
  state.pendingEvents.push({
    type: 'farm',
    message: `${LIVESTOCK_DEFS[animal].name} накормлен!`,
    x: pen.x,
    y: pen.y,
  });
}

export function collectPen(state: RunState, animal: LivestockKind): void {
  const pen = state.pens.find((p) => p.kind === animal);
  if (!pen || pen.prodReady <= 0) return;
  const amt = pen.prodReady;
  pen.prodReady = 0;
  addCropOrGoods(state, 'meat', amt);
  state.pendingEvents.push({
    type: 'farm',
    message: `Собрано с загона: +${amt} мяс.!`,
    x: pen.x,
    y: pen.y,
  });
}

export function buildFarmBuilding(state: RunState, kind: FarmBuildingKind): void {
  if (!state.bridge.repaired) {
    state.pendingEvents.push({ type: 'toast', message: 'Сначала почините мост на ферму!' });
    return;
  }
  const bld = state.farmBuildings.find((b) => b.kind === kind);
  if (!bld || bld.level >= 2) return;
  const def = FARM_BUILDING_DEFS[kind];
  const cost = bld.level === 0 ? def.lv1Cost : def.lv2Cost;

  if (!hasCombinedResources(state.hero.backpack, state.camp.storage, cost)) {
    state.pendingEvents.push({ type: 'toast', message: `Недостаточно ресурсов для: ${def.name}.` });
    return;
  }
  spendCombinedResources(state.hero.backpack, state.camp.storage, cost);
  bld.level = (bld.level + 1) as 1 | 2;
  state.pendingEvents.push({
    type: 'upgrade',
    message: `${def.name} построена (Ур.${bld.level})!`,
    x: bld.x,
    y: bld.y,
  });
}

export function produceFarmGoods(state: RunState, kind: 'bread' | 'smoked_meat'): void {
  if (!state.bridge.repaired) return;
  if (kind === 'bread') {
    const bakery = state.farmBuildings.find((b) => b.kind === 'bakery');
    if (!bakery || bakery.level < 1) return;
    if (!hasCombinedResources(state.hero.backpack, state.camp.storage, { crops: 4 })) {
      state.pendingEvents.push({ type: 'toast', message: 'Нужно 4 урожая для выпечки!' });
      return;
    }
    spendCombinedResources(state.hero.backpack, state.camp.storage, { crops: 4 });
    const out = bakery.level >= 2 ? 3 : 2;
    addCropOrGoods(state, 'goods', out);
    state.stats.goodsCrafted += out;
    state.pendingEvents.push({ type: 'farm', message: `Пекарня: +${out} изд. (хлеб)!`, x: bakery.x, y: bakery.y });
    return;
  }

  const butchery = state.farmBuildings.find((b) => b.kind === 'butchery');
  if (!butchery || butchery.level < 1) return;
  if (!hasCombinedResources(state.hero.backpack, state.camp.storage, { meat: 3 })) {
    state.pendingEvents.push({ type: 'toast', message: 'Нужно 3 мяса для мясодельной!' });
    return;
  }
  spendCombinedResources(state.hero.backpack, state.camp.storage, { meat: 3 });
  const out = butchery.level >= 2 ? 3 : 2;
  addCropOrGoods(state, 'goods', out);
  state.stats.goodsCrafted += out;
  state.pendingEvents.push({ type: 'farm', message: `Мясодельная: +${out} изд.!`, x: butchery.x, y: butchery.y });
}

export function tickFarm(state: RunState, dt: number): void {
  if (!state.bridge.repaired) return;

  for (const plot of state.farmPlots) {
    if (!plot.crop || !plot.watered || plot.ready) continue;
    plot.growthSec += dt;
    if (plot.growthSec >= plot.growthTotalSec) {
      plot.ready = true;
    }
  }

  for (const pen of state.pens) {
    if (pen.owned <= 0 || !pen.fed) continue;
    pen.prodTimerSec -= dt;
    if (pen.prodTimerSec <= 0) {
      pen.fed = false;
      pen.prodReady += LIVESTOCK_DEFS[pen.kind].meatYield * pen.owned;
    }
  }
}

