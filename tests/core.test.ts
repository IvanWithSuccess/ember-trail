import { describe, expect, it } from 'vitest';
import { createSeamlessWorldRun } from '../src/core/gen/worldGenerator.ts';
import { createRng } from '../src/core/rng.ts';
import { applyCommand, stepSimulation } from '../src/core/sim/engine.ts';
import { findPath, isWalkable } from '../src/core/sim/pathfinding.ts';
import { shiftTribeReputation } from '../src/core/sim/tribeSystem.ts';

describe('Seamless World v2 (Stages A + B + C)', () => {
  it('generates 112x112 4-biome world with 6 bases, 4 tribes, and 3 sealed crossings', () => {
    const state = createSeamlessWorldRun(42);
    expect(state.mapWidth).toBe(112);
    expect(state.mapHeight).toBe(112);
    expect(state.bases).toHaveLength(6);
    expect(state.tribes).toHaveLength(4);
    expect(state.crossings).toHaveLength(3);
    expect(state.scientists).toHaveLength(6);

    const camp = state.bases[0];
    const house = state.bases.find((b) => b.kind === 'forest_house')!;
    const plane = state.bases.find((b) => b.kind === 'crashed_plane')!;
    const swampBase = state.bases.find((b) => b.kind === 'swamp_station')!;
    const mountainBase = state.bases.find((b) => b.kind === 'mountain_cabin')!;
    const desertBase = state.bases.find((b) => b.kind === 'desert_bunker')!;

    expect(findPath(state, camp.x, camp.y, house.x, house.y).length).toBeGreaterThan(0);
    expect(findPath(state, camp.x, camp.y, plane.x, plane.y).length).toBeGreaterThan(0);

    // Crossings block outside biomes until repaired
    for (const cr of state.crossings) {
      expect(cr.repaired).toBe(false);
      expect(isWalkable(state, cr.x, cr.y)).toBe(false);
    }
    expect(findPath(state, camp.x, camp.y, swampBase.x, swampBase.y)).toHaveLength(0);
    expect(findPath(state, camp.x, camp.y, mountainBase.x, mountainBase.y)).toHaveLength(0);
    expect(findPath(state, camp.x, camp.y, desertBase.x, desertBase.y)).toHaveLength(0);
  });

  it('starts on Tutorial Step 1 with 0 starter wood and drops visible animal loot upon kill', () => {
    const state = createSeamlessWorldRun(77);
    const rng = createRng(77);

    stepSimulation(state, rng, 0.1);
    expect(state.tutorialStep).toBe('gather_twigs');
    expect(state.bases[0].hearthLit).toBe(false);

    const fox = state.creatures.find((c) => c.kind === 'fox')!;
    fox.x = state.hero.x + 1;
    fox.y = state.hero.y;
    const startHp = state.hero.hp;

    for (let i = 0; i < 12; i += 1) {
      stepSimulation(state, rng, 0.1);
    }
    expect(state.hero.hp).toBe(startHp);
    expect(fox.state).toBe('patrol');

    applyCommand(state, { type: 'HERO_ATTACK', creatureId: fox.id });
    for (let i = 0; i < 40; i += 1) {
      stepSimulation(state, rng, 0.1);
    }
    expect(state.stats.creaturesDefeated).toBeGreaterThanOrEqual(1);
    expect(state.hero.backpack.pelts).toBeGreaterThanOrEqual(1);
    expect(state.hero.backpack.food).toBeGreaterThanOrEqual(2);
  });

  it('runs base work orders and dispatches courier routes hauling resources across bases', () => {
    const state = createSeamlessWorldRun(99);
    const rng = createRng(99);
    applyCommand(state, { type: 'SKIP_TUTORIAL' });

    const camp = state.bases[0];
    const house = state.bases.find((b) => b.kind === 'forest_house')!;
    state.hero.x = house.x;
    state.hero.y = house.y + 1;
    state.hero.backpack.wood = 8;
    state.hero.backpack.materials = 6;
    applyCommand(state, { type: 'CAPTURE_OR_UPGRADE_BASE', baseId: house.id });
    expect(house.level).toBe(1);

    // Rescue free forest scientist and place at house
    const freeSci = state.scientists.find((s) => !s.captiveOfTribeId)!;
    state.hero.x = freeSci.x;
    state.hero.y = freeSci.y;
    stepSimulation(state, rng, 0.1);
    expect(freeSci.followingHero).toBe(true);

    state.hero.x = house.x;
    state.hero.y = house.y;
    freeSci.x = house.x;
    freeSci.y = house.y;
    stepSimulation(state, rng, 0.1);
    expect(freeSci.rescued).toBe(true);
    expect(state.workers.some((w) => w.baseId === house.id)).toBe(true);

    // Complete a wood order at house
    applyCommand(state, { type: 'ADD_BASE_ORDER', baseId: house.id, kind: 'wood', amount: 3 });
    for (let i = 0; i < 200; i += 1) {
      stepSimulation(state, rng, 0.1);
      if (state.stats.ordersCompleted > 0) break;
    }
    expect(state.stats.ordersCompleted).toBeGreaterThanOrEqual(1);
    expect(house.storage.wood).toBeGreaterThanOrEqual(3);

    // Launch courier route house -> camp transferring wood
    const campWoodBefore = camp.storage.wood;
    applyCommand(state, {
      type: 'ADD_COURIER_ROUTE',
      fromBaseId: house.id,
      toTargetId: camp.id,
      targetType: 'base',
      resource: 'wood',
    });
    expect(state.couriers).toHaveLength(1);

    for (let i = 0; i < 250; i += 1) {
      stepSimulation(state, rng, 0.1);
      if (camp.storage.wood > campWoodBefore) break;
    }
    expect(camp.storage.wood).toBeGreaterThan(campWoodBefore);
  });

  it('supports tribal trade, captive ransom, guide recruitment, and hostile raid alerts', () => {
    const state = createSeamlessWorldRun(123);
    const rng = createRng(123);
    applyCommand(state, { type: 'SKIP_TUTORIAL' });
    state.peaceTimerSec = 0;

    const forestTribe = state.tribes.find((t) => t.biome === 'forest')!;
    const captiveId = forestTribe.captiveScientistId!;
    const sci = state.scientists.find((s) => s.id === captiveId)!;

    // Captive should NOT join just by proximity before ransom
    state.hero.x = sci.x;
    state.hero.y = sci.y;
    stepSimulation(state, rng, 0.1);
    expect(sci.rescued).toBe(false);

    // Trade + Ransom + Hire Guide
    state.hero.x = forestTribe.x;
    state.hero.y = forestTribe.y + 1;
    state.hero.backpack.fangs = 8;
    state.hero.backpack.food = 6;
    state.hero.backpack.pelts = 4;

    applyCommand(state, {
      type: 'TRADE_TRIBE',
      tribeId: forestTribe.id,
      give: 'fangs',
      giveAmount: 2,
      get: 'iron',
      getAmount: 3,
    });
    expect(state.hero.backpack.iron).toBe(3);

    applyCommand(state, { type: 'RANSOM_CAPTIVE', tribeId: forestTribe.id });
    expect(forestTribe.captiveRansomed).toBe(true);
    expect(sci.rescued).toBe(true);

    applyCommand(state, { type: 'HIRE_TRIBE_GUIDE', tribeId: forestTribe.id });
    expect(forestTribe.guidesHired).toBe(1);
    expect(state.workers.some((w) => w.isGuide && w.homeBiome === 'forest')).toBe(true);

    // Drop reputation below 25 -> alerts & raider spawn
    shiftTribeReputation(state, 'forest', -90);
    expect(forestTribe.reputation).toBeLessThan(25);
    expect(state.alerts.some((a) => a.kind === 'tribe_raid')).toBe(true);
    forestTribe.raidCooldownSec = 0.05;
    stepSimulation(state, rng, 0.1);
    expect(state.creatures.some((c) => c.kind === 'raider')).toBe(true);
  });

  it('tracks collapse mechanics (scorched depletion, schisms, Victory + Endless -> Scorched Earth)', () => {
    const state = createSeamlessWorldRun(202);
    const rng = createRng(202);
    applyCommand(state, { type: 'SKIP_TUTORIAL' });
    state.peaceTimerSec = 0;

    // Unlock all 3 crossings cleanly
    for (const cr of state.crossings) {
      state.hero.x = cr.x + (cr.kind === 'pass' ? -2 : 0);
      state.hero.y = cr.y + (cr.kind === 'pass' ? 0 : -2);
      state.hero.backpack.wood = 12;
      state.hero.backpack.materials = 12;
      state.hero.backpack.pelts = 4;
      state.hero.backpack.iron = 6;
      applyCommand(state, { type: 'REPAIR_CROSSING', crossingId: cr.id });
      expect(cr.repaired).toBe(true);
    }

    // Verify Mountain & Desert bases become reachable across opened pass & tunnel
    const mountain = state.bases.find((b) => b.kind === 'mountain_cabin')!;
    const desert = state.bases.find((b) => b.kind === 'desert_bunker')!;
    expect(findPath(state, state.bases[0].x, state.bases[0].y, mountain.x, mountain.y).length).toBeGreaterThan(0);
    expect(findPath(state, mountain.x, mountain.y, desert.x, desert.y).length).toBeGreaterThan(0);

    // Trigger depletion -> scorched earth tile update
    const node = state.nodes.find((n) => n.kind === 'tree' && n.biome === 'forest')!;
    node.amount = 1;
    state.hero.targetNodeId = node.id;
    state.hero.x = node.x;
    state.hero.y = node.y;
    for (let i = 0; i < 20; i += 1) stepSimulation(state, rng, 0.1);
    expect(state.collapse.depletedNodesCount).toBeGreaterThanOrEqual(1);
    expect(state.tiles[node.y * state.mapWidth + node.x]).toBe('scorched');

    // Trigger schism when cohesion < 26 & workers >= 2
    for (let k = 0; k < 2; k += 1) {
      state.workers.push({
        id: `test_w_${k}`,
        name: `Test${k}`,
        x: state.bases[0].x,
        y: state.bases[0].y,
        hp: 90,
        maxHp: 90,
        warmth: 90,
        hunger: 90,
        baseId: state.bases[0].id,
        isGuard: false,
        isGuide: false,
        assignedNodeId: null,
        assignedPredatorId: null,
        carrying: null,
        path: [],
        workTimer: 0,
        workTotal: 0,
        attackCooldown: 0,
        fleeing: false,
      });
    }
    state.collapse.cohesion = 18;
    stepSimulation(state, rng, 0.1);
    expect(state.collapse.schismsCount).toBe(1);
    expect(state.creatures.some((c) => c.kind === 'marauder')).toBe(true);

    // Complete all bases & scientists -> VICTORY -> CONTINUE_ENDLESS -> collapse to SCORCHED_EARTH
    for (const b of state.bases) {
      b.level = 1;
      b.hearthLit = true;
      b.hearthFuel = 60;
    }
    for (const s of state.scientists) s.rescued = true;
    stepSimulation(state, rng, 0.1);
    expect(state.phase).toBe('VICTORY');

    applyCommand(state, { type: 'CONTINUE_ENDLESS' });
    expect(state.phase).toBe('PLAYING');
    expect(state.endlessAfterVictory).toBe(true);

    // Fall of all bases -> tragic SCORCHED_EARTH finale
    for (const b of state.bases) b.hp = 0;
    stepSimulation(state, rng, 0.1);
    expect(state.phase).toBe('SCORCHED_EARTH');
  });
});
