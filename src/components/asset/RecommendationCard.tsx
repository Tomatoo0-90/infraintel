import { WorkOrderPanel } from '@/components/WorkOrderPanel';
import { Card, PriorityBadge, Tag, cx } from '@/components/ui';
import { formatDate } from '@/lib/format';
import type { Recommendation, WorkOrderDraft } from '@/lib/insights/insights';

/** What to do next, why, and a work-order draft built from the same evidence. */
export function RecommendationCard({
  recommendation,
  workOrder,
}: {
  recommendation: Recommendation;
  workOrder: WorkOrderDraft;
}) {
  return (
    <Card
      className={cx('p-5 sm:p-6', recommendation.priority === 'P1' && 'border-risk-critical/40')}
      aria-labelledby="rec-heading"
    >
      <div className="flex flex-wrap items-center gap-3">
        <PriorityBadge priority={recommendation.priority} />
        <span className="text-xs text-muted">Complete by {formatDate(recommendation.dueBy)}</span>
      </div>
      <h2 id="rec-heading" className="mt-3 text-lg font-semibold text-ink">
        {recommendation.headline}
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">{recommendation.action}</p>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Why">
        {recommendation.reasons.map((r) => (
          <li key={r}>
            <Tag>{r}</Tag>
          </li>
        ))}
      </ul>
      <div className="mt-5">
        <WorkOrderPanel draft={workOrder} />
      </div>
    </Card>
  );
}
