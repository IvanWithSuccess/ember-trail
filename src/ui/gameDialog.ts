import { getActiveBasesCount } from '../core/sim/engine.ts';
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

  public isOpen(): boolean {
    return this.dialog.open;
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
    p.textContent = 'Текущая экспедиция будет сброшена. Начать новый мир?';
    this.openModal(
      'Сбросить забег?',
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
    p.textContent = state.deathReason ?? 'Экспедиция пала в диких землях.';

    const grid = document.createElement('div');
    grid.className = 'dialog-stats';
    grid.append(
      this.statCard('Прожито дней', String(state.dayCount)),
      this.statCard('Активных баз', `${getActiveBasesCount(state)}/${state.bases.length}`),
      this.statCard('Учёных спасено', `${state.scientists.filter((s) => s.rescued).length}/${state.scientists.length}`),
      this.statCard('Заказов выполнено', String(state.stats.ordersCompleted)),
    );

    this.openModal(
      'Экспедиция погибла',
      [p, grid],
      [{ label: 'Новая экспедиция', value: 'restart', primary: true, autofocus: true }],
      'none',
      () => onRestart(),
    );
  }

  public showScorchedEarth(state: RunState, onRestart: () => void): void {
    const p = document.createElement('p');
    p.textContent =
      state.deathReason ??
      'Экспансия выжгла ресурсы ореолов, племена ожесточились, а община распалась под давлением орд.';

    const grid = document.createElement('div');
    grid.className = 'dialog-stats';
    grid.append(
      this.statCard('Дней продержались', String(state.dayCount)),
      this.statCard('Пик баз', `${state.collapse.peakBases}/${state.bases.length}`),
      this.statCard('Пик людей', String(state.collapse.peakWorkers)),
      this.statCard('Давление мира', `${Math.round(state.collapse.pressure)}%`),
      this.statCard('Выработано жил', String(state.collapse.depletedNodesCount)),
      this.statCard('Расколов', String(state.collapse.schismsCount)),
    );

    const details = document.createElement('details');
    details.className = 'chronicle-details';
    const summary = document.createElement('summary');
    summary.textContent = 'Хроника расцвета и упадка';
    const note = document.createElement('p');
    note.textContent = `Побеждено угроз: ${state.stats.creaturesDefeated}. Пережито волн орд: ${state.collapse.raidsSurvived}. Когда последний очаг погас, среди выжженных полей остался лишь Главный герой.`;
    details.append(summary, note);

    this.openModal(
      'Финал: Выжженная земля',
      [p, grid, details],
      [{ label: 'Начать новую эпоху', value: 'restart', primary: true, autofocus: true }],
      'none',
      () => onRestart(),
    );
  }

  public showVictory(state: RunState, onRestart: () => void, onContinueEndless: () => void): void {
    const p = document.createElement('p');
    p.textContent =
      'Все 4 ореола соединены дорогами и караванами, а учёные выкуплены и спасены! Можете завершить триумфом или остаться посмотреть поздний крах цивилизации.';

    const grid = document.createElement('div');
    grid.className = 'dialog-stats';
    grid.append(
      this.statCard('Дней в пути', String(state.dayCount)),
      this.statCard('Захвачено баз', String(state.stats.basesCaptured)),
      this.statCard('Заказов выполнено', String(state.stats.ordersCompleted)),
      this.statCard('Давление мира', `${Math.round(state.collapse.pressure)}%`),
    );

    this.openModal(
      'Сеть убежищ построена!',
      [p, grid],
      [
        { label: 'Продолжить до коллапса', value: 'endless', primary: true, autofocus: true },
        { label: 'Начать новый мир', value: 'restart' },
      ],
      'none',
      (val) => {
        if (val === 'endless') onContinueEndless();
        else onRestart();
      },
    );
  }
}
