import Phaser from 'phaser';
import { RunState } from '../core/types.ts';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export class WeatherFx {
  private readonly scene: Phaser.Scene;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly drops: RainDrop[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(5200);
    const w = scene.scale.width || 640;
    const h = scene.scale.height || 960;
    for (let i = 0; i < 80; i += 1) {
      this.drops.push({
        x: Math.random() * w,
        y: Math.random() * h,
        len: 8 + Math.random() * 8,
        speed: 380 + Math.random() * 160,
      });
    }
  }

  public setDepth(depth: number): void {
    this.gfx.setDepth(depth);
  }

  public update(state: RunState, dt: number): void {
    this.gfx.clear();
    const viewW = this.scene.scale.width || 640;
    const viewH = this.scene.scale.height || 960;
    const cur = state.weather.current;
    const cue = state.weather.cuePending;

    if (cur === 'fog') {
      const pulse = 0.16 + Math.sin(state.elapsedSec * 1.4) * 0.04;
      this.gfx.fillStyle(0xb6cad8, pulse);
      this.gfx.fillRect(0, 0, viewW, viewH);
    } else if (cur === 'sandstorm') {
      const pulse = 0.22 + Math.sin(state.elapsedSec * 2.1) * 0.05;
      this.gfx.fillStyle(0xd99e4b, pulse);
      this.gfx.fillRect(0, 0, viewW, viewH);
    } else if (cur === 'blizzard') {
      const pulse = 0.14 + Math.sin(state.elapsedSec * 1.8) * 0.04;
      this.gfx.fillStyle(0xd9f4ff, pulse);
      this.gfx.fillRect(0, 0, viewW, viewH);
    }

    const isPrecipitation = cur === 'rain' || cur === 'blizzard' || cur === 'sandstorm';
    const isCue = cue === 'rain' || cue === 'blizzard' || cue === 'sandstorm';
    if (!isPrecipitation && !isCue) return;

    const kind = isPrecipitation ? cur : cue!;
    const activeCount = isPrecipitation ? this.drops.length : 18;

    if (kind === 'blizzard') {
      this.gfx.fillStyle(0xf2f6fa, isPrecipitation ? 0.78 : 0.38);
      for (let i = 0; i < activeCount; i += 1) {
        const d = this.drops[i];
        d.y += d.speed * 0.68 * dt;
        d.x -= d.speed * 0.45 * dt;
        if (d.y > viewH || d.x < -10) {
          d.y = -8;
          d.x = Math.random() * (viewW + 160);
        }
        this.gfx.fillRect(d.x, d.y, 4, 4);
      }
      return;
    }

    if (kind === 'sandstorm') {
      this.gfx.lineStyle(2, 0xf4d189, isPrecipitation ? 0.56 : 0.28);
      for (let i = 0; i < activeCount; i += 1) {
        const d = this.drops[i];
        d.x -= d.speed * 1.15 * dt;
        d.y += d.speed * 0.12 * dt;
        if (d.x < -20 || d.y > viewH) {
          d.x = viewW + Math.random() * 40;
          d.y = Math.random() * viewH;
        }
        this.gfx.lineBetween(d.x, d.y, d.x + d.len * 1.4, d.y - 2);
      }
      return;
    }

    // Rain
    this.gfx.lineStyle(2, 0x99dcff, isPrecipitation ? 0.62 : 0.3);
    for (let i = 0; i < activeCount; i += 1) {
      const d = this.drops[i];
      d.y += d.speed * dt;
      d.x -= d.speed * 0.22 * dt;
      if (d.y > viewH) {
        d.y = -12;
        d.x = Math.random() * (viewW + 120);
      }
      this.gfx.lineBetween(d.x, d.y, d.x - d.len * 0.25, d.y + d.len);
    }
  }

  public destroy(): void {
    this.gfx.destroy();
  }
}
