import { RunState } from '../types.ts';

export interface CurrentObjective {
  title: string;
  hint: string;
}

export function getCurrentObjective(state: RunState): CurrentObjective {
  if (state.hero.hearts <= 0) {
    return {
      title: 'Восстановитесь в палатке!',
      hint: 'Сердечки на 0 — нажмите «Сон» внизу, чтобы выспаться и восстановить силы.',
    };
  }

  if (state.stats.obstaclesCleared < 2) {
    return {
      title: 'Расчистите поляну',
      hint: 'Тапните по малому дереву или камню (1❤), чтобы добыть первые ресурсы.',
    };
  }

  if (!state.tribe.discovered) {
    return {
      title: 'Найдите Племя в джунглях',
      hint: 'Прорубите тропу на северо-восток от лагеря сквозь лес, чтобы открыть торговлю.',
    };
  }

  if (state.hero.axeTier < 2 || state.hero.shovelTier < 2) {
    return {
      title: 'Купите Топор и Лопату Ур.2',
      hint: 'Откройте «Племя» и обменяйте ресурсы на инструменты для средних деревьев и камней (2❤).',
    };
  }

  if (!state.bridge.repaired) {
    return {
      title: 'Почините Разрушенный мост',
      hint: 'Прорубитесь к востоку (нужен Топор Ур.3 для больших деревьев) и соберите 20 др., 16 кам., 4 шк.',
    };
  }

  if (state.stats.harvests < 1) {
    return {
      title: 'Запустите Заброшенную ферму',
      hint: 'Перейдите мост на восток, посадите и полейте урожай во вкладке «Ферма».',
    };
  }

  const builtAllFarm = state.farmBuildings.every((b) => b.level >= 1);
  if (!builtAllFarm || state.camp.campLevel < 3 || state.tribe.level < 3) {
    return {
      title: 'Развивайте Ферму и Поселение',
      hint: 'Постройте Амбар, Пекарню, Мясодельную, улучшите Лагерь до Ур.3 и Племя до Ур.3.',
    };
  }

  return {
    title: 'Остров процветает!',
    hint: 'Все постройки возведены — расширяйте хозяйство и торговлю.',
  };
}

