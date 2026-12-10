import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card, DemoTag, EmptyState, SectionHeader, Tag } from '@/components/ui';
import { formatShortDate, stripDemoPrefix } from '@/lib/format';
import type { Incident } from '@/lib/types';

/** Reports the system was not confident about, waiting for a person to confirm. */
export function TriageQueue({ incidents, assetNames }: { incidents: Incident[]; assetNames: Map<string, string> }) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="triage-heading">
      <SectionHeader
        id="triage-heading"
        title="Triage queue"
        description="Reports the system was not sure about. A person should confirm the asset."
        action={
          <Link
            href="/incidents"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            All incidents <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />
      {incidents.length === 0 ? (
        <EmptyState title="All reports are matched and analysed" />
      ) : (
        <ul className="space-y-3">
          {incidents.slice(0, 5).map((inc) => (
            <li key={inc.id} className="rounded-xl border border-line bg-surface-2 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <DemoTag isDemo={inc.is_demo} />
                {inc.match_status === 'needs_review' && <Tag tone="warn">Needs review</Tag>}
                {inc.analysis_status === 'not_analysed' && <Tag>AI not used</Tag>}
                <span className="ml-auto text-xs text-muted">{formatShortDate(inc.reported_at)}</span>
              </div>
              <p className="mt-2 text-sm text-ink">{stripDemoPrefix(inc.raw_description)}</p>
              {inc.asset_id && (
                <p className="mt-1 text-xs text-muted">
                  Best guess:{' '}
                  <Link href={`/assets/${inc.asset_id}`} className="text-accent hover:underline">
                    {assetNames.get(inc.asset_id) ?? 'asset'}
                  </Link>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
