import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarClock, Inbox, Repeat, ShieldAlert, Wrench } from 'lucide-react';
import { RankedBars, RiskDistributionBar, TrendChart } from '@/components/charts';
import { AttentionList } from '@/components/dashboard/AttentionList';
import { MethodStrip } from '@/components/dashboard/MethodStrip';
import { PredictedFailuresCard } from '@/components/dashboard/PredictedFailuresCard';
import { StatCard } from '@/components/dashboard/StatCard';
import { TriageQueue } from '@/components/dashboard/TriageQueue';
import { Card, PageHeader, SectionHeader, buttonPrimary, buttonSecondary } from '@/components/ui';
import { getAllData } from '@/lib/db/repository';
import { displayName, titleCase } from '@/lib/format';
import { summarizeDashboard } from '@/lib/insights/dashboard';
import { buildAssetInsights, categoryBreakdown, riskDistribution, weeklyIncidentTrend } from '@/lib/insights/insights';

/** Re-rendered at most every 30 s; new reports trigger an immediate refresh. */
export const revalidate = 30;
export const metadata: Metadata = { title: 'Command Center' };

export default async function CommandCenterPage() {
  const { assets, incidents, maintenanceRecords } = await getAllData();
  const now = new Date();
  const insights = buildAssetInsights(assets, incidents, maintenanceRecords, now);
  const summary = summarizeDashboard(insights, incidents);
  const categories = categoryBreakdown(incidents, now, 90);
  const assetNames = new Map(assets.map((a) => [a.id, displayName(a.name)]));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Command Center · last 90 days"
        title="Infrastructure health at a glance"
        description="Every complaint is linked to an asset, repeated failures are detected automatically, and each asset gets an explainable risk score and a predicted next failure."
        actions={
          <>
            <Link href="/report" className={buttonPrimary}>
              Report an issue
            </Link>
            <Link href="/assets" className={buttonSecondary}>
              Browse assets
            </Link>
          </>
        }
      />

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Need attention"
          value={summary.attention.length}
          hint={`of ${assets.length} monitored assets (priority P1-P2)`}
          icon={ShieldAlert}
          tone="alert"
        />
        <StatCard
          label="Repeated failures"
          value={summary.recurring.length}
          hint="assets with 3+ same-type failures in 90 days"
          icon={Repeat}
        />
        <StatCard
          label="Predicted soon"
          value={summary.upcoming.length}
          hint="failure window open, passed, or opening in 14 days"
          icon={CalendarClock}
          tone="accent"
        />
        <StatCard
          label="Incidents (90 days)"
          value={summary.incidents90d}
          hint={`${summary.incidents30d} in the last 30 days`}
          icon={Inbox}
        />
      </section>

      <AttentionList items={summary.attention} />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-5 sm:p-6 xl:col-span-2" aria-labelledby="trend-heading">
          <SectionHeader
            id="trend-heading"
            title="Incident trend"
            description="Reports per week over the last 13 weeks, stacked by severity."
          />
          <TrendChart data={weeklyIncidentTrend(incidents, now, 13)} />
        </Card>
        <Card className="p-5 sm:p-6" aria-labelledby="dist-heading">
          <SectionHeader
            id="dist-heading"
            title="Asset risk mix"
            description="How many assets sit at each risk level."
          />
          <RiskDistributionBar counts={riskDistribution(insights)} />
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-medium text-ink">Top problem types (90 days)</h3>
            {categories.length === 0 ? (
              <p className="text-sm text-muted">No incidents yet.</p>
            ) : (
              <RankedBars
                items={categories.slice(0, 4).map((c) => ({ label: titleCase(c.category), value: c.count }))}
              />
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <PredictedFailuresCard items={summary.upcoming} accuracy={summary.predictionAccuracy} now={now} />
        <TriageQueue incidents={summary.triage} assetNames={assetNames} />
      </div>

      <MethodStrip />

      <p className="flex items-center gap-2 text-xs text-faint">
        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
        Assets and history marked &ldquo;Demo data&rdquo; are synthetic examples. New reports you submit are labelled
        &ldquo;Live report&rdquo;.
      </p>
    </div>
  );
}
