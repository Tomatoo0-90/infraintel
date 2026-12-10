import type { LucideIcon } from 'lucide-react';
import { Card, cx } from '@/components/ui';

/** One headline number with a short explanation. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: LucideIcon;
  tone?: 'neutral' | 'alert' | 'accent';
}) {
  return (
    <Card as="div" className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        <span
          aria-hidden="true"
          className={cx(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            tone === 'alert'
              ? 'bg-risk-critical/10 text-risk-critical'
              : tone === 'accent'
                ? 'bg-accent/10 text-accent'
                : 'bg-surface-3 text-muted'
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-ink tabular">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </Card>
  );
}
