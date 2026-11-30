import Phaser from 'phaser';
import { getNearestActiveBase } from '../core/sim/baseSystem.ts';
import { RunState } from '../core/types.ts';

function drawDashedLine(
  gfx: Phaser.GameObjects.Graphics,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  color: number,
): void {
  const dx = bx - ax;
  const dy = by - ay;
  const total = Math.hypot(dx, dy);
  if (total < 4) return;
  const step = 12;
  gfx.lineStyle(2, color, 0.72);
  for (let d = 0; d < total; d += step * 2) {
    const t0 = d / total;
    const t1 = Math.min(1, (d + step) / total);
    gfx.lineBetween(ax + dx * t0, ay + dy * t0, ax + dx * t1, ay + dy * t1);
  }
}

export function renderCourierAndTribeOverlays(
  gfx: Phaser.GameObjects.Graphics,
  state: RunState,
  tilePx: number,
  ping?: { x: number; y: number; timer: number },
): void {
  // Tribe reputation rings
  for (const t of state.tribes) {
    const color = t.reputation >= 60 ? 0x62c456 : t.reputation >= 25 ? 0xffd84d : 0xe8483c;
    gfx.lineStyle(2, color, t.id === state.selectedTribeId ? 0.85 : 0.45);
    gfx.strokeCircle(t.x * tilePx, t.y * tilePx, 28);
  }

  // Courier dashed routes
  for (const r of state.couriers) {
    const fromBase = state.bases.find((b) => b.id === r.fromBaseId);
    const dest =
      r.targetType === 'base'
        ? state.bases.find((b) => b.id === r.toTargetId)
        : state.crossings.find((c) => c.id === r.toTargetId);
    if (!fromBase || !dest) continue;

    const color = r.targetType === 'crossing' ? 0xffb648 : 0x4ad4b4;
    const ax = fromBase.x * tilePx;
    const ay = fromBase.y * tilePx;
    const bx = dest.x * tilePx;
    const by = dest.y * tilePx;
    drawDashedLine(gfx, ax, ay, bx, by, color);

    const pulseT = (state.elapsedSec * 0.35) % 1;
    gfx.fillStyle(color, 0.95);
    gfx.fillCircle(ax + (bx - ax) * pulseT, ay + (by - ay) * pulseT, 3.5);
  }

  // Factorio alert camera ping
  if (ping && ping.timer > 0) {
    const radius = 16 + (1.8 - ping.timer) * 28;
    gfx.lineStyle(3, 0xff5a4e, Math.min(1, ping.timer));
    gfx.strokeCircle(ping.x * tilePx, ping.y * tilePx, radius);
  }
}

export function renderTutorialMarkers(
  tgfx: Phaser.GameObjects.Graphics,
  state: RunState,
  tilePx: number,
): void {
  tgfx.clear();
  if (state.phase !== 'PLAYING' || state.tutorialStep === 'done') return;

  const bounce = Math.abs(Math.sin(state.elapsedSec * 5.2)) * 6;
  const drawTargetArrow = (wx: number, wy: number) => {
    const px = wx * tilePx;
    const py = wy * tilePx;
    tgfx.lineStyle(3, 0xffd84d, 0.95);
    tgfx.strokeCircle(px, py, 18 + bounce * 0.35);
    const ay = py - 28 - bounce;
    tgfx.fillStyle(0x23171c, 1);
    tgfx.fillTriangle(px, ay + 11, px - 9, ay - 2, px + 9, ay - 2);
    tgfx.fillStyle(0xffd84d, 1);
    tgfx.fillTriangle(px, ay + 8, px - 6, ay, px + 6, ay);
  };

  const drawCompass = (tx: number, ty: number, color: number) => {
    const angle = Math.atan2(ty - state.hero.y, tx - state.hero.x);
    const tipR = 50 + bounce;
    const baseR = 37 + bounce;
    const spread = 0.22;
    const hx = state.hero.x * tilePx;
    const hy = state.hero.y * tilePx;
    const tipX = hx + Math.cos(angle) * tipR;
    const tipY = hy + Math.sin(angle) * tipR;
    const leftX = hx + Math.cos(angle - spread) * baseR;
    const leftY = hy + Math.sin(angle - spread) * baseR;
    const rightX = hx + Math.cos(angle + spread) * baseR;
    const rightY = hy + Math.sin(angle + spread) * baseR;

    tgfx.fillStyle(0x23171c, 1);
    tgfx.fillTriangle(
      tipX + Math.cos(angle) * 3,
      tipY + Math.sin(angle) * 3,
      leftX - Math.cos(angle - spread) * 2,
      leftY - Math.sin(angle - spread) * 2,
      rightX - Math.cos(angle + spread) * 2,
      rightY - Math.sin(angle + spread) * 2,
    );
    tgfx.fillStyle(color, 1);
    tgfx.fillTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
  };

  if (state.tutorialStep === 'gather_twigs') {
    const twig = state.nodes
      .filter((n) => n.kind === 'twigs' && n.amount > 0)
      .sort(
        (a, b) =>
          Math.hypot(a.x - state.hero.x, a.y - state.hero.y) -
          Math.hypot(b.x - state.hero.x, b.y - state.hero.y),
      )[0];
    if (twig) drawTargetArrow(twig.x, twig.y);
  } else if (state.tutorialStep === 'light_fire') {
    const camp = state.bases[0];
    if (camp) drawTargetArrow(camp.x, camp.y);
  } else if (state.tutorialStep === 'rescue_scientist') {
    const lost = state.scientists.find((s) => !s.rescued && !s.captiveOfTribeId);
    if (lost) {
      if (lost.followingHero) {
        const camp = getNearestActiveBase(state, state.hero.x, state.hero.y);
        if (camp) drawCompass(camp.x, camp.y, 0xffd84d);
      } else {
        drawCompass(lost.x, lost.y, 0x8cf0ae);
      }
    }
  } else if (state.tutorialStep === 'repair_bridge') {
    const br = state.crossings.find((c) => !c.repaired);
    if (br) drawCompass(br.x, br.y, 0xffd84d);
  }
}
