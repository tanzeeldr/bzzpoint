-- BizPoint research platform expansion: Phases 7–12 foundations.
-- Requires Phase 2–6 migrations, including normalized calculation provenance.
-- RLS is owner-scoped; privileged external sync and alert delivery remain server-side.

create table if not exists public.research_note_revisions (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.research_notes(id) on delete restrict,
  version_number integer not null check (version_number > 0),
  title text not null,
  content text not null,
  tags text[] not null default '{}',
  changed_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(note_id,version_number)
);

create table if not exists public.research_annotations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  company_id uuid references public.companies(id) on delete restrict,
  report_id uuid references public.company_reports(id) on delete restrict,
  dataset_version_id uuid references public.dataset_versions(id) on delete restrict,
  financial_figure_id uuid references public.financial_figures(id) on delete restrict,
  page_number integer,
  anchor_excerpt text,
  body text not null,
  resolved_at timestamptz,
  created_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(btrim(body)) > 0),
  check (page_number is null or page_number > 0),
  check (report_id is not null or financial_figure_id is not null or (company_id is null and dataset_version_id is null))
);

create table if not exists public.research_watchlists (
  id uuid primary key default gen_random_uuid(),
  owner_contributor_id uuid not null references public.contributors(id) on delete restrict,
  name text not null,
  description text not null default '',
  visibility text not null default 'private' check (visibility in ('private','project')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (length(btrim(name)) > 0)
);

create table if not exists public.research_watchlist_items (
  id uuid primary key default gen_random_uuid(),
  watchlist_id uuid not null references public.research_watchlists(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  added_by uuid references public.contributors(id) on delete set null,
  thesis_note text not null default '',
  added_at timestamptz not null default now(),
  unique(watchlist_id,company_id)
);

create table if not exists public.saved_comparisons (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  name text not null,
  company_ids uuid[] not null,
  metric_codes text[] not null default '{}',
  period_start date,
  period_end date,
  created_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(btrim(name)) > 0),
  check (cardinality(company_ids) between 2 and 10),
  check (period_start is null or period_end is null or period_end >= period_start)
);

create table if not exists public.external_company_identifiers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  provider text not null,
  identifier_type text not null,
  identifier_value text not null,
  exchange_code text,
  provider_metadata jsonb not null default '{}'::jsonb,
  user_confirmed boolean not null default false,
  created_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(company_id,provider,identifier_type,identifier_value),
  check (length(btrim(provider)) > 0 and length(btrim(identifier_value)) > 0),
  check (jsonb_typeof(provider_metadata)='object')
);

create table if not exists public.market_data_observations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  provider text not null,
  observation_type text not null,
  observed_at timestamptz not null,
  value numeric(24,6),
  currency char(3),
  source_url text,
  metadata jsonb not null default '{}'::jsonb,
  retrieved_at timestamptz not null default now(),
  check (jsonb_typeof(metadata)='object'),
  check (currency is null or currency ~ '^[A-Z]{3}$')
);

create table if not exists public.research_alert_rules (
  id uuid primary key default gen_random_uuid(),
  owner_contributor_id uuid not null references public.contributors(id) on delete restrict,
  company_id uuid references public.companies(id) on delete restrict,
  metric_code text references public.metric_definitions(code) on delete restrict,
  rule_type text not null check (rule_type in ('value_above','value_below','change_percent_above','change_percent_below','new_report')),
  threshold numeric(24,6),
  is_active boolean not null default true,
  last_evaluated_at timestamptz,
  created_at timestamptz not null default now(),
  check ((rule_type='new_report' and threshold is null) or (rule_type<>'new_report' and threshold is not null))
);

create table if not exists public.research_alert_events (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid not null references public.research_alert_rules(id) on delete restrict,
  company_id uuid references public.companies(id) on delete restrict,
  event_key text not null unique,
  title text not null,
  detail text not null,
  evidence jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  read_at timestamptz,
  check (jsonb_typeof(evidence)='object')
);

create table if not exists public.research_export_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_contributor_id uuid not null references public.contributors(id) on delete restrict,
  project_id uuid references public.research_projects(id) on delete set null,
  export_type text not null check (export_type in ('csv','xlsx','pdf','json')),
  status text not null default 'queued' check (status in ('queued','processing','ready','failed','expired')),
  request_snapshot jsonb not null default '{}'::jsonb,
  storage_path text,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  expires_at timestamptz,
  check (jsonb_typeof(request_snapshot)='object')
);

create table if not exists public.research_activity_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.research_projects(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  actor_contributor_id uuid references public.contributors(id) on delete set null,
  event_type text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(metadata)='object')
);

create index if not exists research_note_revisions_note_idx on public.research_note_revisions(note_id,version_number desc);
create index if not exists research_annotations_project_time_idx on public.research_annotations(project_id,created_at desc);
create index if not exists research_watchlists_owner_idx on public.research_watchlists(owner_contributor_id) where deleted_at is null;
create index if not exists research_watchlist_items_company_idx on public.research_watchlist_items(company_id);
create index if not exists external_company_identifiers_lookup_idx on public.external_company_identifiers(provider,identifier_type,identifier_value);
create index if not exists market_data_observations_company_time_idx on public.market_data_observations(company_id,observation_type,observed_at desc);
create index if not exists research_alert_rules_owner_active_idx on public.research_alert_rules(owner_contributor_id) where is_active;
create index if not exists research_alert_events_owner_time_idx on public.research_alert_events(rule_id,occurred_at desc);
create index if not exists research_export_jobs_owner_time_idx on public.research_export_jobs(owner_contributor_id,created_at desc);
create index if not exists research_activity_events_project_time_idx on public.research_activity_events(project_id,created_at desc);

do $$
declare t text;
begin
 foreach t in array array['research_note_revisions','research_annotations','research_watchlists','research_watchlist_items','saved_comparisons','external_company_identifiers','market_data_observations','research_alert_rules','research_alert_events','research_export_jobs','research_activity_events']
 loop execute format('alter table public.%I enable row level security',t); end loop;
end $$;

create policy "Read note revisions in owned projects" on public.research_note_revisions for select to authenticated
using (exists(select 1 from public.research_notes n join public.research_projects p on p.id=n.project_id where n.id=note_id and p.created_by=(select public.current_contributor_id()) and p.deleted_at is null));
create policy "Read annotations in owned projects" on public.research_annotations for select to authenticated
using (exists(select 1 from public.research_projects p where p.id=project_id and p.created_by=(select public.current_contributor_id()) and p.deleted_at is null));
create policy "Manage own watchlists" on public.research_watchlists for all to authenticated
using(owner_contributor_id=(select public.current_contributor_id())) with check(owner_contributor_id=(select public.current_contributor_id()));
create policy "Manage items in own watchlists" on public.research_watchlist_items for all to authenticated
using(exists(select 1 from public.research_watchlists w where w.id=watchlist_id and w.owner_contributor_id=(select public.current_contributor_id())))
with check(exists(select 1 from public.research_watchlists w where w.id=watchlist_id and w.owner_contributor_id=(select public.current_contributor_id())));
create policy "Manage saved comparisons in owned projects" on public.saved_comparisons for all to authenticated
using(exists(select 1 from public.research_projects p where p.id=project_id and p.created_by=(select public.current_contributor_id()) and p.deleted_at is null))
with check(exists(select 1 from public.research_projects p where p.id=project_id and p.created_by=(select public.current_contributor_id()) and p.deleted_at is null));
create policy "Read external identifiers for owned companies" on public.external_company_identifiers for select to authenticated
using(exists(select 1 from public.companies c where c.id=company_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));
create policy "Read market observations for owned companies" on public.market_data_observations for select to authenticated
using(exists(select 1 from public.companies c where c.id=company_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));
create policy "Manage own alert rules" on public.research_alert_rules for all to authenticated
using(owner_contributor_id=(select public.current_contributor_id())) with check(owner_contributor_id=(select public.current_contributor_id()));
create policy "Read events for own alert rules" on public.research_alert_events for select to authenticated
using(exists(select 1 from public.research_alert_rules r where r.id=rule_id and r.owner_contributor_id=(select public.current_contributor_id())));
create policy "Manage own export jobs" on public.research_export_jobs for all to authenticated
using(owner_contributor_id=(select public.current_contributor_id())) with check(owner_contributor_id=(select public.current_contributor_id()));
create policy "Read activity in owned projects" on public.research_activity_events for select to authenticated
using(project_id is null or exists(select 1 from public.research_projects p where p.id=project_id and p.created_by=(select public.current_contributor_id()) and p.deleted_at is null));

create trigger research_annotations_set_updated_at before update on public.research_annotations for each row execute function public.set_updated_at();
create trigger research_watchlists_set_updated_at before update on public.research_watchlists for each row execute function public.set_updated_at();
create trigger saved_comparisons_set_updated_at before update on public.saved_comparisons for each row execute function public.set_updated_at();

create or replace function public.snapshot_research_note_revision()
returns trigger language plpgsql security definer set search_path=public as $$
declare next_version integer;
begin
 if tg_op='INSERT' then next_version:=1;
 else
   if new.title is not distinct from old.title and new.content is not distinct from old.content and new.tags is not distinct from old.tags then return new; end if;
   select coalesce(max(version_number),0)+1 into next_version from public.research_note_revisions where note_id=old.id;
 end if;
 insert into public.research_note_revisions(note_id,version_number,title,content,tags,changed_by)
 values(new.id,next_version,new.title,new.content,new.tags,new.created_by);
 return new;
end $$;
create trigger research_notes_revision_snapshot after insert or update on public.research_notes for each row execute function public.snapshot_research_note_revision();

comment on table public.external_company_identifiers is 'User-confirmed external identity mappings. OpenFIGI matches are suggestions until explicitly selected.';
comment on table public.market_data_observations is 'Timestamped third-party observations; never mixed with audited financial-statement figures.';
comment on table public.research_alert_events is 'Server-generated alert events. Client users may read but cannot forge alert delivery.';
comment on table public.research_export_jobs is 'Export job metadata; trusted workers own file generation and expiry.';
