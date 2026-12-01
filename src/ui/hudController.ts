import { PlayerCommand, RunState } from '../core/types.ts';
import { soundEngine } from '../platform/audio.ts';
import { GameDialog } from './gameDialog.ts';
import { ThumbDeck } from './thumbDeck.ts';
import { TopBar } from './topBar.ts';

export interface HudCallbacks {
  onCommand: (cmd: PlayerCommand) => void;
  onCenterHero: () => void;
  onPanToWorld: (wx: number, wy: number) => void;
  onRestartRun: () => void;
  onWorldPopup?: (wx: number, wy: number, text: string) => void;
}

export class HudController {
  private readonly topBar: TopBar;
  private readonly thumbDeck: ThumbDeck;
  private readonly dialog: GameDialog;
  private readonly toastEl: HTMLElement;
  private readonly cb: HudCallbacks;
  private toastTimeout: number | null = null;
  private endDialogShownForPhase: RunState['phase'] = 'PLAYING';

  constructor(cb: HudCallbacks) {
    this.cb = cb;

    this.toastEl = document.getElementById('banner-toast')!;
    this.topBar = new TopBar(
      document.getElementById('resource-bar')!,
      document.getElementById('objective-bar')!,
      {
        onToggleMute: () => soundEngine.toggleMute(),
        onRequestReset: () => this.dialog.showResetConfirm(cb.onRestartRun),
        onCenterHero: cb.onCenterHero,
      },
    );

    this.thumbDeck = new ThumbDeck(
      document.getElementById('drawer-panel')!,
      document.getElementById('action-bar')!,
      {
        onCommand: cb.onCommand,
        onPanToWorld: cb.onPanToWorld,
      },
    );

    this.dialog = new GameDialog(
      document.getElementById('game-dialog') as HTMLDialogElement,
      document.getElementById('dialog-title')!,
      document.getElementById('dialog-body')!,
      document.getElementById('dialog-actions') as HTMLFormElement,
    );
  }

  public openCampSheet(): void {
    this.thumbDeck.openCampTab();
  }

  public openTribeSheet(): void {
    this.thumbDeck.openTribeTab();
  }

  public openFarmSheet(): void {
    this.thumbDeck.openFarmTab();
  }

  public showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = window.setTimeout(() => {
      this.toastEl.hidden = true;
      this.toastTimeout = null;
    }, 3200);
  }

  public resetDialogs(): void {
    this.endDialogShownForPhase = 'PLAYING';
    this.thumbDeck.closeDrawer();
  }

  public update(state: RunState): void {
    while (state.pendingEvents.length > 0) {
      const ev = state.pendingEvents.shift()!;
      if (ev.type === 'chop' || ev.type === 'mine' || ev.type === 'combat') {
        soundEngine.playChop();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.cb.onWorldPopup?.(ev.x, ev.y, ev.message);
        }
        continue;
      }
      this.showToast(ev.message);
      if (ev.type === 'sleep') soundEngine.playFire();
      else if (ev.type === 'upgrade' || ev.type === 'bridge' || ev.type === 'trade' || ev.type === 'farm') {
        soundEngine.playBuild();
      } else if (ev.type === 'kill') soundEngine.playRescue();
      else if (ev.type === 'hurt') soundEngine.playAlert();
    }

    this.topBar.update(state);
    this.thumbDeck.update(state);

    if (state.phase === 'PLAYING') {
      this.endDialogShownForPhase = 'PLAYING';
    } else if (state.phase !== this.endDialogShownForPhase) {
      this.endDialogShownForPhase = state.phase;
      if (state.phase === 'GAME_OVER') {
        this.dialog.showGameOver(state, this.cb.onRestartRun);
      } else if (state.phase === 'VICTORY') {
        this.dialog.showVictory(
          state,
          this.cb.onRestartRun,
          () => this.cb.onCommand({ type: 'CONTINUE_ENDLESS' }),
        );
      }
    }
  }
}
