'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  Activity,
  Boxes,
  CircleHelp,
  Database,
  LayoutDashboard,
  ListChecks,
  PlusCircle,
} from 'lucide-react';
import { cx } from '@/components/ui';

const NAV = [
  { href: '/', label: 'Command Center', icon: LayoutDashboard },
  { href: '/assets', label: 'Assets', icon: Boxes },
  { href: '/incidents', label: 'Incidents', icon: ListChecks },
  { href: '/how-it-works', label: 'How it works', icon: CircleHelp },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-lg">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-strong text-accent-ink"
      >
        <Activity className="h-[18px] w-[18px]" strokeWidth={2.5} />
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-bold tracking-wide text-ink">INFRAINTEL</span>
        <span className="block text-[11px] text-muted">From incidents to intelligence</span>
      </span>
    </Link>
  );
}

export function AppShell({ children, dataMode }: { children: ReactNode; dataMode: 'supabase' | 'demo_local' }) {
  const pathname = usePathname() ?? '/';
  const reportActive = isActive(pathname, '/report');

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:flex sticky top-0 h-screen flex-col border-r border-line bg-surface/60 px-4 py-5">
        <Brand />
        <Link
          href="/report"
          aria-current={reportActive ? 'page' : undefined}
          className={cx(
            'mt-6 inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
            reportActive ? 'bg-accent-strong text-accent-ink' : 'bg-accent text-accent-ink hover:bg-accent-strong'
          )}
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          Report an issue
        </Link>
        <nav aria-label="Main" className="mt-6 flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                  active ? 'bg-surface-3 text-ink font-medium' : 'text-muted hover:bg-surface-2 hover:text-ink'
                )}
              >
                <Icon className={cx('h-4 w-4', active ? 'text-accent' : '')} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3">
          <div className="rounded-xl border border-line bg-surface-2 p-3 text-xs">
            <div className="flex items-center gap-2 text-ink font-medium">
              <Database className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              {dataMode === 'supabase' ? 'Supabase Postgres' : 'Built-in demo store'}
            </div>
            <p className="mt-1 text-muted leading-relaxed">
              Records marked &ldquo;Demo data&rdquo; are synthetic, for demonstration only.
            </p>
          </div>
          <p className="px-1 text-[11px] text-faint">Demo role: Facilities lead</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="no-print lg:hidden sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <Brand />
          <Link
            href="/report"
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-ink"
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Report
          </Link>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map(({ href, label }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm',
                  active ? 'bg-surface-3 text-ink font-medium' : 'text-muted'
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="flex min-w-0 flex-col">
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
        </main>
        <footer className="no-print border-t border-line">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-1 px-4 py-5 text-xs text-faint sm:flex-row sm:justify-between sm:px-6 lg:px-10">
            <span>INFRAINTEL - built for PromptWars 2026 with Google Antigravity and Gemini.</span>
            <span>Predictions are statistical estimates, not guarantees.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
