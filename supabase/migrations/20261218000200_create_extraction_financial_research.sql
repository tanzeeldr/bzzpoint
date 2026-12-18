-- BizPoint Phase 2 / migration 002
-- Extraction evidence, immutable dataset versions, calculations, research notes and governance.

create type public.extraction_job_status as enum (
  'queued', 'uploading', 'uploaded', 'classifying', 'ocr_processing',
  'ai_processing', 'validating', 'needs_review', 'approved', 'failed',
  'cleaning', 'completed'
);
create type public.extraction_page_status as enum ('native_text', 'ocr_completed', 'failed', 'skipped');
create type public.candidate_validation_status as enum ('pending', 'passed', 'warning', 'failed', 'needs_review');
create type public.metric_category as enum ('balance_sheet', 'income_statement', 'cash_flow', 'segment', 'other');
create type public.metric_unit_type as enum ('currency', 'percentage', 'count', 'per_share', 'days', 'multiple', 'text');
create type public.dataset_status as enum ('draft', 'processing', 'approved', 'rejected', 'superseded');
create type public.approval_method as enum ('automatic', 'manual');
create type public.figure_entry_method as enum ('ai', 'ocr', 'manual', 'calculated', 'imported');
create type public.deletion_status as enum ('pending', 'recoverable', 'purging', 'purged', 'blocked', 'failed');

create table public.extraction_jobs (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.company_reports(id) on delete restrict,
  attempt_number integer not null default 1,
  idempotency_key text not null unique,
  status public.extraction_job_status not null default 'queued',
  ocr_provider text,
  ocr_model_version text,
  ai_provider text,
  ai_model_version text,
  prompt_version text,
  worker_id text,
  locked_at timestamptz,
  heartbeat_at timestamptz,
  retry_count integer not null default 0,
  error_code text,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint extraction_jobs_attempt_positive check (attempt_number > 0),
  constraint extraction_jobs_retry_nonnegative check (retry_count >= 0),
  constraint extraction_jobs_idempotency_nonempty check (length(btrim(idempotency_key)) > 0)
);

create table public.extraction_pages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.extraction_jobs(id) on delete cascade,
  page_number integer not null,
  extracted_text text not null default '',
  page_type text,
  ocr_status public.extraction_page_status not null,
  language_code text,
  layout_metadata jsonb not null default '{}'::jsonb,
  content_checksum text,
  created_at timestamptz not null default now(),
  constraint extraction_pages_page_positive check (page_number > 0),
  constraint extraction_pages_layout_object check (jsonb_typeof(layout_metadata) = 'object'),
  unique (job_id, page_number)
);

create table public.metric_definitions (
  code text primary key,
  name text not null,
  category public.metric_category not null,
  unit_type public.metric_unit_type not null,
  description text,
  aliases text[] not null default '{}',
  sign_convention text,
  is_active boolean not null default true,
  definition_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint metric_definitions_name_nonempty check (length(btrim(name)) > 0),
  constraint metric_definitions_version_positive check (definition_version > 0)
);

create table public.extraction_candidates (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.extraction_jobs(id) on delete restrict,
  page_id uuid references public.extraction_pages(id) on delete set null,
  metric_code text references public.metric_definitions(code) on delete restrict,
  raw_label text not null,
  extracted_value numeric(24,6),
  normalized_value numeric(24,6),
  currency char(3),
  unit_scale text,
  reporting_period text,
  excerpt text not null,
  bounding_box jsonb,
  confidence_score numeric(5,4),
  validation_status public.candidate_validation_status not null default 'pending',
  rejection_reason text,
  candidate_group text,
  created_at timestamptz not null default now(),
  constraint extraction_candidates_label_nonempty check (length(btrim(raw_label)) > 0),
  constraint extraction_candidates_excerpt_nonempty check (length(btrim(excerpt)) > 0),
  constraint extraction_candidates_confidence_range check (confidence_score is null or confidence_score between 0 and 1),
  constraint extraction_candidates_currency_format check (currency is null or currency ~ '^[A-Z]{3}$'),
  constraint extraction_candidates_bbox_object check (bounding_box is null or jsonb_typeof(bounding_box) = 'object')
);

create table public.dataset_versions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.company_reports(id) on delete restrict,
  version_number integer not null,
  extraction_job_id uuid references public.extraction_jobs(id) on delete set null,
  status public.dataset_status not null default 'draft',
  approval_method public.approval_method,
  validation_summary jsonb not null default '{}'::jsonb,
  approval_policy_version text,
  approved_by uuid references public.contributors(id) on delete set null,
  approved_at timestamptz,
  supersedes_version_id uuid references public.dataset_versions(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint dataset_versions_version_positive check (version_number > 0),
  constraint dataset_versions_summary_object check (jsonb_typeof(validation_summary) = 'object'),
  constraint dataset_versions_approval_consistent check (
    (status <> 'approved') or (approval_method is not null and approved_at is not null)
  ),
  unique (report_id, version_number)
);

create table public.financial_figures (
  id uuid primary key default gen_random_uuid(),
  dataset_version_id uuid not null references public.dataset_versions(id) on delete restrict,
  metric_code text not null references public.metric_definitions(code) on delete restrict,
  value numeric(24,6) not null,
  currency char(3),
  unit_scale text not null default 'units',
  period_label text not null,
  period_start date,
  period_end date,
  segment_key text,
  page_number integer,
  evidence_excerpt text not null,
  candidate_id uuid references public.extraction_candidates(id) on delete set null,
  entry_method public.figure_entry_method not null,
  created_at timestamptz not null default now(),
  constraint financial_figures_currency_format check (currency is null or currency ~ '^[A-Z]{3}$'),
  constraint financial_figures_period_valid check (period_start is null or period_end is null or period_end >= period_start),
  constraint financial_figures_page_positive check (page_number is null or page_number > 0),
  constraint financial_figures_evidence_nonempty check (length(btrim(evidence_excerpt)) > 0),
  constraint financial_figures_period_nonempty check (length(btrim(period_label)) > 0)
);

create table public.calculation_definitions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  formula_expression text not null,
  definition_version integer not null default 1,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint calculation_definitions_code_nonempty check (length(btrim(code)) > 0),
  constraint calculation_definitions_version_positive check (definition_version > 0)
);

create table public.calculation_inputs (
  id uuid primary key default gen_random_uuid(),
  calculation_definition_id uuid not null references public.calculation_definitions(id) on delete cascade,
  input_code text not null,
  metric_code text not null references public.metric_definitions(code) on delete restrict,
  required boolean not null default true,
  unique (calculation_definition_id, input_code)
);

create table public.calculation_results (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  calculation_definition_id uuid not null references public.calculation_definitions(id) on delete restrict,
  calculation_version integer not null,
  period_label text not null,
  value numeric(24,6),
  result_status text not null check (result_status in ('calculated', 'missing_inputs', 'invalid_inputs', 'error')),
  created_at timestamptz not null default now(),
  constraint calculation_results_version_positive check (calculation_version > 0)
);

create table public.calculation_result_inputs (
  calculation_result_id uuid not null references public.calculation_results(id) on delete cascade,
  financial_figure_id uuid not null references public.financial_figures(id) on delete restrict,
  input_code text not null,
  input_value_snapshot numeric(24,6) not null,
  primary key (calculation_result_id, financial_figure_id, input_code)
);

create table public.research_notes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  title text not null,
  content text not null default '',
  tags text[] not null default '{}',
  created_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint research_notes_title_nonempty check (length(btrim(title)) > 0)
);

create table public.note_sources (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.research_notes(id) on delete cascade,
  report_id uuid references public.company_reports(id) on delete restrict,
  financial_figure_id uuid references public.financial_figures(id) on delete restrict,
  page_number integer,
  excerpt text,
  created_at timestamptz not null default now(),
  constraint note_sources_has_target check (report_id is not null or financial_figure_id is not null),
  constraint note_sources_page_positive check (page_number is null or page_number > 0)
);

create table public.thesis_sections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  section_key text not null,
  title text not null,
  content text not null default '',
  sort_order integer not null default 0,
  updated_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, section_key),
  constraint thesis_sections_key_nonempty check (length(btrim(section_key)) > 0),
  constraint thesis_sections_title_nonempty check (length(btrim(title)) > 0)
);

create table public.conclusions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  title text not null,
  content text not null default '',
  conclusion_type text,
  created_by uuid references public.contributors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint conclusions_title_nonempty check (length(btrim(title)) > 0)
);

create table public.conclusion_citations (
  id uuid primary key default gen_random_uuid(),
  conclusion_id uuid not null references public.conclusions(id) on delete cascade,
  financial_figure_id uuid not null references public.financial_figures(id) on delete restrict,
  citation_context text,
  created_at timestamptz not null default now(),
  unique (conclusion_id, financial_figure_id)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_contributor_id uuid references public.contributors(id) on delete set null,
  actor_type text not null check (actor_type in ('contributor', 'system', 'worker')),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  project_id uuid references public.research_projects(id) on delete set null,
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint audit_events_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create table public.deletion_records (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  requested_by uuid references public.contributors(id) on delete set null,
  deletion_status public.deletion_status not null default 'pending',
  deleted_at timestamptz not null default now(),
  recovery_expires_at timestamptz,
  purged_at timestamptz,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  constraint deletion_records_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create table public.processing_usage (
  id uuid primary key default gen_random_uuid(),
  extraction_job_id uuid references public.extraction_jobs(id) on delete set null,
  provider text not null,
  service text not null check (service in ('ocr', 'ai', 'storage', 'compute')),
  model_or_plan text,
  units numeric(20,6) not null,
  unit_type text not null check (unit_type in ('pages', 'tokens', 'bytes', 'seconds', 'requests')),
  estimated_cost numeric(18,8),
  currency char(3),
  recorded_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  constraint processing_usage_units_nonnegative check (units >= 0),
  constraint processing_usage_cost_nonnegative check (estimated_cost is null or estimated_cost >= 0),
  constraint processing_usage_currency_format check (currency is null or currency ~ '^[A-Z]{3}$'),
  constraint processing_usage_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create trigger metric_definitions_set_updated_at before update on public.metric_definitions
for each row execute function public.set_updated_at();
create trigger research_notes_set_updated_at before update on public.research_notes
for each row execute function public.set_updated_at();
create trigger thesis_sections_set_updated_at before update on public.thesis_sections
for each row execute function public.set_updated_at();
create trigger conclusions_set_updated_at before update on public.conclusions
for each row execute function public.set_updated_at();
