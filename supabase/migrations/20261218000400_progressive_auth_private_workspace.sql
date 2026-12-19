-- BizPoint Phase 3: progressive registration and private workspace ownership.
-- Disable Supabase email confirmations in Auth settings to honor the no-OTP flow.

create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) > 0),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.companies add column owner_contributor_id uuid
  references public.contributors(id) on delete set null;
create index companies_owner_idx on public.companies(owner_contributor_id) where deleted_at is null;

create or replace function public.current_contributor_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select id from public.contributors
  where auth_user_id = (select auth.uid()) and deleted_at is null limit 1;
$$;
revoke all on function public.current_contributor_id() from public;
grant execute on function public.current_contributor_id() to authenticated;

create or replace function public.handle_new_bizpoint_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  contributor_uuid uuid;
  full_name_value text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name','')), '');
  country_value text := upper(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'country_code','')), ''));
begin
  if full_name_value is null then raise exception 'Full name is required'; end if;
  if country_value is null or country_value !~ '^[A-Z]{2}$' then raise exception 'Valid country code required'; end if;
  insert into public.contributors(display_name,auth_user_id,contributor_type)
  values(full_name_value,new.id,'registered')
  on conflict(auth_user_id) do update set display_name=excluded.display_name, contributor_type='registered'
  returning id into contributor_uuid;
  insert into public.user_profiles(user_id,full_name,country_code)
  values(new.id,full_name_value,country_value)
  on conflict(user_id) do update set full_name=excluded.full_name,country_code=excluded.country_code,updated_at=now();
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_bizpoint on auth.users;
create trigger on_auth_user_created_bizpoint after insert on auth.users
for each row execute function public.handle_new_bizpoint_user();

alter table public.user_profiles enable row level security;
create policy "Read own profile" on public.user_profiles for select to authenticated
using (user_id=(select auth.uid()));
create policy "Update own profile" on public.user_profiles for update to authenticated
using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy "Read own contributor" on public.contributors for select to authenticated
using (auth_user_id=(select auth.uid()));

create policy "Read own projects" on public.research_projects for select to authenticated
using (
  created_by=(select public.current_contributor_id())
  and (
    deleted_at is null
    or (status='deleted' and recovery_expires_at is not null and recovery_expires_at > now())
  )
);
create policy "Create own projects" on public.research_projects for insert to authenticated
with check (created_by=(select public.current_contributor_id()));
create policy "Update own projects" on public.research_projects for update to authenticated
using (created_by=(select public.current_contributor_id()))
with check (created_by=(select public.current_contributor_id()));
-- Projects are soft-deleted by updating status, deleted_at and recovery_expires_at.
-- No authenticated DELETE policy is created; permanent deletion is reserved for
-- a trusted retention/recovery process after the recovery window.
create policy "Read own companies" on public.companies for select to authenticated
using (owner_contributor_id=(select public.current_contributor_id()) and deleted_at is null);
create policy "Create own companies" on public.companies for insert to authenticated
with check (owner_contributor_id=(select public.current_contributor_id()));
create policy "Update own companies" on public.companies for update to authenticated
using (owner_contributor_id=(select public.current_contributor_id()))
with check (owner_contributor_id=(select public.current_contributor_id()));

create policy "Read own company aliases" on public.company_aliases for select to authenticated
using (exists(select 1 from public.companies c where c.id=company_id and c.owner_contributor_id=(select public.current_contributor_id())));
create policy "Manage own company aliases" on public.company_aliases for all to authenticated
using (exists(select 1 from public.companies c where c.id=company_id and c.owner_contributor_id=(select public.current_contributor_id())))
with check (exists(select 1 from public.companies c where c.id=company_id and c.owner_contributor_id=(select public.current_contributor_id())));

create policy "Read own project company links" on public.project_companies for select to authenticated
using (exists(select 1 from public.research_projects p where p.id=project_id and p.created_by=(select public.current_contributor_id())));
create policy "Manage own project company links" on public.project_companies for all to authenticated
using (exists(select 1 from public.research_projects p where p.id=project_id and p.created_by=(select public.current_contributor_id())))
with check (
  exists(select 1 from public.research_projects p where p.id=project_id and p.created_by=(select public.current_contributor_id()))
  and exists(select 1 from public.companies c where c.id=company_id and c.owner_contributor_id=(select public.current_contributor_id()))
);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('temporary-reports','temporary-reports',false,52428800,array['application/pdf'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy "Upload to own report folder" on storage.objects for insert to authenticated
with check(bucket_id='temporary-reports' and (storage.foldername(name))[1]=(select auth.uid())::text and lower(storage.extension(name))='pdf');
create policy "Read own report folder" on storage.objects for select to authenticated
using(bucket_id='temporary-reports' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Delete own report folder" on storage.objects for delete to authenticated
using(bucket_id='temporary-reports' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Report, extraction, dataset and research-detail tables remain default-deny until
-- their complete owner-scoped data flows are implemented and tested.
