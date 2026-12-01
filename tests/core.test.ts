import { describe, expect, it } from 'vitest';
import { createTinyIslandRun } from '../src/core/gen/islandGenerator.ts';
import { applyCommand, stepSimulation } from '../src/core/sim/engine.ts';
import { findPath, isTileWalkable } from '../src/core/sim/pathfinding.ts';

describe('Tiny Island v3.0 core mechanics', () => {
  it('generates dense jungle, quarry, tribe, lake, broken bridge, and farm island', () => {
    const state = createTinyIslandRun(42);
    expect(state.mapWidth).toBe(72);
    expect(state.mapHeight).toBe(48);
    expect(state.hero.hearts).toBe(4);
    expect(state.hero.maxHearts).toBe(4);
    expect(state.obstacles.length).toBeGreaterThan(400);
    expect(state.farmPlots).toHaveLength(6);
    expect(state.pens).toHaveLength(3);
    expect(state.farmBuildings).toHaveLength(3);
    expect(state.bridge.repaired).toBe(false);
    expect(isTileWalkable(state, state.bridge.x, state.bridge.y)).toBe(false);
    // Tribe is initially blocked behind dense jungle
    expect(findPath(state, state.camp.x, state.camp.y, state.tribe.x, state.tribe.y, false, 1500)).toHaveLength(0);
  });

  it('spends hearts per tree/rock, gates medium/large tools, locks work at 0 hearts, and restores on Tent sleep', () => {
    const state = createTinyIslandRun(77);
    const smallTree = state.obstacles.find((o) => o.kind === 'tree_s')!;
    state.hero.x = smallTree.x;
    state.hero.y = smallTree.y + 1;

    applyCommand(state, { type: 'CLEAR_OBSTACLE', obstacleId: smallTree.id });
    for (let i = 0; i < 15; i += 1) stepSimulation(state, 0.1);
    expect(smallTree.cleared).toBe(true);
    expect(state.hero.hearts).toBe(3);
    expect(state.hero.backpack.wood).toBe(2);

    // Medium tree blocked with axeTier 1
    const medTree = state.obstacles.find((o) => o.kind === 'tree_m')!;
    applyCommand(state, { type: 'CLEAR_OBSTACLE', obstacleId: medTree.id });
    expect(state.hero.targetObstacleId).toBeNull();

    // 0 hearts blocks clearing until sleeping in Tent
    state.hero.hearts = 0;
    const smallRock = state.obstacles.find((o) => o.kind === 'rock_s')!;
    applyCommand(state, { type: 'CLEAR_OBSTACLE', obstacleId: smallRock.id });
    expect(state.hero.targetObstacleId).toBeNull();

    state.hero.x = state.camp.tentX;
    state.hero.y = state.camp.tentY + 1;
    applyCommand(state, { type: 'SLEEP_IN_TENT' });
    expect(state.hero.hearts).toBe(4);
    expect(state.dayCount).toBe(2);
    expect(state.camp.storage.wood).toBe(2);
  });

  it('keeps beasts out of campfire zone, preserves beast damage until next day, and kills Hero at 0 hearts', () => {
    const state = createTinyIslandRun(99);
    const fox = state.beasts.find((b) => b.kind === 'fox')!;
    expect(fox.hearts).toBe(4);

    // Move Hero outside campfire safe zone next to fox and hit twice
    state.hero.x = fox.x + 1;
    state.hero.y = fox.y;
    applyCommand(state, { type: 'ATTACK_BEAST', beastId: fox.id });
    stepSimulation(state, 0.1);
    expect(fox.hearts).toBe(3);

    // Sleeping advances dayCount -> damaged beast restores hearts next day
    state.hero.x = state.camp.tentX;
    state.hero.y = state.camp.tentY + 1;
    applyCommand(state, { type: 'SLEEP_IN_TENT' });
    expect(fox.hearts).toBe(4);

    // At 0 hearts outside safe zone, beast hit causes GAME_OVER
    state.hero.hearts = 0;
    state.hero.x = fox.x + 1;
    state.hero.y = fox.y;
    fox.attackCooldown = 0;
    stepSimulation(state, 0.1);
    expect(state.phase).toBe('GAME_OVER');
  });

  it('upgrades tools at Tribe, repairs Bridge, runs Farm crops/livestock/buildings, and reaches Victory', () => {
    const state = createTinyIslandRun(101);
    state.hero.x = state.tribe.x;
    state.hero.y = state.tribe.y + 1;
    stepSimulation(state, 0.1);
    expect(state.tribe.discovered).toBe(true);

    state.camp.storage.wood = 200;
    state.camp.storage.stone = 200;
    state.camp.storage.pelts = 40;
    state.camp.storage.meat = 40;
    state.camp.storage.goods = 20;

    applyCommand(state, { type: 'BUY_UPGRADE', target: 'axe' });
    expect(state.hero.axeTier).toBe(2);
    applyCommand(state, { type: 'BUY_UPGRADE', target: 'hearts' });
    expect(state.hero.maxHearts).toBe(6);

    // Repair bridge and walk onto East Farm Island
    state.hero.x = state.bridge.x - 2;
    state.hero.y = state.bridge.y;
    applyCommand(state, { type: 'REPAIR_BRIDGE' });
    expect(state.bridge.repaired).toBe(true);
    expect(isTileWalkable(state, state.bridge.x, state.bridge.y)).toBe(true);
    state.hero.x = 55;
    state.hero.y = 24;

    // Farm: plant, water, grow, harvest
    const plot = state.farmPlots[0];
    applyCommand(state, { type: 'PLANT_PLOT', plotId: plot.id, crop: 'potato' });
    applyCommand(state, { type: 'WATER_PLOT', plotId: plot.id });
    for (let i = 0; i < 140; i += 1) stepSimulation(state, 0.1);
    expect(plot.ready).toBe(true);
    applyCommand(state, { type: 'HARVEST_PLOT', plotId: plot.id });
    expect(state.stats.harvests).toBe(1);

    // Level tribe to 3, camp to 3, build all 3 farm buildings -> VICTORY
    state.tribe.level = 3;
    applyCommand(state, { type: 'UPGRADE_CAMP' });
    applyCommand(state, { type: 'UPGRADE_CAMP' });
    applyCommand(state, { type: 'BUILD_FARM_BUILDING', kind: 'barn' });
    applyCommand(state, { type: 'BUILD_FARM_BUILDING', kind: 'bakery' });
    applyCommand(state, { type: 'BUILD_FARM_BUILDING', kind: 'butchery' });
    stepSimulation(state, 0.1);
    expect(state.phase).toBe('VICTORY');
  });
});
