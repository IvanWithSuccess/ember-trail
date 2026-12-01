import Phaser from 'phaser';
import { RunState } from '../core/types.ts';

export class LightingRenderer {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly imgData: ImageData;
  private readonly w: number;
  private readonly h: number;
  private readonly tilePx: number;
  private timer = 0;

  constructor(scene: Phaser.Scene, mapWidth: number, mapHeight: number, tilePx: number) {
    this.w = mapWidth * 2;
    this.h = mapHeight * 2;
    this.tilePx = tilePx;
    const key = 'light_fog_overlay';
    if (scene.textures.exists(key)) scene.textures.remove(key);
    this.texture = scene.textures.createCanvas(key, this.w, this.h)!;
    this.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.imgData = this.texture.getContext().createImageData(this.w, this.h);

    const d = this.imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 15;
      d[i + 1] = 29;
      d[i + 2] = 46;
      d[i + 3] = 185;
    }

    this.sprite = scene.add
      .image((mapWidth * tilePx) / 2 - tilePx / 2, (mapHeight * tilePx) / 2 - tilePx / 2, key)
      .setDisplaySize(mapWidth * tilePx, mapHeight * tilePx)
      .setDepth(5000);
  }

  public update(state: RunState, dt: number, camera: Phaser.Cameras.Scene2D.Camera): void {
    this.timer += dt;
    if (this.timer < 0.08) return;
    this.timer = 0;

    const flicker = Math.sin(state.elapsedSec * 7.5) * 0.14;
    const data = this.imgData.data;

    const view = camera.worldView;
    const minPx = Math.max(0, Math.floor((view.left / this.tilePx - 3) * 2));
    const maxPx = Math.min(this.w - 1, Math.ceil((view.right / this.tilePx + 3) * 2));
    const minPy = Math.max(0, Math.floor((view.top / this.tilePx - 3) * 2));
    const maxPy = Math.min(this.h - 1, Math.ceil((view.bottom / this.tilePx + 3) * 2));

    const safeR = state.camp.safeRadius + flicker;

    for (let py = minPy; py <= maxPy; py += 1) {
      const wy = py / 2;
      const ty = Math.min(state.mapHeight - 1, Math.floor(wy));
      for (let px = minPx; px <= maxPx; px += 1) {
        const wx = px / 2;
        const tx = Math.min(state.mapWidth - 1, Math.floor(wx));
        const explored = state.explored[ty * state.mapWidth + tx] === 1;
        const idx = (py * this.w + px) * 4;

        if (!explored) {
          let nearExplored = false;
          for (let oy = -1; oy <= 1 && !nearExplored; oy += 1) {
            for (let ox = -1; ox <= 1; ox += 1) {
              const nx = Math.max(0, Math.min(state.mapWidth - 1, tx + ox));
              const ny = Math.max(0, Math.min(state.mapHeight - 1, ty + oy));
              if (state.explored[ny * state.mapWidth + nx] === 1) {
                nearExplored = true;
                break;
              }
            }
          }
          data[idx] = 15;
          data[idx + 1] = 29;
          data[idx + 2] = 46;
          data[idx + 3] = nearExplored ? 132 : 196;
          continue;
        }

        // Subtle cool shade outside campfire safe radius so safe zone is unmistakable
        const dCamp = Math.hypot(wx - state.camp.x, wy - state.camp.y);
        const outside = dCamp > safeR;
        data[idx] = 16;
        data[idx + 1] = 28;
        data[idx + 2] = 48;
        data[idx + 3] = outside ? 28 : 0;
      }
    }

    this.texture.getContext().putImageData(this.imgData, 0, 0);
    this.texture.refresh();
  }

  public destroy(): void {
    this.sprite.destroy();
  }
}
