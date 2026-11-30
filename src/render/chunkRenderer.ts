import Phaser from 'phaser';
import { RunState } from '../core/types.ts';
import { PIXEL_PALETTE } from './palette.ts';
import { TERRAIN_MATRICES } from './textures/terrainTextures.ts';

const CHUNK_TILES = 28; // 112 / 28 = exact 4x4 grid of chunks
const NATIVE_TILE = 16;

export class ChunkTerrainRenderer {
  private readonly scene: Phaser.Scene;
  private readonly chunkImages: Phaser.GameObjects.Image[] = [];
  private readonly chunkTextures: Phaser.Textures.CanvasTexture[] = [];
  private readonly chunksX: number;
  private readonly chunksY: number;

  constructor(scene: Phaser.Scene, mapWidth: number, mapHeight: number, tilePx: number) {
    this.scene = scene;
    this.chunksX = Math.ceil(mapWidth / CHUNK_TILES);
    this.chunksY = Math.ceil(mapHeight / CHUNK_TILES);

    for (let cy = 0; cy < this.chunksY; cy += 1) {
      for (let cx = 0; cx < this.chunksX; cx += 1) {
        const key = `terrain_chunk_${cx}_${cy}`;
        if (scene.textures.exists(key)) scene.textures.remove(key);
        const pxSize = CHUNK_TILES * NATIVE_TILE;
        const tex = scene.textures.createCanvas(key, pxSize, pxSize)!;
        tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.chunkTextures.push(tex);

        const worldW = CHUNK_TILES * tilePx;
        const img = scene.add
          .image(cx * worldW + worldW / 2 - tilePx / 2, cy * worldW + worldW / 2 - tilePx / 2, key)
          .setDisplaySize(worldW, worldW)
          .setDepth(0);
        this.chunkImages.push(img);
      }
    }
  }

  public paintAll(state: RunState): void {
    for (let cy = 0; cy < this.chunksY; cy += 1) {
      for (let cx = 0; cx < this.chunksX; cx += 1) {
        this.paintChunk(state, cx, cy);
      }
    }
  }

  public paintChunk(state: RunState, cx: number, cy: number): void {
    const tex = this.chunkTextures[cy * this.chunksX + cx];
    if (!tex) return;
    const ctx = tex.getContext();
    const startX = cx * CHUNK_TILES;
    const startY = cy * CHUNK_TILES;

    for (let ly = 0; ly < CHUNK_TILES; ly += 1) {
      const ty = startY + ly;
      if (ty >= state.mapHeight) break;
      for (let lx = 0; lx < CHUNK_TILES; lx += 1) {
        const tx = startX + lx;
        if (tx >= state.mapWidth) break;

        const tile = state.tiles[ty * state.mapWidth + tx];
        const matrix = TERRAIN_MATRICES[tile] ?? TERRAIN_MATRICES.grass;
        const ox = lx * NATIVE_TILE;
        const oy = ly * NATIVE_TILE;

        for (let py = 0; py < 16; py += 1) {
          const row = matrix[py];
          for (let px = 0; px < 16; px += 1) {
            const color = PIXEL_PALETTE[row[px]];
            if (color && color !== 'transparent') {
              ctx.fillStyle = color;
              ctx.fillRect(ox + px, oy + py, 1, 1);
            }
          }
        }

        // 2.5D cliff bank on bottom edge before water
        if (
          tile !== 'water' &&
          tile !== 'bridge_broken' &&
          tile !== 'bridge_built' &&
          ty + 1 < state.mapHeight &&
          (state.tiles[(ty + 1) * state.mapWidth + tx] === 'water' ||
            state.tiles[(ty + 1) * state.mapWidth + tx] === 'bridge_broken')
        ) {
          ctx.fillStyle = PIXEL_PALETTE.Q;
          ctx.fillRect(ox, oy + 12, 16, 3);
          ctx.fillStyle = PIXEL_PALETTE.z;
          ctx.fillRect(ox, oy + 15, 16, 1);
        }

        const biome = state.biomes[ty * state.mapWidth + tx];
        if (biome === 'forest' && (tile === 'grass' || tile === 'clearing') && (tx * 73 + ty * 139) % 21 === 0) {
          ctx.fillStyle = PIXEL_PALETTE.I;
          ctx.fillRect(ox + 5, oy + 5, 1, 3);
          ctx.fillRect(ox + 4, oy + 6, 3, 1);
          ctx.fillStyle = PIXEL_PALETTE.y;
          ctx.fillRect(ox + 5, oy + 6, 1, 1);
        }
      }
    }

    tex.refresh();
  }

  public destroy(): void {
    for (const img of this.chunkImages) img.destroy();
    for (let cy = 0; cy < this.chunksY; cy += 1) {
      for (let cx = 0; cx < this.chunksX; cx += 1) {
        const key = `terrain_chunk_${cx}_${cy}`;
        if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
      }
    }
  }
}
