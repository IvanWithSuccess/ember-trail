import {
  CROP_DEFS,
  FARM_BUILDING_DEFS,
  formatCost,
  hasCombinedResources,
  LIVESTOCK_DEFS,
} from '../core/data/islandConfig.ts';
import { CropKind, PlayerCommand, RunState } from '../core/types.ts';

let selectedSeed: CropKind = 'potato';

export function renderFarmSheet(
  host: HTMLElement,
  state: RunState,
  onCommand: (cmd: PlayerCommand) => void,
): void {
  const nodes: HTMLElement[] = [];

  if (!state.bridge.repaired) {
    const lockRow = document.createElement('div');
    lockRow.className = 'drawer-item';
    const info = document.createElement('div');
    info.className = 'drawer-info';
    const t = document.createElement('span');
    t.className = 'drawer-title';
    t.textContent = 'Второй остров с Фермой закрыт';
    const d = document.createElement('span');
    d.className = 'drawer-desc';
    d.textContent = `Прорубитесь на восток и почините Разрушенный мост (${formatCost(state.bridge.cost)}).`;
    info.append(t, d);
    lockRow.append(info);
    host.replaceChildren(lockRow);
    return;
  }

  // 1. Seed Selector + Crop Plots
  const seedRow = document.createElement('div');
  seedRow.className = 'drawer-item';
  const sInfo = document.createElement('div');
  sInfo.className = 'drawer-info';
  const sTitle = document.createElement('span');
  sTitle.className = 'drawer-title';
  sTitle.textContent = `Семена: Карт.${state.seeds.potato} · Пшен.${state.seeds.wheat} · Кукур.${state.seeds.corn}`;
  sInfo.append(sTitle);

  const seedBtns = document.createElement('div');
  seedBtns.className = 'role-controls';
  for (const c of ['potato', 'wheat', 'corn'] as CropKind[]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = selectedSeed === c ? 'px-btn px-btn--active' : 'px-btn';
    btn.textContent = `${CROP_DEFS[c].name} (${state.seeds[c]})`;
    btn.addEventListener('click', () => {
      selectedSeed = c;
      renderFarmSheet(host, state, onCommand);
    });
    seedBtns.append(btn);
  }
  seedRow.append(sInfo, seedBtns);
  nodes.push(seedRow);

  const plotsRow = document.createElement('div');
  plotsRow.className = 'drawer-item';
  const pInfo = document.createElement('div');
  pInfo.className = 'drawer-info';
  const pTitle = document.createElement('span');
  pTitle.className = 'drawer-title';
  pTitle.textContent = 'Грядки (посадить → полить → собрать)';
  pInfo.append(pTitle);

  const pBtns = document.createElement('div');
  pBtns.className = 'role-controls';
  state.farmPlots.forEach((plot, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (!plot.crop) {
      btn.className = state.seeds[selectedSeed] > 0 ? 'px-btn px-btn--wood' : 'px-btn';
      btn.textContent = `#${idx + 1} Посадить`;
      btn.disabled = state.seeds[selectedSeed] <= 0;
      btn.addEventListener('click', () => onCommand({ type: 'PLANT_PLOT', plotId: plot.id, crop: selectedSeed }));
    } else if (plot.ready) {
      btn.className = 'px-btn px-btn--active';
      btn.textContent = `#${idx + 1} Собрать!`;
      btn.addEventListener('click', () => onCommand({ type: 'HARVEST_PLOT', plotId: plot.id }));
    } else if (!plot.watered) {
      btn.className = 'px-btn px-btn--wood';
      btn.textContent = `#${idx + 1} Полить`;
      btn.addEventListener('click', () => onCommand({ type: 'WATER_PLOT', plotId: plot.id }));
    } else {
      const pct = Math.round((plot.growthSec / Math.max(1, plot.growthTotalSec)) * 100);
      btn.className = 'px-btn';
      btn.textContent = `#${idx + 1} ${pct}%`;
      btn.disabled = true;
    }
    pBtns.append(btn);
  });
  plotsRow.append(pInfo, pBtns);
  nodes.push(plotsRow);

  // 2. Livestock Pens
  for (const pen of state.pens) {
    const def = LIVESTOCK_DEFS[pen.kind];
    const row = document.createElement('div');
    row.className = 'drawer-item';
    const info = document.createElement('div');
    info.className = 'drawer-info';
    const title = document.createElement('span');
    title.className = 'drawer-title';
    title.textContent = `${def.name}: ${pen.owned}/${pen.maxOwned}`;
    const desc = document.createElement('span');
    desc.className = 'drawer-desc';
    desc.textContent =
      pen.owned === 0
        ? 'Купите животных у Племени.'
        : pen.prodReady > 0
          ? `Готово продукции: +${pen.prodReady} мяса`
          : pen.fed
            ? `Сыты (${Math.ceil(pen.prodTimerSec)}с до продукции)`
            : 'Нужен 1 урожай для кормления.';
    info.append(title, desc);

    const ctrls = document.createElement('div');
    ctrls.className = 'role-controls';
    if (pen.prodReady > 0) {
      const col = document.createElement('button');
      col.type = 'button';
      col.className = 'px-btn px-btn--active';
      col.textContent = `Собрать (+${pen.prodReady})`;
      col.addEventListener('click', () => onCommand({ type: 'COLLECT_PEN', animal: pen.kind }));
      ctrls.append(col);
    }
    if (pen.owned > 0 && !pen.fed) {
      const canFeed = hasCombinedResources(state.hero.backpack, state.camp.storage, { crops: 1 });
      const feedBtn = document.createElement('button');
      feedBtn.type = 'button';
      feedBtn.className = canFeed ? 'px-btn px-btn--wood' : 'px-btn';
      feedBtn.textContent = 'Покормить (1 ур.)';
      feedBtn.disabled = !canFeed;
      feedBtn.addEventListener('click', () => onCommand({ type: 'FEED_PEN', animal: pen.kind }));
      ctrls.append(feedBtn);
    }
    row.append(info, ctrls);
    nodes.push(row);
  }

  // 3. Farm Buildings & Goods Crafting
  for (const bld of state.farmBuildings) {
    const def = FARM_BUILDING_DEFS[bld.kind];
    const row = document.createElement('div');
    row.className = 'drawer-item';
    const info = document.createElement('div');
    info.className = 'drawer-info';
    const title = document.createElement('span');
    title.className = 'drawer-title';
    title.textContent = `${def.name} (${bld.level === 0 ? 'Не построено' : `Ур.${bld.level}/2`})`;
    const desc = document.createElement('span');
    desc.className = 'drawer-desc';
    desc.textContent = def.desc;
    info.append(title, desc);

    const ctrls = document.createElement('div');
    ctrls.className = 'role-controls';
    if (bld.level < 2) {
      const cost = bld.level === 0 ? def.lv1Cost : def.lv2Cost;
      const can = hasCombinedResources(state.hero.backpack, state.camp.storage, cost);
      const bBtn = document.createElement('button');
      bBtn.type = 'button';
      bBtn.className = can ? 'px-btn px-btn--wood' : 'px-btn';
      bBtn.textContent = `${bld.level === 0 ? 'Построить' : 'Ур.2'} (${formatCost(cost)})`;
      bBtn.disabled = !can;
      bBtn.addEventListener('click', () => onCommand({ type: 'BUILD_FARM_BUILDING', kind: bld.kind }));
      ctrls.append(bBtn);
    }
    if (bld.kind === 'bakery' && bld.level >= 1) {
      const can = hasCombinedResources(state.hero.backpack, state.camp.storage, { crops: 4 });
      const mk = document.createElement('button');
      mk.type = 'button';
      mk.className = can ? 'px-btn px-btn--wood' : 'px-btn';
      mk.textContent = 'Испечь (4 ур.)';
      mk.disabled = !can;
      mk.addEventListener('click', () => onCommand({ type: 'PRODUCE_GOODS', kind: 'bread' }));
      ctrls.append(mk);
    }
    if (bld.kind === 'butchery' && bld.level >= 1) {
      const can = hasCombinedResources(state.hero.backpack, state.camp.storage, { meat: 3 });
      const mk = document.createElement('button');
      mk.type = 'button';
      mk.className = can ? 'px-btn px-btn--wood' : 'px-btn';
      mk.textContent = 'Закоптить (3 мяс.)';
      mk.disabled = !can;
      mk.addEventListener('click', () => onCommand({ type: 'PRODUCE_GOODS', kind: 'smoked_meat' }));
      ctrls.append(mk);
    }

    row.append(info, ctrls);
    nodes.push(row);
  }

  host.replaceChildren(...nodes);
}

