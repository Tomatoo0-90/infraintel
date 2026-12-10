import Link from 'next/link';
import { Card, EmptyState, SectionHeader } from '@/components/ui';
import { TIMING_LABEL } from '@/components/dashboard/AttentionList';
import { displayName, formatShortDate, relativeDays } from '@/lib/format';
import type { AssetInsight } from '@/lib/insights/insights';
import type { BacktestResult } from '@/lib/insights/reliability';

/** Upcoming failure windows, with the predictor's measured track record. */
export function PredictedFailuresCard({
  items,
  accuracy,
  now,
}: {
  items: AssetInsight[];
  accuracy: BacktestResult;
  now: Date;
}) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="upcoming-heading">
      <SectionHeader
        id="upcoming-heading"
        title="Predicted failures"
        description="Next-failure windows from each asset's own failure history (mean time between failures ± variation)."
      />
      {accuracy.status === 'evaluated' && (
        <p className="mb-4 rounded-xl border border-line px-3.5 py-2.5 text-sm text-muted">
          Track record: re-run on {accuracy.checks.length} past failures, forecasts were off by{' '}
          <span className="font-semibold text-ink">{accuracy.meanAbsErrorDays} days</span> on average.
        </p>
      )}
      {items.length === 0 ? (
        <EmptyState title="No failure windows in the next 14 days" />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const window = item.prediction.predictedWindow!;
            return (
              <li key={item.asset.id}>
                <Link
                  href={`/assets/${item.asset.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 p-3.5 transition-colors hover:border-accent/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{displayName(item.asset.name)}</p>
                    <p className="text-xs text-muted">
                      Every ~{item.prediction.mtbfDays} days (±{item.prediction.stdDevDays}) ·{' '}
                      {TIMING_LABEL[item.timing]}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-accent tabular">{formatShortDate(window.expectedAt)}</p>
                    <p className="text-xs text-muted">{relativeDays(window.expectedAt, now)}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
