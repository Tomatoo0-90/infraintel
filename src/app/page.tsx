import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, ArrowUpRight, CalendarClock, Inbox, Repeat, ShieldAlert, Wrench } from 'lucide-react';
import { RankedBars, RiskDistributionBar, TrendChart } from '@/components/charts';
import {
  Card,
  DemoTag,
  EmptyState,
  PageHeader,
  PriorityBadge,
  RiskBadge,
  SectionHeader,
  Tag,
  buttonPrimary,
  buttonSecondary,
  cx,
} from '@/components/ui';
import { getAllData } from '@/lib/db/repository';
import { displayName, formatShortDate, relativeDays, titleCase } from '@/lib/format';
import {
  buildAssetInsights,
  categoryBreakdown,
  riskDistribution,
  weeklyIncidentTrend,
  type AssetInsight,
} from '@/lib/insights/insights';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Command Center' };

const TIMING_LABEL: Record<AssetInsight['timing'], string> = {
  overdue: 'Window passed - check now',
  due_now: 'Failure window open now',
  due_soon: 'Window opens within 14 days',
  later: 'Next window later',
  insufficient_history: 'Not enough history yet',
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof AlertTriangle;
  tone?: 'neutral' | 'alert' | 'accent';
}) {
  return (
    <Card as="div" className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{label}</p>
        <span
          aria-hidden="true"
          className={cx(
            'flex h-8 w-8 items-center justify-center rounded-lg',
            tone === 'alert' ? 'bg-risk-critical/10 text-risk-critical' : tone === 'accent' ? 'bg-accent/10 text-accent' : 'bg-surface-3 text-muted'
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-ink tabular">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </Card>
  );
}

export default async function CommandCenterPage() {
  const { assets, incidents, maintenanceRecords } = await getAllData();
  const now = new Date();
  const insights = buildAssetInsights(assets, incidents, maintenanceRecords, now);

  const attention = insights
    .filter((i) => i.recommendation.priority === 'P1' || i.recommendation.priority === 'P2')
    .sort((a, b) => a.recommendation.priority.localeCompare(b.recommendation.priority) || b.risk.score - a.risk.score);
  const recurring = insights.filter((i) => (i.risk.recurringCategories[0]?.count ?? 0) >= 3);
  const upcoming = insights
    .filter((i) => i.prediction.predictedWindow && i.timing !== 'later')
    .sort(
      (a, b) =>
        new Date(a.prediction.predictedWindow!.expectedAt).getTime() -
        new Date(b.prediction.predictedWindow!.expectedAt).getTime()
    );
  const incidents90d = insights.reduce((s, i) => s + i.risk.incidents90d, 0);
  const incidents30d = insights.reduce((s, i) => s + i.risk.incidents30d, 0);
  const triage = incidents.filter((i) => i.match_status === 'needs_review' || i.analysis_status === 'not_analysed');
  const trend = weeklyIncidentTrend(incidents, now, 13);
  const distribution = riskDistribution(insights);
  const categories = categoryBreakdown(incidents, now, 90);
  const assetName = new Map(assets.map((a) => [a.id, displayName(a.name)]));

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
        <StatCard label="Need attention" value={attention.length} hint={`of ${assets.length} monitored assets (priority P1-P2)`} icon={ShieldAlert} tone="alert" />
        <StatCard label="Repeated failures" value={recurring.length} hint="assets with 3+ same-type failures in 90 days" icon={Repeat} />
        <StatCard label="Predicted soon" value={upcoming.length} hint="failure window open, passed, or opening in 14 days" icon={CalendarClock} tone="accent" />
        <StatCard label="Incidents (90 days)" value={incidents90d} hint={`${incidents30d} in the last 30 days`} icon={Inbox} />
      </section>

      <Card className="p-5 sm:p-6" aria-labelledby="attention-heading">
        <SectionHeader
          id="attention-heading"
          title="Needs attention this week"
          description="Ranked by priority. Every reason below is computed from the asset's real history, not written by AI."
          action={
            <Link href="/assets" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
              All assets <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        />
        {attention.length === 0 ? (
          <EmptyState title="Nothing urgent right now" description="No asset is at P1 or P2 priority." />
        ) : (
          <ol className="divide-y divide-line">
            {attention.map((item) => (
              <li key={item.asset.id} className="py-4 first:pt-0 last:pb-0">
                <Link
                  href={`/assets/${item.asset.id}`}
                  className="group grid gap-3 rounded-xl p-2 -m-2 transition-colors hover:bg-surface-2 md:grid-cols-[1fr_auto] md:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={item.recommendation.priority} />
                      <span className="font-semibold text-ink">{displayName(item.asset.name)}</span>
                      <span className="text-sm text-muted">
                        {item.asset.building} · {item.asset.floor}
                      </span>
                      <DemoTag isDemo={item.asset.is_demo} />
                    </div>
                    <p className="mt-1.5 text-sm text-ink">{item.recommendation.headline}</p>
                    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Reasons">
                      {item.recommendation.reasons.slice(0, 3).map((r) => (
                        <li key={r}>
                          <Tag>{r}</Tag>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex items-center gap-4 md:justify-end">
                    <div className="text-right">
                      <p className="text-xs text-muted">{TIMING_LABEL[item.timing]}</p>
                      {item.prediction.predictedWindow && (
                        <p className="text-sm font-medium text-ink tabular">
                          {formatShortDate(item.prediction.predictedWindow.earliestAt)} - {formatShortDate(item.prediction.predictedWindow.latestAt)}
                        </p>
                      )}
                    </div>
                    <RiskBadge level={item.risk.level} />
                    <span className="text-lg font-semibold text-ink tabular w-8 text-right">{item.risk.score}</span>
                    <ArrowUpRight className="h-4 w-4 text-faint transition-colors group-hover:text-accent" aria-hidden="true" />
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-5 sm:p-6 xl:col-span-2" aria-labelledby="trend-heading">
          <SectionHeader id="trend-heading" title="Incident trend" description="Reports per week over the last 13 weeks, stacked by severity." />
          <TrendChart data={trend} />
        </Card>
        <Card className="p-5 sm:p-6" aria-labelledby="dist-heading">
          <SectionHeader id="dist-heading" title="Asset risk mix" description="How many assets sit at each risk level." />
          <RiskDistributionBar counts={distribution} />
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-medium text-ink">Top problem types (90 days)</h3>
            {categories.length === 0 ? (
              <p className="text-sm text-muted">No incidents yet.</p>
            ) : (
              <RankedBars items={categories.slice(0, 4).map((c) => ({ label: titleCase(c.category), value: c.count }))} />
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5 sm:p-6" aria-labelledby="upcoming-heading">
          <SectionHeader
            id="upcoming-heading"
            title="Predicted failures"
            description="Next-failure windows from each asset's own failure history (mean time between failures ± variation)."
          />
          {upcoming.length === 0 ? (
            <EmptyState title="No failure windows in the next 14 days" />
          ) : (
            <ul className="space-y-3">
              {upcoming.map((item) => (
                <li key={item.asset.id}>
                  <Link
                    href={`/assets/${item.asset.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 p-3.5 transition-colors hover:border-accent/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{displayName(item.asset.name)}</p>
                      <p className="text-xs text-muted">
                        Every ~{item.prediction.mtbfDays} days (±{item.prediction.stdDevDays}) · {TIMING_LABEL[item.timing]}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-accent tabular">
                        {formatShortDate(item.prediction.predictedWindow!.expectedAt)}
                      </p>
                      <p className="text-xs text-muted">{relativeDays(item.prediction.predictedWindow!.expectedAt, now)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6" aria-labelledby="triage-heading">
          <SectionHeader
            id="triage-heading"
            title="Triage queue"
            description="Reports the system was not sure about. A person should confirm the asset."
            action={
              <Link href="/incidents" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
                All incidents <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          {triage.length === 0 ? (
            <EmptyState title="All reports are matched and analysed" />
          ) : (
            <ul className="space-y-3">
              {triage.slice(0, 5).map((inc) => (
                <li key={inc.id} className="rounded-xl border border-line bg-surface-2 p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <DemoTag isDemo={inc.is_demo} />
                    {inc.match_status === 'needs_review' && <Tag tone="warn">Needs review</Tag>}
                    {inc.analysis_status === 'not_analysed' && <Tag>AI not used</Tag>}
                    <span className="ml-auto text-xs text-muted">{formatShortDate(inc.reported_at)}</span>
                  </div>
                  <p className="mt-2 text-sm text-ink">{inc.raw_description.replace(/^\[DEMO\]\s*/, '')}</p>
                  {inc.asset_id && (
                    <p className="mt-1 text-xs text-muted">
                      Best guess:{' '}
                      <Link href={`/assets/${inc.asset_id}`} className="text-accent hover:underline">
                        {assetName.get(inc.asset_id) ?? 'asset'}
                      </Link>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5 sm:p-6" aria-labelledby="how-heading">
        <div className="grid gap-6 md:grid-cols-[1fr_2fr] md:items-center">
          <div>
            <h2 id="how-heading" className="text-[15px] font-semibold text-ink">
              How a complaint becomes intelligence
            </h2>
            <p className="mt-1 text-sm text-muted">Gemini reads the report. Everything after that is transparent, tested code.</p>
            <Link href="/how-it-works" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
              See the full method <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { n: '1', t: 'Understand', d: 'Gemini extracts asset, place, type and severity' },
              { n: '2', t: 'Match', d: 'Rules link the report to one asset or flag it' },
              { n: '3', t: 'Score', d: 'Explainable 0-100 risk from 4 factors' },
              { n: '4', t: 'Predict', d: 'Next failure from time between failures' },
            ].map((s) => (
              <li key={s.n} className="rounded-xl bg-surface-2 p-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-xs font-bold text-accent">{s.n}</span>
                <p className="mt-2 text-sm font-medium text-ink">{s.t}</p>
                <p className="mt-0.5 text-xs text-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </Card>

      <p className="flex items-center gap-2 text-xs text-faint">
        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
        Assets and history marked &ldquo;Demo data&rdquo; are synthetic examples. New reports you submit are labelled &ldquo;Live report&rdquo;.
      </p>
    </div>
  );
}
