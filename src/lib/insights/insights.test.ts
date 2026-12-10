import { describe, expect, it } from 'vitest';
import type { Asset, FailurePrediction, Incident, MaintenanceRecord, RiskAssessment } from '@/lib/types';
import {
  buildAssetInsights,
  categoryBreakdown,
  classifyPredictionTiming,
  departmentForAssetType,
  draftWorkOrder,
  recommendAction,
  riskDistribution,
  weeklyIncidentTrend,
} from './insights';

const NOW = new Date('2026-12-09T12:00:00.000Z');
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(NOW.getTime() - d * DAY).toISOString();
const daysAhead = (d: number) => new Date(NOW.getTime() + d * DAY).toISOString();

function makeAsset(overrides: Partial<Asset> = {}): Asset {
  return {
    id: 'a1',
    asset_code: 'WC-B2',
    name: '[DEMO] Water Cooler B2',
    asset_type: 'water_cooler',
    building: 'Block B',
    floor: 'Floor 2',
    location_detail: 'East corridor',
    installed_at: daysAgo(500),
    maintenance_interval_days: 30,
    criticality: 'high',
    is_demo: true,
    created_at: daysAgo(500),
    ...overrides,
  };
}

function makeIncident(id: string, ago: number, overrides: Partial<Incident> = {}): Incident {
  return {
    id,
    asset_id: 'a1',
    reported_at: daysAgo(ago),
    reporter_name: 'Test',
    raw_description: 'Water cooler not cooling',
    summary: null,
    extracted_building: 'Block B',
    extracted_floor: 'Floor 2',
    extracted_asset_type: 'water_cooler',
    issue_category: 'cooling',
    severity: 'high',
    analysis_status: 'analysed',
    match_status: 'matched',
    match_reason: null,
    is_demo: true,
    created_at: daysAgo(ago),
    ...overrides,
  };
}

function makeRisk(overrides: Partial<RiskAssessment> = {}): RiskAssessment {
  return {
    score: 40,
    level: 'medium',
    isHighRisk: false,
    factors: [],
    recurringCategories: [],
    incidents30d: 0,
    incidents90d: 0,
    daysSinceLastMaintenance: 5,
    ...overrides,
  };
}

const insufficient: FailurePrediction = {
  status: 'insufficient_history',
  label: 'Insufficient history',
  incidentCount: 1,
  mtbfDays: null,
  stdDevDays: null,
  lastFailureAt: null,
  predictedWindow: null,
  disclaimer: '',
};

function windowPrediction(earliestInDays: number, latestInDays: number): FailurePrediction {
  return {
    ...insufficient,
    status: 'estimated',
    label: 'estimated',
    incidentCount: 4,
    mtbfDays: 20,
    stdDevDays: 3,
    predictedWindow: {
      earliestAt: daysAhead(earliestInDays),
      expectedAt: daysAhead((earliestInDays + latestInDays) / 2),
      latestAt: daysAhead(latestInDays),
      earliestInDaysFromLast: 17,
      expectedInDaysFromLast: 20,
      latestInDaysFromLast: 23,
    },
  };
}

describe('classifyPredictionTiming', () => {
  it('returns insufficient_history without a window', () => {
    expect(classifyPredictionTiming(insufficient, NOW)).toBe('insufficient_history');
  });
  it('detects overdue, due now, due soon and later windows', () => {
    expect(classifyPredictionTiming(windowPrediction(-10, -2), NOW)).toBe('overdue');
    expect(classifyPredictionTiming(windowPrediction(-2, 4), NOW)).toBe('due_now');
    expect(classifyPredictionTiming(windowPrediction(5, 12), NOW)).toBe('due_soon');
    expect(classifyPredictionTiming(windowPrediction(30, 40), NOW)).toBe('later');
  });
});

describe('recommendAction', () => {
  it('gives P1 and root-cause advice for critical, recurring assets', () => {
    const rec = recommendAction(
      makeAsset(),
      makeRisk({ score: 82, level: 'critical', recurringCategories: [{ category: 'cooling', count: 4 }] }),
      windowPrediction(-2, 4),
      NOW
    );
    expect(rec.priority).toBe('P1');
    expect(rec.headline).toMatch(/root cause/i);
    expect(rec.action).toMatch(/4 times/);
    expect(rec.department).toBe('Plumbing & Water Systems');
    expect(rec.reasons).toContain('4 cooling failures in the last 90 days');
    expect(new Date(rec.dueBy).getTime() - NOW.getTime()).toBe(2 * DAY);
  });

  it('gives P4 routine advice for a low-risk asset', () => {
    const rec = recommendAction(makeAsset(), makeRisk({ score: 10, level: 'low' }), insufficient, NOW);
    expect(rec.priority).toBe('P4');
    expect(rec.headline).toMatch(/routine/i);
  });

  it('flags overdue maintenance as a reason', () => {
    const rec = recommendAction(
      makeAsset({ maintenance_interval_days: 30 }),
      makeRisk({ daysSinceLastMaintenance: 61 }),
      insufficient,
      NOW
    );
    expect(rec.reasons.some((r) => r.startsWith('Maintenance overdue'))).toBe(true);
  });

  it('raises a medium asset to P2 when its failure window opens soon', () => {
    const rec = recommendAction(makeAsset(), makeRisk(), windowPrediction(5, 12), NOW);
    expect(rec.priority).toBe('P2');
  });
});

describe('departmentForAssetType', () => {
  it('maps known and unknown asset types', () => {
    expect(departmentForAssetType('hvac')).toBe('HVAC & Cooling');
    expect(departmentForAssetType('projector')).toBe('General Facilities');
  });
});

describe('buildAssetInsights', () => {
  it('ranks assets by risk and attaches only their own incidents', () => {
    const assets = [makeAsset(), makeAsset({ id: 'a2', asset_code: 'UPS-1', asset_type: 'ups', criticality: 'low' })];
    const incidents = [makeIncident('i1', 70), makeIncident('i2', 50), makeIncident('i3', 30), makeIncident('i4', 9)];
    const maintenance: MaintenanceRecord[] = [];
    const insights = buildAssetInsights(assets, incidents, maintenance, NOW);
    expect(insights[0].asset.id).toBe('a1');
    expect(insights[0].incidents).toHaveLength(4);
    expect(insights[0].prediction.status).toBe('estimated');
    expect(insights[1].incidents).toHaveLength(0);
    expect(insights[0].risk.score).toBeGreaterThan(insights[1].risk.score);
  });
});

describe('weeklyIncidentTrend', () => {
  it('buckets incidents into weeks and ignores out-of-range dates', () => {
    const incidents = [
      makeIncident('i1', 1),
      makeIncident('i2', 2, { severity: 'low' }),
      makeIncident('i3', 85),
      makeIncident('i4', 200),
      makeIncident('i5', -3),
    ];
    const trend = weeklyIncidentTrend(incidents, NOW, 13);
    expect(trend).toHaveLength(13);
    expect(trend.reduce((s, b) => s + b.total, 0)).toBe(3);
    expect(trend[12].total).toBe(2);
    expect(trend[12].bySeverity.low).toBe(1);
  });
});

describe('riskDistribution and categoryBreakdown', () => {
  it('counts risk levels and categories', () => {
    const insights = buildAssetInsights([makeAsset()], [makeIncident('i1', 5)], [], NOW);
    const dist = riskDistribution(insights);
    expect(Object.values(dist).reduce((a, b) => a + b, 0)).toBe(1);

    const cats = categoryBreakdown(
      [
        makeIncident('i1', 5),
        makeIncident('i2', 6),
        makeIncident('i3', 7, { issue_category: 'electrical' }),
        makeIncident('i4', 120, { issue_category: 'plumbing' }),
      ],
      NOW
    );
    expect(cats).toEqual([
      { category: 'cooling', count: 2 },
      { category: 'electrical', count: 1 },
    ]);
  });
});

describe('draftWorkOrder', () => {
  it('creates a pending-approval draft with evidence and a stable id', () => {
    const [insight] = buildAssetInsights(
      [makeAsset()],
      [makeIncident('i1', 70), makeIncident('i2', 50), makeIncident('i3', 30), makeIncident('i4', 9)],
      [],
      NOW
    );
    const wo = draftWorkOrder(insight, NOW);
    expect(wo.id).toBe('WO-WC-B2-20261209');
    expect(wo.status).toBe('draft_pending_approval');
    expect(wo.location).toBe('Block B, Floor 2, East corridor');
    expect(wo.relatedIncidentIds).toEqual(['i4', 'i3', 'i2', 'i1']);
    expect(wo.evidence.some((e) => e.startsWith('Mean time between failures'))).toBe(true);
    expect(wo.title).not.toContain('[DEMO]');
  });
});

describe('buildAssetInsights reliability signals', () => {
  it('adds a "repair did not hold" reason when an asset failed again soon after a fix', () => {
    const repairs: MaintenanceRecord[] = [
      {
        id: 'm1',
        asset_id: 'a1',
        performed_at: daysAgo(46),
        maintenance_type: 'corrective',
        notes: 'Reset relay',
        performed_by: 'Tech',
        is_demo: true,
        created_at: daysAgo(46),
      },
    ];
    const [insight] = buildAssetInsights([makeAsset()], [makeIncident('i1', 70), makeIncident('i2', 31)], repairs, NOW);
    expect(insight.repairs[0].outcome).toBe('failed_again');
    expect(insight.recommendation.reasons[1]).toBe('Repair did not hold: failed again 15 days after the fix');
    expect(insight.backtest.status).toBe('insufficient_history');
  });
});
