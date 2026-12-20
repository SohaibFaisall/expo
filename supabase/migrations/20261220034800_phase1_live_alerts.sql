-- Phase 1: devices, alerts, responses + live alerts via Realtime.
-- Applied to project ymrghuabxphxakzfuhui (safezone-alerts, ap-south-1).
-- Clients use the publishable key. They may READ alerts; devices and
-- responses are written only through SECURITY DEFINER functions.
-- NOTE: register_device / respond_to_alert are callable without sign-in on
-- purpose for Phase 1 (no login yet). Phase 6 replaces this with anonymous
-- auth + RLS tied to auth.uid().

create table public.devices (
  id            uuid primary key,
  platform      text not null check (platform in ('ios', 'android', 'web')),
  label         text,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

create table public.alerts (
  id          uuid primary key default gen_random_uuid(),
  severity    text not null check (severity in ('info', 'warning', 'critical')),
  title       text not null check (char_length(title) between 1 and 80),
  message     text not null check (char_length(message) between 1 and 500),
  is_drill    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.responses (
  id          uuid primary key default gen_random_uuid(),
  alert_id    uuid not null references public.alerts(id) on delete cascade,
  device_id   uuid not null references public.devices(id) on delete cascade,
  state       text not null check (state in ('safe', 'help')),
  created_at  timestamptz not null default now(),
  unique (alert_id, device_id)
);

create index responses_alert_id_idx on public.responses (alert_id);
create index responses_device_id_idx on public.responses (device_id);
create index alerts_created_at_idx on public.alerts (created_at desc);

alter table public.devices   enable row level security;
alter table public.alerts    enable row level security;
alter table public.responses enable row level security;

-- Alerts: readable by app clients; no client inserts (admin path comes in Phase 4).
revoke all on public.alerts from anon, authenticated;
grant select on public.alerts to anon, authenticated;
create policy "alerts are readable by app clients"
  on public.alerts for select to anon, authenticated using (true);

-- Devices / responses: no direct client access.
revoke all on public.devices   from anon, authenticated;
revoke all on public.responses from anon, authenticated;

create function public.register_device(p_id uuid, p_platform text, p_label text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.devices (id, platform, label)
  values (p_id, p_platform, left(p_label, 60))
  on conflict (id) do update
    set platform = excluded.platform,
        label = excluded.label,
        last_seen_at = now();
$$;

create function public.respond_to_alert(p_alert_id uuid, p_device_id uuid, p_state text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.responses (alert_id, device_id, state)
  values (p_alert_id, p_device_id, p_state)
  on conflict (alert_id, device_id) do update
    set state = excluded.state,
        created_at = now();
$$;

revoke execute on function public.register_device(uuid, text, text) from public;
revoke execute on function public.respond_to_alert(uuid, uuid, text) from public;
grant execute on function public.register_device(uuid, text, text) to anon, authenticated;
grant execute on function public.respond_to_alert(uuid, uuid, text) to anon, authenticated;

-- Live alerts.
alter publication supabase_realtime add table public.alerts;
