import { BiomeKind } from '../types.ts';

export interface BiomeDef {
  kind: BiomeKind;
  name: string;
  coldMultiplier: number;
  mudSlowFactor: number;
  description: string;
}

export const BIOME_DEFS: Record<BiomeKind, BiomeDef> = {
  forest: {
    kind: 'forest',
    name: 'Хвойный лес',
    coldMultiplier: 1.0,
    mudSlowFactor: 1.0,
    description: 'Умеренный лесной ореол со старыми тропами, дичью и обломками самолёта.',
  },
  swamp: {
    kind: 'swamp',
    name: 'Туманные болота',
    coldMultiplier: 1.35,
    mudSlowFactor: 0.65,
    description: 'Вязкие топи и ядовитый туман; богаты целебными травами и вепрями.',
  },
  mountains: {
    kind: 'mountains',
    name: 'Горный хребет',
    coldMultiplier: 1.85,
    mudSlowFactor: 0.88,
    description: 'Суровый мороз, заснеженные скалы, железная руда и горные медведи.',
  },
  desert: {
    kind: 'desert',
    name: 'Пустынный каньон',
    coldMultiplier: 1.25,
    mudSlowFactor: 0.88,
    description: 'Древние руины с реликвиями, скорпионы и разрушительные пыльные бури.',
  },
};
