import { describe, expect, it } from 'vitest';
import { calculateAssetRisk, getRiskLevel } from './calculateRisk';
import { createDemoSeed } from '@/lib/db/demoSeed';

describe('getRiskLevel', () => {
  it('maps score boundaries to low, medium, high, and critical', () => {
    expect(getRiskLevel(0)).toBe('low');
    expect(getRiskLevel(24)).toBe('low');
    expect(getRiskLevel(25)).toBe('medium');
    expect(getRiskLevel(49)).toBe('medium');
    expect(getRiskLevel(50)).toBe('high');
    expect(getRiskLevel(74)).toBe('high');
    expect(getRiskLevel(75)).toBe('critical');
    expect(getRiskLevel(100)).toBe('critical');
  });

  it('clamps out-of-range scores', () => {
    expect(getRiskLevel(-10)).toBe('low');
    expect(getRiskLevel(140)).toBe('critical');
  });
});

describe('calculateAssetRisk', () => {
  it('scores the DEMO Water Cooler (Block B, Floor 2) as high risk with 4 recurring cooling failures', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const seed = createDemoSeed(now);
    const waterCooler = seed.assets.find((a) => a.asset_code === 'DEMO-WC-B2')!;

    const assessment = calculateAssetRisk(
      waterCooler,
      seed.incidents,
      seed.maintenanceRecords,
      now
    );

    expect(assessment.incidents90d).toBe(4);
    expect(assessment.incidents30d).toBe(1);
    expect(assessment.recurringCategories).toEqual([{ category: 'cooling', count: 4 }]);
    expect(assessment.isHighRisk).toBe(true);
    expect(assessment.level).toBe('high');
    expect(assessment.score).toBeGreaterThanOrEqual(50);
    expect(assessment.score).toBeLessThanOrEqual(100);
    expect(assessment.factors).toHaveLength(4);
  });

  it('scores low risk when asset has minimal incidents and current maintenance', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const seed = createDemoSeed(now);
    const ups = seed.assets.find((a) => a.asset_code === 'DEMO-UPS-B1')!;

    const assessment = calculateAssetRisk(
      ups,
      seed.incidents,
      seed.maintenanceRecords,
      now
    );

    expect(assessment.incidents90d).toBe(2);
    expect(assessment.level).toBe('low');
    expect(assessment.isHighRisk).toBe(false);
    expect(assessment.score).toBeLessThan(25);
  });

  it('caps total risk score at 100 under extreme incident load', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const seed = createDemoSeed(now);
    const chiller = seed.assets.find((a) => a.asset_code === 'DEMO-HVAC-A3')!;
    const floodIncidents = Array.from({ length: 15 }, (_, idx) => ({
      ...seed.incidents[0],
      id: `flood-${idx}`,
      asset_id: chiller.id,
      reported_at: new Date(now.getTime() - idx * 86_400_000).toISOString(),
      issue_category: 'cooling' as const,
      severity: 'critical' as const,
    }));

    const assessment = calculateAssetRisk(chiller, floodIncidents, [], now);
    expect(assessment.score).toBe(100);
    expect(assessment.level).toBe('critical');
  });
});
