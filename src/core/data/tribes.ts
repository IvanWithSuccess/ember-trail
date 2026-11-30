import { BiomeKind, ResourceKind, ResourceMap } from '../types.ts';

export interface TribeTradeOffer {
  id: string;
  label: string;
  give: ResourceKind;
  giveAmount: number;
  get: ResourceKind;
  getAmount: number;
}

export interface TribeConfig {
  id: string;
  name: string;
  biome: BiomeKind;
  initialReputation: number;
  captiveCost: Partial<ResourceMap>;
  guideCost: Partial<ResourceMap>;
  guideNamePrefix: string;
  guideSpecialty: string;
  offers: TribeTradeOffer[];
}

export const TRIBE_DEFS: Record<BiomeKind, TribeConfig> = {
  forest: {
    id: 'tribe_forest',
    name: 'Лесные охотники',
    biome: 'forest',
    initialReputation: 58,
    captiveCost: { fangs: 2, food: 3 },
    guideCost: { fangs: 3, pelts: 2 },
    guideNamePrefix: 'Следопыт',
    guideSpecialty: 'Быстро патрулирует лес и защищает караваны.',
    offers: [
      { id: 'f_iron', label: '2 трофея → 3 железа', give: 'fangs', giveAmount: 2, get: 'iron', getAmount: 3 },
      { id: 'f_food', label: '2 шкуры → 5 еды', give: 'pelts', giveAmount: 2, get: 'food', getAmount: 5 },
      { id: 'f_wood', label: '1 трофей → 6 дров', give: 'fangs', giveAmount: 1, get: 'wood', getAmount: 6 },
    ],
  },
  swamp: {
    id: 'tribe_swamp',
    name: 'Болотный клан',
    biome: 'swamp',
    initialReputation: 48,
    captiveCost: { fangs: 3, herbs: 3 },
    guideCost: { fangs: 3, herbs: 2 },
    guideNamePrefix: 'Топяной',
    guideSpecialty: 'Проводник болот: не вязнет в топях без сапог.',
    offers: [
      { id: 's_herbs', label: '2 трофея → 5 трав', give: 'fangs', giveAmount: 2, get: 'herbs', getAmount: 5 },
      { id: 's_pelts', label: '3 травы → 3 шкуры', give: 'herbs', giveAmount: 3, get: 'pelts', getAmount: 3 },
      { id: 's_mat', label: '2 трофея → 4 мат.', give: 'fangs', giveAmount: 2, get: 'materials', getAmount: 4 },
    ],
  },
  mountains: {
    id: 'tribe_mountains',
    name: 'Горцы-рудокопы',
    biome: 'mountains',
    initialReputation: 45,
    captiveCost: { fangs: 4, pelts: 3 },
    guideCost: { fangs: 4, pelts: 2 },
    guideNamePrefix: 'Горец',
    guideSpecialty: 'Горный проводник: устойчив к метелям и высокогорному холоду.',
    offers: [
      { id: 'm_iron', label: '2 трофея → 4 железа', give: 'fangs', giveAmount: 2, get: 'iron', getAmount: 4 },
      { id: 'm_mat', label: '2 железа → 6 мат.', give: 'iron', giveAmount: 2, get: 'materials', getAmount: 6 },
      { id: 'm_pelt', label: '2 реликвии → 5 шкур', give: 'relics', giveAmount: 2, get: 'pelts', getAmount: 5 },
    ],
  },
  desert: {
    id: 'tribe_desert',
    name: 'Кочевники каньона',
    biome: 'desert',
    initialReputation: 46,
    captiveCost: { fangs: 4, food: 4 },
    guideCost: { relics: 2, food: 3 },
    guideNamePrefix: 'Кочевник',
    guideSpecialty: 'Проводник барханов: легко переносит бури и носит грузы через туннель.',
    offers: [
      { id: 'd_rel', label: '3 трофея → 2 реликвии', give: 'fangs', giveAmount: 3, get: 'relics', getAmount: 2 },
      { id: 'd_food', label: '1 реликвия → 6 еды', give: 'relics', giveAmount: 1, get: 'food', getAmount: 6 },
      { id: 'd_iron', label: '2 реликвии → 6 железа', give: 'relics', giveAmount: 2, get: 'iron', getAmount: 6 },
    ],
  },
};

