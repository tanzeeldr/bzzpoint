-- BizPoint Phase 3.2: owner-scoped ledger for temporary PDF objects.
create table public.temporary_report_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  original_filename text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  deleted_at timestamptz,
  constraint temporary_report_path_owner check (storage_path like user_id::text || '/%'),
  constraint temporary_report_filename_nonempty check (length(btrim(original_filename)) > 0)
);
create index temporary_report_uploads_expiry_idx
  on public.temporary_report_uploads(user_id, expires_at)
  where deleted_at is null;
alter table public.temporary_report_uploads enable row level security;
revoke all on public.temporary_report_uploads from anon, public;
grant select, insert, update, delete on public.temporary_report_uploads to authenticated;
create policy "Read own temporary report ledger" on public.temporary_report_uploads
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Create own temporary report ledger" on public.temporary_report_uploads
  for insert to authenticated with check (user_id = (select auth.uid()) and storage_path like (select auth.uid())::text || '/%');
create policy "Update own temporary report ledger" on public.temporary_report_uploads
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and storage_path like (select auth.uid())::text || '/%');
create policy "Delete own temporary report ledger" on public.temporary_report_uploads
  for delete to authenticated using (user_id = (select auth.uid()));
