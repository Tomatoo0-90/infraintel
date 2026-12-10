import Link from 'next/link';
import { AlertTriangle, Wrench } from 'lucide-react';
import { Card, DemoTag, EmptyState, RiskBadge, SectionHeader, Tag, buttonSecondary, cx } from '@/components/ui';
import { formatDate, stripDemoPrefix, titleCase } from '@/lib/format';
import type { Incident, MaintenanceRecord } from '@/lib/types';

type LogEvent =
  { kind: 'incident'; at: string; inc: Incident } | { kind: 'maintenance'; at: string; rec: MaintenanceRecord };

/** Merges incidents and maintenance visits into one newest-first timeline. */
export function buildActivityLog(incidents: Incident[], maintenanceRecords: MaintenanceRecord[]): LogEvent[] {
  return [
    ...incidents.map((inc) => ({ kind: 'incident' as const, at: inc.reported_at, inc })),
    ...maintenanceRecords.map((rec) => ({ kind: 'maintenance' as const, at: rec.performed_at, rec })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

export function ActivityLog({
  incidents,
  maintenanceRecords,
}: {
  incidents: Incident[];
  maintenanceRecords: MaintenanceRecord[];
}) {
  const events = buildActivityLog(incidents, maintenanceRecords);
  return (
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
                {stripDemoPrefix(e.kind === 'incident' ? e.inc.summary || e.inc.raw_description : e.rec.notes)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
