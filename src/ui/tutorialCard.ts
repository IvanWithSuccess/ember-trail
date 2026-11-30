import { getTutorialPrompt } from '../core/sim/tutorialSystem.ts';
import { RunState, TutorialStep } from '../core/types.ts';

export class TutorialCard {
  private readonly host: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private lastStep: TutorialStep | null = null;

  constructor(host: HTMLElement, onSkip: () => void) {
    this.host = host;

    const copy = document.createElement('div');
    copy.className = 'tutorial-copy';
    this.titleEl = document.createElement('div');
    this.titleEl.className = 'tutorial-title';
    this.hintEl = document.createElement('div');
    this.hintEl.className = 'tutorial-hint';
    copy.append(this.titleEl, this.hintEl);

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'px-btn';
    skipBtn.textContent = 'Пропустить';
    skipBtn.setAttribute('aria-label', 'Пропустить обучение');
    skipBtn.addEventListener('click', onSkip);

    this.host.replaceChildren(copy, skipBtn);
  }

  public update(state: RunState): void {
    if (state.phase !== 'PLAYING' || state.tutorialStep === 'done') {
      if (!this.host.hidden) this.host.hidden = true;
      this.lastStep = state.tutorialStep;
      return;
    }

    if (this.lastStep === state.tutorialStep && !this.host.hidden) return;
    this.lastStep = state.tutorialStep;

    const prompt = getTutorialPrompt(state.tutorialStep);
    if (!prompt) {
      this.host.hidden = true;
      return;
    }

    this.titleEl.textContent = `Обучение ${prompt.stepNumber}/${prompt.totalSteps}: ${prompt.title}`;
    this.hintEl.textContent = prompt.hint;
    this.host.hidden = false;
  }
}

