import type { RiskLevel, Severity } from '@/lib/types';

const LEVEL_STYLES: Record<RiskLevel | Severity, string> = {
  critical: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  high: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  medium: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
};

export function RiskBadge({
  level,
  label,
}: {
  level: RiskLevel | Severity;
  label?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono uppercase tracking-wider border ${LEVEL_STYLES[level]}`}
    >
      {label ?? level}
    </span>
  );
}
