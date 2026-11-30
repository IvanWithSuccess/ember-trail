import Phaser from 'phaser';
import { RunState } from '../core/types.ts';
import { TILE_PX } from '../render/worldScene.ts';

export class EdgeAlerts {
  private readonly host: HTMLElement;

  constructor(host: HTMLElement) {
    this.host = host;
  }

  public update(state: RunState, camera: Phaser.Cameras.Scene2D.Camera | undefined): void {
    if (!camera) return;
    const view = camera.worldView;
    const badges: HTMLElement[] = [];

    const addBadge = (wx: number, wy: number, label: string, cls: string) => {
      const px = wx * TILE_PX;
      const py = wy * TILE_PX;
      if (view.contains(px, py)) return;

      const cx = view.centerX;
      const cy = view.centerY;
      const angle = Math.atan2(py - cy, px - cx);
      const rx = 44;
      const ry = 42;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const scale = Math.min(rx / Math.max(0.01, Math.abs(cos)), ry / Math.max(0.01, Math.abs(sin)));
      const leftPct = Math.max(10, Math.min(90, 50 + cos * scale));
      const topPct = Math.max(18, Math.min(73, 46 + sin * scale));

      const el = document.createElement('span');
      el.className = `edge-badge ${cls}`;
      el.textContent = label;
      el.style.left = `${leftPct}%`;
      el.style.top = `${topPct}%`;
      badges.push(el);
    };

    for (const b of state.bases) {
      if (b.level >= 1 && b.hp < b.maxHp) {
        addBadge(b.x, b.y, `Атака: ${b.name}!`, '');
      }
    }

    for (const c of state.creatures) {
      if (Math.hypot(c.x - state.hero.x, c.y - state.hero.y) <= 11) {
        const lbl =
          c.kind === 'zombie'
            ? 'Зомби!'
            : c.kind === 'boar'
              ? 'Вепрь!'
              : c.kind === 'lone_wolf'
                ? 'Волк!'
                : 'Лиса!';
        addBadge(c.x, c.y, lbl, '');
      }
    }

    const sciRange = state.tutorialStep === 'rescue_scientist' ? 28 : 14;
    for (const s of state.scientists) {
      if (s.rescued || s.followingHero) continue;
      if (Math.hypot(s.x - state.hero.x, s.y - state.hero.y) <= sciRange) {
        addBadge(s.x, s.y, `${s.name} зовёт`, 'edge-badge--tourist');
      }
    }

    this.host.replaceChildren(...badges.slice(0, 4));
  }
}
