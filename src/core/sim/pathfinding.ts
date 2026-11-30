import { BiomeKind, GridPoint, RunState, TileKind } from '../types.ts';

export function isInBounds(state: RunState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < state.mapWidth && y < state.mapHeight;
}

export function isTileBlocking(tile: TileKind): boolean {
  return (
    tile === 'water' ||
    tile === 'rock_wall' ||
    tile === 'bridge_broken' ||
    tile === 'pass_blocked' ||
    tile === 'tunnel_collapsed'
  );
}

export function isWalkable(state: RunState, tx: number, ty: number): boolean {
  if (!isInBounds(state, tx, ty)) return false;
  return !isTileBlocking(state.tiles[ty * state.mapWidth + tx]);
}

export function getBiomeAt(state: RunState, x: number, y: number): BiomeKind {
  const tx = Math.max(0, Math.min(state.mapWidth - 1, Math.round(x)));
  const ty = Math.max(0, Math.min(state.mapHeight - 1, Math.round(y)));
  return state.biomes[ty * state.mapWidth + tx] ?? 'forest';
}

export function getTileMoveFactor(
  state: RunState,
  x: number,
  y: number,
  ignoreMud: boolean,
  guideBiome?: BiomeKind,
): number {
  const tx = Math.max(0, Math.min(state.mapWidth - 1, Math.round(x)));
  const ty = Math.max(0, Math.min(state.mapHeight - 1, Math.round(y)));
  const idx = ty * state.mapWidth + tx;
  const tile = state.tiles[idx];
  const biome = state.biomes[idx];
  if (tile === 'swamp_mud' && !ignoreMud && guideBiome !== 'swamp') return 0.62;
  if (tile === 'snow' && guideBiome !== 'mountains') return 0.88;
  if (tile === 'sand' && guideBiome !== 'desert') return 0.9;
  if (tile === 'scorched') return 0.94;
  if (biome === 'swamp' && !ignoreMud && guideBiome !== 'swamp') return 0.92;
  return 1.0;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function revealFog(state: RunState, cx: number, cy: number, radius: number): void {
  const r2 = radius * radius;
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(state.mapWidth - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(state.mapHeight - 1, Math.ceil(cy + radius));

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        state.explored[y * state.mapWidth + x] = 1;
      }
    }
  }
}

export function findNearestWalkable(state: RunState, gx: number, gy: number): GridPoint {
  const sx = Math.max(0, Math.min(state.mapWidth - 1, Math.round(gx)));
  const sy = Math.max(0, Math.min(state.mapHeight - 1, Math.round(gy)));
  if (isWalkable(state, sx, sy)) return { x: sx, y: sy };

  for (let r = 1; r <= 7; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        if (isWalkable(state, sx + dx, sy + dy)) {
          return { x: sx + dx, y: sy + dy };
        }
      }
    }
  }
  const active = state.bases.find((b) => b.level >= 1) ?? state.bases[0];
  return { x: active.x, y: active.y };
}

const DIRS: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [-1, 1, 1.414],
  [1, -1, 1.414],
  [-1, -1, 1.414],
];

function findSingleSegmentPath(
  state: RunState,
  sx: number,
  sy: number,
  goal: GridPoint,
  maxSteps: number,
): GridPoint[] | null {
  if (sx === goal.x && sy === goal.y) return [];

  const w = state.mapWidth;
  const startKey = sy * w + sx;
  const goalKey = goal.y * w + goal.x;

  const open: number[] = [startKey];
  const gScore = new Map<number, number>([[startKey, 0]]);
  const fScore = new Map<number, number>([[startKey, dist(sx, sy, goal.x, goal.y)]]);
  const cameFrom = new Map<number, number>();
  const closed = new Set<number>();

  let iterations = 0;
  while (open.length > 0 && iterations < maxSteps) {
    iterations += 1;
    let bestIdx = 0;
    let bestF = fScore.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i += 1) {
      const f = fScore.get(open[i]) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const current = open[bestIdx];
    open.splice(bestIdx, 1);

    if (current === goalKey) {
      const result: GridPoint[] = [];
      let cur: number | undefined = current;
      while (cur !== undefined && cur !== startKey) {
        result.push({ x: cur % w, y: Math.floor(cur / w) });
        cur = cameFrom.get(cur);
      }
      result.reverse();
      return result;
    }

    closed.add(current);
    const cx = current % w;
    const cy = Math.floor(current / w);
    const curG = gScore.get(current) ?? Infinity;

    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!isWalkable(state, nx, ny)) continue;
      if (dx !== 0 && dy !== 0) {
        if (!isWalkable(state, cx + dx, cy) || !isWalkable(state, cx, cy + dy)) continue;
      }

      const nKey = ny * w + nx;
      if (closed.has(nKey)) continue;

      const tentativeG = curG + cost;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + dist(nx, ny, goal.x, goal.y));
        if (!open.includes(nKey)) open.push(nKey);
      }
    }
  }
  return null;
}

function getBiomeRouteChain(fromBiome: BiomeKind, toBiome: BiomeKind): BiomeKind[] {
  if (fromBiome === toBiome) return [fromBiome];
  const adj: Record<BiomeKind, BiomeKind[]> = {
    forest: ['swamp', 'mountains'],
    swamp: ['forest'],
    mountains: ['forest', 'desert'],
    desert: ['mountains'],
  };
  const queue: BiomeKind[][] = [[fromBiome]];
  const seen = new Set<BiomeKind>([fromBiome]);
  while (queue.length > 0) {
    const chain = queue.shift()!;
    const tail = chain[chain.length - 1];
    if (tail === toBiome) return chain;
    for (const next of adj[tail]) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push([...chain, next]);
      }
    }
  }
  return [fromBiome];
}

function crossingBetween(state: RunState, a: BiomeKind, b: BiomeKind) {
  const pair = `${a}-${b}`;
  if (pair === 'forest-swamp' || pair === 'swamp-forest') {
    return state.crossings.find((c) => c.kind === 'bridge');
  }
  if (pair === 'forest-mountains' || pair === 'mountains-forest') {
    return state.crossings.find((c) => c.kind === 'pass');
  }
  if (pair === 'mountains-desert' || pair === 'desert-mountains') {
    return state.crossings.find((c) => c.kind === 'tunnel');
  }
  return undefined;
}

export function findPath(
  state: RunState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  maxSteps = 2200,
): GridPoint[] {
  const sx = Math.round(startX);
  const sy = Math.round(startY);
  const goal = findNearestWalkable(state, goalX, goalY);
  if (sx === goal.x && sy === goal.y) return [];

  const fromBiome = getBiomeAt(state, sx, sy);
  const toBiome = getBiomeAt(state, goal.x, goal.y);

  // Route across open biome crossings via waypoints so A* remains fast on 112x112
  if (fromBiome !== toBiome) {
    const chain = getBiomeRouteChain(fromBiome, toBiome);
    const waypoints: GridPoint[] = [];
    for (let i = 0; i < chain.length - 1; i += 1) {
      const cr = crossingBetween(state, chain[i], chain[i + 1]);
      if (!cr || !cr.repaired) return [];
      waypoints.push({ x: cr.x, y: cr.y });
    }
    waypoints.push(goal);

    const fullPath: GridPoint[] = [];
    let curX = sx;
    let curY = sy;
    for (const wp of waypoints) {
      const seg = findSingleSegmentPath(state, curX, curY, wp, maxSteps);
      if (!seg) return [];
      fullPath.push(...seg);
      curX = wp.x;
      curY = wp.y;
    }
    return fullPath;
  }

  const direct = findSingleSegmentPath(state, sx, sy, goal, maxSteps);
  if (direct) return direct;

  // Bounded local step fallback only inside the same biome
  const dx = goal.x - sx;
  const dy = goal.y - sy;
  const d = Math.hypot(dx, dy);
  if (d > 1) {
    const stepX = sx + Math.round((dx / d) * Math.min(d, 8));
    const stepY = sy + Math.round((dy / d) * Math.min(d, 8));
    if (isWalkable(state, stepX, stepY)) return [{ x: stepX, y: stepY }];
  }
  return [];
}

export function moveEntityAlongPath(
  entity: { x: number; y: number; path: GridPoint[] },
  speed: number,
  dt: number,
): void {
  let remaining = speed * dt;
  while (entity.path.length > 0 && remaining > 0) {
    const next = entity.path[0];
    const dx = next.x - entity.x;
    const dy = next.y - entity.y;
    const d = Math.hypot(dx, dy);
    if (d <= remaining) {
      entity.x = next.x;
      entity.y = next.y;
      entity.path.shift();
      remaining -= d;
    } else {
      entity.x += (dx / d) * remaining;
      entity.y += (dy / d) * remaining;
      remaining = 0;
    }
  }
}
