import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Card, DemoTag, EmptyState, PriorityBadge, RiskBadge, SectionHeader, Tag } from '@/components/ui';
import { displayName, formatShortDate } from '@/lib/format';
import type { AssetInsight } from '@/lib/insights/insights';

export const TIMING_LABEL: Record<AssetInsight['timing'], string> = {
  overdue: 'Window passed - check now',
  due_now: 'Failure window open now',
  due_soon: 'Window opens within 14 days',
  later: 'Next window later',
  insufficient_history: 'Not enough history yet',
};

/** P1/P2 assets with the computed reasons they need attention. */
export function AttentionList({ items }: { items: AssetInsight[] }) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="attention-heading">
      <SectionHeader
        id="attention-heading"
        title="Needs attention this week"
        description="Ranked by priority. Every reason below is computed from the asset's real history, not written by AI."
        action={
          <Link
            href="/assets"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            All assets <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState title="Nothing urgent right now" description="No asset is at P1 or P2 priority." />
      ) : (
        <ol className="divide-y divide-line">
          {items.map((item) => (
            <li key={item.asset.id} className="py-4 first:pt-0 last:pb-0">
              <Link
                href={`/assets/${item.asset.id}`}
                className="group -m-2 grid gap-3 rounded-xl p-2 transition-colors hover:bg-surface-2 md:grid-cols-[1fr_auto] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={item.recommendation.priority} />
                    <span className="font-semibold text-ink">{displayName(item.asset.name)}</span>
                    <span className="text-sm text-muted">
                      {item.asset.building} · {item.asset.floor}
                    </span>
                    <DemoTag isDemo={item.asset.is_demo} />
                  </div>
                  <p className="mt-1.5 text-sm text-ink">{item.recommendation.headline}</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Reasons">
                    {item.recommendation.reasons.slice(0, 3).map((r) => (
                      <li key={r}>
                        <Tag>{r}</Tag>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-center gap-4 md:justify-end">
                  <div className="text-right">
                    <p className="text-xs text-muted">{TIMING_LABEL[item.timing]}</p>
                    {item.prediction.predictedWindow && (
                      <p className="text-sm font-medium text-ink tabular">
                        {formatShortDate(item.prediction.predictedWindow.earliestAt)} -{' '}
                        {formatShortDate(item.prediction.predictedWindow.latestAt)}
                      </p>
                    )}
                  </div>
                  <RiskBadge level={item.risk.level} />
                  <span className="w-8 text-right text-lg font-semibold text-ink tabular">{item.risk.score}</span>
                  <ArrowUpRight
                    className="h-4 w-4 text-faint transition-colors group-hover:text-accent"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
