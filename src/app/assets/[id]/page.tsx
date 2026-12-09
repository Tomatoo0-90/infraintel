import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowLeft, CalendarClock, Info, MapPin, Users, Wrench } from 'lucide-react';
import { FailureTimeline } from '@/components/charts';
import { WorkOrderPanel } from '@/components/WorkOrderPanel';
import {
  Card,
  DemoTag,
  EmptyState,
  Meter,
  PriorityBadge,
  RiskBadge,
  ScoreRing,
  SectionHeader,
  Tag,
  buttonSecondary,
  cx,
} from '@/components/ui';
import { getAssetBundle } from '@/lib/db/repository';
import { displayName, formatDate, relativeDays, titleCase } from '@/lib/format';
import { buildAssetInsights, draftWorkOrder } from '@/lib/insights/insights';
import { getRiskLevel } from '@/lib/risk/calculateRisk';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { asset } = await getAssetBundle(id);
  return { title: asset ? displayName(asset.name) : 'Asset' };
}

const FACTOR_HELP: Record<string, string> = {
  frequency: 'How often it has been reported recently.',
  severity: 'How serious those reports were.',
  recurrence: 'Whether the same kind of failure keeps coming back.',
  maintenance_criticality: 'Overdue servicing plus how important the asset is.',
};

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { asset, incidents, maintenanceRecords } = await getAssetBundle(id);
  if (!asset) notFound();

  const now = new Date();
  const [insight] = buildAssetInsights([asset], incidents, maintenanceRecords, now);
  const { risk, prediction, recommendation } = insight;
  const workOrder = draftWorkOrder(insight, now);

  const events = [
    ...incidents.map((inc) => ({ kind: 'incident' as const, at: inc.reported_at, inc })),
    ...maintenanceRecords.map((rec) => ({ kind: 'maintenance' as const, at: rec.performed_at, rec })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <div className="space-y-6">
      <Link href="/assets" className="no-print inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All assets
      </Link>

      <Card className="p-5 sm:p-7" aria-labelledby="asset-title">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Tag>{asset.asset_code}</Tag>
              <Tag>{titleCase(asset.asset_type)}</Tag>
              <DemoTag isDemo={asset.is_demo} />
              <RiskBadge level={asset.criticality} prefix="Importance" size="xs" />
            </div>
            <h1 id="asset-title" className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {displayName(asset.name)}
            </h1>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {[asset.building, asset.floor, asset.location_detail].filter(Boolean).join(' · ')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" aria-hidden="true" />
                {recommendation.department}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wrench className="h-4 w-4" aria-hidden="true" />
                Service every {asset.maintenance_interval_days} days
              </span>
            </div>
          </div>
          <div className="flex items-center gap-5">
            <ScoreRing score={risk.score} level={risk.level} />
            <div>
              <p className="text-xs text-muted">Risk level</p>
              <div className="mt-1">
                <RiskBadge level={risk.level} />
              </div>
              <p className="mt-3 text-xs text-muted">Incidents</p>
              <p className="text-sm text-ink tabular">
                {risk.incidents90d} in 90 days · {risk.incidents30d} in 30 days
              </p>
            </div>
          </div>
        </div>
      </Card>

      <Card
        className={cx('p-5 sm:p-6', recommendation.priority === 'P1' && 'border-risk-critical/40')}
        aria-labelledby="rec-heading"
      >
        <div className="flex flex-wrap items-center gap-3">
          <PriorityBadge priority={recommendation.priority} />
          <span className="text-xs text-muted">Complete by {formatDate(recommendation.dueBy)}</span>
        </div>
        <h2 id="rec-heading" className="mt-3 text-lg font-semibold text-ink">
          {recommendation.headline}
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">{recommendation.action}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Why">
          {recommendation.reasons.map((r) => (
            <li key={r}>
              <Tag>{r}</Tag>
            </li>
          ))}
        </ul>
        <div className="mt-5">
          <WorkOrderPanel draft={workOrder} />
        </div>
      </Card>

      <Card className="p-5 sm:p-6" aria-labelledby="timeline-heading">
        <SectionHeader
          id="timeline-heading"
          title="Failure history and prediction"
          description="Each dot is a reported failure. The shaded band is when the next one is statistically most likely."
        />
        {incidents.length === 0 && maintenanceRecords.length === 0 ? (
          <EmptyState title="No history yet" description="Reports for this asset will appear here." />
        ) : (
          <FailureTimeline incidents={incidents} maintenanceRecords={maintenanceRecords} prediction={prediction} now={now} />
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6" aria-labelledby="factors-heading">
          <SectionHeader
            id="factors-heading"
            title="Why this score"
            description="The score is plain arithmetic over four factors, so anyone can check it."
          />
          <ul className="space-y-5">
            {risk.factors.map((f) => (
              <li key={f.key}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-ink">{f.label}</span>
                  <span className="text-sm text-muted tabular">
                    <span className="font-semibold text-ink">{f.points}</span> / {f.maxPoints}
                  </span>
                </div>
                <p className="mb-2 mt-0.5 text-xs text-faint">{FACTOR_HELP[f.key]}</p>
                <Meter value={f.points} max={f.maxPoints} level={getRiskLevel((f.points / f.maxPoints) * 100)} label={f.label} />
                <p className="mt-1.5 text-xs text-muted">{f.detail}</p>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
            Total {risk.factors.map((f) => f.points).join(' + ')} = <span className="font-semibold text-ink">{risk.score}</span>. Levels: 0-24 low,
            25-49 medium, 50-74 high, 75-100 critical.
          </p>
        </Card>

        <Card className="p-5 sm:p-6" aria-labelledby="pred-heading">
          <SectionHeader
            id="pred-heading"
            title="Next-failure prediction"
            description="Based only on the gaps between this asset's past failures."
            action={
              <span className="inline-flex items-center gap-1 text-xs text-accent">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                Statistical estimate
              </span>
            }
          />
          {prediction.status === 'insufficient_history' || !prediction.predictedWindow ? (
            <div className="rounded-xl bg-surface-2 p-5">
              <p className="font-medium text-ink">Not enough history to predict yet</p>
              <p className="mt-1 text-sm text-muted">
                Only {prediction.incidentCount} failure(s) recorded. INFRAINTEL needs at least 3 to measure the time between failures, so it does not
                guess.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-accent/40 bg-accent/5 p-5">
                <p className="text-xs text-muted">Most likely next failure</p>
                <p className="mt-1 text-2xl font-semibold text-ink">{formatDate(prediction.predictedWindow.expectedAt)}</p>
                <p className="text-sm text-accent">{relativeDays(prediction.predictedWindow.expectedAt, now)}</p>
                <p className="mt-3 text-sm text-muted">
                  Window: {formatDate(prediction.predictedWindow.earliestAt)} to {formatDate(prediction.predictedWindow.latestAt)}
                </p>
              </div>
              <dl className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">Fails every</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink tabular">~{prediction.mtbfDays}d</dd>
                </div>
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">Variation</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink tabular">±{prediction.stdDevDays}d</dd>
                </div>
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">Based on</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink tabular">{prediction.incidentCount} failures</dd>
                </div>
              </dl>
            </div>
          )}
          <p className="mt-4 flex items-start gap-2 text-xs text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {prediction.disclaimer}
          </p>
        </Card>
      </div>

      <Card className="p-5 sm:p-6" aria-labelledby="log-heading">
        <SectionHeader
          id="log-heading"
          title="Activity log"
          description={`${incidents.length} incidents · ${maintenanceRecords.length} maintenance visits`}
          action={
            <Link href="/report" className={cx(buttonSecondary, 'no-print py-2')}>
              Report an issue
            </Link>
          }
        />
        {events.length === 0 ? (
          <EmptyState title="No activity recorded" />
        ) : (
          <ol className="relative space-y-4 border-l border-line pl-6">
            {events.map((e) => (
              <li key={`${e.kind}-${e.kind === 'incident' ? e.inc.id : e.rec.id}`} className="relative">
                <span
                  aria-hidden="true"
                  className={cx(
                    'absolute -left-[33px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface',
                    e.kind === 'incident' ? 'bg-risk-high/20 text-risk-high' : 'bg-risk-low/20 text-risk-low'
                  )}
                >
                  {e.kind === 'incident' ? <AlertTriangle className="h-3 w-3" /> : <Wrench className="h-3 w-3" />}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted tabular">{formatDate(e.at)}</span>
                  {e.kind === 'incident' ? (
                    <>
                      <span className="text-xs font-medium text-ink">Incident</span>
                      <RiskBadge level={e.inc.severity} size="xs" />
                      <Tag>{titleCase(e.inc.issue_category)}</Tag>
                      <DemoTag isDemo={e.inc.is_demo} />
                      {e.inc.match_status === 'needs_review' && <Tag tone="warn">Needs review</Tag>}
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-medium text-ink">Maintenance</span>
                      <Tag tone="live">{titleCase(e.rec.maintenance_type)}</Tag>
                      <span className="text-xs text-muted">by {e.rec.performed_by}</span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-sm text-ink">
                  {(e.kind === 'incident' ? e.inc.summary || e.inc.raw_description : e.rec.notes).replace(/^\[DEMO\]\s*/, '')}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
