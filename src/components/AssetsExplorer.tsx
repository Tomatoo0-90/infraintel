'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import type { Priority } from '@/lib/insights/insights';
import type { RiskLevel } from '@/lib/types';
import { EmptyState, Meter, PriorityBadge, RiskBadge, Tag, cx, inputBase } from '@/components/ui';

export interface AssetRow {
  id: string;
  name: string;
  code: string;
  type: string;
  location: string;
  isDemo: boolean;
  score: number;
  level: RiskLevel;
  priority: Priority;
  incidents90d: number;
  recurring: string | null;
  nextFailure: string | null;
  nextFailureNote: string;
}

const LEVELS: Array<RiskLevel | 'all'> = ['all', 'critical', 'high', 'medium', 'low'];

export function AssetsExplorer({ rows }: { rows: AssetRow[] }) {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<RiskLevel | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (level === 'all' || r.level === level) &&
        (!q || [r.name, r.code, r.type, r.location].some((v) => v.toLowerCase().includes(q)))
    );
  }, [rows, query, level]);

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:w-80">
          <label htmlFor="asset-search" className="sr-only">
            Search assets
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
            aria-hidden="true"
          />
          <input
            id="asset-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, code, type or place"
            className={cx(inputBase, 'pl-9')}
          />
        </div>
        <div role="group" aria-label="Filter by risk level" className="flex flex-wrap gap-1.5">
          {LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={level === l}
              onClick={() => setLevel(l)}
              className={cx(
                'rounded-lg border px-3 py-1.5 text-sm capitalize transition-colors',
                level === l ? 'border-accent bg-accent/10 text-ink' : 'border-line-strong text-muted hover:text-ink'
              )}
            >
              {l === 'all' ? 'All' : l}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-muted" role="status" aria-live="polite">
        Showing {filtered.length} of {rows.length} assets
      </p>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No assets match" description="Try a different search or risk level." />
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {filtered.map((r) => (
            <li key={r.id}>
              <Link
                href={`/assets/${r.id}`}
                className="group block h-full rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-accent/50 hover:bg-surface-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{r.name}</p>
                    <p className="text-sm text-muted">{r.location}</p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-faint group-hover:text-accent" aria-hidden="true" />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Tag>{r.code}</Tag>
                  <Tag>{r.type}</Tag>
                  {r.isDemo ? <Tag>Demo data</Tag> : <Tag tone="live">Live</Tag>}
                  {r.recurring && <Tag tone="warn">{r.recurring}</Tag>}
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <span className="w-9 text-2xl font-semibold text-ink tabular">{r.score}</span>
                  <div className="flex-1">
                    <Meter value={r.score} max={100} level={r.level} label={`${r.name} risk score`} />
                  </div>
                  <RiskBadge level={r.level} />
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
                  <div>
                    <p className="text-xs text-muted">Priority</p>
                    <div className="mt-1">
                      <PriorityBadge priority={r.priority} />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Incidents (90d)</p>
                    <p className="mt-1 font-medium text-ink tabular">{r.incidents90d}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Next failure</p>
                    <p className="mt-1 font-medium text-ink">{r.nextFailure ?? '-'}</p>
                    <p className="text-[11px] text-faint">{r.nextFailureNote}</p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
