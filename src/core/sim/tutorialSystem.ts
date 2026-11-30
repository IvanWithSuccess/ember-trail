import { RunState, TutorialStep } from '../types.ts';

export interface TutorialPrompt {
  stepNumber: number;
  totalSteps: number;
  title: string;
  hint: string;
  highlightButton?: 'fire' | 'base';
}

export function getTutorialPrompt(step: TutorialStep): TutorialPrompt | null {
  switch (step) {
    case 'gather_twigs':
      return {
        stepNumber: 1,
        totalSteps: 5,
        title: 'Соберите ветки',
        hint: 'Тапните по сухим веткам рядом, чтобы положить дрова в рюкзак.',
      };
    case 'light_fire':
      return {
        stepNumber: 2,
        totalSteps: 5,
        title: 'Разожгите очаг',
        hint: 'Подойдите к кострищу или нажмите +1 внизу, чтобы зажечь огонь.',
        highlightButton: 'fire',
      };
    case 'rescue_scientist':
      return {
        stepNumber: 3,
        totalSteps: 5,
        title: 'Найдите учёного',
        hint: 'Ведите Героя по стрелке в лес, найдите потерянного коллегу и приведите на базу.',
      };
    case 'create_order':
      return {
        stepNumber: 4,
        totalSteps: 5,
        title: 'Выдайте заказ базе',
        hint: 'Откройте «База» внизу и добавьте заказ (Дерево, Ягоды или Охота) — учёный пойдёт работать сам.',
        highlightButton: 'base',
      };
    case 'repair_bridge':
      return {
        stepNumber: 5,
        totalSteps: 5,
        title: 'Путь в Болота',
        hint: 'Соберите ресурсы, захватите Дом лесника / Самолёт и почините Разрушенный мост на юге.',
      };
    case 'done':
      return null;
  }
}

export function tickTutorial(state: RunState): void {
  if (state.tutorialStep === 'done') return;

  const starterCamp = state.bases[0];
  if (state.tutorialStep === 'gather_twigs') {
    if (starterCamp?.hearthLit) {
      state.tutorialStep = 'rescue_scientist';
    } else if (state.hero.backpack.wood >= 1) {
      state.tutorialStep = 'light_fire';
    }
    return;
  }

  if (state.tutorialStep === 'light_fire') {
    if (starterCamp?.hearthLit) {
      state.tutorialStep = state.workers.length > 0 ? 'create_order' : 'rescue_scientist';
    }
    return;
  }

  if (state.tutorialStep === 'rescue_scientist') {
    if (state.workers.length > 0) {
      state.tutorialStep = 'create_order';
    }
    return;
  }

  if (state.tutorialStep === 'create_order') {
    const hasOrder = state.bases.some((b) => b.orders.length > 0) || state.stats.ordersCompleted > 0;
    if (hasOrder) {
      state.tutorialStep = 'repair_bridge';
      state.peaceTimerSec = Math.max(state.peaceTimerSec, 35);
    }
    return;
  }

  if (state.tutorialStep === 'repair_bridge') {
    if (state.crossings.some((c) => c.repaired)) {
      state.tutorialStep = 'done';
      state.pendingEvents.push({
        type: 'toast',
        message: 'Мост восстановлен! Дорога в Туманные болота открыта.',
      });
    }
  }
}
