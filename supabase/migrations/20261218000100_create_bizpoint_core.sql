-- BizPoint Phase 2 / migration 001
-- Core identity, access, research workspace, shared company library and reports.
-- RLS is enabled in migration 003; no permissive policies are created here.

create extension if not exists pgcrypto;

create type public.contributor_type as enum ('anonymous', 'registered', 'system');
create type public.project_visibility as enum ('public', 'unlisted');
create type public.project_status as enum ('active', 'archived', 'deleted');
create type public.access_token_type as enum ('unlisted_view', 'project_edit', 'project_recovery', 'admin_recovery');
create type public.company_alias_type as enum ('former_name', 'abbreviation', 'local_name', 'ticker', 'other');
create type public.document_storage_status as enum ('pending_upload', 'uploaded', 'processing', 'delete_pending', 'deleted', 'failed');
create type public.report_type as enum ('annual', 'interim', 'quarterly', 'half_year', 'sustainability', 'other');
create type public.reporting_basis as enum ('consolidated', 'standalone');
create type public.report_status as enum ('registered', 'processing', 'available', 'failed', 'archived');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.contributors (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  contributor_type public.contributor_type not null default 'anonymous',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint contributors_display_name_nonempty check (display_name is null or length(btrim(display_name)) > 0)
);

create table public.research_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text,
  tags text[] not null default '{}',
  visibility public.project_visibility not null default 'public',
  public_slug text unique,
  status public.project_status not null default 'active',
  created_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  deleted_at timestamptz,
  recovery_expires_at timestamptz,
  constraint research_projects_name_nonempty check (length(btrim(name)) > 0),
  constraint research_projects_slug_format check (public_slug is null or public_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint research_projects_status_timestamps check (
    (status <> 'archived' or archived_at is not null) and
    (status <> 'deleted' or deleted_at is not null)
  )
);

create table public.access_tokens (
  id uuid primary key default gen_random_uuid(),
  contributor_id uuid references public.contributors(id) on delete set null,
  project_id uuid references public.research_projects(id) on delete cascade,
  token_hash text not null unique,
  token_type public.access_token_type not null,
  scopes text[] not null default '{}',
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint access_tokens_hash_nonempty check (length(token_hash) >= 32),
  constraint access_tokens_project_scope check (
    token_type = 'admin_recovery' or project_id is not null
  )
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null,
  symbol text,
  exchange text,
  sector text,
  industry text,
  country_code char(2),
  default_currency char(3),
  website_url text,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint companies_name_nonempty check (length(btrim(name)) > 0),
  constraint companies_normalized_name_nonempty check (length(btrim(normalized_name)) > 0),
  constraint companies_country_code_format check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  constraint companies_currency_format check (default_currency is null or default_currency ~ '^[A-Z]{3}$')
);

create table public.company_aliases (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  alias text not null,
  normalized_alias text not null,
  alias_type public.company_alias_type not null default 'other',
  created_at timestamptz not null default now(),
  constraint company_aliases_alias_nonempty check (length(btrim(alias)) > 0),
  constraint company_aliases_normalized_nonempty check (length(btrim(normalized_alias)) > 0)
);

create table public.project_companies (
  project_id uuid not null references public.research_projects(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  linked_by uuid references public.contributors(id) on delete set null,
  linked_at timestamptz not null default now(),
  primary key (project_id, company_id)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  storage_bucket text not null default 'temporary-reports',
  storage_path text not null unique,
  mime_type text not null,
  file_size_bytes bigint not null,
  checksum_sha256 text,
  storage_status public.document_storage_status not null default 'pending_upload',
  uploaded_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz,
  deleted_at timestamptz,
  deletion_error text,
  constraint documents_filename_nonempty check (length(btrim(filename)) > 0),
  constraint documents_storage_path_nonempty check (length(btrim(storage_path)) > 0),
  constraint documents_pdf_only check (lower(mime_type) = 'application/pdf'),
  constraint documents_positive_size check (file_size_bytes > 0),
  constraint documents_sha256_format check (checksum_sha256 is null or checksum_sha256 ~ '^[a-fA-F0-9]{64}$')
);

create table public.company_reports (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  document_id uuid references public.documents(id) on delete set null,
  report_title text,
  report_type public.report_type not null,
  fiscal_year integer,
  period_start date,
  period_end date not null,
  reporting_basis public.reporting_basis not null,
  currency char(3),
  unit_scale text not null default 'units',
  filing_date date,
  is_restated boolean not null default false,
  status public.report_status not null default 'registered',
  created_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint company_reports_period_valid check (period_start is null or period_end > period_start),
  constraint company_reports_fiscal_year_valid check (fiscal_year is null or fiscal_year between 1900 and 2200),
  constraint company_reports_currency_format check (currency is null or currency ~ '^[A-Z]{3}$'),
  constraint company_reports_unit_scale_valid check (unit_scale in ('units', 'thousands', 'millions', 'billions', 'other'))
);

create trigger contributors_set_updated_at before update on public.contributors
for each row execute function public.set_updated_at();
create trigger research_projects_set_updated_at before update on public.research_projects
for each row execute function public.set_updated_at();
create trigger companies_set_updated_at before update on public.companies
for each row execute function public.set_updated_at();
create trigger company_reports_set_updated_at before update on public.company_reports
for each row execute function public.set_updated_at();
