import { PlayerCommand, RunState } from '../core/types.ts';
import { createPixelIcon } from './pixelIcons.ts';

export class AlertBanner {
  private readonly host: HTMLElement;
  private lastSignature = '';

  constructor(host: HTMLElement) {
    this.host = host;
  }

  public update(
    state: RunState,
    dialogOpen: boolean,
    onJumpToWorld: (x: number, y: number) => void,
    onCommand: (cmd: PlayerCommand) => void,
  ): void {
    // Per accessibility guidance, suppress non-modal alerts while a modal <dialog> is open
    if (dialogOpen || state.phase !== 'PLAYING' || state.alerts.length === 0) {
      if (this.lastSignature !== '') {
        this.lastSignature = '';
        this.host.replaceChildren();
        this.host.hidden = true;
      }
      return;
    }

    const recent = state.alerts.slice(-2);
    const sig = recent.map((a) => `${a.id}:${a.message}`).join('|');
    if (sig === this.lastSignature) return;
    this.lastSignature = sig;

    const nodes: HTMLElement[] = [];
    for (const al of recent) {
      const chip = document.createElement('div');
      chip.className = al.severity === 'crit' ? 'alert-chip alert-chip--crit' : 'alert-chip';

      const jumpBtn = document.createElement('button');
      jumpBtn.type = 'button';
      jumpBtn.className = 'alert-jump';
      jumpBtn.setAttribute('aria-label', `Показать на карте: ${al.message}`);
      jumpBtn.append(createPixelIcon('alert', 15), document.createTextNode(al.message));
      jumpBtn.addEventListener('click', () => onJumpToWorld(al.x, al.y));

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'alert-close';
      closeBtn.textContent = '✕';
      closeBtn.setAttribute('aria-label', `Скрыть уведомление: ${al.message}`);
      closeBtn.addEventListener('click', () => onCommand({ type: 'DISMISS_ALERT', alertId: al.id }));

      chip.append(jumpBtn, closeBtn);
      nodes.push(chip);
    }

    this.host.hidden = false;
    this.host.replaceChildren(...nodes);
  }
}

