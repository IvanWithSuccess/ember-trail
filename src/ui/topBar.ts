import { getTotalCount } from '../core/data/bases.ts';
import { getActiveBases } from '../core/sim/baseSystem.ts';
import { isNightTime } from '../core/sim/survivalSystem.ts';
import { RunState } from '../core/types.ts';
import { createPixelIcon, PixelIconName } from './pixelIcons.ts';

export interface TopBarCallbacks {
  onToggleMute: () => boolean;
  onRequestReset: () => void;
  onCenterBase: () => void;
}

export class TopBar {
  private readonly resBar: HTMLElement;
  private readonly objBar: HTMLElement;
  private woodVal!: HTMLElement;
  private foodVal!: HTMLElement;
  private matVal!: HTMLElement;
  private peltVal!: HTMLElement;
  private fangVal!: HTMLElement;
  private herbVal!: HTMLElement;
  private ironVal!: HTMLElement;
  private relicVal!: HTMLElement;
  private packVal!: HTMLElement;
  private sciItem!: HTMLElement;
  private sciVal!: HTMLElement;
  private baseItem!: HTMLElement;
  private baseVal!: HTMLElement;
  private hearthVal!: HTMLElement;
  private pressureVal!: HTMLElement;
  private weatherIconHost!: HTMLElement;
  private weatherVal!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private lastWeatherIcon: PixelIconName = 'sun';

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

  private makeQuestItem(icon: PixelIconName): { item: HTMLElement; val: HTMLElement } {
    const item = document.createElement('span');
    item.className = 'quest-item';
    const val = document.createElement('span');
    item.append(createPixelIcon(icon, 14), val);
    return { item, val };
  }

  private mount(cb: TopBarCallbacks): void {
    const cluster = document.createElement('div');
    cluster.className = 'res-cluster';

    const wood = this.makeResBadge('wood', 'Дрова в рюкзаке');
    const food = this.makeResBadge('food', 'Еда в рюкзаке');
    const mat = this.makeResBadge('stone', 'Материалы в рюкзаке');
    const pelt = this.makeResBadge('pelt', 'Шкуры в рюкзаке');
    const fang = this.makeResBadge('fang', 'Трофеи в рюкзаке');
    const herb = this.makeResBadge('herb', 'Травы в рюкзаке');
    const iron = this.makeResBadge('iron', 'Железо в рюкзаке');
    const relic = this.makeResBadge('relic', 'Реликвии в рюкзаке');
    const pack = this.makeResBadge('pack', 'Заполнение рюкзака');

    this.woodVal = wood.val;
    this.foodVal = food.val;
    this.matVal = mat.val;
    this.peltVal = pelt.val;
    this.fangVal = fang.val;
    this.herbVal = herb.val;
    this.ironVal = iron.val;
    this.relicVal = relic.val;
    this.packVal = pack.val;

    cluster.append(
      wood.box,
      food.box,
      mat.box,
      pelt.box,
      fang.box,
      herb.box,
      iron.box,
      relic.box,
      pack.box,
    );

    const tools = document.createElement('div');
    tools.className = 'hud-tools';

    const campBtn = document.createElement('button');
    campBtn.type = 'button';
    campBtn.className = 'px-btn';
    campBtn.setAttribute('aria-label', 'Центрировать камеру на выбранной базе');
    campBtn.append(createPixelIcon('camp', 18));
    campBtn.addEventListener('click', cb.onCenterBase);

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'px-btn';
    this.muteBtn.setAttribute('aria-pressed', 'true');
    this.muteBtn.setAttribute('aria-label', 'Включить или выключить звук');
    this.muteBtn.append(createPixelIcon('soundOn', 18));
    this.muteBtn.addEventListener('click', () => {
      const muted = cb.onToggleMute();
      this.muteBtn.setAttribute('aria-pressed', String(!muted));
      this.muteBtn.replaceChildren(createPixelIcon(muted ? 'soundOff' : 'soundOn', 18));
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'px-btn';
    resetBtn.setAttribute('aria-label', 'Сбросить забег');
    resetBtn.append(createPixelIcon('reset', 18));
    resetBtn.addEventListener('click', cb.onRequestReset);

    tools.append(campBtn, this.muteBtn, resetBtn);
    this.resBar.replaceChildren(cluster, tools);

    const plaque = document.createElement('div');
    plaque.className = 'quest-plaque';

    const sci = this.makeQuestItem('tourist');
    const bases = this.makeQuestItem('comfort');
    const hearth = this.makeQuestItem('flame');
    const pressure = this.makeQuestItem('target');
    this.sciItem = sci.item;
    this.sciVal = sci.val;
    this.baseItem = bases.item;
    this.baseVal = bases.val;
    this.hearthVal = hearth.val;
    this.pressureVal = pressure.val;

    const weatherItem = document.createElement('span');
    weatherItem.className = 'quest-item';
    this.weatherIconHost = document.createElement('span');
    this.weatherIconHost.append(createPixelIcon('sun', 14));
    this.weatherVal = document.createElement('span');
    weatherItem.append(this.weatherIconHost, this.weatherVal);

    plaque.append(sci.item, bases.item, hearth.item, pressure.item, weatherItem);
    this.objBar.replaceChildren(plaque);
  }

  public update(state: RunState): void {
    const bp = state.hero.backpack;
    this.woodVal.textContent = String(bp.wood);
    this.foodVal.textContent = String(bp.food);
    this.matVal.textContent = String(bp.materials);
    this.peltVal.textContent = String(bp.pelts);
    this.fangVal.textContent = String(bp.fangs);
    this.herbVal.textContent = String(bp.herbs);
    this.ironVal.textContent = String(bp.iron);
    this.relicVal.textContent = String(bp.relics);
    this.packVal.textContent = `${getTotalCount(bp)}/${state.hero.backpackCapacity}`;

    const rescued = state.scientists.filter((s) => s.rescued).length;
    this.sciVal.textContent = `${rescued}/${state.scientists.length}`;
    this.sciItem.className = rescued >= state.scientists.length ? 'quest-item quest-item--done' : 'quest-item';

    const activeCount = getActiveBases(state).length;
    this.baseVal.textContent = `${activeCount}/${state.bases.length}`;
    this.baseItem.className = activeCount >= state.bases.length ? 'quest-item quest-item--done' : 'quest-item';

    const selected = state.bases.find((b) => b.id === state.selectedBaseId) ?? state.bases[0];
    this.hearthVal.textContent = selected?.level
      ? selected.hearthLit
        ? `${Math.round(selected.hearthFuel)}%`
        : 'Нет'
      : 'Руина';

    this.pressureVal.textContent = `Д:${Math.round(state.collapse.pressure)}% С:${Math.round(state.collapse.cohesion)}%`;

    const night = isNightTime(state);
    const cur = state.weather.current;
    const wIcon: PixelIconName =
      cur === 'rain' || cur === 'fog' || cur === 'blizzard' || cur === 'sandstorm'
        ? cur
        : night
          ? 'moon'
          : 'sun';

    if (wIcon !== this.lastWeatherIcon) {
      this.lastWeatherIcon = wIcon;
      this.weatherIconHost.replaceChildren(createPixelIcon(wIcon, 14));
    }

    const wLabel =
      cur === 'rain'
        ? 'Ливень'
        : cur === 'fog'
          ? 'Туман'
          : cur === 'blizzard'
            ? 'Метель'
            : cur === 'sandstorm'
              ? 'Буря'
              : night
                ? 'Ночь'
                : 'День';

    this.weatherVal.textContent = `Д${state.dayCount} · ${wLabel}`;
  }
}
