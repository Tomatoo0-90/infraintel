import Link from 'next/link';
import { Activity, PlusCircle, ShieldCheck } from 'lucide-react';
import type { DataSourceMode } from '@/lib/db/repository';

interface NavbarProps {
  activePath: '/' | '/report' | '/assets';
  dataSourceMode?: DataSourceMode;
}

export function Navbar({ activePath, dataSourceMode = 'demo_local' }: NavbarProps) {
  return (
    <header className="border-b border-slate-800 bg-slate-950/95 backdrop-blur sticky top-0 z-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-100 font-semibold tracking-tight rounded-md"
          >
            <span
              aria-hidden="true"
              className="h-8 w-8 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0"
            >
              <Activity className="h-4 w-4" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="font-bold tracking-wide text-white">INFRAINTEL</span>
              <span className="text-[11px] font-normal text-slate-300">
                From incidents to intelligence.
              </span>
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1.5 text-sm">
            <Link
              href="/"
              aria-current={activePath === '/' ? 'page' : undefined}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                activePath === '/'
                  ? 'bg-slate-800 text-white font-medium'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              Command Center
            </Link>
            <Link
              href="/report"
              aria-current={activePath === '/report' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                activePath === '/report'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-amber-300 hover:bg-amber-500/10 border border-amber-500/40'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Report Incident
            </Link>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-slate-200 font-mono">
            {dataSourceMode === 'supabase' ? 'Supabase Postgres' : 'DEMO Store'}
          </span>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 font-medium"
            title="Demo role badge only - authentication intentionally omitted for hackathon v1"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            DEMO ROLE · Facilities Ops Lead
          </span>
        </div>
      </div>
    </header>
  );
}
