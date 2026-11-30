import { CREATURE_DEFS } from '../data/entities.ts';
import { OrderKind, ResourceKind, ResourceNodeState, RunState, WorkerState } from '../types.ts';
import { addToResourceMap, getActiveBases } from './baseSystem.ts';
import { harvestNodeOnce } from './heroSystem.ts';
import { dist, findPath, getTileMoveFactor, moveEntityAlongPath } from './pathfinding.ts';
import { killCreature } from './threatSystem.ts';

function matchesOrder(node: ResourceNodeState, kind: OrderKind): boolean {
  switch (kind) {
    case 'wood':
      return node.kind === 'tree' || node.kind === 'twigs';
    case 'food':
      return node.kind === 'berry_bush';
    case 'materials':
      return node.kind === 'stone' || node.kind === 'scrap';
    case 'herbs':
      return node.kind === 'herb_patch';
    case 'iron':
      return node.kind === 'iron_vein' || node.kind === 'relic_ruin';
    case 'hunt':
      return false;
  }
}

function findOrderNode(state: RunState, baseX: number, baseY: number, kind: OrderKind): ResourceNodeState | null {
  let best: ResourceNodeState | null = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (n.amount <= 0 || !matchesOrder(n, kind)) continue;
    const dBase = dist(baseX, baseY, n.x, n.y);
    if (dBase > 24) continue;
    if (dBase < bestD) {
      bestD = dBase;
      best = n;
    }
  }
  return best;
}

export function tickOrdersAndWorkers(state: RunState, dt: number): void {
  const activeBases = getActiveBases(state);
  if (activeBases.length === 0) return;

  for (const base of activeBases) {
    const baseWorkers = state.workers
      .filter((w) => w.baseId === base.id && !w.courierRouteId)
      .sort((a, b) => Number(b.isGuide) - Number(a.isGuide));
    const guardLimit = Math.min(base.guardCount, baseWorkers.length);

    baseWorkers.forEach((w: WorkerState, idx: number) => {
      w.isGuard = w.isGuide || idx < guardLimit;
      if (w.attackCooldown > 0) w.attackCooldown = Math.max(0, w.attackCooldown - dt);

      const moveSpeedFactor = getTileMoveFactor(state, w.x, w.y, false, w.homeBiome);

      // Guard patrol & defense around assigned base
      if (w.isGuard) {
        w.workTimer = 0;
        w.workTotal = 0;
        const targetCrt = state.creatures.find(
          (c) => dist(c.x, c.y, base.x, base.y) <= 10.5,
        );
        if (targetCrt) {
          if (dist(w.x, w.y, targetCrt.x, targetCrt.y) <= 1.65) {
            w.path = [];
            if (w.attackCooldown <= 0) {
              w.attackCooldown = w.isGuide ? 0.85 : 1.0;
              targetCrt.hp -= w.isGuide ? 16 : 12;
              targetCrt.hurtFlash = 0.25;
              if (targetCrt.hp <= 0) {
                const cIdx = state.creatures.indexOf(targetCrt);
                if (cIdx >= 0) killCreature(state, cIdx);
              }
            }
          } else {
            if (w.path.length === 0) {
              w.path = findPath(state, w.x, w.y, targetCrt.x, targetCrt.y, 700);
            }
            moveEntityAlongPath(w, (w.isGuide ? 3.05 : 2.7) * moveSpeedFactor, dt);
          }
        } else {
          const angle = state.elapsedSec * 0.45 + idx * 2.1;
          const px = Math.round(base.x + Math.cos(angle) * 3.0);
          const py = Math.round(base.y + Math.sin(angle) * 3.0);
          if (dist(w.x, w.y, px, py) > 1.2 && w.path.length === 0) {
            w.path = findPath(state, w.x, w.y, px, py, 400);
          }
          moveEntityAlongPath(w, 1.9 * moveSpeedFactor, dt);
        }
        return;
      }

      // Non-guard workers flee when non-hunt threat is right next to them
      const currentOrder = base.orders[0];
      const nearThreat = state.creatures.find((c) => dist(w.x, w.y, c.x, c.y) <= 3.1);
      if (nearThreat && currentOrder?.kind !== 'hunt' && dist(w.x, w.y, base.x, base.y) > 2.4) {
        w.fleeing = true;
        w.workTimer = 0;
        w.workTotal = 0;
        w.path = findPath(state, w.x, w.y, base.x, base.y, 500);
      } else if (!nearThreat) {
        w.fleeing = false;
      }

      if (w.fleeing) {
        moveEntityAlongPath(w, 2.8 * moveSpeedFactor, dt);
        return;
      }

      // Deposit carried item into base local warehouse
      if (w.carrying) {
        w.workTimer = 0;
        w.workTotal = 0;
        if (dist(w.x, w.y, base.x, base.y) <= 2.2) {
          base.storage[w.carrying.kind] += w.carrying.amount;
          const deliveredAmt = w.carrying.amount;
          const deliveredKind = w.carrying.kind;
          w.carrying = null;
          w.path = [];

          if (currentOrder && orderAcceptsResource(currentOrder.kind, deliveredKind)) {
            currentOrder.completedAmount += deliveredAmt;
            if (currentOrder.completedAmount >= currentOrder.targetAmount) {
              base.orders.shift();
              state.stats.ordersCompleted += 1;
              state.pendingEvents.push({
                type: 'order_complete',
                message: `База «${base.name}»: заказ выполнен!`,
                x: base.x,
                y: base.y,
              });
            }
          }
        } else {
          if (w.path.length === 0) {
            w.path = findPath(state, w.x, w.y, base.x, base.y, 800);
          }
          moveEntityAlongPath(w, 2.5 * moveSpeedFactor, dt);
        }
        return;
      }

      // Auto-feed base hearth if fuel low and wood is in base storage
      if (base.hearthLit && base.hearthFuel < 36 && base.storage.wood >= 1) {
        if (dist(w.x, w.y, base.x, base.y) <= 2.2) {
          base.storage.wood -= 1;
          base.hearthFuel = Math.min(base.maxHearthFuel, base.hearthFuel + 38);
          return;
        }
      }

      if (!currentOrder) {
        w.workTimer = 0;
        w.workTotal = 0;
        if (dist(w.x, w.y, base.x, base.y) > 3.2 && w.path.length === 0) {
          w.path = findPath(state, w.x, w.y, base.x, base.y, 500);
        }
        moveEntityAlongPath(w, 2.1 * moveSpeedFactor, dt);
        return;
      }

      // Hunt order
      if (currentOrder.kind === 'hunt') {
        const drop = state.lootDrops.find((l) => dist(l.x, l.y, base.x, base.y) <= 22);
        if (drop) {
          if (dist(w.x, w.y, drop.x, drop.y) <= 1.4) {
            addToResourceMap(base.storage, drop.items);
            const dropIdx = state.lootDrops.indexOf(drop);
            if (dropIdx >= 0) state.lootDrops.splice(dropIdx, 1);
            const countGained =
              (drop.items.food ?? 0) + (drop.items.pelts ?? 0) + (drop.items.fangs ?? 0);
            currentOrder.completedAmount += Math.max(1, countGained);
            if (currentOrder.completedAmount >= currentOrder.targetAmount) {
              base.orders.shift();
              state.stats.ordersCompleted += 1;
              state.pendingEvents.push({
                type: 'order_complete',
                message: `База «${base.name}»: охота завершена!`,
                x: base.x,
                y: base.y,
              });
            }
          } else {
            if (w.path.length === 0) {
              w.path = findPath(state, w.x, w.y, drop.x, drop.y, 700);
            }
            moveEntityAlongPath(w, 2.6 * moveSpeedFactor, dt);
          }
          return;
        }

        const prey = state.creatures.find(
          (c) =>
            c.kind !== 'zombie' &&
            c.kind !== 'raider' &&
            c.kind !== 'marauder' &&
            dist(c.x, c.y, base.x, base.y) <= 22,
        );
        if (prey) {
          w.assignedPredatorId = prey.id;
          if (dist(w.x, w.y, prey.x, prey.y) <= 1.55) {
            w.path = [];
            if (w.attackCooldown <= 0) {
              w.attackCooldown = 1.0;
              prey.hp -= 13;
              prey.hurtFlash = 0.25;
              if (prey.hp <= 0) {
                const cIdx = state.creatures.indexOf(prey);
                if (cIdx >= 0) killCreature(state, cIdx);
                w.assignedPredatorId = null;
              }
            }
          } else {
            if (w.path.length === 0) {
              w.path = findPath(state, w.x, w.y, prey.x, prey.y, 800);
            }
            moveEntityAlongPath(w, 2.65 * moveSpeedFactor, dt);
          }
        }
        return;
      }

      // Gather order (wood, food, materials, herbs, iron)
      let node = w.assignedNodeId
        ? state.nodes.find((n) => n.id === w.assignedNodeId && n.amount > 0)
        : undefined;
      if (!node) {
        node = findOrderNode(state, base.x, base.y, currentOrder.kind) ?? undefined;
        w.assignedNodeId = node?.id ?? null;
      }

      if (node) {
        if (dist(w.x, w.y, node.x, node.y) <= 1.55) {
          w.path = [];
          const needed = node.kind === 'twigs' ? 1.0 : 1.75;
          w.workTotal = needed;
          w.workTimer += dt;
          if (w.workTimer >= needed) {
            w.workTimer = 0;
            w.workTotal = 0;
            const gained = harvestNodeOnce(
              state,
              node,
              base.kind === 'swamp_station' && base.level >= 2,
            );
            if (gained) {
              w.carrying = gained;
              state.pendingEvents.push({
                type: 'resource_gained',
                message: `+${gained.amount}`,
                x: node.x,
                y: node.y,
              });
            }
            w.assignedNodeId = null;
          }
        } else {
          w.workTimer = 0;
          w.workTotal = 0;
          if (w.path.length === 0) {
            w.path = findPath(state, w.x, w.y, node.x, node.y, 900);
          }
          moveEntityAlongPath(w, 2.5 * moveSpeedFactor, dt);
        }
      } else {
        w.workTimer = 0;
        w.workTotal = 0;
      }
    });
  }
}

function orderAcceptsResource(orderKind: OrderKind, res: ResourceKind): boolean {
  if (orderKind === 'wood') return res === 'wood';
  if (orderKind === 'food') return res === 'food';
  if (orderKind === 'materials') return res === 'materials';
  if (orderKind === 'herbs') return res === 'herbs';
  if (orderKind === 'iron') return res === 'iron' || res === 'relics';
  if (orderKind === 'hunt') return res === 'food' || res === 'pelts' || res === 'fangs';
  return false;
}

export function describeCreatureLoot(kind: keyof typeof CREATURE_DEFS): string {
  return CREATURE_DEFS[kind].lootLabel;
}
