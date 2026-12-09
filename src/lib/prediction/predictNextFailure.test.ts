import { describe, expect, it } from 'vitest';
import { PREDICTION_DISCLAIMER, predictNextFailure } from './predictNextFailure';

describe('predictNextFailure', () => {
  it('returns "Insufficient history" when fewer than 3 incidents exist', () => {
    const zero = predictNextFailure([]);
    expect(zero.status).toBe('insufficient_history');
    expect(zero.label).toBe('Insufficient history');
    expect(zero.predictedWindow).toBeNull();
    expect(zero.disclaimer).toBe(PREDICTION_DISCLAIMER);

    const two = predictNextFailure([
      '2026-10-01T00:00:00Z',
      '2026-11-01T00:00:00Z',
    ]);
    expect(two.status).toBe('insufficient_history');
    expect(two.label).toBe('Insufficient history');
    expect(two.incidentCount).toBe(2);
    expect(two.mtbfDays).toBeNull();
    expect(two.stdDevDays).toBeNull();
    expect(two.lastFailureAt).toBe('2026-11-01T00:00:00.000Z');
  });

  it('computes MTBF, sample standard deviation, and next-failure window for >= 3 incidents', () => {
    // Unsorted dates: Oct 1, Oct 21 (gap 20d), Nov 14 (gap 24d)
    // Mean gap = 22d; sample stdDev = sqrt(((20-22)^2 + (24-22)^2)/(2-1)) = sqrt(8) ~= 2.828d
    const prediction = predictNextFailure([
      '2026-11-14T00:00:00Z',
      '2026-10-01T00:00:00Z',
      '2026-10-21T00:00:00Z',
    ]);

    expect(prediction.status).toBe('estimated');
    expect(prediction.incidentCount).toBe(3);
    expect(prediction.mtbfDays).toBe(22);
    expect(prediction.stdDevDays).toBe(2.8);
    expect(prediction.lastFailureAt).toBe('2026-11-14T00:00:00.000Z');
    expect(prediction.disclaimer).toContain('Statistical estimate');
    expect(prediction.disclaimer.toLowerCase()).toContain('not a guarantee');

    expect(prediction.predictedWindow).not.toBeNull();
    expect(prediction.predictedWindow!.expectedInDaysFromLast).toBe(22);
    expect(prediction.predictedWindow!.earliestInDaysFromLast).toBe(19.2);
    expect(prediction.predictedWindow!.latestInDaysFromLast).toBe(24.8);
  });

  it('handles equal gaps with zero standard deviation', () => {
    const prediction = predictNextFailure([
      '2026-09-01T00:00:00Z',
      '2026-09-16T00:00:00Z',
      '2026-10-01T00:00:00Z',
      '2026-10-16T00:00:00Z',
    ]);

    expect(prediction.status).toBe('estimated');
    expect(prediction.mtbfDays).toBe(15);
    expect(prediction.stdDevDays).toBe(0);
    expect(prediction.predictedWindow!.earliestAt).toBe(
      prediction.predictedWindow!.latestAt
    );
  });
});
