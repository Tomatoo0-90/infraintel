import type { Incident } from '@/lib/types';
import type { AssetInsight } from './insights';
import { summarizeBacktests, type BacktestResult } from './reliability';

export interface DashboardSummary {
  /** P1 and P2 assets, most urgent first. */
  attention: AssetInsight[];
  /** Assets with 3+ failures of the same type in 90 days. */
  recurring: AssetInsight[];
  /** Assets whose failure window is open, passed, or opens within 14 days, soonest first. */
  upcoming: AssetInsight[];
  /** Reports that need a person: uncertain asset match or no AI analysis. */
  triage: Incident[];
  incidents90d: number;
  incidents30d: number;
  /** Fleet-wide walk-forward accuracy of the next-failure predictor. */
  predictionAccuracy: BacktestResult;
}

/** Selects everything the Command Center shows, as one pure, testable step. */
export function summarizeDashboard(insights: AssetInsight[], incidents: Incident[]): DashboardSummary {
  const attention = insights
    .filter((i) => i.recommendation.priority === 'P1' || i.recommendation.priority === 'P2')
    .sort((a, b) => a.recommendation.priority.localeCompare(b.recommendation.priority) || b.risk.score - a.risk.score);

  const upcoming = insights
    .filter((i) => i.prediction.predictedWindow !== null && i.timing !== 'later')
    .sort(
      (a, b) =>
        new Date(a.prediction.predictedWindow!.expectedAt).getTime() -
        new Date(b.prediction.predictedWindow!.expectedAt).getTime()
    );

  return {
    attention,
    recurring: insights.filter((i) => (i.risk.recurringCategories[0]?.count ?? 0) >= 3),
    upcoming,
    triage: incidents.filter((i) => i.match_status === 'needs_review' || i.analysis_status === 'not_analysed'),
    incidents90d: insights.reduce((s, i) => s + i.risk.incidents90d, 0),
    incidents30d: insights.reduce((s, i) => s + i.risk.incidents30d, 0),
    predictionAccuracy: summarizeBacktests(insights.map((i) => i.backtest)),
  };
}
