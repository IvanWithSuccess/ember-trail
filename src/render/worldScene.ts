import Phaser from 'phaser';
import { getNearestActiveBase } from '../core/sim/baseSystem.ts';
import { PlayerCommand, RunState } from '../core/types.ts';
import { ChunkTerrainRenderer } from './chunkRenderer.ts';
import { LightingRenderer } from './lightingRenderer.ts';
import { registerStructureTextures } from './textures/structureTextures.ts';
import { registerTerrainTextures } from './textures/terrainTextures.ts';
import { registerUnitTextures } from './textures/unitTextures.ts';
import { WeatherFx } from './weatherFx.ts';
import { computeWorkMotion, drawWorkProgressBar, WorkFeedbackLayer } from './workFeedback.ts';
import { renderCourierAndTribeOverlays, renderTutorialMarkers } from './worldOverlays.ts';

export const TILE_PX = 32;

interface SpritePair {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
}

export class WorldScene extends Phaser.Scene {
  private getState!: () => RunState;
  private onCommand!: (cmd: PlayerCommand) => void;
  private onOpenBaseSheet!: () => void;
  private onOpenTribeSheet!: () => void;

  private chunkTerrain?: ChunkTerrainRenderer;
  private lighting?: LightingRenderer;
  private weatherFx?: WeatherFx;
  private workFx?: WorkFeedbackLayer;

  private nodeSprites = new Map<string, SpritePair>();
  private baseSprites = new Map<string, SpritePair>();
  private hearthSprites = new Map<string, Phaser.GameObjects.Image>();
  private canopySprites = new Map<string, Phaser.GameObjects.Image>();
  private tribeSprites = new Map<string, SpritePair>();
  private captiveSprites = new Map<string, Phaser.GameObjects.Image>();
  private lootSprites = new Map<string, SpritePair>();
  private scientistSprites = new Map<string, SpritePair>();
  private workerSprites = new Map<string, SpritePair>();
  private creatureSprites = new Map<string, SpritePair>();
  private heroPair?: SpritePair;
  private overlayGfx?: Phaser.GameObjects.Graphics;
  private tutorialGfx?: Phaser.GameObjects.Graphics;

  private dragStart: { x: number; y: number } | null = null;
  private dragging = false;
  private renderedStateRef: RunState | null = null;
  private alertPing?: { x: number; y: number; timer: number };

  constructor() {
    super('WorldScene');
  }

  public bindEngine(
    getState: () => RunState,
    onCommand: (cmd: PlayerCommand) => void,
    onOpenBaseSheet: () => void,
    onOpenTribeSheet: () => void,
  ): void {
    this.getState = getState;
    this.onCommand = onCommand;
    this.onOpenBaseSheet = onOpenBaseSheet;
    this.onOpenTribeSheet = onOpenTribeSheet;
  }

  public spawnPopup(wx: number, wy: number, text: string): void {
    this.workFx?.spawnPopup(wx * TILE_PX, wy * TILE_PX, text);
  }

  public centerOnHero(): void {
    const s = this.getState?.();
    if (!s) return;
    this.cameras.main.pan(s.hero.x * TILE_PX, s.hero.y * TILE_PX, 220, 'Sine.easeOut');
  }

  public centerOnBase(baseId?: string): void {
    const s = this.getState?.();
    if (!s) return;
    const base =
      s.bases.find((b) => b.id === (baseId ?? s.selectedBaseId)) ??
      getNearestActiveBase(s, s.hero.x, s.hero.y) ??
      s.bases[0];
    if (base) {
      this.cameras.main.pan(base.x * TILE_PX, base.y * TILE_PX, 220, 'Sine.easeOut');
    }
  }

  public panToWorld(wx: number, wy: number): void {
    this.alertPing = { x: wx, y: wy, timer: 1.8 };
    this.cameras.main.pan(wx * TILE_PX, wy * TILE_PX, 240, 'Sine.easeOut');
  }

  public create(): void {
    registerTerrainTextures(this);
    registerStructureTextures(this);
    registerUnitTextures(this);

    this.setupInput();
    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      this.cameras.main.setViewport(0, 0, gameSize.width, gameSize.height);
    });
    this.rebuildWorld(this.getState());
  }

  private makePair(x: number, y: number, texture: string, originY = 0.72): SpritePair {
    const shadow = this.add.image(x * TILE_PX, y * TILE_PX + 4, 'fx_shadow').setDepth(y * 10 + 99);
    const sprite = this.add
      .image(x * TILE_PX, y * TILE_PX, texture)
      .setOrigin(0.5, originY)
      .setDepth(y * 10 + 100);
    return { sprite, shadow };
  }

  private destroyPair(pair: SpritePair): void {
    pair.sprite.destroy();
    pair.shadow.destroy();
  }

  public rebuildWorld(state: RunState): void {
    this.children.removeAll();
    this.chunkTerrain?.destroy();
    this.lighting?.destroy();
    this.weatherFx?.destroy();
    this.workFx?.clear();

    this.nodeSprites.clear();
    this.baseSprites.clear();
    this.hearthSprites.clear();
    this.canopySprites.clear();
    this.tribeSprites.clear();
    this.captiveSprites.clear();
    this.lootSprites.clear();
    this.scientistSprites.clear();
    this.workerSprites.clear();
    this.creatureSprites.clear();

    this.renderedStateRef = state;

    const worldW = state.mapWidth * TILE_PX;
    const worldH = state.mapHeight * TILE_PX;

    this.chunkTerrain = new ChunkTerrainRenderer(this, state.mapWidth, state.mapHeight, TILE_PX);
    this.chunkTerrain.paintAll(state);
    state.collapse.terrainDirty = false;

    this.overlayGfx = this.add.graphics().setDepth(4500);
    this.tutorialGfx = this.add.graphics().setDepth(5150);
    this.workFx = new WorkFeedbackLayer(this);
    this.heroPair = this.makePair(state.hero.x, state.hero.y, 'unit_hero', 0.78);
    this.lighting = new LightingRenderer(this, state.mapWidth, state.mapHeight, TILE_PX);
    this.weatherFx = new WeatherFx(this);
    this.weatherFx.setDepth(5200);

    const cam = this.cameras.main;
    cam.setBounds(-TILE_PX, -TILE_PX, worldW + TILE_PX * 2, worldH + TILE_PX * 2);
    cam.setZoom(1.22);
    cam.centerOn(state.hero.x * TILE_PX, state.hero.y * TILE_PX);
  }

  private setupInput(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.dragStart = { x: pointer.x, y: pointer.y };
      this.dragging = false;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || !this.dragStart) return;
      const dx = pointer.x - pointer.prevPosition.x;
      const dy = pointer.y - pointer.prevPosition.y;
      if (Math.hypot(pointer.x - this.dragStart.x, pointer.y - this.dragStart.y) > 10) {
        this.dragging = true;
      }
      if (this.dragging) {
        const cam = this.cameras.main;
        cam.scrollX -= dx / cam.zoom;
        cam.scrollY -= dy / cam.zoom;
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const wasDragging = this.dragging;
      this.dragStart = null;
      this.dragging = false;
      if (wasDragging) return;
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.handleWorldTap(worldPt.x / TILE_PX, worldPt.y / TILE_PX);
    });

    this.input.on('wheel', (_p: unknown, _objs: unknown, _dx: number, dy: number) => {
      const cam = this.cameras.main;
      cam.setZoom(Phaser.Math.Clamp(cam.zoom - dy * 0.001, 0.85, 2.2));
    });
  }

  private handleWorldTap(wx: number, wy: number): void {
    const state = this.getState();
    if (state.phase !== 'PLAYING') return;

    // 1. Creature -> focus attack
    const crt = state.creatures.find((c) => Math.hypot(c.x - wx, c.y - wy) <= 1.2);
    if (crt) {
      this.onCommand({ type: 'HERO_ATTACK', creatureId: crt.id });
      return;
    }

    // 2. Unrescued free scientist -> rescue
    const sci = state.scientists.find(
      (s) => !s.rescued && !s.captiveOfTribeId && Math.hypot(s.x - wx, s.y - wy) <= 1.2,
    );
    if (sci) {
      this.onCommand({ type: 'HERO_RESCUE', scientistId: sci.id });
      return;
    }

    // 3. Loot drop -> pick up
    const drop = state.lootDrops.find((l) => Math.hypot(l.x - wx, l.y - wy) <= 1.15);
    if (drop) {
      this.onCommand({ type: 'HERO_LOOT', lootId: drop.id });
      return;
    }

    // 4. Unrepaired crossing -> repair or approach bank
    const crossing = state.crossings.find(
      (c) => !c.repaired && Math.abs(wx - c.x) <= 2.3 && Math.abs(wy - c.y) <= 2.4,
    );
    if (crossing) {
      if (Math.hypot(state.hero.x - crossing.x, state.hero.y - crossing.y) <= 5.0) {
        this.onCommand({ type: 'REPAIR_CROSSING', crossingId: crossing.id });
      } else {
        const ax = crossing.kind === 'pass' ? crossing.x - 3 : crossing.x;
        const ay = crossing.kind === 'pass' ? crossing.y : crossing.y - 3;
        this.onCommand({ type: 'MOVE_HERO', x: ax, y: ay });
      }
      return;
    }

    // 5. Tribe settlement -> select & open Tribe drawer or walk near
    const tappedTribe = state.tribes.find((t) => Math.hypot(t.x - wx, t.y - wy) <= 2.1);
    if (tappedTribe) {
      this.onCommand({ type: 'SELECT_TRIBE', tribeId: tappedTribe.id });
      if (Math.hypot(state.hero.x - tappedTribe.x, state.hero.y - tappedTribe.y) <= 5.5) {
        this.onOpenTribeSheet();
      } else {
        this.onCommand({ type: 'MOVE_HERO', x: tappedTribe.x, y: tappedTribe.y + 1.5 });
      }
      return;
    }

    // 6. Base -> select & open Base drawer / light hearth
    const tappedBase = state.bases.find((b) => Math.hypot(b.x - wx, b.y - wy) <= 1.9);
    if (tappedBase) {
      this.onCommand({ type: 'SELECT_BASE', baseId: tappedBase.id });
      if (tappedBase.level === 0) {
        if (Math.hypot(state.hero.x - tappedBase.x, state.hero.y - tappedBase.y) <= 4.6) {
          this.onOpenBaseSheet();
        } else {
          this.onCommand({ type: 'MOVE_HERO', x: tappedBase.x, y: tappedBase.y + 1.5 });
        }
      } else if (Math.hypot(state.hero.x - tappedBase.x, state.hero.y - tappedBase.y) <= 4.5 && !tappedBase.hearthLit) {
        this.onCommand({ type: 'FEED_BASE_HEARTH', baseId: tappedBase.id });
      } else {
        this.onOpenBaseSheet();
      }
      return;
    }

    // 7. Resource node -> Hero gathers directly
    const node = state.nodes.find((n) => n.amount > 0 && Math.hypot(n.x - wx, n.y - wy) <= 1.0);
    if (node) {
      this.onCommand({ type: 'HERO_GATHER', nodeId: node.id });
      return;
    }

    // 8. Ground -> move Hero
    this.onCommand({ type: 'MOVE_HERO', x: wx, y: wy });
  }

  public update(_time: number, deltaMs: number): void {
    const state = this.getState?.();
    if (!state) return;
    if (state !== this.renderedStateRef) {
      this.rebuildWorld(state);
    }

    if (state.collapse.terrainDirty) {
      state.collapse.terrainDirty = false;
      this.chunkTerrain?.paintAll(state);
    }

    const dt = deltaMs / 1000;
    if (this.alertPing) {
      this.alertPing.timer -= dt;
      if (this.alertPing.timer <= 0) this.alertPing = undefined;
    }
    this.syncEntities(state);
    this.workFx?.update(dt);
    this.lighting?.update(state, dt, this.cameras.main);
    this.weatherFx?.update(state, dt);
  }

  private syncEntities(state: RunState): void {
    const gfx = this.overlayGfx;
    gfx?.clear();

    const activeWorkNodes = new Set<string>();
    if (state.hero.gatherTotal > 0 && state.hero.targetNodeId) activeWorkNodes.add(state.hero.targetNodeId);
    for (const w of state.workers) {
      if (w.workTotal > 0 && w.assignedNodeId) activeWorkNodes.add(w.assignedNodeId);
    }

    // Resource nodes
    for (const n of state.nodes) {
      let pair = this.nodeSprites.get(n.id);
      if (!pair) {
        const originY = n.kind === 'tree' ? 0.84 : 0.65;
        pair = this.makePair(n.x, n.y, `node_${n.kind}`, originY);
        this.nodeSprites.set(n.id, pair);
      }
      const visible = n.amount > 0;
      pair.sprite.setVisible(visible);
      pair.shadow.setVisible(visible && n.kind !== 'twigs');
      if (visible) {
        const wobble = activeWorkNodes.has(n.id) ? Math.sin(state.elapsedSec * 22) * 1.6 : 0;
        pair.sprite.setPosition(n.x * TILE_PX + wobble, n.y * TILE_PX);
      }
    }

    // Bases + Hearths + Canopies
    for (const b of state.bases) {
      const texKey =
        b.kind === 'camp' ? 'base_camp' : `base_${b.kind}_${b.level >= 1 ? 1 : 0}`;
      let pair = this.baseSprites.get(b.id);
      if (!pair) {
        const bx = b.kind === 'camp' ? b.x - 1.5 : b.x;
        const by = b.kind === 'camp' ? b.y - 1.3 : b.y - 0.8;
        pair = this.makePair(bx, by, texKey, 0.72);
        this.baseSprites.set(b.id, pair);
      } else if (pair.sprite.texture.key !== texKey) {
        pair.sprite.setTexture(texKey);
      }

      let hearth = this.hearthSprites.get(b.id);
      const hearthTex = !b.hearthLit
        ? 'hearth_off'
        : Math.floor(state.elapsedSec * 6) % 2 === 0
          ? 'hearth_lit_1'
          : 'hearth_lit_2';
      if (!hearth) {
        hearth = this.add.image(b.x * TILE_PX, b.y * TILE_PX, hearthTex).setDepth(b.y * 10 + 95);
        this.hearthSprites.set(b.id, hearth);
      } else if (hearth.texture.key !== hearthTex) {
        hearth.setTexture(hearthTex);
      }
      hearth.setVisible(b.level >= 1);

      let canopy = this.canopySprites.get(b.id);
      if (b.hasCanopy) {
        if (!canopy) {
          canopy = this.add.image(b.x * TILE_PX, b.y * TILE_PX - 6, 'bld_rain_canopy').setDepth(4200);
          this.canopySprites.set(b.id, canopy);
        }
        canopy.setVisible(true);
      } else if (canopy) {
        canopy.setVisible(false);
      }

      if (b.level >= 1 && b.hp < b.maxHp && gfx) {
        gfx.fillStyle(0x23171c, 0.9);
        gfx.fillRect(b.x * TILE_PX - 18, b.y * TILE_PX - 34, 36, 5);
        gfx.fillStyle(0xe8483c, 1);
        gfx.fillRect(b.x * TILE_PX - 17, b.y * TILE_PX - 33, 34 * (b.hp / b.maxHp), 3);
      }
    }

    // Tribes + Captive Cages
    for (const t of state.tribes) {
      let pair = this.tribeSprites.get(t.id);
      if (!pair) {
        pair = this.makePair(t.x, t.y - 0.6, 'tribe_camp', 0.72);
        this.tribeSprites.set(t.id, pair);
      }
      let cage = this.captiveSprites.get(t.id);
      if (!cage) {
        cage = this.add
          .image((t.x + 1.4) * TILE_PX, (t.y + 0.6) * TILE_PX, 'captive_cage')
          .setOrigin(0.5, 0.75)
          .setDepth(t.y * 10 + 102);
        this.captiveSprites.set(t.id, cage);
      }
      cage.setVisible(!t.captiveRansomed && Boolean(t.captiveScientistId));
    }

    // Loot drops
    const activeLootIds = new Set<string>();
    for (const drop of state.lootDrops) {
      activeLootIds.add(drop.id);
      let pair = this.lootSprites.get(drop.id);
      if (!pair) {
        pair = this.makePair(drop.x, drop.y, 'loot_bag', 0.65);
        this.lootSprites.set(drop.id, pair);
      }
      const floatY = Math.sin(state.elapsedSec * 4.5 + drop.x) * 2;
      pair.sprite.setPosition(drop.x * TILE_PX, drop.y * TILE_PX + floatY);
    }
    for (const [id, pair] of this.lootSprites.entries()) {
      if (!activeLootIds.has(id)) {
        this.destroyPair(pair);
        this.lootSprites.delete(id);
      }
    }

    const bob = (moving: boolean, phase: number): number =>
      moving ? Math.abs(Math.sin(state.elapsedSec * 12 + phase)) * 2.5 : 0;

    // Free Unrescued Scientists
    for (const s of state.scientists) {
      let pair = this.scientistSprites.get(s.id);
      if (!pair) {
        pair = this.makePair(s.x, s.y, 'unit_scientist', 0.78);
        this.scientistSprites.set(s.id, pair);
      }
      const showFree = !s.rescued && !s.captiveOfTribeId;
      pair.sprite.setVisible(showFree);
      pair.shadow.setVisible(showFree);
      const hop = bob(s.followingHero, s.x);
      pair.sprite.setPosition(s.x * TILE_PX, s.y * TILE_PX - hop).setDepth(s.y * 10 + 100);
      pair.shadow.setPosition(s.x * TILE_PX, s.y * TILE_PX + 4).setDepth(s.y * 10 + 99);
    }

    // Workers, Guards, Couriers & Tribal Guides
    const activeWorkerIds = new Set<string>();
    for (const w of state.workers) {
      activeWorkerIds.add(w.id);
      const texKey = w.isGuide ? 'unit_guide' : w.isGuard ? 'unit_guard' : 'unit_worker';
      let pair = this.workerSprites.get(w.id);
      if (!pair) {
        pair = this.makePair(w.x, w.y, texKey, 0.78);
        this.workerSprites.set(w.id, pair);
      } else if (pair.sprite.texture.key !== texKey) {
        pair.sprite.setTexture(texKey);
      }

      const workNode = w.assignedNodeId ? state.nodes.find((n) => n.id === w.assignedNodeId) : undefined;
      const targetPt = workNode ?? w.path[0];
      const working = w.workTotal > 0 && Boolean(workNode);
      const motion = computeWorkMotion(
        working,
        w.path.length > 0,
        state.elapsedSec,
        w.x,
        w.y,
        targetPt ? targetPt.x : w.x,
        targetPt ? targetPt.y : w.y,
        w.x,
      );
      pair.sprite
        .setPosition(w.x * TILE_PX + motion.offsetX, w.y * TILE_PX + motion.offsetY)
        .setAngle(motion.angleDeg)
        .setFlipX(motion.flipX)
        .setDepth(w.y * 10 + 100);
      pair.shadow.setPosition(w.x * TILE_PX, w.y * TILE_PX + 4).setDepth(w.y * 10 + 99);

      if (w.courierRouteId && gfx) {
        gfx.fillStyle(w.carrying ? 0xffd84d : 0x4ad4b4, 0.95);
        gfx.fillCircle(w.x * TILE_PX, w.y * TILE_PX - 22, 3.5);
      }

      if (working && gfx) {
        drawWorkProgressBar(gfx, w.x * TILE_PX, w.y * TILE_PX, w.workTimer / w.workTotal, 0x62c456);
        if (targetPt) this.workFx?.emitWorkChips(targetPt.x * TILE_PX, targetPt.y * TILE_PX, 0xb06735);
      }
    }
    for (const [id, pair] of this.workerSprites.entries()) {
      if (!activeWorkerIds.has(id)) {
        this.destroyPair(pair);
        this.workerSprites.delete(id);
      }
    }

    // Creatures
    const activeCrtIds = new Set<string>();
    for (const c of state.creatures) {
      activeCrtIds.add(c.id);
      let pair = this.creatureSprites.get(c.id);
      if (!pair) {
        pair = this.makePair(c.x, c.y, `crt_${c.kind}`, 0.72);
        this.creatureSprites.set(c.id, pair);
      }
      const hop = bob(c.path.length > 0, c.y);
      pair.sprite
        .setPosition(c.x * TILE_PX, c.y * TILE_PX - hop)
        .setDepth(c.y * 10 + 100)
        .setTint(c.hurtFlash > 0 ? 0xff7070 : 0xffffff);
      pair.shadow.setPosition(c.x * TILE_PX, c.y * TILE_PX + 4).setDepth(c.y * 10 + 99);

      if (c.hp < c.maxHp && gfx) {
        gfx.fillStyle(0x23171c, 0.9);
        gfx.fillRect(c.x * TILE_PX - 13, c.y * TILE_PX - 22, 26, 4);
        gfx.fillStyle(0xe8483c, 1);
        gfx.fillRect(c.x * TILE_PX - 12, c.y * TILE_PX - 21, 24 * (c.hp / c.maxHp), 2);
      }
    }
    for (const [id, pair] of this.creatureSprites.entries()) {
      if (!activeCrtIds.has(id)) {
        this.destroyPair(pair);
        this.creatureSprites.delete(id);
      }
    }

    // Hero
    if (this.heroPair) {
      const targetNode = state.hero.targetNodeId
        ? state.nodes.find((n) => n.id === state.hero.targetNodeId)
        : undefined;
      const heroWorking = state.hero.gatherTotal > 0 && Boolean(targetNode);
      const nextPt = targetNode ?? state.hero.path[0];
      const motion = computeWorkMotion(
        heroWorking,
        state.hero.path.length > 0,
        state.elapsedSec,
        state.hero.x,
        state.hero.y,
        nextPt ? nextPt.x : state.hero.x,
        nextPt ? nextPt.y : state.hero.y,
      );
      this.heroPair.sprite
        .setPosition(state.hero.x * TILE_PX + motion.offsetX, state.hero.y * TILE_PX + motion.offsetY)
        .setAngle(motion.angleDeg)
        .setFlipX(motion.flipX)
        .setDepth(state.hero.y * 10 + 101)
        .setTint(state.hero.hurtFlash > 0 ? 0xff7070 : 0xffffff);
      this.heroPair.shadow
        .setPosition(state.hero.x * TILE_PX, state.hero.y * TILE_PX + 4)
        .setDepth(state.hero.y * 10 + 99);

      if (heroWorking && gfx && targetNode) {
        drawWorkProgressBar(
          gfx,
          state.hero.x * TILE_PX,
          state.hero.y * TILE_PX,
          state.hero.gatherProgress / state.hero.gatherTotal,
          0xffd84d,
        );
        this.workFx?.emitWorkChips(targetNode.x * TILE_PX, targetNode.y * TILE_PX, 0xb06735);
      }
    }

    if (gfx) renderCourierAndTribeOverlays(gfx, state, TILE_PX, this.alertPing);
    if (this.tutorialGfx) renderTutorialMarkers(this.tutorialGfx, state, TILE_PX);
  }
}
