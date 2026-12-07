-- Run this once in Supabase Dashboard > SQL Editor.
-- The bucket is public for image delivery only. Upload authorization is
-- issued by the Vercel server after checking the signed admin session.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'skin-images',
  'skin-images',
  true,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- No anonymous INSERT, UPDATE, or DELETE policy is created.
-- Only the server-side service-role key may create signed upload URLs.


-- Shared hero/skin catalog. The API accesses this table with the server-only
-- Supabase service-role key; no public table policies are created.
create table if not exists public.skin_catalog (
  id integer primary key check (id = 1),
  catalog jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.skin_catalog enable row level security;

-- Silent usage tracking. Writes are accepted only by the Vercel API using
-- the server-side service-role key; no client-facing policies are created.
create table if not exists public.skin_usage_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('page_view', 'skin_grid_export', 'full_poster_export')),
  visitor_id uuid not null,
  session_id uuid not null,
  created_at timestamptz not null default now(),
  path text,
  referrer text,
  skin_count integer not null default 0 check (skin_count between 0 and 1000),
  skins jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  ip_hash text,
  user_agent text
);
create index if not exists skin_usage_events_created_at_idx on public.skin_usage_events (created_at desc);
create index if not exists skin_usage_events_visitor_created_idx on public.skin_usage_events (visitor_id, created_at desc);
create index if not exists skin_usage_events_type_created_idx on public.skin_usage_events (event_type, created_at desc);
alter table public.skin_usage_events enable row level security;

-- Only the server-side service_role may write usage events.
revoke all on table public.skin_usage_events from anon, authenticated;
grant insert on table public.skin_usage_events to service_role;
revoke all on sequence public.skin_usage_events_id_seq from anon, authenticated;
grant usage, select on sequence public.skin_usage_events_id_seq to service_role;
