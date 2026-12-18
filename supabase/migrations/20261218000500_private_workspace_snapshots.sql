-- BizPoint Phase 3.1: private cloud workspace snapshot.
-- Stores the existing nested research model per authenticated user while the
-- normalized financial tables are brought online in a later migration.
create table public.workspace_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{"projects":[],"companies":[]}'::jsonb,
  schema_version integer not null default 1 check (schema_version >= 1),
  updated_at timestamptz not null default now(),
  constraint workspace_payload_is_object check (jsonb_typeof(payload) = 'object'),
  constraint workspace_payload_has_collections check (
    payload ? 'projects' and jsonb_typeof(payload->'projects') = 'array'
    and payload ? 'companies' and jsonb_typeof(payload->'companies') = 'array'
  )
);
alter table public.workspace_snapshots enable row level security;
revoke all on public.workspace_snapshots from anon, public;
grant select, insert, update on public.workspace_snapshots to authenticated;
create policy "Read own workspace snapshot" on public.workspace_snapshots
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Create own workspace snapshot" on public.workspace_snapshots
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Update own workspace snapshot" on public.workspace_snapshots
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create trigger workspace_snapshots_set_updated_at
  before update on public.workspace_snapshots
  for each row execute function public.set_updated_at();
