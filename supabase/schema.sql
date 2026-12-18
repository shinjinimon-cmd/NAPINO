-- Run once in Supabase → SQL Editor.
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  image_path text,
  data jsonb not null,
  copied text[] not null default '{}',
  done boolean not null default false
);

-- Soft delete: the row stays, with who-knows-why, and can be restored.
alter table public.scans add column if not exists deleted_at timestamptz;
alter table public.scans add column if not exists delete_reason text;

create index if not exists scans_created_at_idx on public.scans (created_at desc);

-- RLS on with no policies: only the server (service role key) can read/write.
alter table public.scans enable row level security;
grant select, insert, update, delete on public.scans to service_role;

-- Team-wide settings (one row per setting), e.g. show_webcam_on_phone.
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;
grant select, insert, update, delete on public.settings to service_role;

-- Private bucket for the invoice photos.
insert into storage.buckets (id, name, public)
values ('scans', 'scans', false)
on conflict (id) do nothing;
