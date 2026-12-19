-- BizPoint Phase 5: validation evidence and immutable approved datasets.
-- Browser clients receive owner-scoped reads only. Validation writes and approval
-- transitions remain trusted-server responsibilities.

create table public.dataset_validation_runs (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.company_reports(id) on delete restrict,
  extraction_job_id uuid references public.extraction_jobs(id) on delete set null,
  dataset_version_id uuid references public.dataset_versions(id) on delete restrict,
  policy_version text not null,
  validation_status text not null check (validation_status in ('passed','blocked','warnings')),
  blocking_count integer not null default 0 check (blocking_count >= 0),
  warning_count integer not null default 0 check (warning_count >= 0),
  info_count integer not null default 0 check (info_count >= 0),
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary)='object'),
  executed_at timestamptz not null default now(),
  executed_by uuid references public.contributors(id) on delete set null,
  constraint validation_run_policy_nonempty check (length(btrim(policy_version))>0)
);

create table public.dataset_validation_findings (
  id uuid primary key default gen_random_uuid(),
  validation_run_id uuid not null references public.dataset_validation_runs(id) on delete cascade,
  finding_code text not null,
  severity text not null check (severity in ('blocking','warning','info')),
  title text not null,
  message text not null,
  metric_code text references public.metric_definitions(code) on delete restrict,
  context jsonb not null default '{}'::jsonb check (jsonb_typeof(context)='object'),
  created_at timestamptz not null default now(),
  constraint validation_finding_code_nonempty check (length(btrim(finding_code))>0),
  constraint validation_finding_title_nonempty check (length(btrim(title))>0)
);

create index dataset_validation_runs_report_time_idx on public.dataset_validation_runs(report_id,executed_at desc);
create index dataset_validation_runs_version_idx on public.dataset_validation_runs(dataset_version_id) where dataset_version_id is not null;
create index dataset_validation_findings_run_severity_idx on public.dataset_validation_findings(validation_run_id,severity);

alter table public.dataset_validation_runs enable row level security;
alter table public.dataset_validation_findings enable row level security;

create policy "Read own dataset validation runs" on public.dataset_validation_runs for select to authenticated
using (exists (select 1 from public.company_reports r join public.companies c on c.id=r.company_id
  where r.id=report_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));

create policy "Read own dataset validation findings" on public.dataset_validation_findings for select to authenticated
using (exists (select 1 from public.dataset_validation_runs v join public.company_reports r on r.id=v.report_id
  join public.companies c on c.id=r.company_id
  where v.id=validation_run_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));

create unique index dataset_versions_one_approved_per_report_idx
  on public.dataset_versions(report_id) where status='approved';

create or replace function public.guard_approved_dataset_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' then
    if old.status in ('approved','superseded') then
      raise exception 'Approved dataset versions are immutable; create a new version instead' using errcode='55000';
    end if;
    return old;
  end if;
  if old.status in ('approved','superseded') then
    if new.id is distinct from old.id
      or new.report_id is distinct from old.report_id
      or new.version_number is distinct from old.version_number
      or new.extraction_job_id is distinct from old.extraction_job_id
      or new.approval_method is distinct from old.approval_method
      or new.validation_summary is distinct from old.validation_summary
      or new.approval_policy_version is distinct from old.approval_policy_version
      or new.approved_by is distinct from old.approved_by
      or new.approved_at is distinct from old.approved_at
      or new.supersedes_version_id is distinct from old.supersedes_version_id
      or new.created_at is distinct from old.created_at
      or not (old.status='approved' and new.status='superseded')
    then
      raise exception 'Approved dataset versions are immutable; only superseding is permitted' using errcode='55000';
    end if;
  end if;
  return new;
end;
$$;

create trigger dataset_versions_immutable_guard before update or delete on public.dataset_versions
for each row execute function public.guard_approved_dataset_version();

create or replace function public.guard_financial_figure_mutation()
returns trigger language plpgsql set search_path = '' as $
declare
  old_status public.dataset_status;
  new_status public.dataset_status;
begin
  if tg_op in ('UPDATE','DELETE') then
    select status into old_status from public.dataset_versions where id=old.dataset_version_id;
    if old_status in ('approved','superseded') then
      raise exception 'Financial figures in an approved dataset are immutable; create a corrected dataset version' using errcode='55000';
    end if;
  end if;
  if tg_op in ('INSERT','UPDATE') then
    select status into new_status from public.dataset_versions where id=new.dataset_version_id;
    if new_status in ('approved','superseded') then
      raise exception 'Financial figures in an approved dataset are immutable; create a corrected dataset version' using errcode='55000';
    end if;
    return new;
  end if;
  return old;
end;
$;

create trigger financial_figures_immutable_guard before insert or update or delete on public.financial_figures
for each row execute function public.guard_financial_figure_mutation();

create or replace function public.require_validation_before_dataset_approval()
returns trigger language plpgsql set search_path = '' as $$
declare
  latest_run public.dataset_validation_runs%rowtype;
begin
  if new.status='approved' and old.status is distinct from 'approved' then
    select * into latest_run from public.dataset_validation_runs
      where dataset_version_id=new.id order by executed_at desc limit 1;
    if not found or latest_run.blocking_count>0 or latest_run.validation_status='blocked' then
      raise exception 'A passing validation run with no blocking findings is required before dataset approval' using errcode='23514';
    end if;
    if latest_run.warning_count>0 and new.approval_method is distinct from 'manual' then
      raise exception 'Datasets with validation warnings require manual approval' using errcode='23514';
    end if;
    if new.approval_policy_version is distinct from latest_run.policy_version then
      raise exception 'Dataset approval policy version must match the latest validation run' using errcode='23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger dataset_approval_validation_gate before update of status on public.dataset_versions
for each row execute function public.require_validation_before_dataset_approval();

create or replace function public.reject_validation_evidence_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Validation evidence is append-only' using errcode='55000';
end;
$$;

create trigger dataset_validation_runs_append_only
before update or delete on public.dataset_validation_runs
for each row execute function public.reject_validation_evidence_mutation();

create trigger dataset_validation_findings_append_only
before update or delete on public.dataset_validation_findings
for each row execute function public.reject_validation_evidence_mutation();

comment on table public.dataset_validation_runs is 'Append-only deterministic data-governance validation runs. Writes are trusted-server only.';
comment on table public.dataset_validation_findings is 'Append-only findings emitted by a versioned validation policy. Writes are trusted-server only.';
