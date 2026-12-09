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

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-wider">
            90-Day Incident Volume by Asset
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Total reported incidents per monitored DEMO asset over the last 90 days
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400">Bar Chart</span>
      </div>

      <div className="space-y-3">
        {data.map((item) => {
          const widthPct = Math.max(4, Math.round((item.incidentCount / maxCount) * 100));
          return (
            <div key={item.assetId} className="grid grid-cols-12 items-center gap-3 text-sm">
              <div className="col-span-5 sm:col-span-4 truncate">
                <Link
                  href={`/assets/${item.assetId}`}
                  className="text-slate-200 hover:text-amber-300 transition-colors font-medium truncate block"
                >
                  {item.name}
                </Link>
              </div>
              <div className="col-span-6 sm:col-span-7">
                <div className="h-6 w-full rounded bg-slate-950 border border-slate-800 overflow-hidden flex items-center">
                  <div
                    className={`h-full ${BAR_COLORS[item.riskLevel]} transition-all`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
              <div className="col-span-1 text-right font-mono text-slate-200 tabular-nums">
                {item.incidentCount}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
