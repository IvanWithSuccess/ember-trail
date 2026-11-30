import { SeededRng } from '../rng.ts';
import { RunState, WeatherKind } from '../types.ts';
import { getBiomeAt } from './pathfinding.ts';

function pickWeatherForWorld(state: RunState, rng: SeededRng): WeatherKind {
  const heroBiome = getBiomeAt(state, state.hero.x, state.hero.y);
  if (heroBiome === 'mountains' && rng.next() < 0.65) return 'blizzard';
  if (heroBiome === 'desert' && rng.next() < 0.65) return 'sandstorm';

  const pool: WeatherKind[] = ['rain', 'fog'];
  if (state.crossings.some((c) => c.kind === 'pass' && c.repaired)) pool.push('blizzard');
  if (state.crossings.some((c) => c.kind === 'tunnel' && c.repaired)) pool.push('sandstorm');
  return pool[rng.int(0, pool.length - 1)];
}

export function tickWeather(state: RunState, rng: SeededRng, dt: number): void {
  const w = state.weather;

  if (w.current !== 'clear') {
    w.activeTimerSec -= dt;
    if (w.activeTimerSec <= 0) {
      const ended = w.current;
      w.current = 'clear';
      w.cooldownSec = rng.int(48, 78);
      const clearMsg =
        ended === 'rain'
          ? 'Ливень стих. Небо проясняется.'
          : ended === 'blizzard'
            ? 'Горная метель улеглась.'
            : ended === 'sandstorm'
              ? 'Пыльная буря осела.'
              : 'Густой туман рассеялся.';
      state.pendingEvents.push({ type: 'toast', message: clearMsg });
    }
    return;
  }

  if (w.cuePending) {
    w.cueTimerSec -= dt;
    if (w.cueTimerSec <= 0) {
      w.current = w.cuePending;
      w.cuePending = null;
      w.activeTimerSec = rng.int(26, 40);
      const startMsg =
        w.current === 'rain'
          ? 'Хлынул проливной дождь! Укройте очаги навесами.'
          : w.current === 'blizzard'
            ? 'Ударила горная метель! Держитесь ближе к печам и накидкам.'
            : w.current === 'sandstorm'
              ? 'Налетела песчаная буря — видимость упала, еда тратится быстрее!'
              : 'Болотный туман накрыл округу — видимость упала!';
      state.pendingEvents.push({ type: 'weather_start', message: startMsg });
    }
    return;
  }

  if (state.tutorialStep !== 'done' || state.peaceTimerSec > 0) {
    return;
  }

  w.cooldownSec -= dt;
  if (w.cooldownSec <= 0) {
    const nextKind = pickWeatherForWorld(state, rng);
    w.cuePending = nextKind;
    w.cueTimerSec = 12;
    const cueMsg =
      nextKind === 'rain'
        ? 'Вдали гремит гром и сгущаются тучи...'
        : nextKind === 'blizzard'
          ? 'С вершин потянуло ледяной позёмкой...'
          : nextKind === 'sandstorm'
            ? 'На горизонте поднимается стена красной пыли...'
            : 'От болот тянет плотная белая дымка...';
    state.pendingEvents.push({ type: 'weather_cue', message: cueMsg });
  }
}
