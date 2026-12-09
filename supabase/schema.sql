-- Facility Command Center — Supabase Postgres Schema (Hackathon Scope)
-- Tables: assets, incidents, maintenance_records
-- Intentionally skipped: users, work_orders, activity_logs, risk_assessments

create extension if not exists "pgcrypto";

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  asset_code text not null unique,
  name text not null,
  asset_type text not null,
  building text not null,
  floor text not null,
  location_detail text,
  installed_at timestamptz not null default now(),
  maintenance_interval_days integer not null default 30,
  criticality text not null default 'medium' check (criticality in ('low', 'medium', 'high', 'critical')),
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid references public.assets(id) on delete set null,
  reported_at timestamptz not null default now(),
  reporter_name text,
  raw_description text not null,
  summary text,
  extracted_building text,
  extracted_floor text,
  extracted_asset_type text,
  issue_category text not null default 'other' check (issue_category in ('cooling', 'electrical', 'mechanical', 'plumbing', 'safety', 'other')),
  severity text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
  analysis_status text not null default 'not_analysed' check (analysis_status in ('analysed', 'not_analysed')),
  match_status text not null default 'needs_review' check (match_status in ('matched', 'needs_review')),
  match_reason text,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_incidents_asset_id on public.incidents(asset_id);
create index if not exists idx_incidents_reported_at on public.incidents(reported_at desc);

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  performed_at timestamptz not null default now(),
  maintenance_type text not null check (maintenance_type in ('preventive', 'corrective', 'inspection')),
  notes text not null,
  performed_by text not null,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_maintenance_asset_id on public.maintenance_records(asset_id);
create index if not exists idx_maintenance_performed_at on public.maintenance_records(performed_at desc);

-- Row Level Security: the public (anon/publishable) key may only READ.
-- All writes go through the Next.js server using the secret service-role key.
alter table public.assets enable row level security;
alter table public.incidents enable row level security;
alter table public.maintenance_records enable row level security;

create policy "public read assets" on public.assets for select to anon, authenticated using (true);
create policy "public read incidents" on public.incidents for select to anon, authenticated using (true);
create policy "public read maintenance" on public.maintenance_records for select to anon, authenticated using (true);
