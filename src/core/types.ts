export type ResourceKind =
  | 'wood'
  | 'food'
  | 'materials'
  | 'pelts'
  | 'fangs'
  | 'herbs'
  | 'iron'
  | 'relics';

export type ResourceMap = Record<ResourceKind, number>;

export type BiomeKind = 'forest' | 'swamp' | 'mountains' | 'desert';

export type TileKind =
  | 'grass'
  | 'pine_floor'
  | 'clearing'
  | 'path'
  | 'swamp_mud'
  | 'swamp_grass'
  | 'snow'
  | 'rock_floor'
  | 'sand'
  | 'scorched'
  | 'water'
  | 'rock_wall'
  | 'bridge_broken'
  | 'bridge_built'
  | 'pass_blocked'
  | 'pass_built'
  | 'tunnel_collapsed'
  | 'tunnel_open';

export type ResourceNodeKind =
  | 'twigs'
  | 'tree'
  | 'berry_bush'
  | 'stone'
  | 'scrap'
  | 'herb_patch'
  | 'iron_vein'
  | 'relic_ruin';

export type BaseKind =
  | 'camp'
  | 'forest_house'
  | 'crashed_plane'
  | 'swamp_station'
  | 'mountain_cabin'
  | 'desert_bunker';

export type OrderKind = 'wood' | 'food' | 'materials' | 'herbs' | 'iron' | 'hunt';

export type CrossingKind = 'bridge' | 'pass' | 'tunnel';

export type GearKind = 'torch' | 'spear' | 'cloak' | 'swamp_boots' | 'heavy_pack';

export type CreatureKind =
  | 'fox'
  | 'lone_wolf'
  | 'boar'
  | 'bear'
  | 'scorpion'
  | 'zombie'
  | 'raider'
  | 'marauder';

export type WeatherKind = 'clear' | 'rain' | 'fog' | 'blizzard' | 'sandstorm';

export type GamePhase = 'PLAYING' | 'VICTORY' | 'SCORCHED_EARTH' | 'GAME_OVER';

export type TutorialStep =
  | 'gather_twigs'
  | 'light_fire'
  | 'rescue_scientist'
  | 'create_order'
  | 'repair_bridge'
  | 'done';

export interface GridPoint {
  x: number;
  y: number;
}

export interface HeroGear {
  spear: boolean;
  torch: boolean;
  cloak: boolean;
  swamp_boots: boolean;
  heavy_pack: boolean;
}

export interface HeroState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  warmth: number;
  maxWarmth: number;
  hunger: number;
  maxHunger: number;
  speed: number;
  path: GridPoint[];
  targetNodeId: string | null;
  targetTouristId: string | null;
  targetPredatorId: string | null;
  targetLootId: string | null;
  attackCooldown: number;
  gatherProgress: number;
  gatherTotal: number;
  gear: HeroGear;
  backpack: ResourceMap;
  backpackCapacity: number;
  hurtFlash: number;
}

export interface WorkOrder {
  id: string;
  kind: OrderKind;
  targetAmount: number;
  completedAmount: number;
}

export interface BaseState {
  id: string;
  kind: BaseKind;
  name: string;
  biome: BiomeKind;
  x: number;
  y: number;
  level: 0 | 1 | 2 | 3; // 0 = ruined/uncaptured
  hearthLit: boolean;
  hearthFuel: number;
  maxHearthFuel: number;
  lightRadius: number;
  storage: ResourceMap;
  orders: WorkOrder[];
  guardCount: number;
  hasCanopy: boolean;
  hp: number;
  maxHp: number;
}

export interface CrossingState {
  id: string;
  kind: CrossingKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  repaired: boolean;
  cost: Partial<ResourceMap>;
  delivered: Partial<ResourceMap>;
}

export interface WorkerState {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  warmth: number;
  hunger: number;
  baseId: string;
  isGuard: boolean;
  isGuide: boolean;
  homeBiome?: BiomeKind;
  courierRouteId?: string | null;
  assignedNodeId: string | null;
  assignedPredatorId: string | null;
  carrying: { kind: ResourceKind; amount: number } | null;
  path: GridPoint[];
  workTimer: number;
  workTotal: number;
  attackCooldown: number;
  fleeing: boolean;
}

export interface CourierRoute {
  id: string;
  fromBaseId: string;
  toTargetId: string; // base id or crossing id
  targetType: 'base' | 'crossing';
  resource: ResourceKind;
  workerId: string | null;
  phase: 'to_source' | 'to_dest';
}

export interface TribeState {
  id: string;
  name: string;
  biome: BiomeKind;
  x: number;
  y: number;
  reputation: number; // 0..100 (<25 hostile, >=60 friendly)
  captiveScientistId: string | null;
  captiveRansomed: boolean;
  captiveCost: Partial<ResourceMap>;
  guideCost: Partial<ResourceMap>;
  guidesHired: number;
  maxGuides: number;
  raidCooldownSec: number;
}

export interface GameAlert {
  id: string;
  kind: 'base_attack' | 'courier_attack' | 'tribe_raid' | 'horde' | 'schism' | 'depleted';
  severity: 'warn' | 'crit';
  message: string;
  x: number;
  y: number;
  createdAtSec: number;
}

export interface CollapseState {
  pressure: number; // 0..100+
  cohesion: number; // 0..100
  nextHordeSec: number;
  depletedNodesCount: number;
  peakWorkers: number;
  peakBases: number;
  schismsCount: number;
  raidsSurvived: number;
  terrainDirty: boolean;
}

export interface LostScientistState {
  id: string;
  name: string;
  biome: BiomeKind;
  x: number;
  y: number;
  captiveOfTribeId?: string | null;
  rescued: boolean;
  followingHero: boolean;
  path: GridPoint[];
}

export interface CreatureState {
  id: string;
  kind: CreatureKind;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  state: 'patrol' | 'stalk' | 'chase_hero' | 'raid_base' | 'flee';
  fleeTimer: number;
  path: GridPoint[];
  hurtFlash: number;
}

export interface LootDropState {
  id: string;
  x: number;
  y: number;
  items: Partial<ResourceMap>;
  label: string;
}

export interface ResourceNodeState {
  id: string;
  kind: ResourceNodeKind;
  biome: BiomeKind;
  x: number;
  y: number;
  amount: number;
  maxAmount: number;
}

export interface WeatherState {
  current: WeatherKind;
  cuePending: WeatherKind | null;
  cueTimerSec: number;
  activeTimerSec: number;
  cooldownSec: number;
}

export interface SimulationEvent {
  type:
    | 'fire_lit'
    | 'fire_out'
    | 'scientist_rescued'
    | 'base_captured'
    | 'base_upgraded'
    | 'crossing_repaired'
    | 'order_complete'
    | 'weather_cue'
    | 'weather_start'
    | 'creature_killed'
    | 'loot_picked'
    | 'hero_hurt'
    | 'hero_respawn'
    | 'gear_crafted'
    | 'resource_gained'
    | 'tribe_trade'
    | 'alert'
    | 'victory'
    | 'game_over'
    | 'toast';
  message: string;
  x?: number;
  y?: number;
}

export interface RunState {
  version: number;
  seed: number;
  phase: GamePhase;
  endlessAfterVictory: boolean;
  deathReason: string | null;
  tutorialStep: TutorialStep;
  peaceTimerSec: number;
  elapsedSec: number;
  dayTimeSec: number;
  dayDurationSec: number;
  dayCount: number;

  mapWidth: number;
  mapHeight: number;
  tiles: TileKind[];
  biomes: BiomeKind[];
  explored: number[];

  selectedBaseId: string;
  selectedTribeId: string;
  hero: HeroState;
  bases: BaseState[];
  crossings: CrossingState[];
  tribes: TribeState[];
  couriers: CourierRoute[];
  alerts: GameAlert[];
  collapse: CollapseState;
  workers: WorkerState[];
  scientists: LostScientistState[];
  creatures: CreatureState[];
  lootDrops: LootDropState[];
  nodes: ResourceNodeState[];
  weather: WeatherState;

  pendingEvents: SimulationEvent[];
  stats: {
    creaturesDefeated: number;
    ordersCompleted: number;
    basesCaptured: number;
    heroFalls: number;
  };
}

export type PlayerCommand =
  | { type: 'MOVE_HERO'; x: number; y: number }
  | { type: 'HERO_GATHER'; nodeId: string }
  | { type: 'HERO_RESCUE'; scientistId: string }
  | { type: 'HERO_ATTACK'; creatureId: string }
  | { type: 'HERO_LOOT'; lootId: string }
  | { type: 'RECALL_HERO' }
  | { type: 'SELECT_BASE'; baseId: string }
  | { type: 'SELECT_TRIBE'; tribeId: string }
  | { type: 'FEED_BASE_HEARTH'; baseId: string }
  | { type: 'BUILD_BASE_CANOPY'; baseId: string }
  | { type: 'CAPTURE_OR_UPGRADE_BASE'; baseId: string }
  | { type: 'REPAIR_CROSSING'; crossingId: string }
  | { type: 'ADD_BASE_ORDER'; baseId: string; kind: OrderKind; amount: number }
  | { type: 'REMOVE_BASE_ORDER'; baseId: string; orderId: string }
  | { type: 'SHIFT_BASE_GUARDS'; baseId: string; delta: 1 | -1 }
  | { type: 'TRANSFER_WORKER'; workerId: string; toBaseId: string }
  | {
      type: 'ADD_COURIER_ROUTE';
      fromBaseId: string;
      toTargetId: string;
      targetType: 'base' | 'crossing';
      resource: ResourceKind;
    }
  | { type: 'REMOVE_COURIER_ROUTE'; routeId: string }
  | { type: 'TRADE_TRIBE'; tribeId: string; give: ResourceKind; giveAmount: number; get: ResourceKind; getAmount: number }
  | { type: 'RANSOM_CAPTIVE'; tribeId: string }
  | { type: 'HIRE_TRIBE_GUIDE'; tribeId: string }
  | { type: 'DISMISS_ALERT'; alertId: string }
  | { type: 'DEPOSIT_BACKPACK'; baseId: string }
  | { type: 'WITHDRAW_TO_BACKPACK'; baseId: string; kind: ResourceKind; amount: number }
  | { type: 'EAT_RATION' }
  | { type: 'CRAFT_GEAR'; gear: GearKind }
  | { type: 'CONTINUE_ENDLESS' }
  | { type: 'UI_OPEN_BASE' }
  | { type: 'SKIP_TUTORIAL' };
