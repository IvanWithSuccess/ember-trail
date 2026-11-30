import Phaser from 'phaser';

export interface WorkMotion {
  offsetX: number;
  offsetY: number;
  angleDeg: number;
  flipX: boolean;
}

interface FloatingPopup {
  text: Phaser.GameObjects.Text;
  life: number;
  maxLife: number;
}

interface WorkChip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  life: number;
}

export function computeWorkMotion(
  working: boolean,
  moving: boolean,
  elapsedSec: number,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  phase = 0,
): WorkMotion {
  if (working) {
    const swing = Math.sin(elapsedSec * 14 + phase);
    const lunge = Math.max(0, swing);
    const dx = toX - fromX;
    const dy = toY - fromY;
    const d = Math.max(0.01, Math.hypot(dx, dy));
    return {
      offsetX: (dx / d) * lunge * 4.5,
      offsetY: (dy / d) * lunge * 4.5 - Math.abs(swing) * 1.8,
      angleDeg: swing * 12,
      flipX: dx < -0.05,
    };
  }

  if (moving) {
    const hop = Math.abs(Math.sin(elapsedSec * 12 + phase)) * 2.5;
    return {
      offsetX: 0,
      offsetY: -hop,
      angleDeg: Math.sin(elapsedSec * 12 + phase) * 4,
      flipX: toX < fromX - 0.05,
    };
  }

  return { offsetX: 0, offsetY: 0, angleDeg: 0, flipX: false };
}

export function drawWorkProgressBar(
  gfx: Phaser.GameObjects.Graphics,
  px: number,
  py: number,
  ratio: number,
  fillColor = 0xffd84d,
): void {
  const clamped = Math.max(0.04, Math.min(1, ratio));
  const w = 28;
  const x = Math.round(px - w / 2);
  const y = Math.round(py - 36);

  gfx.fillStyle(0x23171c, 0.95);
  gfx.fillRect(x - 1, y - 1, w + 2, 7);
  gfx.fillStyle(0x140d10, 1);
  gfx.fillRect(x, y, w, 5);
  gfx.fillStyle(fillColor, 1);
  gfx.fillRect(x, y, Math.round(w * clamped), 5);
  gfx.fillStyle(0xfff7c4, 0.65);
  gfx.fillRect(x, y, Math.round(w * clamped), 1);
}

export class WorkFeedbackLayer {
  private readonly scene: Phaser.Scene;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly popups: FloatingPopup[] = [];
  private readonly chips: WorkChip[] = [];
  private chipSpawnCooldown = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(5160);
  }

  public spawnPopup(px: number, py: number, label: string): void {
    const text = this.scene.add
      .text(px, py - 24, label, {
        fontFamily: "'Handjet', system-ui, sans-serif",
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fff7c4',
        stroke: '#23171c',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5180);

    this.popups.push({ text, life: 0.9, maxLife: 0.9 });
  }

  public emitWorkChips(px: number, py: number, color: number): void {
    if (this.chipSpawnCooldown > 0) return;
    this.chipSpawnCooldown = 0.24;
    for (let i = 0; i < 3; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const spd = 28 + Math.random() * 26;
      this.chips.push({
        x: px + (Math.random() - 0.5) * 8,
        y: py - 8,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        color,
        life: 0.35,
      });
    }
  }

  public update(dt: number): void {
    if (this.chipSpawnCooldown > 0) {
      this.chipSpawnCooldown = Math.max(0, this.chipSpawnCooldown - dt);
    }

    this.gfx.clear();
    for (let i = this.chips.length - 1; i >= 0; i -= 1) {
      const c = this.chips[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.chips.splice(i, 1);
        continue;
      }
      c.vy += 120 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      this.gfx.fillStyle(0x23171c, 0.9);
      this.gfx.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 1, 5, 5);
      this.gfx.fillStyle(c.color, 1);
      this.gfx.fillRect(Math.round(c.x), Math.round(c.y), 3, 3);
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const p = this.popups[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.text.destroy();
        this.popups.splice(i, 1);
        continue;
      }
      p.text.y -= 26 * dt;
      p.text.setAlpha(Math.min(1, p.life / 0.35));
    }
  }

  public clear(): void {
    this.gfx.clear();
    for (const p of this.popups) p.text.destroy();
    this.popups.length = 0;
    this.chips.length = 0;
  }
}

