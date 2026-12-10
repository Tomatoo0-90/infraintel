import type { ReactNode } from 'react';
import type { Priority } from '@/lib/insights/insights';
import type { RiskLevel, Severity } from '@/lib/types';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function Card({
  children,
  className,
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article' | 'aside';
} & Record<`aria-${string}`, string | undefined>) {
  return (
    <Tag
      className={cx(
        'rounded-2xl border border-line bg-surface shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset]',
        className
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function SectionHeader({
  id,
  title,
  description,
  action,
}: {
  id?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h2 id={id} className="text-[15px] font-semibold text-ink tracking-tight">
          {title}
        </h2>
        {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent mb-2">{eyebrow}</p>}
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && (
          <div className="text-sm sm:text-[15px] text-muted mt-2 max-w-2xl leading-relaxed">{description}</div>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export const RISK_TEXT: Record<RiskLevel, string> = {
  critical: 'text-risk-critical',
  high: 'text-risk-high',
  medium: 'text-risk-medium',
  low: 'text-risk-low',
};

export const RISK_BG: Record<RiskLevel, string> = {
  critical: 'bg-risk-critical',
  high: 'bg-risk-high',
  medium: 'bg-risk-medium',
  low: 'bg-risk-low',
};

export const RISK_HEX: Record<RiskLevel, string> = {
  critical: '#f87171',
  high: '#fb923c',
  medium: '#facc15',
  low: '#34d399',
};

const RISK_PILL: Record<RiskLevel, string> = {
  critical: 'border-risk-critical/40 bg-risk-critical/10 text-risk-critical',
  high: 'border-risk-high/40 bg-risk-high/10 text-risk-high',
  medium: 'border-risk-medium/40 bg-risk-medium/10 text-risk-medium',
  low: 'border-risk-low/40 bg-risk-low/10 text-risk-low',
};

const LEVEL_LABEL: Record<RiskLevel, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

/** Risk / severity pill. Always shows the word, the dot is decorative. */
export function RiskBadge({
  level,
  prefix,
  size = 'sm',
}: {
  level: RiskLevel | Severity;
  prefix?: string;
  size?: 'sm' | 'xs';
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-2 py-px text-[11px]',
        RISK_PILL[level]
      )}
    >
      <span aria-hidden="true" className={cx('h-1.5 w-1.5 rounded-full', RISK_BG[level])} />
      {prefix ? `${prefix} ${LEVEL_LABEL[level].toLowerCase()}` : LEVEL_LABEL[level]}
    </span>
  );
}

const PRIORITY_STYLE: Record<Priority, string> = {
  P1: 'bg-risk-critical text-accent-ink',
  P2: 'bg-risk-high text-accent-ink',
  P3: 'bg-risk-medium text-accent-ink',
  P4: 'bg-surface-3 text-ink',
};

const PRIORITY_LABEL: Record<Priority, string> = {
  P1: 'Urgent',
  P2: 'This week',
  P3: 'Soon',
  P4: 'Routine',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted whitespace-nowrap">
      <span className={cx('rounded-md px-1.5 py-0.5 text-[11px] font-bold', PRIORITY_STYLE[priority])}>{priority}</span>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

export function Tag({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'live' | 'warn';
}) {
  const tones = {
    neutral: 'border-line-strong bg-surface-2 text-muted',
    accent: 'border-accent/40 bg-accent/10 text-accent',
    live: 'border-risk-low/40 bg-risk-low/10 text-risk-low',
    warn: 'border-risk-medium/40 bg-risk-medium/10 text-risk-medium',
  } as const;
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-md border px-1.5 py-px text-[11px] font-medium whitespace-nowrap',
        tones[tone]
      )}
    >
      {children}
    </span>
  );
}

export function DemoTag({ isDemo }: { isDemo: boolean }) {
  return isDemo ? <Tag>Demo data</Tag> : <Tag tone="live">Live report</Tag>;
}

/** Circular 0-100 score gauge rendered in SVG. */
export function ScoreRing({ score, level, size = 132 }: { score: number; level: RiskLevel; size?: number }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (Math.max(0, Math.min(100, score)) / 100) * c;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1a2740" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={RISK_HEX[level]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold text-ink tabular">{score}</span>
        <span className="text-[11px] text-muted">of 100</span>
      </div>
      <span className="sr-only">
        Risk score {score} out of 100, {level} risk
      </span>
    </div>
  );
}

export function Meter({ value, max, level, label }: { value: number; max: number; level?: RiskLevel; label: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="h-2 w-full overflow-hidden rounded-full bg-surface-3"
    >
      <div className={cx('h-full rounded-full', level ? RISK_BG[level] : 'bg-accent')} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong p-8 text-center">
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="text-sm text-muted mt-1">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-60';
export const buttonSecondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-2 px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-accent/60 hover:bg-surface-3';
export const inputBase =
  'w-full rounded-xl border border-line-strong bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition-colors focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-accent';
