import { CreatureKind, ResourceMap } from '../types.ts';

export interface CreatureDef {
  kind: CreatureKind;
  name: string;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackCooldownSec: number;
  sightRadius: number;
  fireFearRadius: number;
  loot: Partial<ResourceMap>;
  lootLabel: string;
}

export const CREATURE_DEFS: Record<CreatureKind, CreatureDef> = {
  fox: {
    kind: 'fox',
    name: 'Лесная лиса',
    maxHp: 22,
    speed: 3.05,
    attackDamage: 7,
    attackCooldownSec: 1.4,
    sightRadius: 7.5,
    fireFearRadius: 3.5,
    loot: { food: 2, pelts: 1 },
    lootLabel: 'Мясо + Лисий мех',
  },
  lone_wolf: {
    kind: 'lone_wolf',
    name: 'Волк-одиночка',
    maxHp: 45,
    speed: 2.7,
    attackDamage: 14,
    attackCooldownSec: 1.3,
    sightRadius: 9.5,
    fireFearRadius: 4.5,
    loot: { food: 3, pelts: 1, fangs: 1 },
    lootLabel: 'Мясо + Шкура + Клык',
  },
  boar: {
    kind: 'boar',
    name: 'Болотный вепрь',
    maxHp: 68,
    speed: 2.45,
    attackDamage: 18,
    attackCooldownSec: 1.5,
    sightRadius: 8.5,
    fireFearRadius: 3.0,
    loot: { food: 4, pelts: 2, fangs: 1 },
    lootLabel: 'Жирное мясо + 2 Шкуры + Клык',
  },
  bear: {
    kind: 'bear',
    name: 'Горный медведь',
    maxHp: 96,
    speed: 2.25,
    attackDamage: 24,
    attackCooldownSec: 1.65,
    sightRadius: 9.0,
    fireFearRadius: 2.5,
    loot: { food: 6, pelts: 3, fangs: 2 },
    lootLabel: 'Мясо + 3 Шкуры + 2 Когтя',
  },
  scorpion: {
    kind: 'scorpion',
    name: 'Скорпион каньона',
    maxHp: 58,
    speed: 2.85,
    attackDamage: 19,
    attackCooldownSec: 1.25,
    sightRadius: 9.5,
    fireFearRadius: 2.0,
    loot: { materials: 2, fangs: 2, herbs: 1 },
    lootLabel: 'Хитин + 2 Жала + Яд',
  },
  zombie: {
    kind: 'zombie',
    name: 'Заражённый',
    maxHp: 52,
    speed: 1.75,
    attackDamage: 15,
    attackCooldownSec: 1.5,
    sightRadius: 11.0,
    fireFearRadius: 0,
    loot: { materials: 2, fangs: 1 },
    lootLabel: 'Ржавый лом + Жетон',
  },
  raider: {
    kind: 'raider',
    name: 'Воин племени',
    maxHp: 64,
    speed: 2.65,
    attackDamage: 16,
    attackCooldownSec: 1.35,
    sightRadius: 12.0,
    fireFearRadius: 0,
    loot: { food: 2, materials: 2, fangs: 1 },
    lootLabel: 'Припасы + Трофей',
  },
  marauder: {
    kind: 'marauder',
    name: 'Мятежник-мародёр',
    maxHp: 56,
    speed: 2.55,
    attackDamage: 15,
    attackCooldownSec: 1.4,
    sightRadius: 11.5,
    fireFearRadius: 0,
    loot: { food: 2, wood: 2, materials: 2 },
    lootLabel: 'Отнятые припасы',
  },
};
