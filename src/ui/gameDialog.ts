import { CAMP_LEVEL_NAMES } from '../core/data/islandConfig.ts';
import { RunState } from '../core/types.ts';

export class GameDialog {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly actionsEl: HTMLFormElement;
  private onCloseAction: ((value: string) => void) | null = null;

  constructor(
    dialog: HTMLDialogElement,
    titleEl: HTMLElement,
    bodyEl: HTMLElement,
    actionsEl: HTMLFormElement,
  ) {
    this.dialog = dialog;
    this.titleEl = titleEl;
    this.bodyEl = bodyEl;
    this.actionsEl = actionsEl;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.dialog.addEventListener('close', () => {
      const value = this.dialog.returnValue;
      this.dialog.returnValue = '';
      const handler = this.onCloseAction;
      this.onCloseAction = null;
      if (handler) handler(value);
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent): boolean => {
        const r = this.dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      this.dialog.addEventListener('pointerdown', (e) => {
        if (this.dialog.getAttribute('closedby') !== 'any') return;
        pressedOutside = isOutside(e);
      });
      this.dialog.addEventListener('pointerup', (e) => {
        if (this.dialog.getAttribute('closedby') !== 'any') return;
        if (pressedOutside && isOutside(e)) this.dialog.close();
      });
    }
  }

  private openModal(
    title: string,
    bodyNodes: HTMLElement[],
    buttons: { label: string; value: string; primary?: boolean; autofocus?: boolean }[],
    closedBy: 'any' | 'none',
    onAction: (value: string) => void,
  ): void {
    if (this.dialog.open) this.dialog.close();
    this.dialog.setAttribute('closedby', closedBy);
    this.titleEl.textContent = title;
    this.bodyEl.replaceChildren(...bodyNodes);

    const btns = buttons.map((b) => {
      const btn = document.createElement('button');
      btn.type = 'submit';
      btn.value = b.value;
      btn.textContent = b.label;
      btn.className = b.primary ? 'px-btn px-btn--wood' : 'px-btn';
      if (b.autofocus) btn.autofocus = true;
      return btn;
    });

    this.actionsEl.replaceChildren(...btns);
    this.onCloseAction = onAction;
    this.dialog.showModal();
  }

  private statCard(label: string, value: string): HTMLElement {
    const card = document.createElement('div');
    card.className = 'dialog-stat-card';
    const l = document.createElement('div');
    l.className = 'drawer-desc';
    l.textContent = label;
    const v = document.createElement('div');
    v.className = 'drawer-title';
    v.textContent = value;
    card.append(l, v);
    return card;
  }

  public showResetConfirm(onConfirm: () => void): void {
    const p = document.createElement('p');
    p.textContent = 'Текущий остров будет сброшен. Начать заново?';
    this.openModal(
      'Начать новый остров?',
      [p],
      [
        { label: 'Отмена', value: 'cancel', autofocus: true },
        { label: 'Начать заново', value: 'reset', primary: true },
      ],
      'any',
      (val) => {
        if (val === 'reset') onConfirm();
      },
    );
  }

  public showGameOver(state: RunState, onRestart: () => void): void {
    const p = document.createElement('p');
    p.textContent = state.deathReason ?? 'Герой погиб без сердечек в диких джунглях.';

    const grid = document.createElement('div');
    grid.className = 'dialog-stats';
    grid.append(
      this.statCard('Дней прожито', String(state.dayCount)),
      this.statCard('Расчищено', String(state.stats.obstaclesCleared)),
      this.statCard('Побеждено зверей', String(state.stats.beastsDefeated)),
      this.statCard('Лагерь', CAMP_LEVEL_NAMES[state.camp.campLevel]),
    );

    this.openModal(
      'Вы погибли',
      [p, grid],
      [{ label: 'Начать заново', value: 'restart', primary: true, autofocus: true }],
      'none',
      () => onRestart(),
    );
  }

  public showVictory(state: RunState, onRestart: () => void, onContinueEndless: () => void): void {
    const p = document.createElement('p');
    p.textContent =
      'Вы расчистили джунгли, восстановили мост, развили Племя и отстроили процветающую ферму с поселением!';

    const grid = document.createElement('div');
    grid.className = 'dialog-stats';
    grid.append(
      this.statCard('Дней на острове', String(state.dayCount)),
      this.statCard('Расчищено', String(state.stats.obstaclesCleared)),
      this.statCard('Собрано урожая', String(state.stats.harvests)),
      this.statCard('Произведено изделий', String(state.stats.goodsCrafted)),
    );

    this.openModal(
      'Процветающий остров!',
      [p, grid],
      [
        { label: 'Играть дальше', value: 'endless', primary: true, autofocus: true },
        { label: 'Новый остров', value: 'restart' },
      ],
      'none',
      (val) => {
        if (val === 'endless') onContinueEndless();
        else onRestart();
      },
    );
  }
}
