export type ResourceKind =
  | 'wood'
  | 'stone'
  | 'pelts'
  | 'meat'
  | 'crops'
  | 'feed'
  | 'goods';

export type ResourceMap = Record<ResourceKind, number>;

export type TileKind =
  | 'grass'
  | 'clearing'
  | 'path'
  | 'sand'
  | 'quarry_floor'
  | 'farm_soil'
  | 'water'
  | 'bridge_broken'
  | 'bridge_built';

export type ObstacleKind =
  | 'tree_s'
  | 'tree_m'
  | 'tree_l'
  | 'rock_s'
  | 'rock_m'
  | 'rock_l';

export type ToolTier = 1 | 2 | 3;

export type BeastKind = 'fox' | 'wolf' | 'bear';

export type CropKind = 'potato' | 'wheat' | 'corn';

export type LivestockKind = 'chicken' | 'pig' | 'cow';

export type FarmBuildingKind = 'barn' | 'bakery' | 'butchery';

export type GamePhase = 'PLAYING' | 'VICTORY' | 'GAME_OVER';

export interface GridPoint {
  x: number;
  y: number;
}

export interface ObstacleState {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  cleared: boolean;
  regrowDaysLeft: number; // > 0 for cleared trees that regrow
}

export interface HeroState {
  x: number;
  y: number;
  hearts: number;
  maxHearts: number;
  axeTier: ToolTier;
  shovelTier: ToolTier;
  weaponTier: ToolTier;
  packLevel: ToolTier;
  backpack: ResourceMap;
  backpackCap: number;
  speed: number;
  path: GridPoint[];
  targetObstacleId: string | null;
  targetBeastId: string | null;
  targetPlotId: string | null;
  pendingSleep: boolean;
  workTimer: number;
  workTotal: number;
  attackCooldown: number;
  hurtFlash: number;
}

export interface CampState {
  x: number;
  y: number;
  tentX: number;
  tentY: number;
  campfireLevel: 1 | 2 | 3 | 4;
  campLevel: 1 | 2 | 3;
  safeRadius: number;
  storage: ResourceMap;
}

export interface TribeState {
  x: number;
  y: number;
  level: 1 | 2 | 3;
  xp: number;
  nextLevelXp: number;
  discovered: boolean;
}

export interface BridgeState {
  x: number;
  y: number;
  repaired: boolean;
  cost: Partial<ResourceMap>;
}

export interface BeastState {
  id: string;
  kind: BeastKind;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hearts: number;
  maxHearts: number;
  damagedOnDay: number | null;
  attackCooldown: number;
  state: 'patrol' | 'chase' | 'flee';
  path: GridPoint[];
  hurtFlash: number;
}

export interface FarmPlotState {
  id: string;
  x: number;
  y: number;
  crop: CropKind | null;
  watered: boolean;
  growthSec: number;
  growthTotalSec: number;
  ready: boolean;
}

export interface LivestockPenState {
  kind: LivestockKind;
  x: number;
  y: number;
  owned: number;
  maxOwned: number;
  fed: boolean;
  prodTimerSec: number;
  prodReady: number;
}

export interface FarmBuildingState {
  kind: FarmBuildingKind;
  x: number;
  y: number;
  level: 0 | 1 | 2;
}

export interface SimulationEvent {
  type:
    | 'chop'
    | 'mine'
    | 'combat'
    | 'kill'
    | 'sleep'
    | 'upgrade'
    | 'trade'
    | 'bridge'
    | 'farm'
    | 'hurt'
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
  endlessMode: boolean;
  deathReason: string | null;
  elapsedSec: number;
  dayCount: number;
  beastRespawnTimerSec: number;

  mapWidth: number;
  mapHeight: number;
  tiles: TileKind[];
  explored: number[];

  hero: HeroState;
  camp: CampState;
  tribe: TribeState;
  bridge: BridgeState;
  obstacles: ObstacleState[];
  beasts: BeastState[];
  farmPlots: FarmPlotState[];
  pens: LivestockPenState[];
  farmBuildings: FarmBuildingState[];
  seeds: Record<CropKind, number>;

  pendingEvents: SimulationEvent[];
  stats: {
    obstaclesCleared: number;
    beastsDefeated: number;
    tradesDone: number;
    harvests: number;
    goodsCrafted: number;
  };
}

export type PlayerCommand =
  | { type: 'MOVE_HERO'; x: number; y: number }
  | { type: 'CLEAR_OBSTACLE'; obstacleId: string }
  | { type: 'ATTACK_BEAST'; beastId: string }
  | { type: 'SLEEP_IN_TENT' }
  | { type: 'DEPOSIT_BACKPACK' }
  | { type: 'UPGRADE_CAMPFIRE' }
  | { type: 'UPGRADE_CAMP' }
  | { type: 'REPAIR_BRIDGE' }
  | { type: 'BUY_UPGRADE'; target: 'axe' | 'shovel' | 'weapon' | 'pack' | 'hearts' }
  | { type: 'TRADE_GOODS'; kind: 'wood_to_stone' | 'stone_to_wood' | 'pelts_to_goods' }
  | { type: 'BUY_SEED'; crop: CropKind }
  | { type: 'BUY_ANIMAL'; animal: LivestockKind }
  | { type: 'FARM_INTERACT_PLOT'; plotId: string; crop?: CropKind }
  | { type: 'PLANT_PLOT'; plotId: string; crop: CropKind }
  | { type: 'WATER_PLOT'; plotId: string }
  | { type: 'HARVEST_PLOT'; plotId: string }
  | { type: 'FEED_PEN'; animal: LivestockKind }
  | { type: 'COLLECT_PEN'; animal: LivestockKind }
  | { type: 'BUILD_FARM_BUILDING'; kind: FarmBuildingKind }
  | { type: 'PRODUCE_GOODS'; kind: 'bread' | 'smoked_meat' }
  | { type: 'CONTINUE_ENDLESS' };
