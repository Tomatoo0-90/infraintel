import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Asset, Incident, MaintenanceRecord } from '@/lib/types';
import { createDemoSeed, type SeedDataset } from './demoSeed';

export type DataSourceMode = 'supabase' | 'demo_local';

const globalForStore = globalThis as unknown as {
  __facilityDemoStore?: SeedDataset;
};

function getLocalDemoStore(): SeedDataset {
  if (!globalForStore.__facilityDemoStore) {
    globalForStore.__facilityDemoStore = createDemoSeed();
  }
  return globalForStore.__facilityDemoStore;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && !url.includes('your-project.supabase.co'));
}

export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getAllData(): Promise<{
  mode: DataSourceMode;
  assets: Asset[];
  incidents: Incident[];
  maintenanceRecords: MaintenanceRecord[];
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    const store = getLocalDemoStore();
    return {
      mode: 'demo_local',
      assets: store.assets,
      incidents: [...store.incidents].sort(
        (a, b) => new Date(b.reported_at).getTime() - new Date(a.reported_at).getTime()
      ),
      maintenanceRecords: [...store.maintenanceRecords].sort(
        (a, b) => new Date(b.performed_at).getTime() - new Date(a.performed_at).getTime()
      ),
    };
  }

  const [assetsRes, incidentsRes, maintRes] = await Promise.all([
    supabase.from('assets').select('*').order('asset_code', { ascending: true }),
    supabase.from('incidents').select('*').order('reported_at', { ascending: false }),
    supabase
      .from('maintenance_records')
      .select('*')
      .order('performed_at', { ascending: false }),
  ]);

  if (assetsRes.error) throw new Error(`Supabase assets error: ${assetsRes.error.message}`);
  if (incidentsRes.error) {
    throw new Error(`Supabase incidents error: ${incidentsRes.error.message}`);
  }
  if (maintRes.error) {
    throw new Error(`Supabase maintenance_records error: ${maintRes.error.message}`);
  }

  return {
    mode: 'supabase',
    assets: (assetsRes.data ?? []) as Asset[],
    incidents: (incidentsRes.data ?? []) as Incident[],
    maintenanceRecords: (maintRes.data ?? []) as MaintenanceRecord[],
  };
}

export async function getAssetBundle(assetId: string): Promise<{
  mode: DataSourceMode;
  asset: Asset | null;
  incidents: Incident[];
  maintenanceRecords: MaintenanceRecord[];
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    const store = getLocalDemoStore();
    const asset = store.assets.find((a) => a.id === assetId) ?? null;
    return {
      mode: 'demo_local',
      asset,
      incidents: store.incidents
        .filter((i) => i.asset_id === assetId)
        .sort((a, b) => new Date(b.reported_at).getTime() - new Date(a.reported_at).getTime()),
      maintenanceRecords: store.maintenanceRecords
        .filter((m) => m.asset_id === assetId)
        .sort((a, b) => new Date(b.performed_at).getTime() - new Date(a.performed_at).getTime()),
    };
  }

  const [assetRes, incidentsRes, maintRes] = await Promise.all([
    supabase.from('assets').select('*').eq('id', assetId).maybeSingle(),
    supabase
      .from('incidents')
      .select('*')
      .eq('asset_id', assetId)
      .order('reported_at', { ascending: false }),
    supabase
      .from('maintenance_records')
      .select('*')
      .eq('asset_id', assetId)
      .order('performed_at', { ascending: false }),
  ]);

  if (assetRes.error) throw new Error(`Supabase asset error: ${assetRes.error.message}`);
  if (incidentsRes.error) {
    throw new Error(`Supabase incidents error: ${incidentsRes.error.message}`);
  }
  if (maintRes.error) {
    throw new Error(`Supabase maintenance_records error: ${maintRes.error.message}`);
  }

  return {
    mode: 'supabase',
    asset: (assetRes.data as Asset | null) ?? null,
    incidents: (incidentsRes.data ?? []) as Incident[],
    maintenanceRecords: (maintRes.data ?? []) as MaintenanceRecord[],
  };
}

export type NewIncidentPayload = Omit<Incident, 'id' | 'created_at'>;

export async function createIncident(payload: NewIncidentPayload): Promise<{
  mode: DataSourceMode;
  incident: Incident;
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    const store = getLocalDemoStore();
    const created: Incident = {
      ...payload,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    store.incidents.unshift(created);
    return { mode: 'demo_local', incident: created };
  }

  const { data, error } = await supabase
    .from('incidents')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    throw new Error(`Supabase insert incident error: ${error.message}`);
  }

  return { mode: 'supabase', incident: data as Incident };
}
