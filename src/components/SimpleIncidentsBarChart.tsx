import Link from 'next/link';
import type { RiskLevel } from '@/lib/types';

export interface AssetBarDatum {
  assetId: string;
  assetCode: string;
  name: string;
  incidentCount: number;
  riskLevel: RiskLevel;
}

const BAR_COLORS: Record<RiskLevel, string> = {
  critical: 'bg-rose-500',
  high: 'bg-amber-500',
  medium: 'bg-sky-500',
  low: 'bg-emerald-500',
};

export function SimpleIncidentsBarChart({ data }: { data: AssetBarDatum[] }) {
  const maxCount = Math.max(1, ...data.map((d) => d.incidentCount));
  const summaryText = data
    .map((d) => `${d.name}: ${d.incidentCount} incidents (${d.riskLevel} risk)`)
    .join('; ');

  return (
    <section
      aria-labelledby="incident-volume-heading"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2
            id="incident-volume-heading"
            className="text-sm font-semibold text-slate-100 uppercase tracking-wider"
          >
            90-Day Incident Volume by Asset
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Total reported incidents per monitored DEMO asset over the last 90 days
          </p>
        </div>
        <span className="text-xs font-mono text-slate-300">Bar Chart</span>
      </div>

      {/* Accessible data table alternative for screen readers */}
      <table className="sr-only" aria-label={`90-Day Incident Volume by Asset: ${summaryText}`}>
        <caption>90-Day Incident Volume by Asset</caption>
        <thead>
          <tr>
            <th scope="col">Asset</th>
            <th scope="col">90-Day Incidents</th>
            <th scope="col">Risk Level</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={`sr-${item.assetId}`}>
              <td>{item.name}</td>
              <td>{item.incidentCount}</td>
              <td>{item.riskLevel}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-3" role="group" aria-label={`Bar chart: ${summaryText}`}>
        {data.map((item) => {
          const widthPct = Math.max(4, Math.round((item.incidentCount / maxCount) * 100));
          return (
            <div
              key={item.assetId}
              className="grid grid-cols-12 items-center gap-2 sm:gap-3 text-sm"
            >
              <div className="col-span-5 sm:col-span-4 truncate">
                <Link
                  href={`/assets/${item.assetId}`}
                  className="text-slate-100 hover:text-amber-300 transition-colors font-medium truncate block rounded"
                >
                  {item.name}
                </Link>
              </div>
              <div className="col-span-5 sm:col-span-7" aria-hidden="true">
                <div className="h-6 w-full rounded bg-slate-950 border border-slate-800 overflow-hidden flex items-center">
                  <div
                    className={`h-full ${BAR_COLORS[item.riskLevel]} transition-all`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 text-right font-mono text-slate-100 tabular-nums">
                {item.incidentCount}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
