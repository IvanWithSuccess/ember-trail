import Phaser from 'phaser';
import { getLightSources } from '../core/sim/baseSystem.ts';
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

    // Initialize unexplored fog once across entire map
    const d = this.imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 15;
      d[i + 1] = 29;
      d[i + 2] = 46;
      d[i + 3] = 208;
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

    const dayFrac = state.dayTimeSec / state.dayDurationSec;
    let ambientDark = 0;
    if (dayFrac >= 0.48 && dayFrac < 0.6) {
      ambientDark = ((dayFrac - 0.48) / 0.12) * 0.58;
    } else if (dayFrac >= 0.6 && dayFrac < 0.92) {
      ambientDark = 0.58;
    } else if (dayFrac >= 0.92) {
      ambientDark = 0.58 - ((dayFrac - 0.92) / 0.08) * 0.58;
    }

    if (state.weather.current === 'rain') ambientDark = Math.min(0.68, ambientDark + 0.14);
    if (state.weather.current === 'fog') ambientDark = Math.min(0.74, ambientDark + 0.22);
    if (state.weather.cuePending) ambientDark = Math.min(0.65, ambientDark + 0.06);

    const lights = getLightSources(state);
    const flicker = Math.sin(state.elapsedSec * 8.5) * 0.15 + Math.cos(state.elapsedSec * 13.1) * 0.08;
    const data = this.imgData.data;

    // Update only the visible camera window (+ 3 tile margin) for 60 FPS on large maps!
    const view = camera.worldView;
    const minPx = Math.max(0, Math.floor((view.left / this.tilePx - 3) * 2));
    const maxPx = Math.min(this.w - 1, Math.ceil((view.right / this.tilePx + 3) * 2));
    const minPy = Math.max(0, Math.floor((view.top / this.tilePx - 3) * 2));
    const maxPy = Math.min(this.h - 1, Math.ceil((view.bottom / this.tilePx + 3) * 2));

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
          data[idx + 3] = nearExplored ? 148 : 208;
          continue;
        }

        let lightFactor = 0;
        for (const src of lights) {
          const d = Math.hypot(wx - src.x, wy - src.y);
          const effR = src.radius + flicker;
          if (d < effR) {
            const norm = 1 - d / effR;
            const stepped = norm > 0.65 ? 1 : norm > 0.35 ? 0.68 : 0.35;
            if (stepped > lightFactor) lightFactor = stepped;
          }
        }

        const alpha = Math.max(0, ambientDark * (1 - lightFactor));
        data[idx] = lightFactor > 0.3 ? 34 : 16;
        data[idx + 1] = lightFactor > 0.3 ? 22 : 28;
        data[idx + 2] = lightFactor > 0.3 ? 16 : 56;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }

    this.texture.getContext().putImageData(this.imgData, 0, 0);
    this.texture.refresh();
  }

  public destroy(): void {
    this.sprite.destroy();
  }
}
