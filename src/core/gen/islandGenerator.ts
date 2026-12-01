import { BEAST_DEFS, BRIDGE_REPAIR_COST, CAMPFIRE_RADII, createEmptyResources, PACK_CAPACITIES } from '../data/islandConfig.ts';
import { createRng } from '../rng.ts';
import { dist, revealFog } from '../sim/pathfinding.ts';
import {
  BeastKind,
  BeastState,
  FarmPlotState,
  ObstacleKind,
  ObstacleState,
  RunState,
  TileKind,
} from '../types.ts';

const MAP_W = 72;
const MAP_H = 48;

export function createTinyIslandRun(seed = Date.now() >>> 0): RunState {
  const rng = createRng(seed);
  const tiles: TileKind[] = new Array(MAP_W * MAP_H).fill('water');

  const campPt = { x: 11, y: 24 };
  const tentPt = { x: 10, y: 22 };
  const quarryPt = { x: 11, y: 10 };
  const lakePt = { x: 12, y: 37 };
  const tribePt = { x: 28, y: 12 };
  const bridgePt = { x: 42, y: 24 };
  const farmPt = { x: 57, y: 24 };

  // Paint West Island (x: 3..40) and East Farm Island (x: 45..68) + Channel & Bridge
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const idx = y * MAP_W + x;

      // Bridge channel (x = 41..44)
      if (x >= 41 && x <= 44) {
        if (y >= 23 && y <= 25) {
          tiles[idx] = 'bridge_broken';
        } else {
          tiles[idx] = 'water';
        }
        continue;
      }

      // West Island
      if (x >= 3 && x <= 40 && y >= 3 && y <= 44) {
        const edgeDist = Math.min(x - 3, 40 - x, y - 3, 44 - y);
        if (edgeDist === 0 && Math.abs(y - 24) > 2) {
          tiles[idx] = 'sand';
        } else if (dist(x, y, lakePt.x, lakePt.y) <= 3.1) {
          tiles[idx] = 'water';
        } else if (dist(x, y, lakePt.x, lakePt.y) <= 4.3) {
          tiles[idx] = 'sand';
        } else if (dist(x, y, campPt.x, campPt.y) <= 3.3) {
          tiles[idx] = 'clearing';
        } else if (dist(x, y, quarryPt.x, quarryPt.y) <= 4.5) {
          tiles[idx] = 'quarry_floor';
        } else if (dist(x, y, tribePt.x, tribePt.y) <= 3.2) {
          tiles[idx] = 'clearing';
        } else if (x >= 39 && Math.abs(y - 24) <= 1) {
          tiles[idx] = 'path';
        } else {
          tiles[idx] = 'grass';
        }
        continue;
      }

      // East Farm Island
      if (x >= 45 && x <= 68 && y >= 6 && y <= 41) {
        const edgeDist = Math.min(x - 45, 68 - x, y - 6, 41 - y);
        if (edgeDist === 0 && Math.abs(y - 24) > 2) {
          tiles[idx] = 'sand';
        } else if (x <= 47 && Math.abs(y - 24) <= 1) {
          tiles[idx] = 'path';
        } else if (x >= 49 && x <= 64 && y >= 15 && y <= 33) {
          tiles[idx] = 'farm_soil';
        } else {
          tiles[idx] = 'grass';
        }
      }
    }
  }

  // Farm Plots, Pens & Farm Buildings on East Island
  const farmPlots: FarmPlotState[] = [];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      farmPlots.push({
        id: `plot_${row}_${col}`,
        x: 52 + col * 3,
        y: 20 + row * 3,
        crop: null,
        watered: false,
        growthSec: 0,
        growthTotalSec: 0,
        ready: false,
      });
    }
  }

  const pens = [
    { kind: 'chicken' as const, x: 52, y: 28, owned: 0, maxOwned: 4, fed: false, prodTimerSec: 0, prodReady: 0 },
    { kind: 'pig' as const, x: 56, y: 28, owned: 0, maxOwned: 4, fed: false, prodTimerSec: 0, prodReady: 0 },
    { kind: 'cow' as const, x: 60, y: 28, owned: 0, maxOwned: 4, fed: false, prodTimerSec: 0, prodReady: 0 },
  ];

  const farmBuildings = [
    { kind: 'barn' as const, x: 52, y: 16, level: 0 as const },
    { kind: 'bakery' as const, x: 57, y: 16, level: 0 as const },
    { kind: 'butchery' as const, x: 62, y: 16, level: 0 as const },
  ];

  // Dense Impassable Jungle & Rocks on West Island + outer rim on East Island
  const obstacles: ObstacleState[] = [];
  const reserved = new Set<number>();
  const reserveRect = (cx: number, cy: number, rx: number, ry: number) => {
    for (let dy = -ry; dy <= ry; dy += 1) {
      for (let dx = -rx; dx <= rx; dx += 1) {
        reserved.add((cy + dy) * MAP_W + (cx + dx));
      }
    }
  };
  reserveRect(campPt.x, campPt.y, 2, 2);
  reserveRect(tentPt.x, tentPt.y, 1, 1);
  reserveRect(tribePt.x, tribePt.y, 2, 2);
  reserveRect(40, 24, 1, 1); // bridge west bank
  reserveRect(45, 24, 1, 1); // bridge east bank
  // Reserve East Farm interior
  for (let y = 14; y <= 34; y += 1) {
    for (let x = 48; x <= 65; x += 1) {
      reserved.add(y * MAP_W + x);
    }
  }

  for (let y = 3; y <= 44; y += 1) {
    for (let x = 3; x <= 68; x += 1) {
      const idx = y * MAP_W + x;
      const t = tiles[idx];
      if (t === 'water' || t === 'bridge_broken' || t === 'bridge_built' || t === 'sand') continue;
      if (reserved.has(idx)) continue;

      // On East Island, place sparse outer trees/rocks; on West Island, dense jungle!
      const isEast = x >= 45;
      if (isEast) {
        if (rng.next() > 0.32) continue;
        const kind: ObstacleKind = rng.next() < 0.72 ? 'tree_m' : 'rock_m';
        obstacles.push({ id: `obs_${obstacles.length}`, kind, x, y, cleared: false, regrowDaysLeft: 0 });
        continue;
      }

      // Quarry region (rock cluster of s/m/l)
      const dQuarry = dist(x, y, quarryPt.x, quarryPt.y);
      if (dQuarry <= 4.8) {
        // Leave narrow pocket in very center so rocks can be mined stepwise
        if (dQuarry <= 1.2) continue;
        const roll = rng.next();
        const kind: ObstacleKind = dQuarry < 2.8 ? 'rock_s' : roll < 0.45 ? 'rock_m' : 'rock_l';
        obstacles.push({ id: `obs_${obstacles.length}`, kind, x, y, cleared: false, regrowDaysLeft: 0 });
        continue;
      }

      // Lake shore pockets (clearings for beasts to roam!)
      const dLake = dist(x, y, lakePt.x, lakePt.y);
      if (dLake <= 5.2 && rng.next() < 0.45) {
        continue;
      }

      // Progression from small (near camp) -> medium -> large (near bridge x >= 32)
      const dCamp = dist(x, y, campPt.x, campPt.y);
      const r = rng.next();
      let kind: ObstacleKind;
      if (x >= 34 && Math.abs(y - 24) <= 5) {
        // End of Island 1 before bridge: big trees & big rocks (5 hearts)
        kind = r < 0.7 ? 'tree_l' : 'rock_l';
      } else if (dCamp <= 7.5) {
        kind = r < 0.72 ? 'tree_s' : 'rock_s';
      } else if (dCamp <= 16.5) {
        if (r < 0.36) kind = 'tree_s';
        else if (r < 0.68) kind = 'tree_m';
        else if (r < 0.85) kind = 'rock_s';
        else kind = 'rock_m';
      } else {
        if (r < 0.4) kind = 'tree_m';
        else if (r < 0.72) kind = 'tree_l';
        else if (r < 0.88) kind = 'rock_m';
        else kind = 'rock_l';
      }

      obstacles.push({
        id: `obs_${obstacles.length}`,
        kind,
        x,
        y,
        cleared: false,
        regrowDaysLeft: 0,
      });
    }
  }

  // Spawn beasts on open/lake pockets and deeper clearings (never inside camp safe zone)
  const beasts: BeastState[] = [];
  const addBeast = (kind: BeastKind, x: number, y: number) => {
    const def = BEAST_DEFS[kind];
    beasts.push({
      id: `bst_${kind}_${beasts.length}`,
      kind,
      x,
      y,
      homeX: x,
      homeY: y,
      hearts: def.maxHearts,
      maxHearts: def.maxHearts,
      damagedOnDay: null,
      attackCooldown: 0,
      state: 'patrol',
      path: [],
      hurtFlash: 0,
    });
  };

  addBeast('fox', 16, 36);
  addBeast('fox', 8, 36);
  addBeast('wolf', 28, 15);
  addBeast('wolf', 13, 10);
  addBeast('bear', 38, 24);

  const state: RunState = {
    version: 4,
    seed,
    phase: 'PLAYING',
    endlessMode: false,
    deathReason: null,
    elapsedSec: 0,
    dayCount: 1,
    beastRespawnTimerSec: 36,

    mapWidth: MAP_W,
    mapHeight: MAP_H,
    tiles,
    explored: new Array(MAP_W * MAP_H).fill(0),

    hero: {
      x: campPt.x,
      y: campPt.y + 1,
      hearts: 4,
      maxHearts: 4,
      axeTier: 1,
      shovelTier: 1,
      weaponTier: 1,
      packLevel: 1,
      backpack: createEmptyResources(),
      backpackCap: PACK_CAPACITIES[1],
      speed: 3.6,
      path: [],
      targetObstacleId: null,
      targetBeastId: null,
      targetPlotId: null,
      pendingSleep: false,
      workTimer: 0,
      workTotal: 0,
      attackCooldown: 0,
      hurtFlash: 0,
    },
    camp: {
      x: campPt.x,
      y: campPt.y,
      tentX: tentPt.x,
      tentY: tentPt.y,
      campfireLevel: 1,
      campLevel: 1,
      safeRadius: CAMPFIRE_RADII[1],
      storage: createEmptyResources(),
    },
    tribe: {
      x: tribePt.x,
      y: tribePt.y,
      level: 1,
      xp: 0,
      nextLevelXp: 4,
      discovered: false,
    },
    bridge: {
      x: bridgePt.x,
      y: bridgePt.y,
      repaired: false,
      cost: { ...BRIDGE_REPAIR_COST },
    },
    obstacles,
    beasts,
    farmPlots,
    pens,
    farmBuildings,
    seeds: { potato: 2, wheat: 0, corn: 0 },

    pendingEvents: [],
    stats: {
      obstaclesCleared: 0,
      beastsDefeated: 0,
      tradesDone: 0,
      harvests: 0,
      goodsCrafted: 0,
    },
  };

  revealFog(state, campPt.x, campPt.y, state.camp.safeRadius + 2);
  // Also keep farm center lightly visible once bridge approaches
  revealFog(state, farmPt.x, farmPt.y, 4);
  return state;
}

