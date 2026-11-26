alter table public.push_subscriptions
  add column if not exists device_id text,
  add column if not exists app_version text,
  add column if not exists device_model text,
  add column if not exists os_version text;

create unique index if not exists push_subscriptions_user_device_uidx
  on public.push_subscriptions (user_id, device_id)
  where device_id is not null;

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);