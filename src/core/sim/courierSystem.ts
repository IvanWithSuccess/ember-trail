import { ALL_RESOURCE_KINDS, RESOURCE_LABELS } from '../data/bases.ts';
import { CROSSING_DEFS } from '../data/crossings.ts';
import { BaseState, CrossingState, ResourceKind, RunState, WorkerState } from '../types.ts';
import { pushAlert } from './alertSystem.ts';
import { dist, findPath, getTileMoveFactor, moveEntityAlongPath, revealFog } from './pathfinding.ts';

export function openCrossingTiles(state: RunState, crossing: CrossingState): void {
  const def = CROSSING_DEFS[crossing.kind];
  for (let y = 0; y < state.mapHeight; y += 1) {
    for (let x = 0; x < state.mapWidth; x += 1) {
      if (Math.abs(x - crossing.x) > 4 || Math.abs(y - crossing.y) > 4) continue;
      const idx = y * state.mapWidth + x;
      if (state.tiles[idx] === def.blockedTile) {
        state.tiles[idx] = def.openTile;
      }
    }
  }
  revealFog(state, crossing.x, crossing.y, 7.5);
  state.collapse.terrainDirty = true;
}

export function getRemainingCrossingCost(crossing: CrossingState): Partial<Record<ResourceKind, number>> {
  const rem: Partial<Record<ResourceKind, number>> = {};
  for (const k of ALL_RESOURCE_KINDS) {
    const need = crossing.cost[k] ?? 0;
    const have = crossing.delivered[k] ?? 0;
    if (need > have) rem[k] = need - have;
  }
  return rem;
}

function completeCrossingRepair(state: RunState, crossing: CrossingState): void {
  crossing.repaired = true;
  openCrossingTiles(state, crossing);
  state.pendingEvents.push({
    type: 'crossing_repaired',
    message: `Курьеры доставили материалы: «${crossing.name}» восстановлен!`,
    x: crossing.x,
    y: crossing.y,
  });
}

const COURIER_CARRY_CAP = 4;

export function getBaseCourierLimit(base: BaseState): number {
  if (base.level <= 0) return 0;
  return base.level === 1 ? 1 : base.level; // 1 at Lv.1, 2 at Lv.2, 3 at Lv.3
}

function findAvailableCourierWorker(state: RunState, fromBaseId: string): WorkerState | null {
  const candidates = state.workers.filter(
    (w) => w.baseId === fromBaseId && !w.isGuard && !w.courierRouteId,
  );
  if (candidates.length === 0) return null;
  // Prefer a guide first if available, else the last non-guard worker
  return candidates.find((w) => w.isGuide) ?? candidates[candidates.length - 1];
}

export function addCourierRoute(
  state: RunState,
  fromBaseId: string,
  toTargetId: string,
  targetType: 'base' | 'crossing',
  resource: ResourceKind,
): void {
  const fromBase = state.bases.find((b) => b.id === fromBaseId && b.level >= 1);
  if (!fromBase) return;
  if (targetType === 'base' && toTargetId === fromBaseId) return;

  const currentForBase = state.couriers.filter((r) => r.fromBaseId === fromBaseId).length;
  const maxRoutes = getBaseCourierLimit(fromBase);
  if (currentForBase >= maxRoutes) {
    state.pendingEvents.push({
      type: 'toast',
      message: `Лимит курьерских маршрутов от «${fromBase.name}» (${maxRoutes}) исчерпан.`,
    });
    return;
  }

  const worker = findAvailableCourierWorker(state, fromBaseId);
  if (!worker) {
    state.pendingEvents.push({
      type: 'toast',
      message: `На базе «${fromBase.name}» нет свободного рабочего/проводника для каравана.`,
    });
    return;
  }

  const routeId = `route_${Math.round(state.elapsedSec * 100)}_${state.couriers.length}`;
  worker.courierRouteId = routeId;
  worker.assignedNodeId = null;
  worker.assignedPredatorId = null;
  worker.path = [];

  state.couriers.push({
    id: routeId,
    fromBaseId,
    toTargetId,
    targetType,
    resource,
    workerId: worker.id,
    phase: 'to_source',
  });

  state.pendingEvents.push({
    type: 'toast',
    message: `Запущен курьер (${RESOURCE_LABELS[resource]}) от «${fromBase.name}»!`,
    x: fromBase.x,
    y: fromBase.y,
  });
}

export function removeCourierRoute(state: RunState, routeId: string): void {
  const idx = state.couriers.findIndex((r) => r.id === routeId);
  if (idx < 0) return;
  const route = state.couriers[idx];
  if (route.workerId) {
    const w = state.workers.find((x) => x.id === route.workerId);
    if (w) {
      w.courierRouteId = null;
      w.path = [];
    }
  }
  state.couriers.splice(idx, 1);
}

function getDestinationPoint(
  state: RunState,
  targetType: 'base' | 'crossing',
  toTargetId: string,
): { x: number; y: number; base?: BaseState; crossing?: CrossingState } | null {
  if (targetType === 'base') {
    const b = state.bases.find((x) => x.id === toTargetId && x.level >= 1);
    return b ? { x: b.x, y: b.y + 1, base: b } : null;
  }
  const cr = state.crossings.find((x) => x.id === toTargetId && !x.repaired);
  if (!cr) return null;
  // Walk to nearest walkable approach point around the crossing
  const approachY = cr.kind === 'pass' ? cr.y : cr.y - 2.2;
  const approachX = cr.kind === 'pass' ? cr.x - 2.2 : cr.x;
  return { x: approachX, y: approachY, crossing: cr };
}

export function tickCouriers(state: RunState, dt: number): void {
  for (let i = state.couriers.length - 1; i >= 0; i -= 1) {
    const route = state.couriers[i];
    const fromBase = state.bases.find((b) => b.id === route.fromBaseId && b.level >= 1);
    const dest = getDestinationPoint(state, route.targetType, route.toTargetId);

    if (!fromBase || !dest) {
      removeCourierRoute(state, route.id);
      continue;
    }

    let worker = route.workerId ? state.workers.find((w) => w.id === route.workerId) : undefined;
    if (!worker || worker.isGuard) {
      const replacement = findAvailableCourierWorker(state, route.fromBaseId);
      if (!replacement) {
        route.workerId = null;
        continue;
      }
      replacement.courierRouteId = route.id;
      route.workerId = replacement.id;
      worker = replacement;
    }

    worker.workTimer = 0;
    worker.workTotal = 0;

    // Alert player if courier encounters a hostile threat on the road
    const danger = state.creatures.find((c) => dist(worker!.x, worker!.y, c.x, c.y) <= 2.7);
    if (danger && state.tutorialStep === 'done' && state.peaceTimerSec <= 0) {
      pushAlert(
        state,
        'courier_attack',
        'crit',
        `Опасность на дороге! ${worker.name} встретил угрозу.`,
        worker.x,
        worker.y,
      );
      if (dist(worker.x, worker.y, danger.x, danger.y) <= 1.65 && worker.attackCooldown <= 0) {
        worker.attackCooldown = 1.1;
        worker.hp = Math.max(0, worker.hp - 7);
        danger.hp -= worker.isGuide ? 14 : 6;
        danger.hurtFlash = 0.25;
      }
    }

    const moveFactor = getTileMoveFactor(state, worker.x, worker.y, worker.isGuide, worker.homeBiome);
    const speed = (worker.isGuide ? 3.05 : 2.75) * moveFactor;

    if (route.phase === 'to_source') {
      if (worker.carrying && worker.carrying.kind === route.resource && worker.carrying.amount > 0) {
        route.phase = 'to_dest';
        continue;
      }
      if (dist(worker.x, worker.y, fromBase.x, fromBase.y) <= 2.3) {
        worker.path = [];
        let maxTake = COURIER_CARRY_CAP;
        if (dest.crossing) {
          const rem = getRemainingCrossingCost(dest.crossing)[route.resource] ?? 0;
          if (rem <= 0) {
            removeCourierRoute(state, route.id);
            continue;
          }
          maxTake = Math.min(maxTake, rem);
        }
        const avail = fromBase.storage[route.resource];
        if (avail >= 1) {
          const take = Math.min(avail, maxTake);
          fromBase.storage[route.resource] -= take;
          worker.carrying = { kind: route.resource, amount: take };
          route.phase = 'to_dest';
        }
      } else {
        if (worker.path.length === 0) {
          worker.path = findPath(state, worker.x, worker.y, fromBase.x, fromBase.y + 1, 2400);
        }
        moveEntityAlongPath(worker, speed, dt);
      }
    } else {
      if (!worker.carrying || worker.carrying.amount <= 0) {
        route.phase = 'to_source';
        continue;
      }

      if (dist(worker.x, worker.y, dest.x, dest.y) <= 2.6) {
        worker.path = [];
        const delivered = worker.carrying;
        worker.carrying = null;

        if (dest.base) {
          dest.base.storage[delivered.kind] += delivered.amount;
          state.pendingEvents.push({
            type: 'resource_gained',
            message: `+${delivered.amount} (курьер)`,
            x: dest.base.x,
            y: dest.base.y,
          });
        } else if (dest.crossing) {
          const cr = dest.crossing;
          cr.delivered[delivered.kind] = (cr.delivered[delivered.kind] ?? 0) + delivered.amount;
          const fullySupplied = ALL_RESOURCE_KINDS.every(
            (k) => (cr.delivered[k] ?? 0) >= (cr.cost[k] ?? 0),
          );
          state.pendingEvents.push({
            type: 'resource_gained',
            message: `+${delivered.amount} к переходу`,
            x: cr.x,
            y: cr.y,
          });
          if (fullySupplied) {
            completeCrossingRepair(state, cr);
            removeCourierRoute(state, route.id);
            continue;
          }
        }
        route.phase = 'to_source';
      } else {
        if (worker.path.length === 0) {
          worker.path = findPath(state, worker.x, worker.y, dest.x, dest.y, 2400);
        }
        moveEntityAlongPath(worker, speed, dt);
      }
    }
  }
}
