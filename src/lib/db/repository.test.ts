import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createIncident, getAllData, getAssetBundle, invalidateDataCache } from './repository';

describe('repository (built-in demo store)', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
    invalidateDataCache();
  });

  it('loads labelled demo data sorted newest first', async () => {
    const data = await getAllData();
    expect(data.mode).toBe('demo_local');
    expect(data.assets.length).toBeGreaterThan(0);
    expect(data.assets.every((a) => a.is_demo)).toBe(true);
    const times = data.incidents.map((i) => new Date(i.reported_at).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('returns one asset with only its own history, or null for unknown ids', async () => {
    const { assets } = await getAllData();
    const bundle = await getAssetBundle(assets[0].id);
    expect(bundle.asset?.id).toBe(assets[0].id);
    expect(bundle.incidents.every((i) => i.asset_id === assets[0].id)).toBe(true);
    expect(bundle.maintenanceRecords.every((m) => m.asset_id === assets[0].id)).toBe(true);
    expect((await getAssetBundle('not-a-real-id')).asset).toBeNull();
  });

  it('makes a new incident visible immediately (write invalidates the cache)', async () => {
    const before = (await getAllData()).incidents.length;
    const { assets } = await getAllData();
    const { incident } = await createIncident({
      asset_id: assets[0].id,
      reported_at: new Date().toISOString(),
      reporter_name: 'Test',
      raw_description: 'Cache invalidation check',
      summary: null,
      extracted_building: null,
      extracted_floor: null,
      extracted_asset_type: null,
      issue_category: 'other',
      severity: 'low',
      analysis_status: 'not_analysed',
      match_status: 'needs_review',
      match_reason: null,
      is_demo: false,
    });
    const after = await getAllData();
    expect(after.incidents.length).toBe(before + 1);
    expect(after.incidents[0].id).toBe(incident.id);
  });
});
