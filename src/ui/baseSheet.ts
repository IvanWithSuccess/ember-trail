import {
  BASE_DEFS,
  CANOPY_COST,
  formatCostText,
  getTotalCount,
  hasCombinedResources,
  hasResources,
  RESOURCE_LABELS,
} from '../core/data/bases.ts';
import { getActiveBases } from '../core/sim/baseSystem.ts';
import { dist } from '../core/sim/pathfinding.ts';
import { OrderKind, PlayerCommand, ResourceKind, RunState } from '../core/types.ts';

const ORDER_LABELS: Record<OrderKind, string> = {
  wood: 'Дрова',
  food: 'Ягоды',
  materials: 'Материалы',
  herbs: 'Травы',
  iron: 'Железо',
  hunt: 'Охота',
};

let rememberedCourierDest = '';
let rememberedCourierRes: ResourceKind = 'wood';

export function renderBaseSheet(
  host: HTMLElement,
  state: RunState,
  onCommand: (cmd: PlayerCommand) => void,
  onPanToBase: (baseId: string) => void,
): void {
  const base = state.bases.find((b) => b.id === state.selectedBaseId) ?? state.bases[0];
  if (!base) return;

  const def = BASE_DEFS[base.kind];
  const heroNear = dist(state.hero.x, state.hero.y, base.x, base.y) <= 4.8;
  const nodes: HTMLElement[] = [];

  // Base switcher pills
  const switcher = document.createElement('div');
  switcher.className = 'base-switcher';
  for (const b of state.bases) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = b.id === base.id ? 'px-btn px-btn--active' : 'px-btn';
    btn.textContent = `${b.name}${b.level === 0 ? ' (Руина)' : ` Ур.${b.level}`}`;
    btn.addEventListener('click', () => {
      onCommand({ type: 'SELECT_BASE', baseId: b.id });
      onPanToBase(b.id);
    });
    switcher.append(btn);
  }
  nodes.push(switcher);

  // Header info & capture/upgrade action
  const headerRow = document.createElement('div');
  headerRow.className = 'drawer-item';
  const info = document.createElement('div');
  info.className = 'drawer-info';
  const title = document.createElement('span');
  title.className = 'drawer-title';
  title.textContent = `${base.name} — ${base.level === 0 ? 'Не восстановлена' : `Уровень ${base.level}`}`;
  const spec = document.createElement('span');
  spec.className = 'drawer-desc';
  spec.textContent = def.specialty;
  info.append(title, spec);

  const actionBtn = document.createElement('button');
  actionBtn.type = 'button';
  if (base.level === 0) {
    const afford = heroNear && hasResources(state.hero.backpack, def.captureCost);
    actionBtn.className = afford ? 'px-btn px-btn--wood' : 'px-btn';
    actionBtn.textContent = heroNear ? `Восстановить (${formatCostText(def.captureCost)})` : 'Подойти ближе';
    actionBtn.disabled = heroNear && !afford;
    actionBtn.addEventListener('click', () => {
      if (!heroNear) onCommand({ type: 'MOVE_HERO', x: base.x, y: base.y + 1.5 });
      else onCommand({ type: 'CAPTURE_OR_UPGRADE_BASE', baseId: base.id });
    });
  } else if (base.level < 3) {
    const cost = base.level === 1 ? def.upgradeCostLv2 : def.upgradeCostLv3;
    const afford = heroNear
      ? hasCombinedResources(base.storage, state.hero.backpack, cost)
      : hasResources(base.storage, cost);
    actionBtn.className = afford ? 'px-btn px-btn--wood' : 'px-btn';
    actionBtn.textContent = `Ур. ${base.level + 1} (${formatCostText(cost)})`;
    actionBtn.disabled = !afford;
    actionBtn.addEventListener('click', () => onCommand({ type: 'CAPTURE_OR_UPGRADE_BASE', baseId: base.id }));
  } else {
    actionBtn.className = 'px-btn';
    actionBtn.textContent = 'Макс. ур.';
    actionBtn.disabled = true;
  }
  headerRow.append(info, actionBtn);
  nodes.push(headerRow);

  if (base.level === 0) {
    host.replaceChildren(...nodes);
    return;
  }

  // Local warehouse & backpack transfer
  const st = base.storage;
  const storeRow = document.createElement('div');
  storeRow.className = 'drawer-item';
  const sInfo = document.createElement('div');
  sInfo.className = 'drawer-info';
  const sTitle = document.createElement('span');
  sTitle.className = 'drawer-title';
  sTitle.textContent = `Склад: др.${st.wood} · ед.${st.food} · мат.${st.materials} · жел.${st.iron} · шк.${st.pelts} · трф.${st.fangs} · рел.${st.relics}`;
  const sDesc = document.createElement('span');
  sDesc.className = 'drawer-desc';
  sDesc.textContent = heroNear
    ? 'Герой на базе: сдайте рюкзак или возьмите припасы в путь.'
    : 'Подойдите Героем, чтобы забирать припасы со склада.';
  sInfo.append(sTitle, sDesc);

  const sBtns = document.createElement('div');
  sBtns.className = 'role-controls';

  const depositBtn = document.createElement('button');
  depositBtn.type = 'button';
  depositBtn.className = 'px-btn px-btn--wood';
  depositBtn.textContent = 'Сдать';
  depositBtn.disabled = !heroNear || getTotalCount(state.hero.backpack) === 0;
  depositBtn.addEventListener('click', () => onCommand({ type: 'DEPOSIT_BACKPACK', baseId: base.id }));
  sBtns.append(depositBtn);

  const takeList: [ResourceKind, string, number][] = [
    ['wood', '+5 др', 5],
    ['materials', '+5 мат', 5],
    ['pelts', '+2 шк', 2],
    ['iron', '+3 жел', 3],
    ['fangs', '+2 трф', 2],
  ];
  for (const [kind, lbl, amt] of takeList) {
    const takeBtn = document.createElement('button');
    takeBtn.type = 'button';
    takeBtn.className = 'px-btn';
    takeBtn.textContent = lbl;
    takeBtn.disabled = !heroNear || st[kind] < 1;
    takeBtn.addEventListener('click', () =>
      onCommand({ type: 'WITHDRAW_TO_BACKPACK', baseId: base.id, kind, amount: amt }),
    );
    sBtns.append(takeBtn);
  }
  storeRow.append(sInfo, sBtns);
  nodes.push(storeRow);

  // Canopy & Workers / Guards
  const workersHere = state.workers.filter((w) => w.baseId === base.id);
  const cap = def.workerCap[base.level];
  const staffRow = document.createElement('div');
  staffRow.className = 'drawer-item';
  const staffInfo = document.createElement('div');
  staffInfo.className = 'drawer-info';
  const staffTitle = document.createElement('span');
  staffTitle.className = 'drawer-title';
  staffTitle.textContent = `Люди: ${workersHere.length}/${cap} · Стража: ${base.guardCount}`;
  const staffDesc = document.createElement('span');
  staffDesc.className = 'drawer-desc';
  staffDesc.textContent = base.hasCanopy
    ? 'Навес над очагом установлен.'
    : `Навес от дождя и метели: ${formatCostText(CANOPY_COST)}`;
  staffInfo.append(staffTitle, staffDesc);

  const staffCtrls = document.createElement('div');
  staffCtrls.className = 'role-controls';

  if (!base.hasCanopy) {
    const canAffordCanopy = heroNear
      ? hasCombinedResources(base.storage, state.hero.backpack, CANOPY_COST)
      : hasResources(base.storage, CANOPY_COST);
    const canopyBtn = document.createElement('button');
    canopyBtn.type = 'button';
    canopyBtn.className = canAffordCanopy ? 'px-btn px-btn--wood' : 'px-btn';
    canopyBtn.textContent = 'Навес';
    canopyBtn.disabled = !canAffordCanopy;
    canopyBtn.addEventListener('click', () => onCommand({ type: 'BUILD_BASE_CANOPY', baseId: base.id }));
    staffCtrls.append(canopyBtn);
  }

  const gMinus = document.createElement('button');
  gMinus.type = 'button';
  gMinus.className = 'px-btn';
  gMinus.textContent = '−Страж';
  gMinus.disabled = base.guardCount <= 0;
  gMinus.addEventListener('click', () => onCommand({ type: 'SHIFT_BASE_GUARDS', baseId: base.id, delta: -1 }));

  const gPlus = document.createElement('button');
  gPlus.type = 'button';
  gPlus.className = 'px-btn';
  gPlus.textContent = '+Страж';
  gPlus.disabled = base.guardCount >= workersHere.filter((w) => !w.courierRouteId).length;
  gPlus.addEventListener('click', () => onCommand({ type: 'SHIFT_BASE_GUARDS', baseId: base.id, delta: 1 }));

  const spareWorker = state.workers.find((w) => w.baseId !== base.id);
  if (spareWorker && workersHere.length < cap) {
    const pullBtn = document.createElement('button');
    pullBtn.type = 'button';
    pullBtn.className = 'px-btn';
    pullBtn.textContent = `+${spareWorker.name}`;
    pullBtn.addEventListener('click', () =>
      onCommand({ type: 'TRANSFER_WORKER', workerId: spareWorker.id, toBaseId: base.id }),
    );
    staffCtrls.append(pullBtn);
  }

  staffCtrls.append(gMinus, gPlus);
  staffRow.append(staffInfo, staffCtrls);
  nodes.push(staffRow);

  // Order Queue
  const orderBox = document.createElement('div');
  orderBox.className = 'drawer-item';
  const oInfo = document.createElement('div');
  oInfo.className = 'drawer-info';
  const oTitle = document.createElement('span');
  oTitle.className = 'drawer-title';
  oTitle.textContent = `Очередь заказов (${base.orders.length}/4)`;
  oInfo.append(oTitle);

  if (base.orders.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'drawer-desc';
    empty.textContent = 'Нет активных заказов — добавьте поручение ниже.';
    oInfo.append(empty);
  } else {
    for (const ord of base.orders) {
      const line = document.createElement('div');
      line.className = 'order-line';
      const txt = document.createElement('span');
      txt.className = 'drawer-desc';
      txt.textContent = `${ORDER_LABELS[ord.kind]}: ${ord.completedAmount}/${ord.targetAmount}`;
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'px-btn';
      cancel.textContent = '✕';
      cancel.setAttribute('aria-label', 'Отменить заказ');
      cancel.addEventListener('click', () =>
        onCommand({ type: 'REMOVE_BASE_ORDER', baseId: base.id, orderId: ord.id }),
      );
      line.append(txt, cancel);
      oInfo.append(line);
    }
  }

  const addBtns = document.createElement('div');
  addBtns.className = 'role-controls';
  const presets: { kind: OrderKind; amt: number }[] = [
    { kind: 'wood', amt: 10 },
    { kind: 'food', amt: 8 },
    { kind: 'materials', amt: 8 },
    { kind: 'iron', amt: 6 },
    { kind: 'herbs', amt: 6 },
    { kind: 'hunt', amt: 5 },
  ];
  for (const p of presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'px-btn';
    btn.textContent = `+${p.amt} ${ORDER_LABELS[p.kind]}`;
    btn.disabled = base.orders.length >= 4;
    btn.addEventListener('click', () =>
      onCommand({ type: 'ADD_BASE_ORDER', baseId: base.id, kind: p.kind, amount: p.amt }),
    );
    addBtns.append(btn);
  }

  orderBox.append(oInfo, addBtns);
  nodes.push(orderBox);

  // Courier Logistics ("Конвейеры из людей")
  const courierBox = document.createElement('div');
  courierBox.className = 'drawer-item';
  const cInfo = document.createElement('div');
  cInfo.className = 'drawer-info';
  const routesFromHere = state.couriers.filter((r) => r.fromBaseId === base.id);
  const maxRoutes = base.level >= 3 ? 3 : 2;
  const cTitle = document.createElement('span');
  cTitle.className = 'drawer-title';
  cTitle.textContent = `Курьеры (${routesFromHere.length}/${maxRoutes})`;
  cInfo.append(cTitle);

  for (const r of routesFromHere) {
    const destName =
      r.targetType === 'base'
        ? (state.bases.find((b) => b.id === r.toTargetId)?.name ?? 'База')
        : (state.crossings.find((c) => c.id === r.toTargetId)?.name ?? 'Переход');
    const carrier = state.workers.find((w) => w.id === r.workerId);
    const line = document.createElement('div');
    line.className = 'order-line';
    const txt = document.createElement('span');
    txt.className = 'drawer-desc';
    txt.textContent = `${RESOURCE_LABELS[r.resource]} → ${destName} (${carrier?.name ?? 'Ожидание'})`;
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'px-btn';
    cancel.textContent = '✕';
    cancel.setAttribute('aria-label', 'Остановить курьера');
    cancel.addEventListener('click', () => onCommand({ type: 'REMOVE_COURIER_ROUTE', routeId: r.id }));
    line.append(txt, cancel);
    cInfo.append(line);
  }

  const destOptions: { value: string; type: 'base' | 'crossing'; id: string; label: string }[] = [
    ...getActiveBases(state)
      .filter((b) => b.id !== base.id)
      .map((b) => ({ value: `base:${b.id}`, type: 'base' as const, id: b.id, label: b.name })),
    ...state.crossings
      .filter((c) => !c.repaired)
      .map((c) => ({ value: `cross:${c.id}`, type: 'crossing' as const, id: c.id, label: `Ремонт: ${c.name}` })),
  ];

  const cCtrls = document.createElement('div');
  cCtrls.className = 'role-controls';

  if (destOptions.length > 0) {
    const destLabel = document.createElement('label');
    destLabel.className = 'visually-hidden';
    destLabel.htmlFor = 'courier-dest-select';
    destLabel.textContent = 'Назначение курьера';
    const destSel = document.createElement('select');
    destSel.id = 'courier-dest-select';
    destSel.className = 'px-select';
    for (const opt of destOptions) {
      const oEl = document.createElement('option');
      oEl.value = opt.value;
      oEl.textContent = opt.label;
      if (opt.value === rememberedCourierDest) oEl.selected = true;
      destSel.append(oEl);
    }
    destSel.addEventListener('change', () => {
      rememberedCourierDest = destSel.value;
    });

    const resLabel = document.createElement('label');
    resLabel.className = 'visually-hidden';
    resLabel.htmlFor = 'courier-res-select';
    resLabel.textContent = 'Ресурс курьера';
    const resSel = document.createElement('select');
    resSel.id = 'courier-res-select';
    resSel.className = 'px-select';
    const resList: ResourceKind[] = ['wood', 'materials', 'iron', 'food', 'pelts', 'herbs'];
    for (const rk of resList) {
      const oEl = document.createElement('option');
      oEl.value = rk;
      oEl.textContent = RESOURCE_LABELS[rk];
      if (rk === rememberedCourierRes) oEl.selected = true;
      resSel.append(oEl);
    }
    resSel.addEventListener('change', () => {
      rememberedCourierRes = resSel.value as ResourceKind;
    });

    const hasFreeWorker = workersHere.some((w) => !w.isGuard && !w.courierRouteId);
    const launchBtn = document.createElement('button');
    launchBtn.type = 'button';
    launchBtn.className = hasFreeWorker && routesFromHere.length < maxRoutes ? 'px-btn px-btn--wood' : 'px-btn';
    launchBtn.textContent = '+ Курьер';
    launchBtn.disabled = !hasFreeWorker || routesFromHere.length >= maxRoutes;
    launchBtn.addEventListener('click', () => {
      const chosen = destOptions.find((o) => o.value === destSel.value) ?? destOptions[0];
      rememberedCourierDest = chosen.value;
      rememberedCourierRes = resSel.value as ResourceKind;
      onCommand({
        type: 'ADD_COURIER_ROUTE',
        fromBaseId: base.id,
        toTargetId: chosen.id,
        targetType: chosen.type,
        resource: resSel.value as ResourceKind,
      });
    });

    cCtrls.append(destLabel, destSel, resLabel, resSel, launchBtn);
  } else {
    const note = document.createElement('span');
    note.className = 'drawer-desc';
    note.textContent = 'Захватите ещё базу или подойдите к переходу, чтобы пустить караван.';
    cCtrls.append(note);
  }

  courierBox.append(cInfo, cCtrls);
  nodes.push(courierBox);

  host.replaceChildren(...nodes);
}
