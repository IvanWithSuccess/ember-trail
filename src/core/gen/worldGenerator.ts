import { BASE_DEFS, createEmptyResourceMap } from '../data/bases.ts';
import { CROSSING_DEFS } from '../data/crossings.ts';
import { CREATURE_DEFS } from '../data/entities.ts';
import { TRIBE_DEFS } from '../data/tribes.ts';
import { createRng, SeededRng } from '../rng.ts';
import { dist, isTileBlocking, revealFog } from '../sim/pathfinding.ts';
import {
  BaseKind,
  BaseState,
  BiomeKind,
  CreatureKind,
  CreatureState,
  CrossingState,
  GridPoint,
  LostScientistState,
  ResourceNodeKind,
  ResourceNodeState,
  RunState,
  TileKind,
  TribeState,
} from '../types.ts';

const SCIENTIST_NAMES = ['Аня', 'Макс', 'Игорь', 'Лена', 'Кира', 'Олег'];
const MAP_W = 112;
const MAP_H = 112;

function paintPathLine(tiles: TileKind[], w: number, ax: number, ay: number, bx: number, by: number): void {
  const steps = Math.max(1, Math.ceil(dist(ax, ay, bx, by) * 1.4));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const cx = Math.round(ax + (bx - ax) * t);
    const cy = Math.round(ay + (by - ay) * t);
    for (let dy = 0; dy <= 1; dy += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx <= 2 || ty <= 2 || tx >= MAP_W - 3 || ty >= MAP_H - 3) continue;
        const idx = ty * w + tx;
        if (!isTileBlocking(tiles[idx]) && tiles[idx] !== 'clearing') {
          tiles[idx] = 'path';
        }
      }
    }
  }
}

function makeBase(
  id: string,
  kind: BaseKind,
  biome: BiomeKind,
  x: number,
  y: number,
  captured: boolean,
): BaseState {
  const def = BASE_DEFS[kind];
  const storage = createEmptyResourceMap();
  if (captured) {
    storage.wood = 0; // Keep starter twigs loop clean at Day 1
    storage.food = 4;
    storage.materials = 2;
  }
  const maxHp = kind === 'desert_bunker' ? 160 : kind === 'mountain_cabin' ? 130 : 100;
  return {
    id,
    kind,
    name: def.name,
    biome,
    x,
    y,
    level: captured ? 1 : 0,
    hearthLit: false,
    hearthFuel: 0,
    maxHearthFuel: 100,
    lightRadius: 0,
    storage,
    orders: [],
    guardCount: 0,
    hasCanopy: false,
    hp: maxHp,
    maxHp,
  };
}

function computeReachable(tiles: TileKind[], w: number, h: number, start: GridPoint): Set<number> {
  const visited = new Set<number>();
  const queue: GridPoint[] = [start];
  visited.add(start.y * w + start.x);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const neighbors = [
      [cur.x + 1, cur.y],
      [cur.x - 1, cur.y],
      [cur.x, cur.y + 1],
      [cur.x, cur.y - 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const key = ny * w + nx;
      if (visited.has(key) || isTileBlocking(tiles[key])) continue;
      visited.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}

function pickValidPoint(
  rng: SeededRng,
  center: GridPoint,
  minR: number,
  maxR: number,
  allowed: Set<number>,
  occupied: Set<number>,
  biomeFilter?: BiomeKind,
  biomes?: BiomeKind[],
): GridPoint | null {
  for (let attempt = 0; attempt < 180; attempt += 1) {
    const a = rng.next() * Math.PI * 2;
    const r = minR + rng.next() * (maxR - minR);
    const x = Math.round(center.x + Math.cos(a) * r);
    const y = Math.round(center.y + Math.sin(a) * r);
    if (x <= 2 || y <= 2 || x >= MAP_W - 3 || y >= MAP_H - 3) continue;
    const key = y * MAP_W + x;
    if (!allowed.has(key) || occupied.has(key)) continue;
    if (biomeFilter && biomes && biomes[key] !== biomeFilter) continue;
    occupied.add(key);
    return { x, y };
  }
  return null;
}

export function createSeamlessWorldRun(seed = Date.now() >>> 0): RunState {
  const rng = createRng(seed);
  const tiles: TileKind[] = new Array(MAP_W * MAP_H).fill('grass');
  const biomes: BiomeKind[] = new Array(MAP_W * MAP_H).fill('forest');

  // Quadrant anchors inside 112x112
  const campPt: GridPoint = { x: 28, y: 26 };
  const housePt: GridPoint = { x: 14, y: 14 };
  const planePt: GridPoint = { x: 44, y: 15 };
  const swampPt: GridPoint = { x: 28, y: 80 };
  const mountainPt: GridPoint = { x: 84, y: 26 };
  const desertPt: GridPoint = { x: 84, y: 82 };

  const bridgePt: GridPoint = { x: 30, y: 56 };
  const passPt: GridPoint = { x: 59, y: 26 };
  const tunnelPt: GridPoint = { x: 84, y: 56 };

  const tribeForestPt: GridPoint = { x: 15, y: 41 };
  const tribeSwampPt: GridPoint = { x: 16, y: 95 };
  const tribeMountPt: GridPoint = { x: 96, y: 14 };
  const tribeDesertPt: GridPoint = { x: 96, y: 96 };

  for (let y = 0; y < MAP_H; y += 1) {
    const ridgeWobble = Math.abs(y - passPt.y) <= 4 ? 0 : Math.round(Math.sin(y * 0.12) * 1.1);
    const ridgeCenterX = 59 + ridgeWobble;

    for (let x = 0; x < MAP_W; x += 1) {
      const idx = y * MAP_W + x;
      const westSide = x < ridgeCenterX - 1;
      const riverY = Math.abs(x - bridgePt.x) <= 4 ? 56 : 56 + Math.round(Math.sin(x * 0.14) * 1.2);
      const canyonY = Math.abs(x - tunnelPt.x) <= 4 ? 56 : 56 + Math.round(Math.cos(x * 0.14) * 1.1);

      if (westSide) {
        biomes[idx] = y >= riverY + 2 ? 'swamp' : 'forest';
      } else {
        biomes[idx] = y >= canyonY + 2 ? 'desert' : 'mountains';
      }

      if (x <= 1 || y <= 1 || x >= MAP_W - 2 || y >= MAP_H - 2) {
        tiles[idx] = 'rock_wall';
        continue;
      }

      // Vertical Mountain Ridge between West (Forest/Swamp) and East (Mountains/Desert)
      if (x >= ridgeCenterX - 1 && x <= ridgeCenterX + 1) {
        tiles[idx] = y >= passPt.y - 1 && y <= passPt.y + 1 ? 'pass_blocked' : 'rock_wall';
        continue;
      }

      // River between Forest (NW) & Swamp (SW)
      if (westSide && y >= riverY - 1 && y <= riverY + 2) {
        tiles[idx] = x >= bridgePt.x - 1 && x <= bridgePt.x + 1 ? 'bridge_broken' : 'water';
        continue;
      }

      // Canyon Wall between Mountains (NE) & Desert (SE)
      if (!westSide && y >= canyonY - 1 && y <= canyonY + 2) {
        tiles[idx] = x >= tunnelPt.x - 1 && x <= tunnelPt.x + 1 ? 'tunnel_collapsed' : 'rock_wall';
        continue;
      }

      const b = biomes[idx];
      if (b === 'forest') {
        const nearHub =
          dist(x, y, campPt.x, campPt.y) <= 5.2 ||
          dist(x, y, housePt.x, housePt.y) <= 4.2 ||
          dist(x, y, planePt.x, planePt.y) <= 4.5 ||
          dist(x, y, tribeForestPt.x, tribeForestPt.y) <= 4.2;
        tiles[idx] = nearHub ? 'clearing' : rng.next() < 0.3 ? 'pine_floor' : 'grass';
      } else if (b === 'swamp') {
        const nearHub =
          dist(x, y, swampPt.x, swampPt.y) <= 4.6 ||
          dist(x, y, tribeSwampPt.x, tribeSwampPt.y) <= 4.2;
        tiles[idx] = nearHub ? 'clearing' : rng.next() < 0.34 ? 'swamp_mud' : 'swamp_grass';
      } else if (b === 'mountains') {
        const nearHub =
          dist(x, y, mountainPt.x, mountainPt.y) <= 4.8 ||
          dist(x, y, tribeMountPt.x, tribeMountPt.y) <= 4.2;
        tiles[idx] = nearHub ? 'rock_floor' : rng.next() < 0.45 ? 'snow' : 'rock_floor';
      } else {
        const nearHub =
          dist(x, y, desertPt.x, desertPt.y) <= 4.8 ||
          dist(x, y, tribeDesertPt.x, tribeDesertPt.y) <= 4.2;
        tiles[idx] = nearHub ? 'clearing' : 'sand';
      }
    }
  }

  // Paint cozy connecting dirt trails in each biome
  paintPathLine(tiles, MAP_W, campPt.x, campPt.y, housePt.x, housePt.y);
  paintPathLine(tiles, MAP_W, campPt.x, campPt.y, planePt.x, planePt.y);
  paintPathLine(tiles, MAP_W, campPt.x, campPt.y, tribeForestPt.x, tribeForestPt.y);
  paintPathLine(tiles, MAP_W, campPt.x, campPt.y, bridgePt.x, bridgePt.y - 2);
  paintPathLine(tiles, MAP_W, campPt.x, campPt.y, passPt.x - 2, passPt.y);

  paintPathLine(tiles, MAP_W, bridgePt.x, bridgePt.y + 3, swampPt.x, swampPt.y);
  paintPathLine(tiles, MAP_W, swampPt.x, swampPt.y, tribeSwampPt.x, tribeSwampPt.y);

  paintPathLine(tiles, MAP_W, passPt.x + 2, passPt.y, mountainPt.x, mountainPt.y);
  paintPathLine(tiles, MAP_W, mountainPt.x, mountainPt.y, tribeMountPt.x, tribeMountPt.y);
  paintPathLine(tiles, MAP_W, mountainPt.x, mountainPt.y, tunnelPt.x, tunnelPt.y - 2);

  paintPathLine(tiles, MAP_W, tunnelPt.x, tunnelPt.y + 3, desertPt.x, desertPt.y);
  paintPathLine(tiles, MAP_W, desertPt.x, desertPt.y, tribeDesertPt.x, tribeDesertPt.y);

  const bases: BaseState[] = [
    makeBase('base_camp', 'camp', 'forest', campPt.x, campPt.y, true),
    makeBase('base_house', 'forest_house', 'forest', housePt.x, housePt.y, false),
    makeBase('base_plane', 'crashed_plane', 'forest', planePt.x, planePt.y, false),
    makeBase('base_swamp', 'swamp_station', 'swamp', swampPt.x, swampPt.y, false),
    makeBase('base_mountain', 'mountain_cabin', 'mountains', mountainPt.x, mountainPt.y, false),
    makeBase('base_desert', 'desert_bunker', 'desert', desertPt.x, desertPt.y, false),
  ];

  const crossings: CrossingState[] = [
    {
      id: 'cross_bridge',
      kind: 'bridge',
      name: CROSSING_DEFS.bridge.name,
      x: bridgePt.x,
      y: bridgePt.y,
      width: 3,
      height: 4,
      repaired: false,
      cost: { ...CROSSING_DEFS.bridge.cost },
      delivered: {},
    },
    {
      id: 'cross_pass',
      kind: 'pass',
      name: CROSSING_DEFS.pass.name,
      x: passPt.x,
      y: passPt.y,
      width: 3,
      height: 3,
      repaired: false,
      cost: { ...CROSSING_DEFS.pass.cost },
      delivered: {},
    },
    {
      id: 'cross_tunnel',
      kind: 'tunnel',
      name: CROSSING_DEFS.tunnel.name,
      x: tunnelPt.x,
      y: tunnelPt.y,
      width: 3,
      height: 4,
      repaired: false,
      cost: { ...CROSSING_DEFS.tunnel.cost },
      delivered: {},
    },
  ];

  const forestReach = computeReachable(tiles, MAP_W, MAP_H, campPt);
  const swampReach = computeReachable(tiles, MAP_W, MAP_H, swampPt);
  const mountainReach = computeReachable(tiles, MAP_W, MAP_H, mountainPt);
  const desertReach = computeReachable(tiles, MAP_W, MAP_H, desertPt);
  const occupied = new Set<number>();

  const reserveArea = (pts: GridPoint[], radius: number) => {
    for (const p of pts) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          occupied.add((p.y + dy) * MAP_W + (p.x + dx));
        }
      }
    }
  };
  reserveArea(bases, 2);
  reserveArea([tribeForestPt, tribeSwampPt, tribeMountPt, tribeDesertPt], 2);

  const nodes: ResourceNodeState[] = [];
  const spawnCluster = (
    kind: ResourceNodeKind,
    biome: BiomeKind,
    center: GridPoint,
    count: number,
    minR: number,
    maxR: number,
    amount: number,
    reach: Set<number>,
  ) => {
    for (let i = 0; i < count; i += 1) {
      const pt = pickValidPoint(rng, center, minR, maxR, reach, occupied, biome, biomes);
      if (!pt) continue;
      nodes.push({
        id: `node_${kind}_${nodes.length}`,
        kind,
        biome,
        x: pt.x,
        y: pt.y,
        amount,
        maxAmount: amount,
      });
    }
  };

  // Forest nodes (NW)
  spawnCluster('twigs', 'forest', campPt, 5, 3.0, 5.2, 4, forestReach);
  spawnCluster('berry_bush', 'forest', campPt, 14, 4.5, 22, 6, forestReach);
  spawnCluster('tree', 'forest', campPt, 40, 6.2, 26, 8, forestReach);
  spawnCluster('tree', 'forest', housePt, 20, 4.5, 14, 8, forestReach);
  spawnCluster('stone', 'forest', campPt, 14, 6.5, 24, 8, forestReach);
  spawnCluster('scrap', 'forest', planePt, 14, 3.5, 11, 6, forestReach);
  spawnCluster('herb_patch', 'forest', campPt, 8, 8.0, 24, 4, forestReach);

  // Swamp nodes (SW)
  spawnCluster('tree', 'swamp', swampPt, 24, 5.0, 24, 8, swampReach);
  spawnCluster('berry_bush', 'swamp', swampPt, 10, 5.0, 20, 6, swampReach);
  spawnCluster('stone', 'swamp', swampPt, 10, 5.5, 22, 8, swampReach);
  spawnCluster('herb_patch', 'swamp', swampPt, 18, 4.5, 22, 5, swampReach);

  // Mountain nodes (NE)
  spawnCluster('tree', 'mountains', mountainPt, 14, 5.0, 22, 7, mountainReach);
  spawnCluster('stone', 'mountains', mountainPt, 18, 4.5, 22, 10, mountainReach);
  spawnCluster('iron_vein', 'mountains', mountainPt, 18, 4.0, 23, 8, mountainReach);
  spawnCluster('berry_bush', 'mountains', mountainPt, 6, 5.0, 18, 5, mountainReach);

  // Desert Canyon nodes (SE)
  spawnCluster('stone', 'desert', desertPt, 14, 5.0, 22, 9, desertReach);
  spawnCluster('iron_vein', 'desert', desertPt, 10, 5.0, 21, 7, desertReach);
  spawnCluster('relic_ruin', 'desert', desertPt, 14, 4.5, 23, 5, desertReach);
  spawnCluster('berry_bush', 'desert', desertPt, 7, 3.5, 14, 5, desertReach);
  spawnCluster('tree', 'desert', desertPt, 8, 3.5, 12, 6, desertReach);

  // Scientists: 2 free in Forest (for exploration & tutorial) + 4 captives held by the 4 Tribes
  const names = rng.shuffle([...SCIENTIST_NAMES]);
  const scientists: LostScientistState[] = [];
  const addFreeScientist = (biome: BiomeKind, center: GridPoint, minR: number, maxR: number, reach: Set<number>) => {
    const pt = pickValidPoint(rng, center, minR, maxR, reach, occupied, biome, biomes);
    if (!pt) return;
    scientists.push({
      id: `sci_${scientists.length}`,
      name: names[scientists.length % names.length],
      biome,
      x: pt.x,
      y: pt.y,
      captiveOfTribeId: null,
      rescued: false,
      followingHero: false,
      path: [],
    });
  };
  const addCaptiveScientist = (biome: BiomeKind, tribeId: string, tPt: GridPoint) => {
    const id = `sci_${scientists.length}`;
    scientists.push({
      id,
      name: names[scientists.length % names.length],
      biome,
      x: tPt.x + 1.4,
      y: tPt.y + 0.6,
      captiveOfTribeId: tribeId,
      rescued: false,
      followingHero: false,
      path: [],
    });
    return id;
  };

  addFreeScientist('forest', campPt, 9.5, 14, forestReach);
  addFreeScientist('forest', planePt, 5.5, 11, forestReach);

  const tribes: TribeState[] = [
    {
      id: TRIBE_DEFS.forest.id,
      name: TRIBE_DEFS.forest.name,
      biome: 'forest',
      x: tribeForestPt.x,
      y: tribeForestPt.y,
      reputation: TRIBE_DEFS.forest.initialReputation,
      captiveScientistId: null,
      captiveRansomed: false,
      captiveCost: { ...TRIBE_DEFS.forest.captiveCost },
      guideCost: { ...TRIBE_DEFS.forest.guideCost },
      guidesHired: 0,
      maxGuides: 2,
      raidCooldownSec: 55,
    },
    {
      id: TRIBE_DEFS.swamp.id,
      name: TRIBE_DEFS.swamp.name,
      biome: 'swamp',
      x: tribeSwampPt.x,
      y: tribeSwampPt.y,
      reputation: TRIBE_DEFS.swamp.initialReputation,
      captiveScientistId: null,
      captiveRansomed: false,
      captiveCost: { ...TRIBE_DEFS.swamp.captiveCost },
      guideCost: { ...TRIBE_DEFS.swamp.guideCost },
      guidesHired: 0,
      maxGuides: 2,
      raidCooldownSec: 65,
    },
    {
      id: TRIBE_DEFS.mountains.id,
      name: TRIBE_DEFS.mountains.name,
      biome: 'mountains',
      x: tribeMountPt.x,
      y: tribeMountPt.y,
      reputation: TRIBE_DEFS.mountains.initialReputation,
      captiveScientistId: null,
      captiveRansomed: false,
      captiveCost: { ...TRIBE_DEFS.mountains.captiveCost },
      guideCost: { ...TRIBE_DEFS.mountains.guideCost },
      guidesHired: 0,
      maxGuides: 2,
      raidCooldownSec: 65,
    },
    {
      id: TRIBE_DEFS.desert.id,
      name: TRIBE_DEFS.desert.name,
      biome: 'desert',
      x: tribeDesertPt.x,
      y: tribeDesertPt.y,
      reputation: TRIBE_DEFS.desert.initialReputation,
      captiveScientistId: null,
      captiveRansomed: false,
      captiveCost: { ...TRIBE_DEFS.desert.captiveCost },
      guideCost: { ...TRIBE_DEFS.desert.guideCost },
      guidesHired: 0,
      maxGuides: 2,
      raidCooldownSec: 65,
    },
  ];

  tribes[0].captiveScientistId = addCaptiveScientist('forest', tribes[0].id, tribeForestPt);
  tribes[1].captiveScientistId = addCaptiveScientist('swamp', tribes[1].id, tribeSwampPt);
  tribes[2].captiveScientistId = addCaptiveScientist('mountains', tribes[2].id, tribeMountPt);
  tribes[3].captiveScientistId = addCaptiveScientist('desert', tribes[3].id, tribeDesertPt);

  // Creatures across all 4 biomes (kept well clear of campPt during onboarding)
  const creatures: CreatureState[] = [];
  const spawnCreatures = (
    kind: CreatureKind,
    biome: BiomeKind,
    center: GridPoint,
    count: number,
    minR: number,
    maxR: number,
    reach: Set<number>,
  ) => {
    const def = CREATURE_DEFS[kind];
    for (let i = 0; i < count; i += 1) {
      const pt = pickValidPoint(rng, center, minR, maxR, reach, occupied, biome, biomes);
      if (!pt) continue;
      creatures.push({
        id: `crt_${kind}_${creatures.length}`,
        kind,
        x: pt.x,
        y: pt.y,
        homeX: pt.x,
        homeY: pt.y,
        hp: def.maxHp,
        maxHp: def.maxHp,
        attackCooldown: 0,
        state: 'patrol',
        fleeTimer: 0,
        path: [],
        hurtFlash: 0,
      });
    }
  };

  spawnCreatures('fox', 'forest', campPt, 5, 13.0, 25, forestReach);
  spawnCreatures('lone_wolf', 'forest', campPt, 4, 17.0, 26, forestReach);
  spawnCreatures('boar', 'swamp', swampPt, 5, 8.5, 22, swampReach);
  spawnCreatures('zombie', 'swamp', swampPt, 3, 11.0, 24, swampReach);
  spawnCreatures('bear', 'mountains', mountainPt, 4, 8.5, 22, mountainReach);
  spawnCreatures('lone_wolf', 'mountains', mountainPt, 3, 9.0, 23, mountainReach);
  spawnCreatures('scorpion', 'desert', desertPt, 5, 7.5, 22, desertReach);
  spawnCreatures('zombie', 'desert', desertPt, 4, 10.0, 24, desertReach);

  const state: RunState = {
    version: 3,
    seed,
    phase: 'PLAYING',
    endlessAfterVictory: false,
    deathReason: null,
    tutorialStep: 'gather_twigs',
    peaceTimerSec: 45,
    elapsedSec: 0,
    dayTimeSec: 15,
    dayDurationSec: 210,
    dayCount: 1,

    mapWidth: MAP_W,
    mapHeight: MAP_H,
    tiles,
    biomes,
    explored: new Array(MAP_W * MAP_H).fill(0),

    selectedBaseId: 'base_camp',
    selectedTribeId: 'tribe_forest',
    hero: {
      x: campPt.x,
      y: campPt.y + 1.5,
      hp: 100,
      maxHp: 100,
      warmth: 90,
      maxWarmth: 100,
      hunger: 92,
      maxHunger: 100,
      speed: 3.45,
      path: [],
      targetNodeId: null,
      targetTouristId: null,
      targetPredatorId: null,
      targetLootId: null,
      attackCooldown: 0,
      gatherProgress: 0,
      gatherTotal: 0,
      gear: { spear: false, torch: false, cloak: false, swamp_boots: false, heavy_pack: false },
      backpack: createEmptyResourceMap(),
      backpackCapacity: 28,
      hurtFlash: 0,
    },
    bases,
    crossings,
    tribes,
    couriers: [],
    alerts: [],
    collapse: {
      pressure: 0,
      cohesion: 88,
      nextHordeSec: 180,
      depletedNodesCount: 0,
      peakWorkers: 0,
      peakBases: 1,
      schismsCount: 0,
      raidsSurvived: 0,
      terrainDirty: false,
    },
    workers: [],
    scientists,
    creatures,
    lootDrops: [],
    nodes,
    weather: {
      current: 'clear',
      cuePending: null,
      cueTimerSec: 0,
      activeTimerSec: 0,
      cooldownSec: 75,
    },
    pendingEvents: [],
    stats: {
      creaturesDefeated: 0,
      ordersCompleted: 0,
      basesCaptured: 1,
      heroFalls: 0,
    },
  };

  revealFog(state, campPt.x, campPt.y, 7.2);
  return state;
}
