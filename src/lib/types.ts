export type Criticality = 'low' | 'medium' | 'high' | 'critical';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type IssueCategory =
  | 'cooling'
  | 'electrical'
  | 'mechanical'
  | 'plumbing'
  | 'safety'
  | 'other';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type AnalysisStatus = 'analysed' | 'not_analysed';
export type MatchStatus = 'matched' | 'needs_review';
export type MaintenanceType = 'preventive' | 'corrective' | 'inspection';

export interface Asset {
  id: string;
  asset_code: string;
  name: string;
  asset_type: string;
  building: string;
  floor: string;
  location_detail: string | null;
  installed_at: string;
  maintenance_interval_days: number;
  criticality: Criticality;
  is_demo: boolean;
  created_at: string;
}

export interface Incident {
  id: string;
  asset_id: string | null;
  reported_at: string;
  reporter_name: string | null;
  raw_description: string;
  summary: string | null;
  extracted_building: string | null;
  extracted_floor: string | null;
  extracted_asset_type: string | null;
  issue_category: IssueCategory;
  severity: Severity;
  analysis_status: AnalysisStatus;
  match_status: MatchStatus;
  match_reason: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface MaintenanceRecord {
  id: string;
  asset_id: string;
  performed_at: string;
  maintenance_type: MaintenanceType;
  notes: string;
  performed_by: string;
  is_demo: boolean;
  created_at: string;
}

export interface RiskFactor {
  key: 'frequency' | 'severity' | 'recurrence' | 'maintenance_criticality';
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface RecurringCategory {
  category: IssueCategory;
  count: number;
}

export interface RiskAssessment {
  score: number;
  level: RiskLevel;
  isHighRisk: boolean;
  factors: RiskFactor[];
  recurringCategories: RecurringCategory[];
  incidents30d: number;
  incidents90d: number;
  daysSinceLastMaintenance: number | null;
}

export interface FailurePrediction {
  status: 'estimated' | 'insufficient_history';
  label: string;
  incidentCount: number;
  mtbfDays: number | null;
  stdDevDays: number | null;
  lastFailureAt: string | null;
  predictedWindow: {
    earliestAt: string;
    expectedAt: string;
    latestAt: string;
    earliestInDaysFromLast: number;
    expectedInDaysFromLast: number;
    latestInDaysFromLast: number;
  } | null;
  disclaimer: string;
}

export interface AssetMatchCandidate {
  assetId: string;
  assetName: string;
  score: number;
  matchedSignals: string[];
}

export interface AssetMatchResult {
  matchedAssetId: string | null;
  confidence: 'high' | 'medium' | 'low' | 'none';
  matchStatus: MatchStatus;
  needsReview: boolean;
  reason: string;
  candidates: AssetMatchCandidate[];
}
