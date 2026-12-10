import { predictNextFailure } from '@/lib/prediction/predictNextFailure';
import { daysBetween } from '@/lib/time';
import type { Incident, MaintenanceRecord } from '@/lib/types';

/** Minimum earlier failures needed before the predictor will make a forecast. */
const MIN_HISTORY = 3;

export interface BacktestCheck {
  /** How many earlier failures the forecast was allowed to see. */
  historySize: number;
  predictedAt: string;
  actualAt: string;
  errorDays: number;
  insideWindow: boolean;
}

export interface BacktestResult {
  status: 'insufficient_history' | 'evaluated';
  checks: BacktestCheck[];
  hits: number;
  hitRate: number | null;
  meanAbsErrorDays: number | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Honest accuracy check for the next-failure predictor ("walk-forward backtest").
 * For every failure after the third, the predictor only sees the failures before it,
 * makes its forecast, and we measure how far off it was. No future data leaks in.
 */
export function backtestPrediction(incidentDates: string[]): BacktestResult {
  const sorted = incidentDates
    .filter((d) => Number.isFinite(new Date(d).getTime()))
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

  const checks: BacktestCheck[] = [];
  for (let k = MIN_HISTORY; k < sorted.length; k += 1) {
    const forecast = predictNextFailure(sorted.slice(0, k));
    const window = forecast.predictedWindow;
    if (!window) continue;
    const actual = new Date(sorted[k]).getTime();
    checks.push({
      historySize: k,
      predictedAt: window.expectedAt,
      actualAt: sorted[k],
      errorDays: round1(Math.abs(daysBetween(window.expectedAt, sorted[k]))),
      insideWindow: actual >= new Date(window.earliestAt).getTime() && actual <= new Date(window.latestAt).getTime(),
    });
  }

  if (checks.length === 0) {
    return { status: 'insufficient_history', checks, hits: 0, hitRate: null, meanAbsErrorDays: null };
  }
  const hits = checks.filter((c) => c.insideWindow).length;
  return {
    status: 'evaluated',
    checks,
    hits,
    hitRate: round1((hits / checks.length) * 100),
    meanAbsErrorDays: round1(checks.reduce((s, c) => s + c.errorDays, 0) / checks.length),
  };
}

/** Pools many assets' backtests into one fleet-wide accuracy figure. */
export function summarizeBacktests(results: BacktestResult[]): BacktestResult {
  const checks = results.flatMap((r) => r.checks);
  if (checks.length === 0) {
    return { status: 'insufficient_history', checks, hits: 0, hitRate: null, meanAbsErrorDays: null };
  }
  const hits = checks.filter((c) => c.insideWindow).length;
  return {
    status: 'evaluated',
    checks,
    hits,
    hitRate: round1((hits / checks.length) * 100),
    meanAbsErrorDays: round1(checks.reduce((s, c) => s + c.errorDays, 0) / checks.length),
  };
}

export type RepairOutcome = 'failed_again' | 'held' | 'too_recent';

export interface RepairCheck {
  maintenanceId: string;
  performedAt: string;
  maintenanceType: MaintenanceRecord['maintenance_type'];
  notes: string;
  outcome: RepairOutcome;
  /** Days until the next failure, when it failed again inside the watch window. */
  failedAgainAfterDays: number | null;
}

/**
 * Did each repair actually hold? A repair "failed again" if the same asset was
 * reported broken within `watchDays` of the work. Too-recent repairs are not judged.
 */
export function checkRepairEffectiveness(
  maintenanceRecords: MaintenanceRecord[],
  incidents: Incident[],
  now: Date = new Date(),
  watchDays = 30
): RepairCheck[] {
  const incidentTimes = incidents
    .map((i) => new Date(i.reported_at).getTime())
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  return maintenanceRecords
    .filter((m) => m.maintenance_type !== 'inspection')
    .sort((a, b) => new Date(b.performed_at).getTime() - new Date(a.performed_at).getTime())
    .map((m) => {
      const done = new Date(m.performed_at).getTime();
      const next = incidentTimes.find((t) => t > done);
      const gapDays = next === undefined ? null : daysBetween(new Date(done), new Date(next));
      let outcome: RepairOutcome;
      if (gapDays !== null && gapDays <= watchDays) outcome = 'failed_again';
      else if (daysBetween(m.performed_at, now) < watchDays) outcome = 'too_recent';
      else outcome = 'held';
      return {
        maintenanceId: m.id,
        performedAt: m.performed_at,
        maintenanceType: m.maintenance_type,
        notes: m.notes,
        outcome,
        failedAgainAfterDays: outcome === 'failed_again' && gapDays !== null ? Math.round(gapDays) : null,
      };
    });
}
