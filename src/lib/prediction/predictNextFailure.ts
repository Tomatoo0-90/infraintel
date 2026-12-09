import type { FailurePrediction } from '@/lib/types';

const MS_PER_DAY = 86_400_000;

export const PREDICTION_DISCLAIMER =
  'Statistical estimate based on historical incident intervals, not a guarantee.';

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Computes Mean Time Between Failures (MTBF) and a predicted next-failure window
 * from incident timestamps:
 *   predicted next-failure window = lastFailure + MTBF ± sampleStdDev(gaps)
 *
 * Requires at least 3 incidents (2 inter-failure intervals). Fewer than 3 incidents
 * returns "Insufficient history".
 */
export function predictNextFailure(
  incidentDates: Array<string | Date>
): FailurePrediction {
  const parsedDates = incidentDates
    .map((d) => (d instanceof Date ? new Date(d.getTime()) : new Date(d)))
    .filter((d) => Number.isFinite(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  if (parsedDates.length < 3) {
    return {
      status: 'insufficient_history',
      label: 'Insufficient history',
      incidentCount: parsedDates.length,
      mtbfDays: null,
      stdDevDays: null,
      lastFailureAt:
        parsedDates.length > 0 ? parsedDates[parsedDates.length - 1].toISOString() : null,
      predictedWindow: null,
      disclaimer: PREDICTION_DISCLAIMER,
    };
  }

  const gapsDays: number[] = [];
  for (let i = 1; i < parsedDates.length; i += 1) {
    const gap = (parsedDates[i].getTime() - parsedDates[i - 1].getTime()) / MS_PER_DAY;
    gapsDays.push(Math.max(0, gap));
  }

  const meanGap = gapsDays.reduce((sum, g) => sum + g, 0) / gapsDays.length;

  // Sample standard deviation (n - 1); gapsDays.length is >= 2 when incidents >= 3
  const variance =
    gapsDays.reduce((sum, g) => sum + Math.pow(g - meanGap, 2), 0) /
    (gapsDays.length - 1);
  const stdDev = Math.sqrt(variance);

  const lastFailure = parsedDates[parsedDates.length - 1];
  const lastMs = lastFailure.getTime();

  const earliestInDays = Math.max(0, meanGap - stdDev);
  const expectedInDays = meanGap;
  const latestInDays = meanGap + stdDev;

  const earliestAt = new Date(lastMs + earliestInDays * MS_PER_DAY).toISOString();
  const expectedAt = new Date(lastMs + expectedInDays * MS_PER_DAY).toISOString();
  const latestAt = new Date(lastMs + latestInDays * MS_PER_DAY).toISOString();

  return {
    status: 'estimated',
    label: `~${roundToOneDecimal(meanGap)}d MTBF (±${roundToOneDecimal(stdDev)}d)`,
    incidentCount: parsedDates.length,
    mtbfDays: roundToOneDecimal(meanGap),
    stdDevDays: roundToOneDecimal(stdDev),
    lastFailureAt: lastFailure.toISOString(),
    predictedWindow: {
      earliestAt,
      expectedAt,
      latestAt,
      earliestInDaysFromLast: roundToOneDecimal(earliestInDays),
      expectedInDaysFromLast: roundToOneDecimal(expectedInDays),
      latestInDaysFromLast: roundToOneDecimal(latestInDays),
    },
    disclaimer: PREDICTION_DISCLAIMER,
  };
}
