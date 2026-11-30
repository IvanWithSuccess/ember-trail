import { formatCostText, GEAR_RECIPES, getTotalCount, hasCombinedResources, hasResources } from '../core/data/bases.ts';
import { getNearestActiveBase } from '../core/sim/baseSystem.ts';
import { getRemainingCrossingCost } from '../core/sim/courierSystem.ts';
import { dist } from '../core/sim/pathfinding.ts';
import { CrossingState, GearKind, PlayerCommand, RunState } from '../core/types.ts';
import { renderBaseSheet } from './baseSheet.ts';
import { createPixelIcon, PixelIconName } from './pixelIcons.ts';
import { renderTribeSheet } from './tribeSheet.ts';

type DrawerTab = 'base' | 'craft' | 'tribe' | null;

export interface ThumbDeckCallbacks {
  onCommand: (cmd: PlayerCommand) => void;
  onCenterHero: () => void;
  onPanToBase: (baseId: string) => void;
  onPanToWorld: (x: number, y: number) => void;
}

export class ThumbDeck {
  private readonly heroStrip: HTMLElement;
  private readonly drawer: HTMLElement;
  private readonly actionBar: HTMLElement;
  private readonly cb: ThumbDeckCallbacks;

  private activeTab: DrawerTab = null;
  private lastDrawerSignature = '';

  private hpFill!: HTMLElement;
  private warmthFill!: HTMLElement;
  private hungerFill!: HTMLElement;
  private hpText!: HTMLElement;
  private warmthText!: HTMLElement;
  private hungerText!: HTMLElement;
  private fireBtn!: HTMLButtonElement;
  private baseTabBtn!: HTMLButtonElement;
  private craftTabBtn!: HTMLButtonElement;
  private tribeTabBtn!: HTMLButtonElement;
  private crossingBtn!: HTMLButtonElement;
  private crossingBtnLabel!: HTMLElement;
  private depositBtn!: HTMLButtonElement;
  private lastState: RunState | null = null;

  constructor(
    heroStrip: HTMLElement,
    drawer: HTMLElement,
    actionBar: HTMLElement,
    cb: ThumbDeckCallbacks,
  ) {
    this.heroStrip = heroStrip;
    this.drawer = drawer;
    this.actionBar = actionBar;
    this.cb = cb;
    this.mountStatic();
  }

  private makeMeter(icon: PixelIconName, labelText: string, color: string): {
    root: HTMLElement;
    fill: HTMLElement;
    text: HTMLElement;
  } {
    const root = document.createElement('div');
    root.className = 'stat-meter';
    root.title = labelText;

    const track = document.createElement('div');
    track.className = 'meter-track';
    const fill = document.createElement('div');
    fill.className = 'meter-fill';
    fill.style.setProperty('--meter-color', color);
    track.append(fill);

    const text = document.createElement('span');
    text.className = 'stat-num';
    text.textContent = '100';

    root.append(createPixelIcon(icon, 14), track, text);
    return { root, fill, text };
  }

  private makeRoundDockBtn(
    icon: PixelIconName,
    label: string,
    ariaLabel: string,
    onClick: () => void,
  ): { btn: HTMLButtonElement; labelEl: HTMLElement } {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'px-btn px-btn--round';
    btn.setAttribute('aria-label', ariaLabel);

    const iconHost = document.createElement('span');
    iconHost.append(createPixelIcon(icon, 20));
    const labelEl = document.createElement('span');
    labelEl.className = 'px-btn__label';
    labelEl.textContent = label;

    btn.append(iconHost, labelEl);
    btn.addEventListener('click', onClick);
    return { btn, labelEl };
  }

  private getTargetCrossing(state: RunState): CrossingState | undefined {
    const unrepaired = state.crossings.filter((c) => !c.repaired);
    if (unrepaired.length === 0) return state.crossings[0];
    return [...unrepaired].sort(
      (a, b) => dist(state.hero.x, state.hero.y, a.x, a.y) - dist(state.hero.x, state.hero.y, b.x, b.y),
    )[0];
  }

  private mountStatic(): void {
    const bars = document.createElement('div');
    bars.className = 'stat-bars';
    const hp = this.makeMeter('heart', 'Здоровье', 'var(--accent-red)');
    const warmth = this.makeMeter('flame', 'Тепло', 'var(--accent-amber)');
    const hunger = this.makeMeter('food', 'Сытость', 'var(--accent-green)');
    this.hpFill = hp.fill;
    this.warmthFill = warmth.fill;
    this.hungerFill = hunger.fill;
    this.hpText = hp.text;
    this.warmthText = warmth.text;
    this.hungerText = hunger.text;
    bars.append(hp.root, warmth.root, hunger.root);

    const quick = document.createElement('div');
    quick.className = 'quick-actions';

    const makeQuick = (icon: PixelIconName, text: string, aria: string, onClick: () => void) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'px-btn';
      btn.setAttribute('aria-label', aria);
      btn.append(createPixelIcon(icon, 14), document.createTextNode(text));
      btn.addEventListener('click', onClick);
      return btn;
    };

    this.fireBtn = makeQuick('flame', '+1', 'Подбросить дрова в очаг базы', () => {
      const stateRef = this.lastState;
      const baseId = stateRef
        ? (getNearestActiveBase(stateRef, stateRef.hero.x, stateRef.hero.y)?.id ?? stateRef.selectedBaseId)
        : 'base_camp';
      this.cb.onCommand({ type: 'FEED_BASE_HEARTH', baseId });
    });
    const eatBtn = makeQuick('food', '+Еда', 'Перекусить', () =>
      this.cb.onCommand({ type: 'EAT_RATION' }),
    );
    const recallBtn = makeQuick('camp', 'Домой', 'Вернуть героя на ближайшую базу', () => {
      this.cb.onCommand({ type: 'RECALL_HERO' });
      this.cb.onCenterHero();
    });

    quick.append(this.fireBtn, eatBtn, recallBtn);
    this.heroStrip.replaceChildren(bars, quick);

    this.baseTabBtn = this.makeRoundDockBtn('camp', 'База', 'Управление базой, заказами и курьерами', () =>
      this.toggleTab('base'),
    ).btn;
    this.craftTabBtn = this.makeRoundDockBtn('pack', 'Крафт', 'Открыть снаряжение', () =>
      this.toggleTab('craft'),
    ).btn;
    this.tribeTabBtn = this.makeRoundDockBtn('tribe', 'Племя', 'Торговля, выкуп и проводники племён', () =>
      this.toggleTab('tribe'),
    ).btn;

    const crossingSpec = this.makeRoundDockBtn('bridge', 'Мост', 'Подойти или починить ближайший переход', () => {
      const s = this.lastState;
      if (!s) return;
      const br = this.getTargetCrossing(s);
      if (!br) return;
      if (br.repaired) {
        this.cb.onCommand({ type: 'MOVE_HERO', x: br.x, y: br.y });
      } else if (dist(s.hero.x, s.hero.y, br.x, br.y) <= 5.2) {
        this.cb.onCommand({ type: 'REPAIR_CROSSING', crossingId: br.id });
      } else {
        const ax = br.kind === 'pass' ? br.x - 3 : br.x;
        const ay = br.kind === 'pass' ? br.y : br.y - 3;
        this.cb.onCommand({ type: 'MOVE_HERO', x: ax, y: ay });
      }
      this.cb.onPanToWorld(br.x, br.y);
    });
    this.crossingBtn = crossingSpec.btn;
    this.crossingBtnLabel = crossingSpec.labelEl;

    this.depositBtn = this.makeRoundDockBtn('wood', 'Сдать', 'Сдать груз из рюкзака на ближайшую базу', () => {
      const s = this.lastState;
      if (!s) return;
      const near = getNearestActiveBase(s, s.hero.x, s.hero.y);
      if (near) {
        this.cb.onCommand({ type: 'DEPOSIT_BACKPACK', baseId: near.id });
      }
    }).btn;

    this.actionBar.replaceChildren(
      this.baseTabBtn,
      this.craftTabBtn,
      this.tribeTabBtn,
      this.crossingBtn,
      this.depositBtn,
    );
  }

  private setTab(tab: DrawerTab): void {
    this.activeTab = tab;
    this.drawer.hidden = tab === null;
    this.drawer.scrollTop = 0;
    this.lastDrawerSignature = '';
    this.syncTabButtons();
  }

  public openBaseTab(): void {
    this.setTab('base');
  }

  public openTribeTab(): void {
    this.setTab('tribe');
  }

  public closeDrawer(): void {
    this.setTab(null);
  }

  private toggleTab(tab: Exclude<DrawerTab, null>): void {
    this.setTab(this.activeTab === tab ? null : tab);
  }

  private syncTabButtons(): void {
    const syncBtn = (btn: HTMLButtonElement, active: boolean) => {
      btn.classList.toggle('px-btn--active', active);
      btn.setAttribute('aria-pressed', String(active));
    };
    syncBtn(this.baseTabBtn, this.activeTab === 'base');
    syncBtn(this.craftTabBtn, this.activeTab === 'craft');
    syncBtn(this.tribeTabBtn, this.activeTab === 'tribe');
  }

  public setTutorialHighlight(target?: 'fire' | 'base'): void {
    this.fireBtn.classList.toggle('px-btn--tutorial', target === 'fire');
    this.baseTabBtn.classList.toggle('px-btn--tutorial', target === 'base');
  }

  public update(state: RunState): void {
    this.lastState = state;
    const h = state.hero;
    this.hpFill.style.setProperty('--pct', String(Math.round((h.hp / h.maxHp) * 100)));
    this.warmthFill.style.setProperty('--pct', String(Math.round((h.warmth / h.maxWarmth) * 100)));
    this.hungerFill.style.setProperty('--pct', String(Math.round((h.hunger / h.maxHunger) * 100)));

    this.hpText.textContent = String(Math.ceil(h.hp));
    this.warmthText.textContent = String(Math.ceil(h.warmth));
    this.hungerText.textContent = String(Math.ceil(h.hunger));

    const near = getNearestActiveBase(state, h.x, h.y);
    const canDeposit = near !== null && dist(h.x, h.y, near.x, near.y) <= 4.8 && getTotalCount(h.backpack) > 0;
    this.depositBtn.disabled = !canDeposit;

    const targetCr = this.getTargetCrossing(state);
    if (targetCr) {
      this.crossingBtnLabel.textContent = targetCr.repaired
        ? 'Пути ✓'
        : targetCr.kind === 'bridge'
          ? 'Мост'
          : targetCr.kind === 'pass'
            ? 'Перевал'
            : 'Туннель';
    }

    if (!this.activeTab) return;

    const sig = JSON.stringify({
      tab: this.activeTab,
      selB: state.selectedBaseId,
      selT: state.selectedTribeId,
      bp: state.hero.backpack,
      gear: state.hero.gear,
      nearHero: near ? dist(h.x, h.y, near.x, near.y) <= 4.8 : false,
      bases: state.bases.map((b) => [b.id, b.level, b.storage, b.orders, b.guardCount, b.hasCanopy]),
      couriers: state.couriers,
      crossings: state.crossings.map((c) => [c.id, c.repaired, c.delivered]),
      tribes: state.tribes.map((t) => [t.id, Math.round(t.reputation), t.captiveRansomed, t.guidesHired]),
      workers: state.workers.map((w) => [w.id, w.baseId, w.courierRouteId]),
    });
    if (sig === this.lastDrawerSignature) return;
    this.lastDrawerSignature = sig;

    if (this.activeTab === 'base') {
      renderBaseSheet(this.drawer, state, this.cb.onCommand, this.cb.onPanToBase);
    } else if (this.activeTab === 'tribe') {
      renderTribeSheet(this.drawer, state, this.cb.onCommand, this.cb.onPanToWorld);
    } else if (this.activeTab === 'craft') {
      this.renderCraftDrawer(state);
    }
  }

  private renderCraftDrawer(state: RunState): void {
    const nearBase = getNearestActiveBase(state, state.hero.x, state.hero.y);
    const onBase = nearBase && dist(state.hero.x, state.hero.y, nearBase.x, nearBase.y) <= 4.8 ? nearBase : null;

    const items: HTMLElement[] = [];
    const kinds: GearKind[] = ['torch', 'spear', 'cloak', 'swamp_boots', 'heavy_pack'];
    for (const kind of kinds) {
      const recipe = GEAR_RECIPES[kind];
      const owned = state.hero.gear[kind];
      const afford =
        !owned &&
        (onBase
          ? hasCombinedResources(state.hero.backpack, onBase.storage, recipe.cost)
          : hasResources(state.hero.backpack, recipe.cost));

      const row = document.createElement('div');
      row.className = 'drawer-item';
      const info = document.createElement('div');
      info.className = 'drawer-info';
      const t = document.createElement('span');
      t.className = 'drawer-title';
      t.textContent = owned ? `${recipe.name} (Надето)` : recipe.name;
      const d = document.createElement('span');
      d.className = 'drawer-desc';
      const remNote =
        kind === 'torch' || !owned ? `${formatCostText(recipe.cost)} · ${recipe.description}` : recipe.description;
      d.textContent = remNote;
      info.append(t, d);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = afford ? 'px-btn px-btn--wood' : 'px-btn';
      btn.textContent = owned ? 'Готово' : 'Скрафтить';
      btn.disabled = !afford;
      btn.addEventListener('click', () => this.cb.onCommand({ type: 'CRAFT_GEAR', gear: kind }));

      row.append(info, btn);
      items.push(row);
    }

    const nextCr = this.getTargetCrossing(state);
    if (nextCr && !nextCr.repaired) {
      const crRow = document.createElement('div');
      crRow.className = 'drawer-item';
      const crInfo = document.createElement('div');
      crInfo.className = 'drawer-info';
      const crT = document.createElement('span');
      crT.className = 'drawer-title';
      crT.textContent = `Переход: ${nextCr.name}`;
      const crD = document.createElement('span');
      crD.className = 'drawer-desc';
      crD.textContent = `Осталось доставить: ${formatCostText(getRemainingCrossingCost(nextCr))}`;
      crInfo.append(crT, crD);
      crRow.append(crInfo);
      items.push(crRow);
    }

    this.drawer.replaceChildren(...items);
  }
}
