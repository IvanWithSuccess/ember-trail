import { BaseKind, GearKind, ResourceKind, ResourceMap } from '../types.ts';

export interface BaseDef {
  kind: BaseKind;
  name: string;
  specialty: string;
  captureCost: Partial<ResourceMap>;
  upgradeCostLv2: Partial<ResourceMap>;
  upgradeCostLv3: Partial<ResourceMap>;
  workerCap: [number, number, number, number];
  fuelBurnMultiplier: number;
}

export const BASE_DEFS: Record<BaseKind, BaseDef> = {
  camp: {
    kind: 'camp',
    name: 'Старый лагерь',
    specialty: 'Стартовый штаб. Быстрее восстанавливает здоровье и тепло Героя.',
    captureCost: {},
    upgradeCostLv2: { wood: 6, materials: 4 },
    upgradeCostLv3: { wood: 10, materials: 8, pelts: 3 },
    workerCap: [0, 2, 4, 6],
    fuelBurnMultiplier: 1.0,
  },
  forest_house: {
    kind: 'forest_house',
    name: 'Дом лесника',
    specialty: 'Каменная печь: тратит в 2 раза меньше дров и коптит припасы.',
    captureCost: { wood: 5, materials: 3 },
    upgradeCostLv2: { wood: 8, materials: 5, pelts: 2 },
    upgradeCostLv3: { wood: 12, materials: 8, pelts: 4 },
    workerCap: [0, 2, 4, 6],
    fuelBurnMultiplier: 0.5,
  },
  crashed_plane: {
    kind: 'crashed_plane',
    name: 'Разбитый самолёт',
    specialty: 'Источник лома, мастерская снаряжения и радиосигнал потеряшек.',
    captureCost: { wood: 4, materials: 4 },
    upgradeCostLv2: { wood: 6, materials: 8, pelts: 2 },
    upgradeCostLv3: { wood: 10, materials: 12, fangs: 3 },
    workerCap: [0, 2, 4, 6],
    fuelBurnMultiplier: 0.9,
  },
  swamp_station: {
    kind: 'swamp_station',
    name: 'Станция на сваях',
    specialty: 'Болотный форпост: укрывает от сырости и удваивает сбор целебных трав.',
    captureCost: { wood: 6, materials: 4, pelts: 2 },
    upgradeCostLv2: { wood: 8, materials: 6, herbs: 4 },
    upgradeCostLv3: { wood: 12, materials: 10, pelts: 4 },
    workerCap: [0, 2, 4, 6],
    fuelBurnMultiplier: 0.85,
  },
  mountain_cabin: {
    kind: 'mountain_cabin',
    name: 'Домик в горах',
    specialty: 'Тёплая горная застава: усиленная печь и плавильня железной руды.',
    captureCost: { wood: 6, materials: 6, pelts: 2 },
    upgradeCostLv2: { wood: 8, materials: 6, iron: 4 },
    upgradeCostLv3: { wood: 12, materials: 10, iron: 6, pelts: 3 },
    workerCap: [0, 2, 4, 6],
    fuelBurnMultiplier: 0.6,
  },
  desert_bunker: {
    kind: 'desert_bunker',
    name: 'Бункер в оазисе',
    specialty: 'Бетонный форпост с конденсатором воды и мощной защитой от бурь.',
    captureCost: { wood: 6, materials: 8, iron: 4 },
    upgradeCostLv2: { materials: 10, iron: 6, relics: 2 },
    upgradeCostLv3: { materials: 14, iron: 10, relics: 4 },
    workerCap: [0, 2, 4, 6],
    fuelBurnMultiplier: 0.75,
  },
};

export interface GearRecipe {
  kind: GearKind;
  name: string;
  description: string;
  cost: Partial<ResourceMap>;
}

export const GEAR_RECIPES: Record<GearKind, GearRecipe> = {
  torch: {
    kind: 'torch',
    name: 'Походный факел',
    description: 'Согревает Героя в вылазках и даёт свет в тумане.',
    cost: { wood: 3, pelts: 1 },
  },
  spear: {
    kind: 'spear',
    name: 'Усиленное копьё',
    description: 'Увеличивает урон и дистанцию атаки в схватках.',
    cost: { wood: 3, materials: 4, fangs: 1 },
  },
  cloak: {
    kind: 'cloak',
    name: 'Меховая накидка',
    description: 'Снижает потерю тепла на 40% ночью, под дождём и в горах.',
    cost: { materials: 2, pelts: 3 },
  },
  swamp_boots: {
    kind: 'swamp_boots',
    name: 'Болотные сапоги',
    description: 'Убирают замедление в топях и защищают от ядовитой сырости.',
    cost: { materials: 3, pelts: 2, herbs: 2 },
  },
  heavy_pack: {
    kind: 'heavy_pack',
    name: 'Экспедиционный ранец',
    description: 'Увеличивает рюкзак до 40 мест и ускоряет добычу руды.',
    cost: { pelts: 3, iron: 3, materials: 3 },
  },
};

export const CANOPY_COST: Partial<ResourceMap> = { wood: 4, materials: 3 };

export const ALL_RESOURCE_KINDS: ResourceKind[] = [
  'wood',
  'food',
  'materials',
  'pelts',
  'fangs',
  'herbs',
  'iron',
  'relics',
];

export const RESOURCE_LABELS: Record<ResourceKind, string> = {
  wood: 'Дрова',
  food: 'Еда',
  materials: 'Материалы',
  pelts: 'Шкуры',
  fangs: 'Трофеи',
  herbs: 'Травы',
  iron: 'Железо',
  relics: 'Реликвии',
};

export function createEmptyResourceMap(): ResourceMap {
  return { wood: 0, food: 0, materials: 0, pelts: 0, fangs: 0, herbs: 0, iron: 0, relics: 0 };
}

export function getTotalCount(map: ResourceMap): number {
  let total = 0;
  for (const k of ALL_RESOURCE_KINDS) total += map[k];
  return total;
}

export function hasResources(pool: ResourceMap, cost: Partial<ResourceMap>): boolean {
  return ALL_RESOURCE_KINDS.every((k) => pool[k] >= (cost[k] ?? 0));
}

export function hasCombinedResources(a: ResourceMap, b: ResourceMap, cost: Partial<ResourceMap>): boolean {
  return ALL_RESOURCE_KINDS.every((k) => a[k] + b[k] >= (cost[k] ?? 0));
}

export function spendCombinedResources(primary: ResourceMap, fallback: ResourceMap, cost: Partial<ResourceMap>): void {
  for (const k of ALL_RESOURCE_KINDS) {
    let need = cost[k] ?? 0;
    if (need <= 0) continue;
    const fromPrimary = Math.min(primary[k], need);
    primary[k] -= fromPrimary;
    need -= fromPrimary;
    if (need > 0) {
      const fromFallback = Math.min(fallback[k], need);
      fallback[k] -= fromFallback;
    }
  }
}

export function formatCostText(cost: Partial<ResourceMap>): string {
  const short: Record<ResourceKind, string> = {
    wood: 'др.',
    food: 'ед.',
    materials: 'мат.',
    pelts: 'шк.',
    fangs: 'троф.',
    herbs: 'тр.',
    iron: 'жел.',
    relics: 'рел.',
  };
  const parts: string[] = [];
  for (const k of ALL_RESOURCE_KINDS) {
    if (cost[k]) parts.push(`${cost[k]} ${short[k]}`);
  }
  return parts.join(', ');
}
