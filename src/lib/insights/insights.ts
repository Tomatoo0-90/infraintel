import { predictNextFailure } from '@/lib/prediction/predictNextFailure';
import { calculateAssetRisk } from '@/lib/risk/calculateRisk';
import {
  backtestPrediction,
  checkRepairEffectiveness,
  type BacktestResult,
  type RepairCheck,
} from '@/lib/insights/reliability';
import type {
  Asset,
  FailurePrediction,
  Incident,
  IssueCategory,
  MaintenanceRecord,
  RiskAssessment,
  RiskLevel,
  Severity,
} from '@/lib/types';
import { MS_PER_DAY } from '@/lib/time';

export type Priority = 'P1' | 'P2' | 'P3' | 'P4';

export type PredictionTiming = 'overdue' | 'due_now' | 'due_soon' | 'later' | 'insufficient_history';

export interface Recommendation {
  priority: Priority;
  headline: string;
  action: string;
  department: string;
  dueBy: string;
  reasons: string[];
}

export interface AssetInsight {
  asset: Asset;
  incidents: Incident[];
  maintenanceRecords: MaintenanceRecord[];
  risk: RiskAssessment;
  prediction: FailurePrediction;
  timing: PredictionTiming;
  recommendation: Recommendation;
  /** Walk-forward accuracy of the predictor on this asset's own history. */
  backtest: BacktestResult;
  /** Whether past repairs held or the asset failed again soon after. */
  repairs: RepairCheck[];
}

export interface WorkOrderDraft {
  id: string;
  title: string;
  assetName: string;
  assetCode: string;
  location: string;
  priority: Priority;
  department: string;
  dueBy: string;
  scope: string[];
  evidence: string[];
  relatedIncidentIds: string[];
  status: 'draft_pending_approval';
  createdAt: string;
}

const DEPARTMENT_BY_TYPE: Record<string, string> = {
  water_cooler: 'Plumbing & Water Systems',
  hvac: 'HVAC & Cooling',
  elevator: 'Lift Maintenance Contractor',
  generator: 'Electrical & Power',
  ups: 'Electrical & Power',
};

/** Maps an asset type to the maintenance team that should own the work. */
export function departmentForAssetType(assetType: string): string {
  return DEPARTMENT_BY_TYPE[assetType] ?? 'General Facilities';
}

/**
 * Classifies how close an asset is to its predicted next-failure window.
 * - overdue: the whole window has already passed without a new report
 * - due_now: today falls inside the window
 * - due_soon: the window opens within 14 days
 */
export function classifyPredictionTiming(prediction: FailurePrediction, now: Date = new Date()): PredictionTiming {
  if (prediction.status !== 'estimated' || !prediction.predictedWindow) {
    return 'insufficient_history';
  }
  const nowMs = now.getTime();
  const earliest = new Date(prediction.predictedWindow.earliestAt).getTime();
  const latest = new Date(prediction.predictedWindow.latestAt).getTime();
  if (nowMs > latest) return 'overdue';
  if (nowMs >= earliest) return 'due_now';
  if (earliest - nowMs <= 14 * MS_PER_DAY) return 'due_soon';
  return 'later';
}

function addDaysIso(now: Date, days: number): string {
  return new Date(now.getTime() + days * MS_PER_DAY).toISOString();
}

const CATEGORY_ACTION: Record<IssueCategory, string> = {
  cooling: 'root-cause inspection of the cooling circuit (compressor, condenser, thermostat, refrigerant)',
  electrical: 'electrical diagnostic of supply, breakers, control boards and wiring',
  mechanical: 'mechanical inspection of moving parts, drive, belts and door operators',
  plumbing: 'plumbing inspection for leaks, blockages and supply pressure',
  safety: 'safety inspection with the asset taken out of service until cleared',
  other: 'general condition inspection',
};

/**
 * Deterministic maintenance recommendation. It never invents data: every reason
 * shown to the user comes from the computed risk score, recurrence pattern,
 * prediction window or maintenance history.
 */
export function recommendAction(
  asset: Asset,
  risk: RiskAssessment,
  prediction: FailurePrediction,
  now: Date = new Date()
): Recommendation {
  const timing = classifyPredictionTiming(prediction, now);
  const topRecurring = risk.recurringCategories[0];
  const department = departmentForAssetType(asset.asset_type);
  const reasons: string[] = [`Risk score ${risk.score}/100 (${risk.level})`];

  if (topRecurring) {
    reasons.push(`${topRecurring.count} ${topRecurring.category} failures in the last 90 days`);
  }
  if (timing === 'overdue' || timing === 'due_now') {
    reasons.push('Inside or past its predicted next-failure window');
  } else if (timing === 'due_soon' && prediction.predictedWindow) {
    reasons.push('Predicted failure window opens within 14 days');
  }
  if (risk.daysSinceLastMaintenance !== null && risk.daysSinceLastMaintenance > asset.maintenance_interval_days) {
    reasons.push(
      `Maintenance overdue: ${risk.daysSinceLastMaintenance}d since last service (target ${asset.maintenance_interval_days}d)`
    );
  } else if (risk.daysSinceLastMaintenance === null) {
    reasons.push('No maintenance on record');
  }

  let priority: Priority;
  if (risk.level === 'critical' || (risk.level === 'high' && (timing === 'overdue' || timing === 'due_now'))) {
    priority = 'P1';
  } else if (risk.level === 'high' || timing === 'due_now' || timing === 'due_soon') {
    priority = 'P2';
  } else if (risk.level === 'medium') {
    priority = 'P3';
  } else {
    priority = 'P4';
  }

  const dueDays: Record<Priority, number> = { P1: 2, P2: 7, P3: 21, P4: 45 };
  const focus = topRecurring ? CATEGORY_ACTION[topRecurring.category] : CATEGORY_ACTION.other;

  let headline: string;
  let action: string;
  if (topRecurring && topRecurring.count >= 3) {
    headline = 'Repeated failure - investigate the root cause';
    action = `Schedule a ${focus} instead of another quick fix. The same problem has come back ${topRecurring.count} times.`;
  } else if (priority === 'P1' || priority === 'P2') {
    headline = 'Preventive inspection recommended';
    action = `Schedule a ${focus} before the next expected failure.`;
  } else if (priority === 'P3') {
    headline = 'Keep under watch';
    action = 'Include in the next routine maintenance round and monitor new reports.';
  } else {
    headline = 'Healthy - routine maintenance only';
    action = 'No extra action needed beyond the regular maintenance schedule.';
  }

  return {
    priority,
    headline,
    action,
    department,
    dueBy: addDaysIso(now, dueDays[priority]),
    reasons,
  };
}

/** Joins assets with their incidents, maintenance, risk, prediction and recommendation. */
export function buildAssetInsights(
  assets: Asset[],
  incidents: Incident[],
  maintenanceRecords: MaintenanceRecord[],
  now: Date = new Date()
): AssetInsight[] {
  return assets
    .map((asset) => {
      const assetIncidents = incidents
        .filter((i) => i.asset_id === asset.id)
        .sort((a, b) => new Date(b.reported_at).getTime() - new Date(a.reported_at).getTime());
      const assetMaintenance = maintenanceRecords.filter((m) => m.asset_id === asset.id);
      const risk = calculateAssetRisk(asset, assetIncidents, assetMaintenance, now);
      const prediction = predictNextFailure(assetIncidents.map((i) => i.reported_at));
      const repairs = checkRepairEffectiveness(assetMaintenance, assetIncidents, now);
      const recommendation = recommendAction(asset, risk, prediction, now);
      const failedRepair = repairs.find((r) => r.outcome === 'failed_again');
      if (failedRepair) {
        recommendation.reasons.splice(
          1,
          0,
          `Repair did not hold: failed again ${failedRepair.failedAgainAfterDays} days after the fix`
        );
      }
      return {
        asset,
        incidents: assetIncidents,
        maintenanceRecords: assetMaintenance,
        risk,
        prediction,
        timing: classifyPredictionTiming(prediction, now),
        recommendation,
        backtest: backtestPrediction(assetIncidents.map((i) => i.reported_at)),
        repairs,
      };
    })
    .sort((a, b) => b.risk.score - a.risk.score);
}

export interface WeeklyBucket {
  weekStart: string;
  total: number;
  bySeverity: Record<Severity, number>;
}

/** Counts incidents per 7-day bucket for the last `weeks` weeks (oldest first). */
export function weeklyIncidentTrend(incidents: Incident[], now: Date = new Date(), weeks = 13): WeeklyBucket[] {
  const nowMs = now.getTime();
  const start = nowMs - weeks * 7 * MS_PER_DAY;
  const buckets: WeeklyBucket[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: new Date(start + i * 7 * MS_PER_DAY).toISOString(),
    total: 0,
    bySeverity: { low: 0, medium: 0, high: 0, critical: 0 },
  }));
  for (const inc of incidents) {
    const t = new Date(inc.reported_at).getTime();
    if (!Number.isFinite(t) || t < start || t > nowMs) continue;
    const index = Math.min(weeks - 1, Math.floor((t - start) / (7 * MS_PER_DAY)));
    buckets[index].total += 1;
    buckets[index].bySeverity[inc.severity] += 1;
  }
  return buckets;
}

/** Number of assets at each risk level. */
export function riskDistribution(insights: AssetInsight[]): Record<RiskLevel, number> {
  const counts: Record<RiskLevel, number> = { low: 0, medium: 0, high: 0, critical: 0 };
  for (const item of insights) counts[item.risk.level] += 1;
  return counts;
}

/** Incident counts by category within the last `days` days, largest first. */
export function categoryBreakdown(
  incidents: Incident[],
  now: Date = new Date(),
  days = 90
): Array<{ category: IssueCategory; count: number }> {
  const cutoff = now.getTime() - days * MS_PER_DAY;
  const counts = new Map<IssueCategory, number>();
  for (const inc of incidents) {
    const t = new Date(inc.reported_at).getTime();
    if (!Number.isFinite(t) || t < cutoff || t > now.getTime()) continue;
    counts.set(inc.issue_category, (counts.get(inc.issue_category) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);
}

function yyyymmdd(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}

/**
 * Drafts a work order from an asset insight. The draft is never auto-approved:
 * status is always `draft_pending_approval` so a human stays in the loop.
 */
export function draftWorkOrder(insight: AssetInsight, now: Date = new Date()): WorkOrderDraft {
  const { asset, risk, prediction, recommendation } = insight;
  const recent = insight.incidents.slice(0, 5);
  const evidence: string[] = [...recommendation.reasons];
  if (prediction.status === 'estimated' && prediction.mtbfDays !== null) {
    evidence.push(
      `Mean time between failures ${prediction.mtbfDays} days (±${prediction.stdDevDays} days) from ${prediction.incidentCount} incidents`
    );
  }
  for (const factor of risk.factors) {
    if (factor.points > 0) evidence.push(`${factor.label}: ${factor.points}/${factor.maxPoints} - ${factor.detail}`);
  }

  return {
    id: `WO-${asset.asset_code}-${yyyymmdd(now)}`,
    title: `${recommendation.headline}: ${asset.name.replace('[DEMO] ', '')}`,
    assetName: asset.name,
    assetCode: asset.asset_code,
    location: [asset.building, asset.floor, asset.location_detail].filter(Boolean).join(', '),
    priority: recommendation.priority,
    department: recommendation.department,
    dueBy: recommendation.dueBy,
    scope: [
      recommendation.action,
      'Record findings, parts replaced and the root cause in the maintenance log.',
      'Confirm the asset is working and close the related incidents.',
    ],
    evidence,
    relatedIncidentIds: recent.map((i) => i.id),
    status: 'draft_pending_approval',
    createdAt: now.toISOString(),
  };
}
