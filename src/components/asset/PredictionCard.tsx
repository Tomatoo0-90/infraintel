import { CalendarClock, Info, Target } from 'lucide-react';
import { Card, SectionHeader } from '@/components/ui';
import { formatDate, relativeDays } from '@/lib/format';
import type { BacktestResult } from '@/lib/insights/reliability';
import type { FailurePrediction } from '@/lib/types';

/** Next-failure estimate plus an honest check of how well it predicted the past. */
export function PredictionCard({
  prediction,
  backtest,
  now,
}: {
  prediction: FailurePrediction;
  backtest: BacktestResult;
  now: Date;
}) {
  const window = prediction.predictedWindow;
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="pred-heading">
      <SectionHeader
        id="pred-heading"
        title="Next-failure prediction"
        description="Based only on the gaps between this asset's past failures."
        action={
          <span className="inline-flex items-center gap-1 text-xs text-accent">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            Statistical estimate
          </span>
        }
      />
      {prediction.status === 'insufficient_history' || !window ? (
        <div className="rounded-xl bg-surface-2 p-5">
          <p className="font-medium text-ink">Not enough history to predict yet</p>
          <p className="mt-1 text-sm text-muted">
            Only {prediction.incidentCount} failure(s) recorded. INFRAINTEL needs at least 3 to measure the time between
            failures, so it does not guess.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-accent/40 bg-accent/5 p-5">
            <p className="text-xs text-muted">Most likely next failure</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{formatDate(window.expectedAt)}</p>
            <p className="text-sm text-accent">{relativeDays(window.expectedAt, now)}</p>
            <p className="mt-3 text-sm text-muted">
              Window: {formatDate(window.earliestAt)} to {formatDate(window.latestAt)}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">Fails every</dt>
              <dd className="mt-0.5 text-lg font-semibold text-ink tabular">~{prediction.mtbfDays}d</dd>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">Variation</dt>
              <dd className="mt-0.5 text-lg font-semibold text-ink tabular">±{prediction.stdDevDays}d</dd>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">Based on</dt>
              <dd className="mt-0.5 text-lg font-semibold text-ink tabular">{prediction.incidentCount} failures</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="mt-4 rounded-xl border border-line p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-ink">
          <Target className="h-4 w-4 text-accent" aria-hidden="true" />
          How accurate has this been?
        </p>
        {backtest.status === 'evaluated' ? (
          <p className="mt-1 text-sm text-muted">
            Re-running the model on this asset&rsquo;s past, using only earlier failures each time, it forecast{' '}
            {backtest.checks.length} real failure
            {backtest.checks.length === 1 ? '' : 's'} with an average error of{' '}
            <span className="font-semibold text-ink">{backtest.meanAbsErrorDays} days</span>; {backtest.hits} of{' '}
            {backtest.checks.length} fell inside the predicted window.
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted">
            Needs at least 4 failures before the forecast can be checked against what really happened.
          </p>
        )}
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {prediction.disclaimer}
      </p>
    </Card>
  );
}
