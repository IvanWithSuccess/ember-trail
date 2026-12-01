import { getBackpackUsed } from '../core/data/islandConfig.ts';
import { getCurrentObjective } from '../core/sim/objectiveSystem.ts';
import { RunState } from '../core/types.ts';
import { createPixelIcon, PixelIconName } from './pixelIcons.ts';

export interface TopBarCallbacks {
  onToggleMute: () => boolean;
  onRequestReset: () => void;
  onCenterHero: () => void;
}

export class TopBar {
  private readonly resBar: HTMLElement;
  private readonly objBar: HTMLElement;
  private heartsHost!: HTMLElement;
  private packVal!: HTMLElement;
  private woodVal!: HTMLElement;
  private stoneVal!: HTMLElement;
  private peltVal!: HTMLElement;
  private meatVal!: HTMLElement;
  private cropVal!: HTMLElement;
  private goodsVal!: HTMLElement;
  private dayVal!: HTMLElement;
  private objTitle!: HTMLElement;
  private objHint!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private lastHeartsSig = '';

  constructor(resBar: HTMLElement, objBar: HTMLElement, callbacks: TopBarCallbacks) {
    this.resBar = resBar;
    this.objBar = objBar;
    this.mount(callbacks);
  }

  private makeResBadge(icon: PixelIconName, title: string): { box: HTMLElement; val: HTMLElement } {
    const box = document.createElement('span');
    box.className = 'res-badge';
    box.title = title;
    const val = document.createElement('span');
    val.textContent = '0';
    box.append(createPixelIcon(icon, 14), val);
    return { box, val };
  }

  private mount(cb: TopBarCallbacks): void {
    // Row 1: Hearts + Tools
    const topStrip = document.createElement('div');
    topStrip.className = 'tiny-top-strip';

    this.heartsHost = document.createElement('div');
    this.heartsHost.className = 'hearts-row';
    this.heartsHost.setAttribute('aria-label', 'Сердечки');

    const pack = this.makeResBadge('pack', 'Рюкзак');
    this.packVal = pack.val;

    const tools = document.createElement('div');
    tools.className = 'hud-tools';

    const heroBtn = document.createElement('button');
    heroBtn.type = 'button';
    heroBtn.className = 'px-btn';
    heroBtn.setAttribute('aria-label', 'Найти Героя');
    heroBtn.append(createPixelIcon('camp', 16));
    heroBtn.addEventListener('click', cb.onCenterHero);

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'px-btn';
    this.muteBtn.setAttribute('aria-pressed', 'true');
    this.muteBtn.setAttribute('aria-label', 'Звук');
    this.muteBtn.append(createPixelIcon('soundOn', 16));
    this.muteBtn.addEventListener('click', () => {
      const muted = cb.onToggleMute();
      this.muteBtn.setAttribute('aria-pressed', String(!muted));
      this.muteBtn.replaceChildren(createPixelIcon(muted ? 'soundOff' : 'soundOn', 16));
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'px-btn';
    resetBtn.setAttribute('aria-label', 'Сбросить игру');
    resetBtn.append(createPixelIcon('reset', 16));
    resetBtn.addEventListener('click', cb.onRequestReset);

    tools.append(pack.box, heroBtn, this.muteBtn, resetBtn);
    topStrip.append(this.heartsHost, tools);

    // Row 2: Total resources (Backpack + Camp Storage)
    const cluster = document.createElement('div');
    cluster.className = 'res-cluster';
    const wood = this.makeResBadge('wood', 'Дерево');
    const stone = this.makeResBadge('stone', 'Камень');
    const pelt = this.makeResBadge('pelt', 'Шкуры');
    const meat = this.makeResBadge('food', 'Мясо');
    const crop = this.makeResBadge('herb', 'Урожай');
    const goods = this.makeResBadge('goods', 'Изделия');
    const day = this.makeResBadge('sun', 'День');

    this.woodVal = wood.val;
    this.stoneVal = stone.val;
    this.peltVal = pelt.val;
    this.meatVal = meat.val;
    this.cropVal = crop.val;
    this.goodsVal = goods.val;
    this.dayVal = day.val;

    cluster.append(wood.box, stone.box, pelt.box, meat.box, crop.box, goods.box, day.box);
    this.resBar.replaceChildren(topStrip, cluster);

    // Objective Banner
    const card = document.createElement('div');
    card.className = 'tutorial-card';
    const copy = document.createElement('div');
    copy.className = 'tutorial-copy';
    this.objTitle = document.createElement('span');
    this.objTitle.className = 'tutorial-title';
    this.objHint = document.createElement('span');
    this.objHint.className = 'tutorial-hint';
    copy.append(this.objTitle, this.objHint);
    card.append(copy);
    this.objBar.replaceChildren(card);
  }

  public update(state: RunState): void {
    const h = state.hero;
    const hSig = `${h.hearts}/${h.maxHearts}`;
    if (hSig !== this.lastHeartsSig) {
      this.lastHeartsSig = hSig;
      const icons: SVGSVGElement[] = [];
      for (let i = 0; i < h.maxHearts; i += 1) {
        icons.push(createPixelIcon(i < h.hearts ? 'heart' : 'heartEmpty', 16));
      }
      this.heartsHost.replaceChildren(...icons);
    }

    this.packVal.textContent = `${getBackpackUsed(h.backpack)}/${h.backpackCap}`;
    const st = state.camp.storage;
    this.woodVal.textContent = String(h.backpack.wood + st.wood);
    this.stoneVal.textContent = String(h.backpack.stone + st.stone);
    this.peltVal.textContent = String(h.backpack.pelts + st.pelts);
    this.meatVal.textContent = String(h.backpack.meat + st.meat);
    this.cropVal.textContent = String(h.backpack.crops + st.crops);
    this.goodsVal.textContent = String(h.backpack.goods + st.goods);
    this.dayVal.textContent = `Д${state.dayCount}`;

    const obj = getCurrentObjective(state);
    this.objTitle.textContent = `Цель: ${obj.title}`;
    this.objHint.textContent = obj.hint;
  }
}
