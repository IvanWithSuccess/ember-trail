import {
  CROP_DEFS,
  hasCombinedResources,
  LIVESTOCK_DEFS,
  PACK_CAPACITIES,
  spendCombinedResources,
  UPGRADE_COSTS,
} from '../data/islandConfig.ts';
import { CropKind, LivestockKind, RunState, ToolTier } from '../types.ts';
import { dist } from './pathfinding.ts';

function addTribeXp(state: RunState, xp: number): void {
  state.tribe.xp += xp;
  state.stats.tradesDone += 1;
  if (state.tribe.level < 3 && state.tribe.xp >= state.tribe.nextLevelXp) {
    state.tribe.level = (state.tribe.level + 1) as 2 | 3;
    state.tribe.nextLevelXp += 6;
    state.pendingEvents.push({
      type: 'upgrade',
      message: `Племя выросло до Уровня ${state.tribe.level}! Открыты новые товары.`,
      x: state.tribe.x,
      y: state.tribe.y,
    });
  }
}

function checkAtTribe(state: RunState): boolean {
  if (!state.tribe.discovered) {
    state.pendingEvents.push({ type: 'toast', message: 'Сначала прорубитесь через лес к Племени!' });
    return false;
  }
  if (dist(state.hero.x, state.hero.y, state.tribe.x, state.tribe.y) > 5.5) {
    state.pendingEvents.push({ type: 'toast', message: 'Подойдите к Племени для торговли!' });
    return false;
  }
  return true;
}

export function buyUpgrade(
  state: RunState,
  target: 'axe' | 'shovel' | 'weapon' | 'pack' | 'hearts',
): void {
  if (!checkAtTribe(state)) return;
  const h = state.hero;

  const nextLevel =
    target === 'axe'
      ? h.axeTier + 1
      : target === 'shovel'
        ? h.shovelTier + 1
        : target === 'weapon'
          ? h.weaponTier + 1
          : target === 'pack'
            ? h.packLevel + 1
            : h.maxHearts + 2;

  const spec = UPGRADE_COSTS[target][nextLevel];
  if (!spec) return;

  if (state.tribe.level < spec.tribeLvl) {
    state.pendingEvents.push({
      type: 'toast',
      message: `Требуется Племя Ур.${spec.tribeLvl} (торгуйте, чтобы племя росло)!`,
    });
    return;
  }

  if (!hasCombinedResources(h.backpack, state.camp.storage, spec.cost)) {
    state.pendingEvents.push({ type: 'toast', message: 'Недостаточно ресурсов для покупки!' });
    return;
  }
  spendCombinedResources(h.backpack, state.camp.storage, spec.cost);

  if (target === 'axe') h.axeTier = nextLevel as ToolTier;
  else if (target === 'shovel') h.shovelTier = nextLevel as ToolTier;
  else if (target === 'weapon') h.weaponTier = nextLevel as ToolTier;
  else if (target === 'pack') {
    h.packLevel = nextLevel as ToolTier;
    h.backpackCap = PACK_CAPACITIES[h.packLevel];
  } else if (target === 'hearts') {
    h.maxHearts = nextLevel;
    h.hearts = Math.min(h.maxHearts, h.hearts + 2);
  }

  addTribeXp(state, 2);
  state.pendingEvents.push({
    type: 'upgrade',
    message: `Куплено: ${spec.label}!`,
    x: state.tribe.x,
    y: state.tribe.y,
  });
}

export function tradeGoods(
  state: RunState,
  kind: 'wood_to_stone' | 'stone_to_wood' | 'pelts_to_goods',
): void {
  if (!checkAtTribe(state)) return;
  const h = state.hero;

  if (kind === 'wood_to_stone') {
    if (!hasCombinedResources(h.backpack, state.camp.storage, { wood: 4 })) {
      state.pendingEvents.push({ type: 'toast', message: 'Нужно 4 дерева!' });
      return;
    }
    spendCombinedResources(h.backpack, state.camp.storage, { wood: 4 });
    h.backpack.stone += 3;
    addTribeXp(state, 1);
    state.pendingEvents.push({ type: 'trade', message: 'Обмен: 4 др. → 3 кам.', x: state.tribe.x, y: state.tribe.y });
  } else if (kind === 'stone_to_wood') {
    if (!hasCombinedResources(h.backpack, state.camp.storage, { stone: 4 })) {
      state.pendingEvents.push({ type: 'toast', message: 'Нужно 4 камня!' });
      return;
    }
    spendCombinedResources(h.backpack, state.camp.storage, { stone: 4 });
    h.backpack.wood += 4;
    addTribeXp(state, 1);
    state.pendingEvents.push({ type: 'trade', message: 'Обмен: 4 кам. → 4 др.', x: state.tribe.x, y: state.tribe.y });
  } else {
    if (!hasCombinedResources(h.backpack, state.camp.storage, { pelts: 2 })) {
      state.pendingEvents.push({ type: 'toast', message: 'Нужно 2 шкуры!' });
      return;
    }
    spendCombinedResources(h.backpack, state.camp.storage, { pelts: 2 });
    h.backpack.goods += 1;
    addTribeXp(state, 1);
    state.pendingEvents.push({ type: 'trade', message: 'Обмен: 2 шк. → 1 изд.', x: state.tribe.x, y: state.tribe.y });
  }
}

export function buySeed(state: RunState, crop: CropKind): void {
  if (!checkAtTribe(state)) return;
  const def = CROP_DEFS[crop];
  if (state.tribe.level < def.tribeLvl) {
    state.pendingEvents.push({ type: 'toast', message: `Нужно Племя Ур.${def.tribeLvl}!` });
    return;
  }
  if (!hasCombinedResources(state.hero.backpack, state.camp.storage, def.seedCost)) {
    state.pendingEvents.push({ type: 'toast', message: 'Недостаточно ресурсов для семян!' });
    return;
  }
  spendCombinedResources(state.hero.backpack, state.camp.storage, def.seedCost);
  state.seeds[crop] += 2;
  addTribeXp(state, 1);
  state.pendingEvents.push({ type: 'trade', message: `Куплены семена: ${def.name} (+2)`, x: state.tribe.x, y: state.tribe.y });
}

export function buyAnimal(state: RunState, animal: LivestockKind): void {
  if (!checkAtTribe(state)) return;
  const def = LIVESTOCK_DEFS[animal];
  const pen = state.pens.find((p) => p.kind === animal);
  if (!pen || pen.owned >= pen.maxOwned) return;
  if (state.tribe.level < def.tribeLvl) {
    state.pendingEvents.push({ type: 'toast', message: `Нужно Племя Ур.${def.tribeLvl}!` });
    return;
  }
  if (!hasCombinedResources(state.hero.backpack, state.camp.storage, def.buyCost)) {
    state.pendingEvents.push({ type: 'toast', message: 'Недостаточно ресурсов для покупки скота!' });
    return;
  }
  spendCombinedResources(state.hero.backpack, state.camp.storage, def.buyCost);
  pen.owned += 1;
  addTribeXp(state, 2);
  state.pendingEvents.push({ type: 'trade', message: `Куплен скот: ${def.name}!`, x: state.tribe.x, y: state.tribe.y });
}
