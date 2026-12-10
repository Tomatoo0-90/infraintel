/** Milliseconds in one day. Shared by every date calculation in the app. */
export const MS_PER_DAY = 86_400_000;

/** Whole or fractional days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: Date | string, to: Date | string): number {
  return (new Date(to).getTime() - new Date(from).getTime()) / MS_PER_DAY;
}
