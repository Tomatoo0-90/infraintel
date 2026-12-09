import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Info,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { RiskBadge } from '@/components/RiskBadge';
import { getAssetBundle } from '@/lib/db/repository';
import { predictNextFailure } from '@/lib/prediction/predictNextFailure';
import { calculateAssetRisk } from '@/lib/risk/calculateRisk';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { asset } = await getAssetBundle(id);
  return {
    title: asset ? asset.name : 'Asset Detail',
  };
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

type TimelineEvent =
  | {
      kind: 'incident';
      id: string;
      at: string;
      title: string;
      description: string;
      severity: 'low' | 'medium' | 'high' | 'critical';
      category: string;
      analysisStatus: string;
      matchStatus: string;
      isDemo: boolean;
    }
  | {
      kind: 'maintenance';
      id: string;
      at: string;
      title: string;
      description: string;
      performedBy: string;
      maintenanceType: string;
    };

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { mode, asset, incidents, maintenanceRecords } = await getAssetBundle(id);

  if (!asset) {
    notFound();
  }

  const now = new Date();
  const risk = calculateAssetRisk(asset, incidents, maintenanceRecords, now);
  const prediction = predictNextFailure(incidents.map((i) => i.reported_at));

  const timeline: TimelineEvent[] = [
    ...incidents.map(
      (inc): TimelineEvent => ({
        kind: 'incident',
        id: inc.id,
        at: inc.reported_at,
        title: inc.summary || inc.raw_description,
        description: inc.raw_description,
        severity: inc.severity,
        category: inc.issue_category,
        analysisStatus: inc.analysis_status,
        matchStatus: inc.match_status,
        isDemo: inc.is_demo,
      })
    ),
    ...maintenanceRecords.map(
      (rec): TimelineEvent => ({
        kind: 'maintenance',
        id: rec.id,
        at: rec.performed_at,
        title: `${rec.maintenance_type} maintenance`,
        description: rec.notes,
        performedBy: rec.performed_by,
        maintenanceType: rec.maintenance_type,
      })
    ),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <div className="flex-1 flex flex-col">
      <Navbar activePath="/assets" dataSourceMode={mode} />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8 focus:outline-none"
      >
        {/* Back & Asset Header */}
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white mb-3 rounded py-0.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Command Center
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-xs border border-slate-700">
                  {asset.asset_code}
                </span>
                {asset.is_demo && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-mono text-xs border border-amber-500/40">
                    DEMO ASSET
                  </span>
                )}
                <RiskBadge level={asset.criticality} label={`criticality: ${asset.criticality}`} />
              </div>
              <h1 className="text-2xl font-bold text-white">{asset.name}</h1>
              <p className="text-sm text-slate-300 mt-1">
                {asset.building} · {asset.floor}
                {asset.location_detail ? ` · ${asset.location_detail}` : ''} · Type:{' '}
                <code className="font-mono text-slate-100">{asset.asset_type}</code>
              </p>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <div className="text-xs text-slate-300 uppercase font-mono">Risk Score</div>
                <div className="text-4xl font-bold font-mono text-white tabular-nums">
                  {risk.score}
                  <span className="text-base text-slate-300 font-normal">/100</span>
                </div>
              </div>
              <RiskBadge level={risk.level} />
            </div>
          </div>
        </div>

        {/* Risk Breakdown + Prediction Grid */}
        <section aria-label="Risk analysis and failure prediction" className="grid lg:grid-cols-2 gap-6">
          {/* Risk Breakdown */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">
                  Risk Breakdown
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-300">
                Pure Rule Engine (0-100)
              </span>
            </div>

            <div className="space-y-4">
              {risk.factors.map((factor) => {
                const pct = Math.round((factor.points / factor.maxPoints) * 100);
                return (
                  <div key={factor.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-100 font-medium">{factor.label}</span>
                      <span className="font-mono text-slate-100 tabular-nums">
                        {factor.points} / {factor.maxPoints}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={factor.label}
                      aria-valuenow={factor.points}
                      aria-valuemin={0}
                      aria-valuemax={factor.maxPoints}
                      className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden"
                    >
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-300">{factor.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Prediction Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-sky-300" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">
                    Next-Failure Window (MTBF)
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-200 text-xs font-mono">
                  Statistical Estimate
                </span>
              </div>

              {prediction.status === 'insufficient_history' ? (
                <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-5 space-y-2">
                  <div className="text-lg font-semibold text-slate-100 font-mono">
                    {prediction.label}
                  </div>
                  <p className="text-sm text-slate-300">
                    Only {prediction.incidentCount} incident(s) recorded. At least 3 historical incidents are required to compute MTBF and standard deviation of inter-failure gaps.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3">
                      <div className="text-xs text-slate-300">MTBF</div>
                      <div className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
                        {prediction.mtbfDays}d
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3">
                      <div className="text-xs text-slate-300">Std Dev</div>
                      <div className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
                        ±{prediction.stdDevDays}d
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3">
                      <div className="text-xs text-slate-300">Last Failure</div>
                      <div className="text-sm font-semibold font-mono text-slate-100 mt-1.5">
                        {prediction.lastFailureAt
                          ? formatDateTime(prediction.lastFailureAt)
                          : '-'}
                      </div>
                    </div>
                  </div>

                  {prediction.predictedWindow && (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-950/25 p-4 space-y-1.5">
                      <div className="text-xs font-mono uppercase text-amber-200">
                        Predicted Window (Last Failure + MTBF ± Std Dev)
                      </div>
                      <div className="text-lg font-bold font-mono text-white">
                        {formatDateTime(prediction.predictedWindow.earliestAt)} -{' '}
                        {formatDateTime(prediction.predictedWindow.latestAt)}
                      </div>
                      <div className="text-xs text-slate-200">
                        Expected midpoint:{' '}
                        <span className="font-mono text-amber-200">
                          {formatDateTime(prediction.predictedWindow.expectedAt)}
                        </span>{' '}
                        (+{prediction.predictedWindow.expectedInDaysFromLast}d after last failure)
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/85 p-3 flex items-start gap-2 text-xs text-slate-300">
              <Info className="h-4 w-4 text-sky-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{prediction.disclaimer}</span>
            </div>
          </div>
        </section>

        {/* Chronological Timeline */}
        <section
          aria-labelledby="asset-timeline-heading"
          className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2
                id="asset-timeline-heading"
                className="text-sm font-semibold text-slate-100 uppercase tracking-wider"
              >
                Asset Timeline (Incidents & Maintenance)
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {incidents.length} incidents · {maintenanceRecords.length} maintenance records
              </p>
            </div>
            <Link
              href="/report"
              className="text-xs font-medium text-amber-300 hover:text-amber-200 rounded px-1.5 py-1"
            >
              + Log New Incident
            </Link>
          </div>

          {timeline.length === 0 ? (
            <p className="text-sm text-slate-300">No events recorded for this asset yet.</p>
          ) : (
            <div className="space-y-3">
              {timeline.map((event) => (
                <div
                  key={`${event.kind}-${event.id}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/75 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 h-7 w-7 rounded-md flex items-center justify-center shrink-0 border ${
                        event.kind === 'incident'
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                          : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                      }`}
                    >
                      {event.kind === 'incident' ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Wrench className="h-3.5 w-3.5" />
                      )}
                    </span>

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-white break-words">
                          {event.title}
                        </span>
                        {event.kind === 'incident' ? (
                          <>
                            {!event.isDemo ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-mono text-xs border border-emerald-500/40">
                                Live report
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-xs border border-slate-700">
                                [DEMO]
                              </span>
                            )}
                            <RiskBadge level={event.severity} />
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-xs">
                              {event.category}
                            </span>
                            {event.analysisStatus === 'not_analysed' && (
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-xs">
                                not analysed
                              </span>
                            )}
                            {event.matchStatus === 'needs_review' && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-mono text-xs">
                                needs review
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-mono text-xs border border-emerald-500/40">
                            {event.maintenanceType} · {event.performedBy}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 break-words">{event.description}</p>
                    </div>
                  </div>

                  <div className="text-xs font-mono text-slate-300 shrink-0">
                    {formatDateTime(event.at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
