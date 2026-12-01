import { GridPoint, RunState } from '../types.ts';

export function isInBounds(state: RunState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < state.mapWidth && y < state.mapHeight;
}

export function buildObstacleSet(state: RunState): Set<number> {
  const set = new Set<number>();
  for (const o of state.obstacles) {
    if (!o.cleared) set.add(o.y * state.mapWidth + o.x);
  }
  return set;
}

export function isTileWalkable(state: RunState, tx: number, ty: number, blockedObs?: Set<number>): boolean {
  if (!isInBounds(state, tx, ty)) return false;
  const idx = ty * state.mapWidth + tx;
  const tile = state.tiles[idx];
  if (tile === 'water' || tile === 'bridge_broken') return false;
  if (blockedObs) return !blockedObs.has(idx);
  return !state.obstacles.some((o) => !o.cleared && o.x === tx && o.y === ty);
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

export function findNearestWalkable(
  state: RunState,
  gx: number,
  gy: number,
  blockedObs?: Set<number>,
): GridPoint {
  const sx = Math.max(0, Math.min(state.mapWidth - 1, Math.round(gx)));
  const sy = Math.max(0, Math.min(state.mapHeight - 1, Math.round(gy)));
  if (isTileWalkable(state, sx, sy, blockedObs)) return { x: sx, y: sy };

  for (let r = 1; r <= 6; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        if (isTileWalkable(state, sx + dx, sy + dy, blockedObs)) {
          return { x: sx + dx, y: sy + dy };
        }
      }
    }
  }
  return { x: state.camp.x, y: state.camp.y };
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

export function findPath(
  state: RunState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  allowGoalBlocked = false,
  maxSteps = 2200,
): GridPoint[] {
  const blocked = buildObstacleSet(state);
  const sx = Math.round(startX);
  const sy = Math.round(startY);
  const gx = Math.max(0, Math.min(state.mapWidth - 1, Math.round(goalX)));
  const gy = Math.max(0, Math.min(state.mapHeight - 1, Math.round(goalY)));

  const goal = allowGoalBlocked ? { x: gx, y: gy } : findNearestWalkable(state, gx, gy, blocked);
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
      if (allowGoalBlocked && result.length > 0) {
        // Stop on the adjacent walkable tile right next to the obstacle
        result.pop();
      }
      return result;
    }

    closed.add(current);
    const cx = current % w;
    const cy = Math.floor(current / w);
    const curG = gScore.get(current) ?? Infinity;

    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      const nKey = ny * w + nx;
      const isGoal = nKey === goalKey && allowGoalBlocked;
      if (!isGoal && !isTileWalkable(state, nx, ny, blocked)) continue;
      if (dx !== 0 && dy !== 0) {
        if (!isTileWalkable(state, cx + dx, cy, blocked) || !isTileWalkable(state, cx, cy + dy, blocked)) {
          continue;
        }
      }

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
