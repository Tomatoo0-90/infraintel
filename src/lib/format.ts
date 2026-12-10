import { MS_PER_DAY } from '@/lib/time';

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Human relative time such as "3 days ago" or "in 5 days". */
export function relativeDays(iso: string, now: Date = new Date()): string {
  const diff = Math.round((new Date(iso).getTime() - now.getTime()) / MS_PER_DAY);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return diff > 0 ? `in ${diff} days` : `${Math.abs(diff)} days ago`;
}

/**
 * Removes "[DEMO] " markers for compact display. Demo status is always shown
 * separately with a "Demo data" tag, so no information is lost.
 */
export function stripDemoPrefix(text: string): string {
  return text.replace(/\[DEMO\]\s*/g, '');
}

/** Asset or record name without the demo marker. */
export const displayName = stripDemoPrefix;

export function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
