import { CrossingKind, ResourceMap, TileKind } from '../types.ts';

export interface CrossingDef {
  kind: CrossingKind;
  name: string;
  description: string;
  cost: Partial<ResourceMap>;
  blockedTile: TileKind;
  openTile: TileKind;
}

export const CROSSING_DEFS: Record<CrossingKind, CrossingDef> = {
  bridge: {
    kind: 'bridge',
    name: 'Разрушенный мост',
    description: 'Открывает переход через реку в Туманные болота.',
    cost: { wood: 8, materials: 6, pelts: 2 },
    blockedTile: 'bridge_broken',
    openTile: 'bridge_built',
  },
  pass: {
    kind: 'pass',
    name: 'Горный перевал',
    description: 'Расчистка завала открывает дорогу в Горный хребет.',
    cost: { wood: 6, materials: 8, pelts: 2 },
    blockedTile: 'pass_blocked',
    openTile: 'pass_built',
  },
  tunnel: {
    kind: 'tunnel',
    name: 'Обвалившийся туннель',
    description: 'Укрепление свода открывает путь с гор в Пустынный каньон.',
    cost: { wood: 6, materials: 8, iron: 4 },
    blockedTile: 'tunnel_collapsed',
    openTile: 'tunnel_open',
  },
};
