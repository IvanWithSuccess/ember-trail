import Phaser from 'phaser';
import { getTutorialPrompt } from '../core/sim/tutorialSystem.ts';
import { PlayerCommand, RunState } from '../core/types.ts';
import { soundEngine } from '../platform/audio.ts';
import { AlertBanner } from './alertBanner.ts';
import { EdgeAlerts } from './edgeAlerts.ts';
import { GameDialog } from './gameDialog.ts';
import { ThumbDeck } from './thumbDeck.ts';
import { TopBar } from './topBar.ts';
import { TutorialCard } from './tutorialCard.ts';

export interface HudCallbacks {
  onCommand: (cmd: PlayerCommand) => void;
  onCenterHero: () => void;
  onCenterBase: (baseId?: string) => void;
  onPanToWorld: (wx: number, wy: number) => void;
  onRestartRun: () => void;
  onWorldPopup?: (wx: number, wy: number, text: string) => void;
}

export class HudController {
  private readonly topBar: TopBar;
  private readonly thumbDeck: ThumbDeck;
  private readonly edgeAlerts: EdgeAlerts;
  private readonly alertBanner: AlertBanner;
  private readonly tutorialCard: TutorialCard;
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
        onCenterBase: () => cb.onCenterBase(),
      },
    );

    this.thumbDeck = new ThumbDeck(
      document.getElementById('hero-status-strip')!,
      document.getElementById('drawer-panel')!,
      document.getElementById('action-bar')!,
      {
        onCommand: cb.onCommand,
        onCenterHero: cb.onCenterHero,
        onPanToBase: (baseId) => cb.onCenterBase(baseId),
        onPanToWorld: (x, y) => cb.onPanToWorld(x, y),
      },
    );

    this.edgeAlerts = new EdgeAlerts(document.getElementById('edge-alerts')!);
    this.alertBanner = new AlertBanner(document.getElementById('alert-banner')!);
    this.tutorialCard = new TutorialCard(document.getElementById('tutorial-card')!, () =>
      cb.onCommand({ type: 'SKIP_TUTORIAL' }),
    );
    this.dialog = new GameDialog(
      document.getElementById('game-dialog') as HTMLDialogElement,
      document.getElementById('dialog-title')!,
      document.getElementById('dialog-body')!,
      document.getElementById('dialog-actions') as HTMLFormElement,
    );
  }

  public openBaseSheet(): void {
    this.thumbDeck.openBaseTab();
  }

  public openTribeSheet(): void {
    this.thumbDeck.openTribeTab();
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
    }, 3400);
  }

  public resetDialogs(): void {
    this.endDialogShownForPhase = 'PLAYING';
    this.thumbDeck.closeDrawer();
  }

  public update(state: RunState, camera: Phaser.Cameras.Scene2D.Camera | undefined): void {
    while (state.pendingEvents.length > 0) {
      const ev = state.pendingEvents.shift()!;
      if (ev.type === 'resource_gained') {
        soundEngine.playChop();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.cb.onWorldPopup?.(ev.x, ev.y, ev.message);
        }
        continue;
      }
      if (ev.type === 'alert') {
        soundEngine.playAlert();
        continue;
      }
      this.showToast(ev.message);
      if (ev.type === 'fire_lit') soundEngine.playFire();
      else if (
        ev.type === 'base_captured' ||
        ev.type === 'base_upgraded' ||
        ev.type === 'crossing_repaired' ||
        ev.type === 'gear_crafted' ||
        ev.type === 'tribe_trade'
      ) {
        soundEngine.playBuild();
      } else if (ev.type === 'scientist_rescued' || ev.type === 'loot_picked' || ev.type === 'order_complete') {
        soundEngine.playRescue();
      } else if (ev.type === 'weather_cue' || ev.type === 'weather_start') soundEngine.playThunder();
      else if (ev.type === 'hero_hurt' || ev.type === 'fire_out' || ev.type === 'hero_respawn') {
        soundEngine.playAlert();
      }
    }

    this.topBar.update(state);
    this.thumbDeck.update(state);
    this.tutorialCard.update(state);
    this.alertBanner.update(
      state,
      this.dialog.isOpen(),
      (x, y) => this.cb.onPanToWorld(x, y),
      this.cb.onCommand,
    );
    this.thumbDeck.setTutorialHighlight(
      state.phase === 'PLAYING' ? getTutorialPrompt(state.tutorialStep)?.highlightButton : undefined,
    );
    this.edgeAlerts.update(state, camera);

    if (state.phase === 'PLAYING') {
      this.endDialogShownForPhase = 'PLAYING';
    } else if (state.phase !== this.endDialogShownForPhase) {
      this.endDialogShownForPhase = state.phase;
      if (state.phase === 'SCORCHED_EARTH') {
        this.dialog.showScorchedEarth(state, this.cb.onRestartRun);
      } else if (state.phase === 'GAME_OVER') {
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
