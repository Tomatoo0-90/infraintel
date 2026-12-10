import { describe, expect, it } from 'vitest';
import { displayName, formatDate, relativeDays, titleCase } from './format';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const DAY = 86_400_000;
const at = (days: number) => new Date(NOW.getTime() + days * DAY).toISOString();

describe('format helpers', () => {
  it('describes relative days in plain words', () => {
    expect(relativeDays(at(0), NOW)).toBe('today');
    expect(relativeDays(at(1), NOW)).toBe('tomorrow');
    expect(relativeDays(at(-1), NOW)).toBe('yesterday');
    expect(relativeDays(at(5), NOW)).toBe('in 5 days');
    expect(relativeDays(at(-12), NOW)).toBe('12 days ago');
  });

  it('strips the demo prefix and title-cases identifiers', () => {
    expect(displayName('[DEMO] Water Cooler B2-01')).toBe('Water Cooler B2-01');
    expect(displayName('Main Lift')).toBe('Main Lift');
    expect(titleCase('water_cooler')).toBe('Water Cooler');
  });

  it('returns a dash for missing dates', () => {
    expect(formatDate(null)).toBe('-');
    expect(formatDate(undefined)).toBe('-');
    expect(formatDate('2026-12-10T00:00:00.000Z')).toMatch(/2026/);
  });
});
