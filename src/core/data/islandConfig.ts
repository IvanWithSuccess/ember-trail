import {
  BeastKind,
  CropKind,
  FarmBuildingKind,
  LivestockKind,
  ObstacleKind,
  ResourceKind,
  ResourceMap,
  ToolTier,
} from '../types.ts';

export interface ObstacleDef {
  kind: ObstacleKind;
  name: string;
  category: 'tree' | 'rock';
  requiredTier: ToolTier;
  heartCost: number;
  durationSec: number;
  yieldKind: ResourceKind;
  yieldAmount: number;
}

export const OBSTACLE_DEFS: Record<ObstacleKind, ObstacleDef> = {
  tree_s: {
    kind: 'tree_s',
    name: 'Малое дерево',
    category: 'tree',
    requiredTier: 1,
    heartCost: 1,
    durationSec: 0.85,
    yieldKind: 'wood',
    yieldAmount: 2,
  },
  tree_m: {
    kind: 'tree_m',
    name: 'Среднее дерево',
    category: 'tree',
    requiredTier: 2,
    heartCost: 2,
    durationSec: 1.7,
    yieldKind: 'wood',
    yieldAmount: 5,
  },
  tree_l: {
    kind: 'tree_l',
    name: 'Большое дерево',
    category: 'tree',
    requiredTier: 3,
    heartCost: 5,
    durationSec: 3.1,
    yieldKind: 'wood',
    yieldAmount: 12,
  },
  rock_s: {
    kind: 'rock_s',
    name: 'Малый камень',
    category: 'rock',
    requiredTier: 1,
    heartCost: 1,
    durationSec: 0.95,
    yieldKind: 'stone',
    yieldAmount: 2,
  },
  rock_m: {
    kind: 'rock_m',
    name: 'Средний камень',
    category: 'rock',
    requiredTier: 2,
    heartCost: 2,
    durationSec: 1.9,
    yieldKind: 'stone',
    yieldAmount: 5,
  },
  rock_l: {
    kind: 'rock_l',
    name: 'Большой валун',
    category: 'rock',
    requiredTier: 3,
    heartCost: 5,
    durationSec: 3.4,
    yieldKind: 'stone',
    yieldAmount: 12,
  },
};

export interface BeastDef {
  kind: BeastKind;
  name: string;
  maxHearts: number;
  speed: number;
  attackDamage: number;
  attackCooldownSec: number;
  sightRadius: number;
  peltDrop: number;
  meatDrop: number;
}

export const BEAST_DEFS: Record<BeastKind, BeastDef> = {
  fox: {
    kind: 'fox',
    name: 'Лесная лиса',
    maxHearts: 4,
    speed: 2.7,
    attackDamage: 1,
    attackCooldownSec: 1.35,
    sightRadius: 6.5,
    peltDrop: 1,
    meatDrop: 1,
  },
  wolf: {
    kind: 'wolf',
    name: 'Серый волк',
    maxHearts: 6,
    speed: 2.85,
    attackDamage: 1,
    attackCooldownSec: 1.15,
    sightRadius: 7.5,
    peltDrop: 2,
    meatDrop: 2,
  },
  bear: {
    kind: 'bear',
    name: 'Бурый медведь',
    maxHearts: 8,
    speed: 2.35,
    attackDamage: 2,
    attackCooldownSec: 1.45,
    sightRadius: 8.0,
    peltDrop: 3,
    meatDrop: 3,
  },
};

export const CAMPFIRE_RADII: Record<1 | 2 | 3 | 4, number> = {
  1: 5.5,
  2: 9.5,
  3: 14.5,
  4: 20.5,
};

export const CAMPFIRE_UPGRADE_COSTS: Record<2 | 3 | 4, Partial<ResourceMap>> = {
  2: { wood: 6, stone: 4 },
  3: { wood: 14, stone: 10, pelts: 2 },
  4: { wood: 24, stone: 18, pelts: 4 },
};

export const CAMP_LEVEL_NAMES: Record<1 | 2 | 3, string> = {
  1: 'Палатка',
  2: 'Лесная хижина',
  3: 'Островное поселение',
};

export const CAMP_UPGRADE_COSTS: Record<2 | 3, Partial<ResourceMap>> = {
  2: { wood: 16, stone: 10 },
  3: { wood: 30, stone: 24, goods: 4 },
};

export const BRIDGE_REPAIR_COST: Partial<ResourceMap> = {
  wood: 20,
  stone: 16,
  pelts: 4,
};

export const PACK_CAPACITIES: Record<ToolTier, number> = {
  1: 16,
  2: 32,
  3: 56,
};

export const WEAPON_NAMES: Record<ToolTier, string> = {
  1: 'Крепкая палка (1❤)',
  2: 'Охотничье копьё (2❤)',
  3: 'Боевой лук (3❤)',
};

export const AXE_NAMES: Record<ToolTier, string> = {
  1: 'Топор Ур.1 (малые)',
  2: 'Топор Ур.2 (средние)',
  3: 'Топор Ур.3 (большие)',
};

export const SHOVEL_NAMES: Record<ToolTier, string> = {
  1: 'Лопата Ур.1 (малые)',
  2: 'Лопата Ур.2 (средние)',
  3: 'Лопата Ур.3 (большие)',
};

export const UPGRADE_COSTS: Record<
  'axe' | 'shovel' | 'weapon' | 'pack' | 'hearts',
  Record<number, { cost: Partial<ResourceMap>; tribeLvl: 1 | 2 | 3; label: string }>
> = {
  axe: {
    2: { cost: { wood: 6, stone: 4 }, tribeLvl: 1, label: 'Топор Ур.2' },
    3: { cost: { wood: 14, stone: 12, pelts: 2 }, tribeLvl: 2, label: 'Топор Ур.3' },
  },
  shovel: {
    2: { cost: { wood: 5, stone: 5 }, tribeLvl: 1, label: 'Лопата Ур.2' },
    3: { cost: { wood: 12, stone: 14, pelts: 2 }, tribeLvl: 2, label: 'Лопата Ур.3' },
  },
  weapon: {
    2: { cost: { wood: 6, stone: 4, pelts: 2 }, tribeLvl: 1, label: 'Копьё (2❤ урон)' },
    3: { cost: { wood: 12, stone: 8, pelts: 5 }, tribeLvl: 2, label: 'Боевой лук (3❤ урон)' },
  },
  pack: {
    2: { cost: { wood: 6, pelts: 2 }, tribeLvl: 1, label: 'Рюкзак (32 места)' },
    3: { cost: { wood: 12, pelts: 5 }, tribeLvl: 2, label: 'Экспед. мешок (56 мест)' },
  },
  hearts: {
    6: { cost: { wood: 5, meat: 3, pelts: 2 }, tribeLvl: 1, label: '+2 Макс. Сердца (6❤)' },
    8: { cost: { stone: 8, meat: 5, pelts: 3 }, tribeLvl: 2, label: '+2 Макс. Сердца (8❤)' },
    10: { cost: { wood: 14, stone: 10, goods: 3 }, tribeLvl: 3, label: '+2 Макс. Сердца (10❤)' },
  },
};

export const CROP_DEFS: Record<
  CropKind,
  { name: string; seedCost: Partial<ResourceMap>; growSec: number; harvestYield: number; tribeLvl: 1 | 2 | 3 }
> = {
  potato: { name: 'Картошка', seedCost: { wood: 3 }, growSec: 12, harvestYield: 3, tribeLvl: 1 },
  wheat: { name: 'Пшеница', seedCost: { wood: 4, stone: 2 }, growSec: 16, harvestYield: 4, tribeLvl: 2 },
  corn: { name: 'Кукуруза', seedCost: { wood: 5, pelts: 1 }, growSec: 20, harvestYield: 5, tribeLvl: 2 },
};

export const LIVESTOCK_DEFS: Record<
  LivestockKind,
  { name: string; buyCost: Partial<ResourceMap>; prodSec: number; meatYield: number; tribeLvl: 1 | 2 | 3 }
> = {
  chicken: { name: 'Курица', buyCost: { wood: 5, crops: 2 }, prodSec: 14, meatYield: 2, tribeLvl: 2 },
  pig: { name: 'Свинья', buyCost: { wood: 8, pelts: 2, crops: 3 }, prodSec: 18, meatYield: 4, tribeLvl: 2 },
  cow: { name: 'Корова', buyCost: { wood: 12, stone: 6, crops: 4 }, prodSec: 22, meatYield: 6, tribeLvl: 3 },
};

export const FARM_BUILDING_DEFS: Record<
  FarmBuildingKind,
  { name: string; desc: string; lv1Cost: Partial<ResourceMap>; lv2Cost: Partial<ResourceMap> }
> = {
  barn: {
    name: 'Амбар',
    desc: 'Хранит и приумножает урожай с грядок (+2 урожая за сбор).',
    lv1Cost: { wood: 12, stone: 6 },
    lv2Cost: { wood: 20, stone: 14 },
  },
  bakery: {
    name: 'Пекарня',
    desc: 'Выпекает хлеб и пироги из урожая (4 урожая → 2 изделия).',
    lv1Cost: { wood: 10, stone: 10 },
    lv2Cost: { wood: 18, stone: 16, goods: 2 },
  },
  butchery: {
    name: 'Мясодельная',
    desc: 'Готовит копчёности из мяса скота (3 мяса → 2 изделия).',
    lv1Cost: { wood: 12, stone: 8, pelts: 2 },
    lv2Cost: { wood: 20, stone: 14, goods: 3 },
  },
};

export function createEmptyResources(): ResourceMap {
  return { wood: 0, stone: 0, pelts: 0, meat: 0, crops: 0, feed: 0, goods: 0 };
}

export function getBackpackUsed(map: ResourceMap): number {
  return map.wood + map.stone + map.pelts + map.meat + map.crops + map.feed + map.goods;
}

export function hasResources(pool: ResourceMap, cost: Partial<ResourceMap>): boolean {
  return (
    pool.wood >= (cost.wood ?? 0) &&
    pool.stone >= (cost.stone ?? 0) &&
    pool.pelts >= (cost.pelts ?? 0) &&
    pool.meat >= (cost.meat ?? 0) &&
    pool.crops >= (cost.crops ?? 0) &&
    pool.feed >= (cost.feed ?? 0) &&
    pool.goods >= (cost.goods ?? 0)
  );
}

export function hasCombinedResources(a: ResourceMap, b: ResourceMap, cost: Partial<ResourceMap>): boolean {
  return (
    a.wood + b.wood >= (cost.wood ?? 0) &&
    a.stone + b.stone >= (cost.stone ?? 0) &&
    a.pelts + b.pelts >= (cost.pelts ?? 0) &&
    a.meat + b.meat >= (cost.meat ?? 0) &&
    a.crops + b.crops >= (cost.crops ?? 0) &&
    a.feed + b.feed >= (cost.feed ?? 0) &&
    a.goods + b.goods >= (cost.goods ?? 0)
  );
}

export function spendCombinedResources(primary: ResourceMap, fallback: ResourceMap, cost: Partial<ResourceMap>): void {
  const keys: ResourceKind[] = ['wood', 'stone', 'pelts', 'meat', 'crops', 'feed', 'goods'];
  for (const k of keys) {
    let need = cost[k] ?? 0;
    if (need <= 0) continue;
    const fromA = Math.min(primary[k], need);
    primary[k] -= fromA;
    need -= fromA;
    if (need > 0) {
      const fromB = Math.min(fallback[k], need);
      fallback[k] -= fromB;
    }
  }
}

export function addResources(target: ResourceMap, add: Partial<ResourceMap>): void {
  const keys: ResourceKind[] = ['wood', 'stone', 'pelts', 'meat', 'crops', 'feed', 'goods'];
  for (const k of keys) {
    if (add[k]) target[k] += add[k]!;
  }
}

export function formatCost(cost: Partial<ResourceMap>): string {
  const names: Record<ResourceKind, string> = {
    wood: 'др.',
    stone: 'кам.',
    pelts: 'шк.',
    meat: 'мяс.',
    crops: 'урож.',
    feed: 'корм',
    goods: 'изд.',
  };
  const parts: string[] = [];
  for (const k of Object.keys(names) as ResourceKind[]) {
    if (cost[k]) parts.push(`${cost[k]} ${names[k]}`);
  }
  return parts.join(', ');
}

