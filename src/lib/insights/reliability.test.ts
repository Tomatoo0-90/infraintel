import { describe, expect, it } from 'vitest';
import type { Incident, MaintenanceRecord } from '@/lib/types';
import { backtestPrediction, checkRepairEffectiveness, summarizeBacktests } from './reliability';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(NOW.getTime() - d * DAY).toISOString();

function incident(id: string, ago: number): Incident {
  return {
    id,
    asset_id: 'a1',
    reported_at: daysAgo(ago),
    reporter_name: null,
    raw_description: 'x',
    summary: null,
    extracted_building: null,
    extracted_floor: null,
    extracted_asset_type: null,
    issue_category: 'cooling',
    severity: 'medium',
    analysis_status: 'analysed',
    match_status: 'matched',
    match_reason: null,
    is_demo: true,
    created_at: daysAgo(ago),
  };
}

function repair(
  id: string,
  ago: number,
  type: MaintenanceRecord['maintenance_type'] = 'corrective'
): MaintenanceRecord {
  return {
    id,
    asset_id: 'a1',
    performed_at: daysAgo(ago),
    maintenance_type: type,
    notes: 'fixed',
    performed_by: 'Tech',
    is_demo: true,
    created_at: daysAgo(ago),
  };
}

describe('backtestPrediction', () => {
  it('needs at least four failures to test one forecast', () => {
    const r = backtestPrediction([daysAgo(60), daysAgo(40), daysAgo(20)]);
    expect(r.status).toBe('insufficient_history');
    expect(r.hitRate).toBeNull();
  });

  it('only uses earlier failures for each forecast (walk-forward)', () => {
    // Regular 20-day cycle: every forecast should land exactly on the next failure.
    const dates = [100, 80, 60, 40, 20].map(daysAgo);
    const r = backtestPrediction(dates);
    expect(r.status).toBe('evaluated');
    expect(r.checks.map((c) => c.historySize)).toEqual([3, 4]);
    expect(r.meanAbsErrorDays).toBe(0);
    expect(r.hits).toBe(2);
    expect(r.hitRate).toBe(100);
  });

  it('reports the error when the real failure comes earlier than forecast', () => {
    // Gaps 20, 22 -> expected next gap 21 days; real gap was 11 days.
    const r = backtestPrediction([daysAgo(53), daysAgo(33), daysAgo(11), daysAgo(0)]);
    expect(r.checks).toHaveLength(1);
    expect(r.checks[0].errorDays).toBe(10);
    expect(r.checks[0].insideWindow).toBe(false);
    expect(r.hitRate).toBe(0);
  });

  it('pools several assets into one fleet figure', () => {
    const good = backtestPrediction([100, 80, 60, 40].map(daysAgo));
    const bad = backtestPrediction([daysAgo(53), daysAgo(33), daysAgo(11), daysAgo(0)]);
    const fleet = summarizeBacktests([good, bad, backtestPrediction([])]);
    expect(fleet.checks).toHaveLength(2);
    expect(fleet.hits).toBe(1);
    expect(fleet.hitRate).toBe(50);
    expect(fleet.meanAbsErrorDays).toBe(5);
    expect(summarizeBacktests([]).status).toBe('insufficient_history');
  });
});

describe('checkRepairEffectiveness', () => {
  it('flags a repair followed by a failure inside the watch window', () => {
    const [r] = checkRepairEffectiveness([repair('m1', 46)], [incident('i1', 31)], NOW);
    expect(r.outcome).toBe('failed_again');
    expect(r.failedAgainAfterDays).toBe(15);
  });

  it('marks old repairs with no quick repeat as held, and new ones as too recent', () => {
    const results = checkRepairEffectiveness([repair('old', 90), repair('new', 5)], [incident('i1', 40)], NOW);
    expect(results.map((r) => [r.maintenanceId, r.outcome])).toEqual([
      ['new', 'too_recent'],
      ['old', 'held'],
    ]);
  });

  it('ignores inspections, which are not repairs', () => {
    expect(checkRepairEffectiveness([repair('m1', 40, 'inspection')], [incident('i1', 35)], NOW)).toEqual([]);
  });
});
