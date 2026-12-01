import Phaser from 'phaser';
import { PlayerCommand, RunState } from '../core/types.ts';
import { ChunkTerrainRenderer } from './chunkRenderer.ts';
import { LightingRenderer } from './lightingRenderer.ts';
import { registerStructureTextures } from './textures/structureTextures.ts';
import { registerTerrainTextures } from './textures/terrainTextures.ts';
import { registerUnitTextures } from './textures/unitTextures.ts';
import { computeWorkMotion, drawWorkProgressBar, WorkFeedbackLayer } from './workFeedback.ts';

export const TILE_PX = 32;

interface SpritePair {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
}

export class WorldScene extends Phaser.Scene {
  private getState!: () => RunState;
  private onCommand!: (cmd: PlayerCommand) => void;
  private onOpenCampSheet!: () => void;
  private onOpenTribeSheet!: () => void;
  private onOpenFarmSheet!: () => void;

  private chunkTerrain?: ChunkTerrainRenderer;
  private lighting?: LightingRenderer;
  private workFx?: WorkFeedbackLayer;

  private obstacleSprites = new Map<string, SpritePair>();
  private beastSprites = new Map<string, SpritePair>();
  private plotSprites = new Map<string, Phaser.GameObjects.Image>();
  private penSprites = new Map<string, Phaser.GameObjects.Image>();
  private farmBldSprites = new Map<string, Phaser.GameObjects.Image>();
  private tentSprite?: Phaser.GameObjects.Image;
  private hearthSprite?: Phaser.GameObjects.Image;
  private heroPair?: SpritePair;
  private overlayGfx?: Phaser.GameObjects.Graphics;

  private dragStart: { x: number; y: number } | null = null;
  private dragging = false;
  private renderedStateRef: RunState | null = null;
  private bridgeWasRepaired = false;

  constructor() {
    super('WorldScene');
  }

  public bindEngine(
    getState: () => RunState,
    onCommand: (cmd: PlayerCommand) => void,
    onOpenCampSheet: () => void,
    onOpenTribeSheet: () => void,
    onOpenFarmSheet: () => void,
  ): void {
    this.getState = getState;
    this.onCommand = onCommand;
    this.onOpenCampSheet = onOpenCampSheet;
    this.onOpenTribeSheet = onOpenTribeSheet;
    this.onOpenFarmSheet = onOpenFarmSheet;
  }

  public spawnPopup(wx: number, wy: number, text: string): void {
    this.workFx?.spawnPopup(wx * TILE_PX, wy * TILE_PX, text);
  }

  public centerOnHero(): void {
    const s = this.getState?.();
    if (!s) return;
    this.cameras.main.pan(s.hero.x * TILE_PX, s.hero.y * TILE_PX, 220, 'Sine.easeOut');
  }

  public panToWorld(wx: number, wy: number): void {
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
    this.workFx?.clear();

    this.obstacleSprites.clear();
    this.beastSprites.clear();
    this.plotSprites.clear();
    this.penSprites.clear();
    this.farmBldSprites.clear();

    this.renderedStateRef = state;
    this.bridgeWasRepaired = state.bridge.repaired;

    const worldW = state.mapWidth * TILE_PX;
    const worldH = state.mapHeight * TILE_PX;

    this.chunkTerrain = new ChunkTerrainRenderer(this, state.mapWidth, state.mapHeight, TILE_PX);
    this.chunkTerrain.paintAll(state);

    this.overlayGfx = this.add.graphics().setDepth(4500);
    this.workFx = new WorkFeedbackLayer(this);

    this.tentSprite = this.add
      .image(state.camp.tentX * TILE_PX, state.camp.tentY * TILE_PX, `camp_tent_${state.camp.campLevel}`)
      .setOrigin(0.5, 0.75)
      .setDepth(state.camp.tentY * 10 + 98);
    this.hearthSprite = this.add
      .image(state.camp.x * TILE_PX, state.camp.y * TILE_PX, 'hearth_lit_1')
      .setDepth(state.camp.y * 10 + 96);
    this.add
      .image(state.tribe.x * TILE_PX, state.tribe.y * TILE_PX, 'tribe_camp')
      .setOrigin(0.5, 0.72)
      .setDepth(state.tribe.y * 10 + 98);

    for (const p of state.farmPlots) {
      const img = this.add.image(p.x * TILE_PX, p.y * TILE_PX, 'plot_empty').setDepth(40);
      this.plotSprites.set(p.id, img);
    }
    for (const pen of state.pens) {
      const img = this.add.image(pen.x * TILE_PX, pen.y * TILE_PX, 'pen_animal').setDepth(45);
      this.penSprites.set(pen.kind, img);
    }
    for (const bld of state.farmBuildings) {
      const img = this.add
        .image(bld.x * TILE_PX, bld.y * TILE_PX, 'bld_foundation')
        .setOrigin(0.5, 0.72)
        .setDepth(bld.y * 10 + 96);
      this.farmBldSprites.set(bld.kind, img);
    }

    this.heroPair = this.makePair(state.hero.x, state.hero.y, 'unit_hero', 0.78);
    this.lighting = new LightingRenderer(this, state.mapWidth, state.mapHeight, TILE_PX);

    const cam = this.cameras.main;
    cam.setBounds(-TILE_PX, -TILE_PX, worldW + TILE_PX * 2, worldH + TILE_PX * 2);
    cam.setZoom(1.26);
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

    // 1. Beast -> attack
    const beast = state.beasts.find((b) => Math.hypot(b.x - wx, b.y - wy) <= 1.2);
    if (beast) {
      this.onCommand({ type: 'ATTACK_BEAST', beastId: beast.id });
      return;
    }

    // 2. Broken bridge -> repair or walk to bank
    if (!state.bridge.repaired && Math.abs(wx - state.bridge.x) <= 2.4 && Math.abs(wy - state.bridge.y) <= 2.2) {
      if (Math.hypot(state.hero.x - state.bridge.x, state.hero.y - state.bridge.y) <= 4.5) {
        this.onCommand({ type: 'REPAIR_BRIDGE' });
      } else {
        this.onCommand({ type: 'MOVE_HERO', x: 40, y: 24 });
      }
      return;
    }

    // 3. Tribe camp -> open Tribe sheet or approach
    if (Math.hypot(wx - state.tribe.x, wy - state.tribe.y) <= 1.8) {
      if (Math.hypot(state.hero.x - state.tribe.x, state.hero.y - state.tribe.y) <= 5.5 && state.tribe.discovered) {
        this.onOpenTribeSheet();
      } else {
        this.onCommand({ type: 'MOVE_HERO', x: state.tribe.x, y: state.tribe.y + 1.5 });
      }
      return;
    }

    // 4. Tent -> sleep / Campfire -> open Camp sheet
    if (Math.hypot(wx - state.camp.tentX, wy - state.camp.tentY) <= 1.4) {
      this.onCommand({ type: 'SLEEP_IN_TENT' });
      return;
    }
    if (Math.hypot(wx - state.camp.x, wy - state.camp.y) <= 1.5) {
      this.onOpenCampSheet();
      return;
    }

    // 5. Farm plots / pens / buildings -> open Farm sheet or interact plot
    const plot = state.farmPlots.find((p) => Math.hypot(p.x - wx, p.y - wy) <= 1.15);
    if (plot) {
      if (state.bridge.repaired && Math.hypot(state.hero.x - plot.x, state.hero.y - plot.y) <= 5.0) {
        this.onCommand({ type: 'FARM_INTERACT_PLOT', plotId: plot.id });
      } else {
        this.onOpenFarmSheet();
      }
      return;
    }

    if (
      state.pens.some((p) => Math.hypot(p.x - wx, p.y - wy) <= 1.3) ||
      state.farmBuildings.some((b) => Math.hypot(b.x - wx, b.y - wy) <= 1.4)
    ) {
      this.onOpenFarmSheet();
      return;
    }

    // 6. Dense Jungle Obstacle -> chop or mine
    const obs = state.obstacles.find((o) => !o.cleared && Math.hypot(o.x - wx, o.y - wy) <= 0.95);
    if (obs) {
      this.onCommand({ type: 'CLEAR_OBSTACLE', obstacleId: obs.id });
      return;
    }

    // 7. Ground -> move
    this.onCommand({ type: 'MOVE_HERO', x: wx, y: wy });
  }

  public update(_time: number, deltaMs: number): void {
    const state = this.getState?.();
    if (!state) return;
    if (state !== this.renderedStateRef) {
      this.rebuildWorld(state);
    }

    if (state.bridge.repaired && !this.bridgeWasRepaired) {
      this.bridgeWasRepaired = true;
      this.chunkTerrain?.paintAll(state);
    }

    const dt = deltaMs / 1000;
    this.syncEntities(state);
    this.workFx?.update(dt);
    this.lighting?.update(state, dt, this.cameras.main);
  }

  private syncEntities(state: RunState): void {
    const gfx = this.overlayGfx;
    gfx?.clear();

    // Campfire safe radius visual boundary
    if (gfx) {
      gfx.lineStyle(2, 0xffd84d, 0.32);
      gfx.strokeCircle(state.camp.x * TILE_PX, state.camp.y * TILE_PX, state.camp.safeRadius * TILE_PX);
    }

    if (this.tentSprite) {
      const tentTex = `camp_tent_${state.camp.campLevel}`;
      if (this.tentSprite.texture.key !== tentTex) this.tentSprite.setTexture(tentTex);
    }
    if (this.hearthSprite) {
      const hTex = Math.floor(state.elapsedSec * 6) % 2 === 0 ? 'hearth_lit_1' : 'hearth_lit_2';
      if (this.hearthSprite.texture.key !== hTex) this.hearthSprite.setTexture(hTex);
    }

    for (const p of state.farmPlots) {
      const img = this.plotSprites.get(p.id);
      if (!img) continue;
      const tex = p.ready ? 'plot_ready' : p.crop ? 'plot_growing' : 'plot_empty';
      if (img.texture.key !== tex) img.setTexture(tex);
    }
    for (const bld of state.farmBuildings) {
      const img = this.farmBldSprites.get(bld.kind);
      if (!img) continue;
      const tex = bld.level >= 1 ? 'bld_farm_built' : 'bld_foundation';
      if (img.texture.key !== tex) img.setTexture(tex);
    }

    // Obstacles
    for (const o of state.obstacles) {
      let pair = this.obstacleSprites.get(o.id);
      if (!pair) {
        const originY = o.kind.startsWith('tree') ? 0.8 : 0.65;
        pair = this.makePair(o.x, o.y, `obs_${o.kind}`, originY);
        this.obstacleSprites.set(o.id, pair);
      }
      pair.sprite.setVisible(!o.cleared);
      pair.shadow.setVisible(!o.cleared);
      if (!o.cleared) {
        const working = state.hero.targetObstacleId === o.id && state.hero.workTotal > 0;
        const wobble = working ? Math.sin(state.elapsedSec * 24) * 1.6 : 0;
        pair.sprite.setPosition(o.x * TILE_PX + wobble, o.y * TILE_PX);
      }
    }

    const bob = (moving: boolean, phase: number): number =>
      moving ? Math.abs(Math.sin(state.elapsedSec * 12 + phase)) * 2.5 : 0;

    // Beasts
    const activeBeasts = new Set<string>();
    for (const b of state.beasts) {
      activeBeasts.add(b.id);
      let pair = this.beastSprites.get(b.id);
      if (!pair) {
        pair = this.makePair(b.x, b.y, `crt_${b.kind}`, 0.72);
        this.beastSprites.set(b.id, pair);
      }
      const hop = bob(b.path.length > 0, b.y);
      pair.sprite
        .setPosition(b.x * TILE_PX, b.y * TILE_PX - hop)
        .setDepth(b.y * 10 + 100)
        .setTint(b.hurtFlash > 0 ? 0xff7070 : 0xffffff);
      pair.shadow.setPosition(b.x * TILE_PX, b.y * TILE_PX + 4).setDepth(b.y * 10 + 99);

      if (gfx && b.hearts < b.maxHearts) {
        gfx.fillStyle(0x23171c, 0.9);
        gfx.fillRect(b.x * TILE_PX - 14, b.y * TILE_PX - 24, 28, 5);
        gfx.fillStyle(0xe8483c, 1);
        gfx.fillRect(b.x * TILE_PX - 13, b.y * TILE_PX - 23, 26 * (b.hearts / b.maxHearts), 3);
      }
    }
    for (const [id, pair] of this.beastSprites.entries()) {
      if (!activeBeasts.has(id)) {
        this.destroyPair(pair);
        this.beastSprites.delete(id);
      }
    }

    // Hero
    if (this.heroPair) {
      const targetObs = state.hero.targetObstacleId
        ? state.obstacles.find((o) => o.id === state.hero.targetObstacleId)
        : undefined;
      const working = state.hero.workTotal > 0 && Boolean(targetObs);
      const nextPt = targetObs ?? state.hero.path[0];
      const motion = computeWorkMotion(
        working,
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

      if (working && gfx && targetObs) {
        drawWorkProgressBar(
          gfx,
          state.hero.x * TILE_PX,
          state.hero.y * TILE_PX,
          state.hero.workTimer / state.hero.workTotal,
          0xffd84d,
        );
        const chipColor = targetObs.kind.startsWith('tree') ? 0xb06735 : 0x7c8b9e;
        this.workFx?.emitWorkChips(targetObs.x * TILE_PX, targetObs.y * TILE_PX, chipColor);
      }
    }

    if (gfx && state.hero.path.length > 0) {
      const last = state.hero.path[state.hero.path.length - 1];
      gfx.fillStyle(0xffd84d, 0.95);
      gfx.fillRect(last.x * TILE_PX - 3, last.y * TILE_PX - 3, 6, 6);
    }
  }
}
