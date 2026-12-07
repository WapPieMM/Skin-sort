-- Apply once in Supabase SQL Editor to enable silent Skin-sort usage tracking.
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

create index if not exists skin_usage_events_created_at_idx
  on public.skin_usage_events (created_at desc);
create index if not exists skin_usage_events_visitor_created_idx
  on public.skin_usage_events (visitor_id, created_at desc);
create index if not exists skin_usage_events_type_created_idx
  on public.skin_usage_events (event_type, created_at desc);

alter table public.skin_usage_events enable row level security;

-- Only the server-side service_role may write usage events.
revoke all on table public.skin_usage_events from anon, authenticated;
grant insert on table public.skin_usage_events to service_role;
revoke all on sequence public.skin_usage_events_id_seq from anon, authenticated;
grant usage, select on sequence public.skin_usage_events_id_seq to service_role;
