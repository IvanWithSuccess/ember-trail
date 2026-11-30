import { GameAlert, RunState } from '../types.ts';

export function pushAlert(
  state: RunState,
  kind: GameAlert['kind'],
  severity: GameAlert['severity'],
  message: string,
  x: number,
  y: number,
): void {
  const duplicate = state.alerts.find(
    (a) =>
      a.kind === kind &&
      Math.hypot(a.x - x, a.y - y) <= 5.5 &&
      state.elapsedSec - a.createdAtSec < 9,
  );
  if (duplicate) return;

  const alert: GameAlert = {
    id: `al_${Math.round(state.elapsedSec * 100)}_${state.alerts.length}`,
    kind,
    severity,
    message,
    x,
    y,
    createdAtSec: state.elapsedSec,
  };
  state.alerts.push(alert);
  if (state.alerts.length > 4) {
    state.alerts.splice(0, state.alerts.length - 4);
  }
  state.pendingEvents.push({
    type: 'alert',
    message,
    x,
    y,
  });
}

export function dismissAlert(state: RunState, alertId: string): void {
  state.alerts = state.alerts.filter((a) => a.id !== alertId);
}

export function tickAlerts(state: RunState): void {
  state.alerts = state.alerts.filter((a) => state.elapsedSec - a.createdAtSec <= 18);
}
