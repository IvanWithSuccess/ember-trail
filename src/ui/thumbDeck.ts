import { dist } from '../core/sim/pathfinding.ts';
import { PlayerCommand, RunState } from '../core/types.ts';
import { renderCampSheet } from './campSheet.ts';
import { renderFarmSheet } from './farmSheet.ts';
import { createPixelIcon, PixelIconName } from './pixelIcons.ts';
import { renderTribeSheet } from './tribeSheet.ts';

type DrawerTab = 'camp' | 'tribe' | 'farm' | null;

export interface ThumbDeckCallbacks {
  onCommand: (cmd: PlayerCommand) => void;
  onPanToWorld: (x: number, y: number) => void;
}

export class ThumbDeck {
  private readonly drawer: HTMLElement;
  private readonly actionBar: HTMLElement;
  private readonly cb: ThumbDeckCallbacks;

  private activeTab: DrawerTab = null;
  private lastDrawerSignature = '';

  private campBtn!: HTMLButtonElement;
  private tribeBtn!: HTMLButtonElement;
  private farmBtn!: HTMLButtonElement;
  private sleepBtn!: HTMLButtonElement;

  constructor(drawer: HTMLElement, actionBar: HTMLElement, cb: ThumbDeckCallbacks) {
    this.drawer = drawer;
    this.actionBar = actionBar;
    this.cb = cb;
    this.mountStatic();
  }

  private makeDockBtn(
    icon: PixelIconName,
    label: string,
    ariaLabel: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'px-btn px-btn--round';
    btn.setAttribute('aria-label', ariaLabel);

    const iconHost = document.createElement('span');
    iconHost.append(createPixelIcon(icon, 22));
    const labelEl = document.createElement('span');
    labelEl.className = 'px-btn__label';
    labelEl.textContent = label;

    btn.append(iconHost, labelEl);
    btn.addEventListener('click', onClick);
    return btn;
  }

  private mountStatic(): void {
    this.campBtn = this.makeDockBtn('camp', 'Лагерь', 'Лагерь, костёр и мост', () => this.toggleTab('camp'));
    this.tribeBtn = this.makeDockBtn('tribe', 'Племя', 'Торговля и улучшения у племени', () =>
      this.toggleTab('tribe'),
    );
    this.farmBtn = this.makeDockBtn('herb', 'Ферма', 'Заброшенная ферма и постройки', () =>
      this.toggleTab('farm'),
    );
    this.sleepBtn = this.makeDockBtn('moon', 'Сон', 'Вернуться в палатку и восстановить сердечки', () => {
      this.closeDrawer();
      this.cb.onCommand({ type: 'SLEEP_IN_TENT' });
    });

    this.actionBar.replaceChildren(this.campBtn, this.tribeBtn, this.farmBtn, this.sleepBtn);
  }

  private setTab(tab: DrawerTab): void {
    this.activeTab = tab;
    this.drawer.hidden = tab === null;
    this.drawer.scrollTop = 0;
    this.lastDrawerSignature = '';
    this.syncTabButtons();
  }

  public openCampTab(): void {
    this.setTab('camp');
  }

  public openTribeTab(): void {
    this.setTab('tribe');
  }

  public openFarmTab(): void {
    this.setTab('farm');
  }

  public closeDrawer(): void {
    this.setTab(null);
  }

  private toggleTab(tab: Exclude<DrawerTab, null>): void {
    this.setTab(this.activeTab === tab ? null : tab);
  }

  private syncTabButtons(): void {
    const sync = (btn: HTMLButtonElement, active: boolean) => {
      btn.classList.toggle('px-btn--active', active);
      btn.setAttribute('aria-pressed', String(active));
    };
    sync(this.campBtn, this.activeTab === 'camp');
    sync(this.tribeBtn, this.activeTab === 'tribe');
    sync(this.farmBtn, this.activeTab === 'farm');
  }

  public update(state: RunState): void {
    this.sleepBtn.classList.toggle('px-btn--tutorial', state.hero.hearts === 0);

    if (!this.activeTab) return;

    const h = state.hero;
    const nearCamp = dist(h.x, h.y, state.camp.x, state.camp.y) <= 3.6;
    const nearTribe = dist(h.x, h.y, state.tribe.x, state.tribe.y) <= 5.5;
    const nearBridge = dist(h.x, h.y, state.bridge.x, state.bridge.y) <= 4.5;

    const sig = JSON.stringify({
      tab: this.activeTab,
      hearts: [h.hearts, h.maxHearts],
      tiers: [h.axeTier, h.shovelTier, h.weaponTier, h.packLevel],
      bp: h.backpack,
      st: state.camp.storage,
      camp: [state.camp.campLevel, state.camp.campfireLevel],
      tribe: [state.tribe.discovered, state.tribe.level, state.tribe.xp],
      bridge: state.bridge.repaired,
      near: [nearCamp, nearTribe, nearBridge],
      seeds: state.seeds,
      plots: state.farmPlots.map((p) => [p.crop, p.watered, p.ready, Math.floor(p.growthSec)]),
      pens: state.pens.map((p) => [p.owned, p.fed, p.prodReady, Math.ceil(p.prodTimerSec)]),
      blds: state.farmBuildings.map((b) => b.level),
    });
    if (sig === this.lastDrawerSignature) return;
    this.lastDrawerSignature = sig;

    if (this.activeTab === 'camp') {
      renderCampSheet(this.drawer, state, this.cb.onCommand, this.cb.onPanToWorld);
    } else if (this.activeTab === 'tribe') {
      renderTribeSheet(this.drawer, state, this.cb.onCommand, this.cb.onPanToWorld);
    } else if (this.activeTab === 'farm') {
      renderFarmSheet(this.drawer, state, this.cb.onCommand);
    }
  }
}
