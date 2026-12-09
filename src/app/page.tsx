import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Cpu,
  Flame,
  Repeat,
  SearchCheck,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { RiskBadge } from '@/components/RiskBadge';
import {
  SimpleIncidentsBarChart,
  type AssetBarDatum,
} from '@/components/SimpleIncidentsBarChart';
import { getAllData } from '@/lib/db/repository';
import { predictNextFailure } from '@/lib/prediction/predictNextFailure';
import { calculateAssetRisk } from '@/lib/risk/calculateRisk';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Command Center',
};

function formatShortDate(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export default async function CommandCenterPage() {
  const { mode, assets, incidents, maintenanceRecords } = await getAllData();
  const now = new Date();

  const enrichedAssets = assets
    .map((asset) => {
      const assetIncidents = incidents.filter((i) => i.asset_id === asset.id);
      const risk = calculateAssetRisk(asset, assetIncidents, maintenanceRecords, now);
      const prediction = predictNextFailure(
        assetIncidents.map((i) => i.reported_at)
      );
      return {
        asset,
        risk,
        prediction,
        totalIncidents: assetIncidents.length,
      };
    })
    .sort((a, b) => b.risk.score - a.risk.score);

  const highRiskAssets = enrichedAssets.filter((item) => item.risk.isHighRisk);

  const recurringAlerts = enrichedAssets
    .flatMap((item) =>
      item.risk.recurringCategories.map((rec) => ({
        asset: item.asset,
        category: rec.category,
        count: rec.count,
        riskLevel: item.risk.level,
        score: item.risk.score,
      }))
    )
    .filter((alert) => alert.count >= 3)
    .sort((a, b) => b.count - a.count || b.score - a.score);

  const needsReviewIncidents = incidents.filter(
    (inc) => inc.match_status === 'needs_review' || inc.analysis_status === 'not_analysed'
  );

  const incidents90dCount = enrichedAssets.reduce(
    (sum, item) => sum + item.risk.incidents90d,
    0
  );

  const barChartData: AssetBarDatum[] = enrichedAssets.map((item) => ({
    assetId: item.asset.id,
    assetCode: item.asset.asset_code,
    name: item.asset.name,
    incidentCount: item.risk.incidents90d,
    riskLevel: item.risk.level,
  }));

  return (
    <div className="flex-1 flex flex-col">
      <Navbar activePath="/" dataSourceMode={mode} />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8 focus:outline-none"
      >
        {/* Header banner */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-300 mb-1.5">
              <span>INFRAINTEL</span>
              <span aria-hidden="true">·</span>
              <span>DEMO Environment</span>
              <span aria-hidden="true">·</span>
              <span>90-Day Window</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Command Center
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              From incidents to intelligence: live asset risk posture, recurring failure alerts, and statistical MTBF estimates.
            </p>
          </div>
          <Link
            href="/report"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors shrink-0"
          >
            Report New Incident
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* KPI Strip */}
        <section aria-label="Key operational metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Monitored Assets</span>
              <Cpu className="h-4 w-4 text-slate-300" aria-hidden="true" />
            </div>
            <div className="text-3xl font-bold font-mono text-white mt-2 tabular-nums">
              {assets.length}
            </div>
            <div className="text-xs text-slate-300 mt-1">Clearly labelled DEMO fleet</div>
          </div>

          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4">
            <div className="flex items-center justify-between text-xs text-rose-200">
              <span>High / Critical Risk</span>
              <Flame className="h-4 w-4 text-rose-300" aria-hidden="true" />
            </div>
            <div className="text-3xl font-bold font-mono text-rose-100 mt-2 tabular-nums">
              {highRiskAssets.length}
            </div>
            <div className="text-xs text-rose-200 mt-1">
              Score ≥ 50 / 100
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Incidents (90d)</span>
              <Clock className="h-4 w-4 text-slate-300" aria-hidden="true" />
            </div>
            <div className="text-3xl font-bold font-mono text-white mt-2 tabular-nums">
              {incidents90dCount}
            </div>
            <div className="text-xs text-slate-300 mt-1">
              {incidents.length} total logged
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-4">
            <div className="flex items-center justify-between text-xs text-amber-200">
              <span>Recurring & Review Flags</span>
              <Repeat className="h-4 w-4 text-amber-300" aria-hidden="true" />
            </div>
            <div className="text-3xl font-bold font-mono text-amber-100 mt-2 tabular-nums">
              {recurringAlerts.length} / {needsReviewIncidents.length}
            </div>
            <div className="text-xs text-amber-200 mt-1">
              Recurring alerts / Needs review
            </div>
          </div>
        </section>

        {/* Recurring Alerts */}
        <section
          aria-labelledby="recurring-alerts-heading"
          className="rounded-xl border border-amber-500/40 bg-slate-900/75 p-5"
        >
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
            <h2
              id="recurring-alerts-heading"
              className="text-sm font-semibold text-amber-200 uppercase tracking-wider"
            >
              Recurring Failure Alerts (≥ 3 same-category incidents in 90d)
            </h2>
          </div>

          {recurringAlerts.length === 0 ? (
            <p className="text-sm text-slate-300">No recurring failure clusters detected.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recurringAlerts.map((alert) => (
                <Link
                  key={`${alert.asset.id}-${alert.category}`}
                  href={`/assets/${alert.asset.id}`}
                  className="block rounded-lg border border-slate-800 hover:border-amber-500/60 bg-slate-950/85 p-4 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        {alert.asset.name}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {alert.asset.building} · {alert.asset.floor}
                      </div>
                    </div>
                    <RiskBadge level={alert.riskLevel} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 font-mono">
                      {alert.count} recurring {alert.category} failures
                    </span>
                    <span className="text-slate-300 font-mono">Risk {alert.score}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* High-Risk & Monitored Assets Table */}
        <section
          aria-labelledby="asset-rankings-heading"
          className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h2
                id="asset-rankings-heading"
                className="text-sm font-semibold text-slate-100 uppercase tracking-wider"
              >
                Asset Risk Rankings & Failure Estimates
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Select any asset to inspect timeline, risk factor breakdown, and MTBF prediction window.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950/90 text-xs font-mono uppercase text-slate-300 border-b border-slate-800">
                <tr>
                  <th scope="col" className="px-5 py-3">Asset</th>
                  <th scope="col" className="px-4 py-3">Location</th>
                  <th scope="col" className="px-4 py-3">Risk Score</th>
                  <th scope="col" className="px-4 py-3">90d Incidents</th>
                  <th scope="col" className="px-4 py-3">Next-Failure Estimate*</th>
                  <th scope="col" className="px-5 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {enrichedAssets.map(({ asset, risk, prediction }) => (
                  <tr key={asset.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-white">{asset.name}</div>
                      <div className="text-xs text-slate-300 font-mono">
                        {asset.asset_code} · {asset.asset_type}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-200">
                      <div>{asset.building}</div>
                      <div className="text-xs text-slate-300">{asset.floor}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white tabular-nums w-7">
                          {risk.score}
                        </span>
                        <RiskBadge level={risk.level} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-100 tabular-nums">
                      {risk.incidents90d}{' '}
                      <span className="text-xs text-slate-300">({risk.incidents30d} in 30d)</span>
                    </td>
                    <td className="px-4 py-3.5">
                      {prediction.status === 'estimated' && prediction.predictedWindow ? (
                        <div>
                          <div className="text-xs font-mono text-amber-200">
                            {formatShortDate(prediction.predictedWindow.earliestAt)} -{' '}
                            {formatShortDate(prediction.predictedWindow.latestAt)}
                          </div>
                          <div className="text-xs text-slate-300">
                            MTBF {prediction.mtbfDays}d (±{prediction.stdDevDays}d)
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-slate-300">
                          {prediction.label}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/assets/${asset.id}`}
                        aria-label={`Inspect details for ${asset.name}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 hover:text-amber-200 rounded px-1.5 py-1"
                      >
                        Details
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-2.5 bg-slate-950/75 border-t border-slate-800 text-xs text-slate-300">
            *Next-failure windows are statistical estimates (last failure + MTBF ± std dev), not guarantees.
          </div>
        </section>

        {/* Single Simple Bar Chart */}
        <SimpleIncidentsBarChart data={barChartData} />

        {/* Needs Review / Triage Queue */}
        <section
          aria-labelledby="triage-flags-heading"
          className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <SearchCheck className="h-4 w-4 text-sky-300 shrink-0" aria-hidden="true" />
            <h2
              id="triage-flags-heading"
              className="text-sm font-semibold text-slate-100 uppercase tracking-wider"
            >
              Triage Flags (Needs Review / Not Analysed)
            </h2>
          </div>

          {needsReviewIncidents.length === 0 ? (
            <p className="text-sm text-slate-300">All reported incidents are matched and analysed.</p>
          ) : (
            <div className="space-y-2.5">
              {needsReviewIncidents.slice(0, 6).map((inc) => (
                <div
                  key={inc.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/75 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!inc.is_demo ? (
                        <span className="px-2 py-0.5 rounded text-xs font-mono bg-emerald-500/20 text-emerald-200 border border-emerald-500/40">
                          Live report
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-xs font-mono bg-slate-800 text-slate-200 border border-slate-700">
                          [DEMO]
                        </span>
                      )}
                      <span className="text-sm text-slate-100 break-words">{inc.raw_description}</span>
                    </div>
                    <div className="text-xs text-slate-300">
                      {inc.match_reason ?? 'Requires operator verification'} ·{' '}
                      {formatShortDate(inc.reported_at)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {inc.match_status === 'needs_review' && (
                      <span className="px-2 py-0.5 rounded text-xs font-mono bg-amber-500/20 text-amber-200 border border-amber-500/40">
                        needs review
                      </span>
                    )}
                    {inc.analysis_status === 'not_analysed' && (
                      <span className="px-2 py-0.5 rounded text-xs font-mono bg-slate-800 text-slate-200 border border-slate-700">
                        not analysed
                      </span>
                    )}
                    {inc.asset_id && (
                      <Link
                        href={`/assets/${inc.asset_id}`}
                        className="text-xs text-sky-300 hover:text-sky-200 font-medium rounded px-1 py-0.5"
                      >
                        View Asset →
                      </Link>
                    )}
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
