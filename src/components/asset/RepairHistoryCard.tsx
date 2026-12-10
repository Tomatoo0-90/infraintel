import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Card, EmptyState, SectionHeader, Tag } from '@/components/ui';
import { formatDate, stripDemoPrefix, titleCase } from '@/lib/format';
import type { RepairCheck, RepairOutcome } from '@/lib/insights/reliability';

const OUTCOME: Record<
  RepairOutcome,
  { label: string; tone: 'warn' | 'live' | 'neutral'; icon: typeof CheckCircle2; className: string }
> = {
  failed_again: { label: 'Did not hold', tone: 'warn', icon: XCircle, className: 'text-risk-critical' },
  held: { label: 'Held 30+ days', tone: 'live', icon: CheckCircle2, className: 'text-risk-low' },
  too_recent: { label: 'Too recent to judge', tone: 'neutral', icon: Clock, className: 'text-muted' },
};

/** Did past repairs actually fix the problem, or did it come back within 30 days? */
export function RepairHistoryCard({ repairs }: { repairs: RepairCheck[] }) {
  const failed = repairs.filter((r) => r.outcome === 'failed_again').length;
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="repairs-heading">
      <SectionHeader
        id="repairs-heading"
        title="Did the repairs hold?"
        description={
          repairs.length === 0
            ? 'No repairs recorded yet.'
            : `${failed} of ${repairs.length} repair${repairs.length === 1 ? '' : 's'} failed again within 30 days.`
        }
      />
      {repairs.length === 0 ? (
        <EmptyState
          title="No repairs on record"
          description="Completed repairs and preventive work will be checked here."
        />
      ) : (
        <ul className="space-y-3">
          {repairs.map((r) => {
            const o = OUTCOME[r.outcome];
            const Icon = o.icon;
            return (
              <li key={r.maintenanceId} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3.5">
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${o.className}`} aria-hidden="true" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-ink">{formatDate(r.performedAt)}</span>
                    <Tag>{titleCase(r.maintenanceType)}</Tag>
                    <Tag tone={o.tone}>{o.label}</Tag>
                  </div>
                  <p className="mt-1 text-sm text-muted">{stripDemoPrefix(r.notes)}</p>
                  {r.failedAgainAfterDays !== null && (
                    <p className="mt-1 text-sm text-ink">
                      Failed again {r.failedAgainAfterDays} days later - treat the root cause, not the symptom.
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
