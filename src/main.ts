import '@fontsource/handjet/cyrillic-400.css';
import '@fontsource/handjet/cyrillic-600.css';
import '@fontsource/handjet/cyrillic-700.css';
import '@fontsource/handjet/latin-400.css';
import '@fontsource/handjet/latin-600.css';
import '@fontsource/handjet/latin-700.css';
import './styles/base.css';
import './styles/hud.css';
import './styles/dialog.css';

import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import { createSeamlessWorldRun } from './core/gen/worldGenerator.ts';
import { createRng, SeededRng } from './core/rng.ts';
import { applyCommand, stepSimulation } from './core/sim/engine.ts';
import { PlayerCommand, RunState } from './core/types.ts';
import { soundEngine } from './platform/audio.ts';
import { clearRunState, loadRunState, saveRunState } from './platform/storage.ts';
import { WorldScene } from './render/worldScene.ts';
import { HudController } from './ui/hudController.ts';

async function bootstrap(): Promise<void> {
  registerSW({
    immediate: false,
    onNeedRefresh() {
      // Updated SW waits cleanly for next launch
    },
  });

  const saved = await loadRunState();
  let runState: RunState =
    saved && saved.version === 3 && saved.phase === 'PLAYING'
      ? saved
      : createSeamlessWorldRun();
  let rng: SeededRng = createRng((runState.seed ^ Math.floor(runState.elapsedSec * 100)) >>> 0);

  const worldScene = new WorldScene();

  const hud = new HudController({
    onCommand: (cmd: PlayerCommand) => {
      soundEngine.unlock();
      applyCommand(runState, cmd);
      hud.update(runState, worldScene.cameras?.main);
    },
    onCenterHero: () => worldScene.centerOnHero(),
    onCenterBase: (baseId) => worldScene.centerOnBase(baseId),
    onPanToWorld: (wx, wy) => worldScene.panToWorld(wx, wy),
    onWorldPopup: (wx, wy, text) => worldScene.spawnPopup(wx, wy, text),
    onRestartRun: () => {
      void clearRunState();
      runState = createSeamlessWorldRun();
      rng = createRng(runState.seed);
      hud.resetDialogs();
      worldScene.rebuildWorld(runState);
      hud.update(runState, worldScene.cameras?.main);
    },
  });

  worldScene.bindEngine(
    () => runState,
    (cmd) => {
      soundEngine.unlock();
      applyCommand(runState, cmd);
      if (runState.phase !== 'PLAYING') {
        void clearRunState();
      }
      hud.update(runState, worldScene.cameras?.main);
    },
    () => {
      hud.openBaseSheet();
    },
    () => {
      hud.openTribeSheet();
    },
  );

  const canvasHost = document.getElementById('game-canvas-host')!;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: canvasHost,
    width: canvasHost.clientWidth || 390,
    height: canvasHost.clientHeight || 844,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#2596de',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    scene: [worldScene],
  });

  let lastTs = performance.now();
  let uiTimer = 0;
  let saveTimer = 0;

  const tickLoop = (now: number) => {
    const rawDt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;

    if (!document.hidden && runState.phase === 'PLAYING') {
      stepSimulation(runState, rng, rawDt);
      if (runState.phase !== 'PLAYING') {
        void clearRunState();
      }
    }

    uiTimer += rawDt;
    if (uiTimer >= 0.14) {
      uiTimer = 0;
      hud.update(runState, game.scene.isActive('WorldScene') ? worldScene.cameras.main : undefined);
    }

    saveTimer += rawDt;
    if (saveTimer >= 5.0 && runState.phase === 'PLAYING') {
      saveTimer = 0;
      void saveRunState(runState);
    }

    requestAnimationFrame(tickLoop);
  };

  requestAnimationFrame(tickLoop);

  const persistIfPlaying = () => {
    if (runState.phase === 'PLAYING') {
      void saveRunState(runState);
    }
  };

  document.addEventListener('visibilitychange', () => {
    lastTs = performance.now();
    if (document.hidden) persistIfPlaying();
  });
  window.addEventListener('pagehide', persistIfPlaying);

  hud.update(runState, undefined);
}

void bootstrap();
