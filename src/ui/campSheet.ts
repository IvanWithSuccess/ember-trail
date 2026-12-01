import {
  CAMP_LEVEL_NAMES,
  CAMP_UPGRADE_COSTS,
  CAMPFIRE_RADII,
  CAMPFIRE_UPGRADE_COSTS,
  formatCost,
  getBackpackUsed,
  hasCombinedResources,
} from '../core/data/islandConfig.ts';
import { dist } from '../core/sim/pathfinding.ts';
import { PlayerCommand, RunState } from '../core/types.ts';

export function renderCampSheet(
  host: HTMLElement,
  state: RunState,
  onCommand: (cmd: PlayerCommand) => void,
  onPanToWorld: (x: number, y: number) => void,
): void {
  const nodes: HTMLElement[] = [];
  const h = state.hero;
  const c = state.camp;
  const st = c.storage;

  // 1. Tent / Sleep & Camp Upgrade
  const campRow = document.createElement('div');
  campRow.className = 'drawer-item';
  const cInfo = document.createElement('div');
  cInfo.className = 'drawer-info';
  const cTitle = document.createElement('span');
  cTitle.className = 'drawer-title';
  cTitle.textContent = `${CAMP_LEVEL_NAMES[c.campLevel]} (Ур.${c.campLevel}/3)`;
  const cDesc = document.createElement('span');
  cDesc.className = 'drawer-desc';
  cDesc.textContent =
    c.campLevel < 3
      ? `Следующий этап: ${formatCost(CAMP_UPGRADE_COSTS[(c.campLevel + 1) as 2 | 3])}`
      : 'Максимальный уровень поселения достигнут!';
  cInfo.append(cTitle, cDesc);

  const cCtrls = document.createElement('div');
  cCtrls.className = 'role-controls';
  const sleepBtn = document.createElement('button');
  sleepBtn.type = 'button';
  sleepBtn.className = 'px-btn px-btn--wood';
  sleepBtn.textContent = `Спать (${h.hearts}/${h.maxHearts}❤)`;
  sleepBtn.addEventListener('click', () => onCommand({ type: 'SLEEP_IN_TENT' }));
  cCtrls.append(sleepBtn);

  if (c.campLevel < 3) {
    const nextCost = CAMP_UPGRADE_COSTS[(c.campLevel + 1) as 2 | 3];
    const canUp = hasCombinedResources(h.backpack, st, nextCost);
    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = canUp ? 'px-btn px-btn--wood' : 'px-btn';
    upBtn.textContent = `Улучшить Ур.${c.campLevel + 1}`;
    upBtn.disabled = !canUp;
    upBtn.addEventListener('click', () => onCommand({ type: 'UPGRADE_CAMP' }));
    cCtrls.append(upBtn);
  }
  campRow.append(cInfo, cCtrls);
  nodes.push(campRow);

  // 2. Campfire Safe Zone Upgrade
  const fireRow = document.createElement('div');
  fireRow.className = 'drawer-item';
  const fInfo = document.createElement('div');
  fInfo.className = 'drawer-info';
  const fTitle = document.createElement('span');
  fTitle.className = 'drawer-title';
  fTitle.textContent = `Костёр Ур.${c.campfireLevel}/4 (Зона ${Math.round(c.safeRadius)} т.)`;
  const fDesc = document.createElement('span');
  fDesc.className = 'drawer-desc';
  fDesc.textContent =
    c.campfireLevel < 4
      ? `В зоне костра звери не нападают. Улучшение: ${formatCost(CAMPFIRE_UPGRADE_COSTS[(c.campfireLevel + 1) as 2 | 3 | 4])}`
      : `Максимальный свет (${CAMPFIRE_RADII[4]} тайлов)!`;
  fInfo.append(fTitle, fDesc);

  if (c.campfireLevel < 4) {
    const cost = CAMPFIRE_UPGRADE_COSTS[(c.campfireLevel + 1) as 2 | 3 | 4];
    const canFire = hasCombinedResources(h.backpack, st, cost);
    const fBtn = document.createElement('button');
    fBtn.type = 'button';
    fBtn.className = canFire ? 'px-btn px-btn--wood' : 'px-btn';
    fBtn.textContent = `Костёр Ур.${c.campfireLevel + 1}`;
    fBtn.disabled = !canFire;
    fBtn.addEventListener('click', () => onCommand({ type: 'UPGRADE_CAMPFIRE' }));
    fireRow.append(fInfo, fBtn);
  } else {
    fireRow.append(fInfo);
  }
  nodes.push(fireRow);

  // 3. Warehouse & Deposit Backpack
  const storeRow = document.createElement('div');
  storeRow.className = 'drawer-item';
  const sInfo = document.createElement('div');
  sInfo.className = 'drawer-info';
  const sTitle = document.createElement('span');
  sTitle.className = 'drawer-title';
  sTitle.textContent = `Склад: др.${st.wood} · кам.${st.stone} · шк.${st.pelts} · мяс.${st.meat} · ур.${st.crops} · изд.${st.goods}`;
  const sDesc = document.createElement('span');
  sDesc.className = 'drawer-desc';
  sDesc.textContent = `Рюкзак: ${getBackpackUsed(h.backpack)}/${h.backpackCap}. Сдайте добычу на склад или поспите в палатке.`;
  sInfo.append(sTitle, sDesc);

  const nearCamp = dist(h.x, h.y, c.x, c.y) <= 3.6;
  const depBtn = document.createElement('button');
  depBtn.type = 'button';
  depBtn.className = nearCamp && getBackpackUsed(h.backpack) > 0 ? 'px-btn px-btn--wood' : 'px-btn';
  depBtn.textContent = nearCamp ? 'Сдать рюкзак' : 'К лагерю';
  depBtn.addEventListener('click', () => {
    if (nearCamp) onCommand({ type: 'DEPOSIT_BACKPACK' });
    else {
      onCommand({ type: 'MOVE_HERO', x: c.x, y: c.y + 1 });
      onPanToWorld(c.x, c.y);
    }
  });
  storeRow.append(sInfo, depBtn);
  nodes.push(storeRow);

  // 4. Bridge to Island 2
  const brRow = document.createElement('div');
  brRow.className = 'drawer-item';
  const bInfo = document.createElement('div');
  bInfo.className = 'drawer-info';
  const bTitle = document.createElement('span');
  bTitle.className = 'drawer-title';
  bTitle.textContent = state.bridge.repaired ? 'Мост на Ферму: Восстановлен ✓' : 'Разрушенный мост (восток)';
  const bDesc = document.createElement('span');
  bDesc.className = 'drawer-desc';
  bDesc.textContent = state.bridge.repaired
    ? 'Открывает переход на второй остров с Заброшенной фермой.'
    : `Цена ремонта: ${formatCost(state.bridge.cost)}`;
  bInfo.append(bTitle, bDesc);

  if (!state.bridge.repaired) {
    const nearBridge = dist(h.x, h.y, state.bridge.x, state.bridge.y) <= 4.5;
    const canFix = nearBridge && hasCombinedResources(h.backpack, st, state.bridge.cost);
    const brBtn = document.createElement('button');
    brBtn.type = 'button';
    brBtn.className = canFix ? 'px-btn px-btn--wood' : 'px-btn';
    brBtn.textContent = nearBridge ? 'Починить' : 'Найти мост';
    brBtn.disabled = nearBridge && !canFix;
    brBtn.addEventListener('click', () => {
      onPanToWorld(state.bridge.x, state.bridge.y);
      if (nearBridge) onCommand({ type: 'REPAIR_BRIDGE' });
      else onCommand({ type: 'MOVE_HERO', x: 40, y: 24 });
    });
    brRow.append(bInfo, brBtn);
  } else {
    brRow.append(bInfo);
  }
  nodes.push(brRow);

  host.replaceChildren(...nodes);
}

