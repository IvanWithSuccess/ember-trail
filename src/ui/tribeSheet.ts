import {
  AXE_NAMES,
  CROP_DEFS,
  formatCost,
  hasCombinedResources,
  LIVESTOCK_DEFS,
  SHOVEL_NAMES,
  UPGRADE_COSTS,
  WEAPON_NAMES,
} from '../core/data/islandConfig.ts';
import { dist } from '../core/sim/pathfinding.ts';
import { CropKind, LivestockKind, PlayerCommand, RunState } from '../core/types.ts';

export function renderTribeSheet(
  host: HTMLElement,
  state: RunState,
  onCommand: (cmd: PlayerCommand) => void,
  onPanToWorld: (x: number, y: number) => void,
): void {
  const nodes: HTMLElement[] = [];
  const t = state.tribe;
  const h = state.hero;
  const nearTribe = t.discovered && dist(h.x, h.y, t.x, t.y) <= 5.5;

  // Header
  const head = document.createElement('div');
  head.className = 'drawer-item';
  const hInfo = document.createElement('div');
  hInfo.className = 'drawer-info';
  const hTitle = document.createElement('span');
  hTitle.className = 'drawer-title';
  hTitle.textContent = t.discovered
    ? `Племя джунглей · Ур.${t.level}/3`
    : 'Племя скрыто в джунглях';
  const hDesc = document.createElement('span');
  hDesc.className = 'drawer-desc';
  hDesc.textContent = !t.discovered
    ? 'Прорубите тропу на северо-восток от лагеря, чтобы открыть торговлю.'
    : t.level < 3
      ? `Рост племени от торговли: ${t.xp}/${t.nextLevelXp}${nearTribe ? ' · Герой у племени' : ' · Подойдите ближе'}`
      : `Племя развилось до максимума!${nearTribe ? ' · Герой у племени' : ' · Подойдите ближе'}`;
  hInfo.append(hTitle, hDesc);

  const goBtn = document.createElement('button');
  goBtn.type = 'button';
  goBtn.className = nearTribe ? 'px-btn' : 'px-btn px-btn--wood';
  goBtn.textContent = nearTribe ? 'Камера' : 'Подойти';
  goBtn.addEventListener('click', () => {
    onPanToWorld(t.x, t.y);
    onCommand({ type: 'MOVE_HERO', x: t.x, y: t.y + 1.5 });
  });
  head.append(hInfo, goBtn);
  nodes.push(head);

  if (!t.discovered) {
    host.replaceChildren(...nodes);
    return;
  }

  // Tool, Weapon, Pack & Heart Upgrades
  const upgradeSpecs: {
    target: 'axe' | 'shovel' | 'weapon' | 'pack' | 'hearts';
    currentLabel: string;
    nextLevel: number;
  }[] = [
    { target: 'axe', currentLabel: AXE_NAMES[h.axeTier], nextLevel: h.axeTier + 1 },
    { target: 'shovel', currentLabel: SHOVEL_NAMES[h.shovelTier], nextLevel: h.shovelTier + 1 },
    { target: 'weapon', currentLabel: WEAPON_NAMES[h.weaponTier], nextLevel: h.weaponTier + 1 },
    { target: 'pack', currentLabel: `Рюкзак: ${h.backpackCap} мест`, nextLevel: h.packLevel + 1 },
    { target: 'hearts', currentLabel: `Макс. Сердца: ${h.maxHearts}❤`, nextLevel: h.maxHearts + 2 },
  ];

  for (const item of upgradeSpecs) {
    const nextSpec = UPGRADE_COSTS[item.target][item.nextLevel];
    const row = document.createElement('div');
    row.className = 'drawer-item';
    const info = document.createElement('div');
    info.className = 'drawer-info';
    const title = document.createElement('span');
    title.className = 'drawer-title';
    title.textContent = item.currentLabel;
    const desc = document.createElement('span');
    desc.className = 'drawer-desc';

    if (!nextSpec) {
      desc.textContent = 'Максимум!';
      info.append(title, desc);
      row.append(info);
    } else {
      const unlocked = t.level >= nextSpec.tribeLvl;
      const afford = nearTribe && unlocked && hasCombinedResources(h.backpack, state.camp.storage, nextSpec.cost);
      desc.textContent = unlocked
        ? `${nextSpec.label} — ${formatCost(nextSpec.cost)}`
        : `${nextSpec.label} (откроется на Племя Ур.${nextSpec.tribeLvl})`;
      info.append(title, desc);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = afford ? 'px-btn px-btn--wood' : 'px-btn';
      btn.textContent = 'Купить';
      btn.disabled = !afford;
      btn.addEventListener('click', () => onCommand({ type: 'BUY_UPGRADE', target: item.target }));
      row.append(info, btn);
    }
    nodes.push(row);
  }

  // Resource Exchange
  const tradeRow = document.createElement('div');
  tradeRow.className = 'drawer-item';
  const trInfo = document.createElement('div');
  trInfo.className = 'drawer-info';
  const trTitle = document.createElement('span');
  trTitle.className = 'drawer-title';
  trTitle.textContent = 'Обмен ресурсов (качает Племя)';
  trInfo.append(trTitle);

  const trBtns = document.createElement('div');
  trBtns.className = 'role-controls';
  const trades: { kind: 'wood_to_stone' | 'stone_to_wood' | 'pelts_to_goods'; label: string; cost: Record<string, number> }[] = [
    { kind: 'wood_to_stone', label: '4 др → 3 кам', cost: { wood: 4 } },
    { kind: 'stone_to_wood', label: '4 кам → 4 др', cost: { stone: 4 } },
    { kind: 'pelts_to_goods', label: '2 шк → 1 изд', cost: { pelts: 2 } },
  ];
  for (const tr of trades) {
    const ok = nearTribe && hasCombinedResources(h.backpack, state.camp.storage, tr.cost);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = ok ? 'px-btn px-btn--wood' : 'px-btn';
    btn.textContent = tr.label;
    btn.disabled = !ok;
    btn.addEventListener('click', () => onCommand({ type: 'TRADE_GOODS', kind: tr.kind }));
    trBtns.append(btn);
  }
  tradeRow.append(trInfo, trBtns);
  nodes.push(tradeRow);

  // Seeds & Livestock for Farm
  const farmShop = document.createElement('div');
  farmShop.className = 'drawer-item';
  const fsInfo = document.createElement('div');
  fsInfo.className = 'drawer-info';
  const fsTitle = document.createElement('span');
  fsTitle.className = 'drawer-title';
  fsTitle.textContent = 'Семена и скот для Фермы';
  fsInfo.append(fsTitle);

  const fsBtns = document.createElement('div');
  fsBtns.className = 'role-controls';
  for (const crop of ['potato', 'wheat', 'corn'] as CropKind[]) {
    const def = CROP_DEFS[crop];
    const ok = nearTribe && t.level >= def.tribeLvl && hasCombinedResources(h.backpack, state.camp.storage, def.seedCost);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = ok ? 'px-btn px-btn--wood' : 'px-btn';
    btn.textContent = `${def.name} (${formatCost(def.seedCost)})`;
    btn.disabled = !ok;
    btn.addEventListener('click', () => onCommand({ type: 'BUY_SEED', crop }));
    fsBtns.append(btn);
  }
  for (const animal of ['chicken', 'pig', 'cow'] as LivestockKind[]) {
    const def = LIVESTOCK_DEFS[animal];
    const pen = state.pens.find((p) => p.kind === animal);
    const ok =
      nearTribe &&
      t.level >= def.tribeLvl &&
      Boolean(pen && pen.owned < pen.maxOwned) &&
      hasCombinedResources(h.backpack, state.camp.storage, def.buyCost);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = ok ? 'px-btn px-btn--wood' : 'px-btn';
    btn.textContent = `${def.name} (${formatCost(def.buyCost)})`;
    btn.disabled = !ok;
    btn.addEventListener('click', () => onCommand({ type: 'BUY_ANIMAL', animal }));
    fsBtns.append(btn);
  }
  farmShop.append(fsInfo, fsBtns);
  nodes.push(farmShop);

  host.replaceChildren(...nodes);
}
