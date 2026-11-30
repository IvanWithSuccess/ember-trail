import { formatCostText, hasResources } from '../core/data/bases.ts';
import { BIOME_DEFS } from '../core/data/biomes.ts';
import { TRIBE_DEFS } from '../core/data/tribes.ts';
import { dist } from '../core/sim/pathfinding.ts';
import { getTribeStandingLabel } from '../core/sim/tribeSystem.ts';
import { PlayerCommand, RunState } from '../core/types.ts';

export function renderTribeSheet(
  host: HTMLElement,
  state: RunState,
  onCommand: (cmd: PlayerCommand) => void,
  onPanToWorld: (x: number, y: number) => void,
): void {
  const tribe = state.tribes.find((t) => t.id === state.selectedTribeId) ?? state.tribes[0];
  if (!tribe) return;

  const cfg = TRIBE_DEFS[tribe.biome];
  const heroNear = dist(state.hero.x, state.hero.y, tribe.x, tribe.y) <= 5.5;
  const standing = getTribeStandingLabel(tribe.reputation);
  const nodes: HTMLElement[] = [];

  // Tribe switcher pills (horizontal strip / wrap)
  const switcher = document.createElement('div');
  switcher.className = 'base-switcher';
  for (const t of state.tribes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = t.id === tribe.id ? 'px-btn px-btn--active' : 'px-btn';
    btn.textContent = `${t.name} (${Math.round(t.reputation)})`;
    btn.addEventListener('click', () => {
      onCommand({ type: 'SELECT_TRIBE', tribeId: t.id });
      onPanToWorld(t.x, t.y);
    });
    switcher.append(btn);
  }
  nodes.push(switcher);

  // Header & standing
  const head = document.createElement('div');
  head.className = 'drawer-item';
  const hInfo = document.createElement('div');
  hInfo.className = 'drawer-info';
  const hTitle = document.createElement('span');
  hTitle.className = 'drawer-title';
  hTitle.textContent = `${tribe.name} · ${BIOME_DEFS[tribe.biome].name}`;
  const hDesc = document.createElement('span');
  hDesc.className = 'drawer-desc';
  hDesc.textContent = `Отношения: ${standing} (${Math.round(tribe.reputation)}/100)${heroNear ? ' · Герой рядом' : ' · Подойдите ближе'}`;
  hInfo.append(hTitle, hDesc);

  const goBtn = document.createElement('button');
  goBtn.type = 'button';
  goBtn.className = heroNear ? 'px-btn' : 'px-btn px-btn--wood';
  goBtn.textContent = heroNear ? 'Камера' : 'Подойти';
  goBtn.addEventListener('click', () => {
    onPanToWorld(tribe.x, tribe.y);
    if (!heroNear) onCommand({ type: 'MOVE_HERO', x: tribe.x, y: tribe.y + 1.5 });
  });
  head.append(hInfo, goBtn);
  nodes.push(head);

  // Captive expeditioner ransom
  const captiveSci = tribe.captiveScientistId
    ? state.scientists.find((s) => s.id === tribe.captiveScientistId)
    : undefined;
  const ransomRow = document.createElement('div');
  ransomRow.className = 'drawer-item';
  const rInfo = document.createElement('div');
  rInfo.className = 'drawer-info';
  const rTitle = document.createElement('span');
  rTitle.className = 'drawer-title';
  rTitle.textContent = tribe.captiveRansomed
    ? `Пленный (${captiveSci?.name ?? 'Учёный'}): Выкуплен ✓`
    : `Выкупить пленного: ${captiveSci?.name ?? 'Учёный'}`;
  const rDesc = document.createElement('span');
  rDesc.className = 'drawer-desc';
  rDesc.textContent = tribe.captiveRansomed
    ? 'Уже трудится на одной из ваших баз.'
    : `Выкуп: ${formatCostText(tribe.captiveCost)} (+15 доверия)`;
  rInfo.append(rTitle, rDesc);

  const ransomBtn = document.createElement('button');
  ransomBtn.type = 'button';
  const canRansom = !tribe.captiveRansomed && heroNear && hasResources(state.hero.backpack, tribe.captiveCost);
  ransomBtn.className = canRansom ? 'px-btn px-btn--wood' : 'px-btn';
  ransomBtn.textContent = tribe.captiveRansomed ? 'Освобождён' : 'Выкупить';
  ransomBtn.disabled = !canRansom;
  ransomBtn.addEventListener('click', () => onCommand({ type: 'RANSOM_CAPTIVE', tribeId: tribe.id }));
  ransomRow.append(rInfo, ransomBtn);
  nodes.push(ransomRow);

  // Local guide hire
  const guideRow = document.createElement('div');
  guideRow.className = 'drawer-item';
  const gInfo = document.createElement('div');
  gInfo.className = 'drawer-info';
  const gTitle = document.createElement('span');
  gTitle.className = 'drawer-title';
  gTitle.textContent = `Местный проводник (${tribe.guidesHired}/${tribe.maxGuides})`;
  const gDesc = document.createElement('span');
  gDesc.className = 'drawer-desc';
  gDesc.textContent = `${cfg.guideSpecialty} Цена: ${formatCostText(tribe.guideCost)}`;
  gInfo.append(gTitle, gDesc);

  const guideBtn = document.createElement('button');
  guideBtn.type = 'button';
  const canHire =
    tribe.guidesHired < tribe.maxGuides &&
    tribe.reputation >= 30 &&
    heroNear &&
    hasResources(state.hero.backpack, tribe.guideCost);
  guideBtn.className = canHire ? 'px-btn px-btn--wood' : 'px-btn';
  guideBtn.textContent = tribe.guidesHired >= tribe.maxGuides ? 'Лимит' : 'Нанять';
  guideBtn.disabled = !canHire;
  guideBtn.addEventListener('click', () => onCommand({ type: 'HIRE_TRIBE_GUIDE', tribeId: tribe.id }));
  guideRow.append(gInfo, guideBtn);
  nodes.push(guideRow);

  // Trophy trade offers
  const tradeBox = document.createElement('div');
  tradeBox.className = 'drawer-item';
  const tInfo = document.createElement('div');
  tInfo.className = 'drawer-info';
  const tTitle = document.createElement('span');
  tTitle.className = 'drawer-title';
  tTitle.textContent = 'Обмен трофеями (+8 доверия)';
  tInfo.append(tTitle);

  const offerBtns = document.createElement('div');
  offerBtns.className = 'role-controls';
  for (const offer of cfg.offers) {
    const canTrade =
      heroNear && tribe.reputation >= 20 && state.hero.backpack[offer.give] >= offer.giveAmount;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = canTrade ? 'px-btn px-btn--wood' : 'px-btn';
    btn.textContent = offer.label;
    btn.disabled = !canTrade;
    btn.addEventListener('click', () =>
      onCommand({
        type: 'TRADE_TRIBE',
        tribeId: tribe.id,
        give: offer.give,
        giveAmount: offer.giveAmount,
        get: offer.get,
        getAmount: offer.getAmount,
      }),
    );
    offerBtns.append(btn);
  }
  tradeBox.append(tInfo, offerBtns);
  nodes.push(tradeBox);

  host.replaceChildren(...nodes);
}

