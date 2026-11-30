import Phaser from 'phaser';
import { PIXEL_PALETTE } from '../palette.ts';

export function registerPixelTexture(
  scene: Phaser.Scene,
  key: string,
  rows: readonly string[],
  scale = 2,
): void {
  if (scene.textures.exists(key)) return;
  const h = rows.length;
  const w = rows[0]?.length ?? 16;
  const canvasTex = scene.textures.createCanvas(key, w * scale, h * scale);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.clearRect(0, 0, w * scale, h * scale);

  for (let y = 0; y < h; y += 1) {
    const row = rows[y];
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      const color = PIXEL_PALETTE[ch];
      if (!color || color === 'transparent') continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  canvasTex.refresh();
  canvasTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function registerShadowTexture(scene: Phaser.Scene): void {
  const key = 'fx_shadow';
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, 32, 16);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.fillStyle = 'rgba(22, 18, 24, 0.34)';
  ctx.fillRect(6, 4, 20, 8);
  ctx.fillRect(4, 6, 24, 4);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
