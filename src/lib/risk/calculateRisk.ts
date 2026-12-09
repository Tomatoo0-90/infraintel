import type {
  Asset,
  Criticality,
  Incident,
  IssueCategory,
  MaintenanceRecord,
  RecurringCategory,
  RiskAssessment,
  RiskFactor,
  RiskLevel,
  Severity,
} from '@/lib/types';

const MS_PER_DAY = 86_400_000;

const SEVERITY_WEIGHTS: Record<Severity, number> = {
  low: 1,
  medium: 3,
  high: 6,
  critical: 10,
};

const CRITICALITY_BASE_POINTS: Record<Criticality, number> = {
  low: 1,
  medium: 3,
  high: 5,
  critical: 8,
};

/**
 * Maps a numeric 0–100 risk score to a discrete risk level.
 * 0–24: low, 25–49: medium, 50–74: high, 75–100: critical.
 */
export function getRiskLevel(score: number): RiskLevel {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped >= 75) return 'critical';
  if (clamped >= 50) return 'high';
  if (clamped >= 25) return 'medium';
  return 'low';
}

/**
 * Pure risk engine for an asset based on its 90-day incident history,
 * severity distribution, recurring failure categories, and maintenance currency.
 */
export function calculateAssetRisk(
  asset: Asset,
  incidents: Incident[],
  maintenanceRecords: MaintenanceRecord[],
  now: Date = new Date()
): RiskAssessment {
  const nowMs = now.getTime();
  const cutoff90dMs = nowMs - 90 * MS_PER_DAY;
  const cutoff30dMs = nowMs - 30 * MS_PER_DAY;

  const assetIncidents90d = incidents.filter((inc) => {
    if (inc.asset_id !== asset.id) return false;
    const t = new Date(inc.reported_at).getTime();
    return Number.isFinite(t) && t >= cutoff90dMs && t <= nowMs;
  });

  const incidents90d = assetIncidents90d.length;
  const incidents30d = assetIncidents90d.filter(
    (inc) => new Date(inc.reported_at).getTime() >= cutoff30dMs
  ).length;

  // 1. Frequency factor (0–30)
  const frequencyPoints = Math.min(30, incidents90d * 4 + incidents30d * 3);

  // 2. Severity pressure factor (0–25)
  const rawSeverity = assetIncidents90d.reduce(
    (sum, inc) => sum + (SEVERITY_WEIGHTS[inc.severity] ?? 1),
    0
  );
  const severityPoints = Math.min(25, rawSeverity);

  // 3. Recurring category pattern factor (0–25)
  const categoryCounts = new Map<IssueCategory, number>();
  for (const inc of assetIncidents90d) {
    categoryCounts.set(inc.issue_category, (categoryCounts.get(inc.issue_category) ?? 0) + 1);
  }
  const recurringCategories: RecurringCategory[] = Array.from(categoryCounts.entries())
    .filter(([, count]) => count >= 2)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const maxCategoryCount = recurringCategories[0]?.count ?? 0;
  const recurrencePoints =
    maxCategoryCount >= 2 ? Math.min(25, (maxCategoryCount - 1) * 8) : 0;

  // 4. Maintenance overdue & asset criticality factor (0–20)
  const assetMaintenance = maintenanceRecords
    .filter((rec) => {
      if (rec.asset_id !== asset.id) return false;
      const t = new Date(rec.performed_at).getTime();
      return Number.isFinite(t) && t <= nowMs;
    })
    .sort((a, b) => new Date(b.performed_at).getTime() - new Date(a.performed_at).getTime());

  let daysSinceLastMaintenance: number | null = null;
  let overduePoints = 12;

  if (assetMaintenance.length > 0) {
    const lastMaintMs = new Date(assetMaintenance[0].performed_at).getTime();
    daysSinceLastMaintenance = Math.max(0, Math.round((nowMs - lastMaintMs) / MS_PER_DAY));
    const interval = Math.max(1, asset.maintenance_interval_days);
    if (daysSinceLastMaintenance <= interval) {
      overduePoints = 0;
    } else {
      overduePoints = Math.min(
        12,
        Math.round(((daysSinceLastMaintenance - interval) / interval) * 12)
      );
    }
  }

  const criticalityPoints = CRITICALITY_BASE_POINTS[asset.criticality] ?? 3;
  const maintenanceCriticalityPoints = Math.min(20, overduePoints + criticalityPoints);

  const totalScore = Math.max(
    0,
    Math.min(100, frequencyPoints + severityPoints + recurrencePoints + maintenanceCriticalityPoints)
  );
  const level = getRiskLevel(totalScore);

  const factors: RiskFactor[] = [
    {
      key: 'frequency',
      label: 'Incident Frequency (90d / 30d)',
      points: frequencyPoints,
      maxPoints: 30,
      detail: `${incidents90d} incidents in 90d (${incidents30d} in last 30d)`,
    },
    {
      key: 'severity',
      label: 'Severity Pressure',
      points: severityPoints,
      maxPoints: 25,
      detail: `Weighted severity total ${rawSeverity} across 90d incidents`,
    },
    {
      key: 'recurrence',
      label: 'Recurring Failure Pattern',
      points: recurrencePoints,
      maxPoints: 25,
      detail:
        recurringCategories.length > 0
          ? recurringCategories.map((r) => `${r.category} (${r.count}x)`).join(', ')
          : 'No repeated failure categories in 90d',
    },
    {
      key: 'maintenance_criticality',
      label: 'Maintenance Currency & Criticality',
      points: maintenanceCriticalityPoints,
      maxPoints: 20,
      detail:
        daysSinceLastMaintenance === null
          ? `No maintenance logged · ${asset.criticality} criticality`
          : `${daysSinceLastMaintenance}d since maintenance (target ${asset.maintenance_interval_days}d) · ${asset.criticality} criticality`,
    },
  ];

  return {
    score: totalScore,
    level,
    isHighRisk: totalScore >= 50,
    factors,
    recurringCategories,
    incidents30d,
    incidents90d,
    daysSinceLastMaintenance,
  };
}
