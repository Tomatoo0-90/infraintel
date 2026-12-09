import { describe, expect, it } from 'vitest';
import { createDemoSeed } from '@/lib/db/demoSeed';
import {
  assetDataUsesFloor1ForGround,
  matchAssetDeterministically,
  normalizeFloor,
} from './matchAsset';

describe('matchAssetDeterministically', () => {
  const { assets } = createDemoSeed(new Date('2026-12-09T12:00:00Z'));

  it('produces a high-confidence match when building, floor, and asset type align', () => {
    const res = matchAssetDeterministically(
      {
        rawDescription: 'Water cooler in Block B 2nd floor is not cooling water.',
        building: 'Block B',
        floor: 'Floor 2',
        assetType: 'water_cooler',
      },
      assets
    );

    expect(res.matchedAssetId).toBe('11111111-1111-4111-8111-111111111101');
    expect(res.confidence).toBe('high');
    expect(res.matchStatus).toBe('matched');
    expect(res.needsReview).toBe(false);
  });

  it('flags uncertain partial matches as needsReview = true', () => {
    const res = matchAssetDeterministically(
      {
        rawDescription: 'Strange noise heard somewhere in Block A.',
        building: 'Block A',
        floor: null,
        assetType: null,
      },
      assets
    );

    expect(res.needsReview).toBe(true);
    expect(res.matchStatus).toBe('needs_review');
    expect(res.reason.toLowerCase()).toContain('needs review');
  });

  it('flags unmatched reports with needsReview = true and matchedAssetId = null', () => {
    const res = matchAssetDeterministically(
      {
        rawDescription: 'Parking gate boom arm stuck in Block Z rooftop.',
        building: 'Block Z',
        floor: 'Roof',
        assetType: 'gate',
      },
      assets
    );

    expect(res.matchedAssetId).toBeNull();
    expect(res.confidence).toBe('none');
    expect(res.matchStatus).toBe('needs_review');
    expect(res.needsReview).toBe(true);
  });

  it('normalises floor variants ("second floor", "2nd floor", "floor 2", "2") to "Floor 2" and matches DEMO-WC-B2', () => {
    expect(normalizeFloor('second floor')).toBe('Floor 2');
    expect(normalizeFloor('2nd floor')).toBe('Floor 2');
    expect(normalizeFloor('floor 2')).toBe('Floor 2');
    expect(normalizeFloor('2')).toBe('Floor 2');

    const res = matchAssetDeterministically(
      {
        rawDescription: 'water cooler on Block B second floor is leaking',
      },
      assets
    );

    expect(res.matchedAssetId).toBe('11111111-1111-4111-8111-111111111101');
    expect(res.matchStatus).toBe('matched');
    expect(res.needsReview).toBe(false);
  });

  it('maps "ground floor" and "G" to "Floor 1" only when asset data uses Floor 1 for ground level', () => {
    expect(assetDataUsesFloor1ForGround(assets)).toBe(true);
    expect(normalizeFloor('ground floor', { groundMapsToFloor1: true })).toBe('Floor 1');
    expect(normalizeFloor('G', { groundMapsToFloor1: true })).toBe('Floor 1');

    const assetsWithFloor0 = [
      ...assets,
      {
        ...assets[0],
        id: '11111111-1111-4111-8111-111111111199',
        asset_code: 'DEMO-G0',
        floor: 'Floor 0',
      },
    ];
    expect(assetDataUsesFloor1ForGround(assetsWithFloor0)).toBe(false);
    expect(normalizeFloor('ground floor', { groundMapsToFloor1: false })).toBe('Floor 0');
    expect(normalizeFloor('G', { groundMapsToFloor1: false })).toBe('Floor 0');
  });

  it('uses plain hyphen "-" instead of em dash in uncertain match_reason strings', () => {
    const res = matchAssetDeterministically(
      {
        rawDescription: 'Strange noise heard somewhere in Block A.',
        building: 'Block A',
      },
      assets
    );

    expect(res.reason).toContain('Uncertain match - needs review.');
    expect(res.reason).not.toContain('\u2014');
    expect(res.reason).not.toContain('â');
  });
});
