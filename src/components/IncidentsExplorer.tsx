'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { IssueCategory, Severity } from '@/lib/types';
import { EmptyState, RiskBadge, Tag, cx, inputBase } from '@/components/ui';

export interface IncidentRow {
  id: string;
  date: string;
  description: string;
  assetId: string | null;
  assetName: string | null;
  category: IssueCategory;
  severity: Severity;
  needsReview: boolean;
  analysed: boolean;
  isDemo: boolean;
}

type StatusFilter = 'all' | 'review' | 'live';

export function IncidentsExplorer({ rows, categories }: { rows: IncidentRow[]; categories: IssueCategory[] }) {
  const [category, setCategory] = useState<IssueCategory | 'all'>('all');
  const [severity, setSeverity] = useState<Severity | 'all'>('all');
  const [status, setStatus] = useState<StatusFilter>('all');

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (category === 'all' || r.category === category) &&
          (severity === 'all' || r.severity === severity) &&
          (status === 'all' || (status === 'review' ? r.needsReview : !r.isDemo))
      ),
    [rows, category, severity, status]
  );

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="f-category" className="mb-1.5 block text-xs font-medium text-muted">
            Problem type
          </label>
          <select
            id="f-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as IssueCategory | 'all')}
            className={inputBase}
          >
            <option value="all">All types</option>
            {categories.map((c) => (
              <option key={c} value={c} className="capitalize">
                {c[0].toUpperCase() + c.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-severity" className="mb-1.5 block text-xs font-medium text-muted">
            Severity
          </label>
          <select
            id="f-severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as Severity | 'all')}
            className={inputBase}
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div>
          <label htmlFor="f-status" className="mb-1.5 block text-xs font-medium text-muted">
            Status
          </label>
          <select
            id="f-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className={inputBase}
          >
            <option value="all">All reports</option>
            <option value="review">Needs review</option>
            <option value="live">Live reports only</option>
          </select>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted" role="status" aria-live="polite">
        Showing {filtered.length} of {rows.length} incidents
      </p>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No incidents match these filters" />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Reported incidents, newest first</caption>
            <thead className="border-b border-line text-xs text-muted">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">
                  Date
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Report
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Asset
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Type
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  Severity
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((r) => (
                <tr key={r.id} className="align-top transition-colors hover:bg-surface-2">
                  <td className="whitespace-nowrap px-5 py-3.5 text-muted tabular">{r.date}</td>
                  <td className="px-4 py-3.5">
                    <p className="text-ink">{r.description}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {r.isDemo ? <Tag>Demo data</Tag> : <Tag tone="live">Live report</Tag>}
                      {r.needsReview && <Tag tone="warn">Needs review</Tag>}
                      {r.analysed ? <Tag tone="accent">Read by Gemini</Tag> : <Tag>Rule-based fallback</Tag>}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {r.assetId ? (
                      <Link href={`/assets/${r.assetId}`} className={cx('text-accent hover:underline')}>
                        {r.assetName}
                      </Link>
                    ) : (
                      <span className="text-muted">Unmatched</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 capitalize text-muted">{r.category}</td>
                  <td className="px-5 py-3.5">
                    <RiskBadge level={r.severity} size="xs" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
