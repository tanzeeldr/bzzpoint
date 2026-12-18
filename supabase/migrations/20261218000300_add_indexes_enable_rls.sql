-- BizPoint Phase 2 / migration 003
-- Performance indexes and default-deny RLS. Explicit access policies are Phase 3.

create index research_projects_public_listing_idx
  on public.research_projects (created_at desc)
  where visibility = 'public' and status = 'active' and deleted_at is null;
create index research_projects_creator_idx on public.research_projects (created_by);
create index access_tokens_project_type_idx on public.access_tokens (project_id, token_type)
  where revoked_at is null;
create index companies_normalized_name_idx on public.companies (normalized_name)
  where deleted_at is null;
create unique index companies_exchange_symbol_active_uq
  on public.companies (upper(exchange), upper(symbol))
  where exchange is not null and symbol is not null and deleted_at is null;
create index company_aliases_normalized_alias_idx on public.company_aliases (normalized_alias);
create index project_companies_company_idx on public.project_companies (company_id);
create index documents_status_created_idx on public.documents (storage_status, created_at);
create index company_reports_company_period_idx on public.company_reports (company_id, period_end desc)
  where deleted_at is null;
create index extraction_jobs_status_created_idx on public.extraction_jobs (status, created_at);
create index extraction_jobs_stale_lock_idx on public.extraction_jobs (heartbeat_at)
  where status in ('uploading', 'classifying', 'ocr_processing', 'ai_processing', 'validating', 'cleaning');
create index extraction_pages_job_page_idx on public.extraction_pages (job_id, page_number);
create index extraction_candidates_job_validation_idx on public.extraction_candidates (job_id, validation_status);
create index extraction_candidates_metric_idx on public.extraction_candidates (metric_code, reporting_period);
create index dataset_versions_report_version_idx on public.dataset_versions (report_id, version_number desc);
create index dataset_versions_approved_idx on public.dataset_versions (report_id, approved_at desc)
  where status = 'approved';
create index financial_figures_dataset_metric_period_idx
  on public.financial_figures (dataset_version_id, metric_code, period_label);
create index financial_figures_metric_idx on public.financial_figures (metric_code, period_label);
create index calculation_results_company_period_idx on public.calculation_results (company_id, period_label);
create index research_notes_project_updated_idx on public.research_notes (project_id, updated_at desc)
  where deleted_at is null;
create index note_sources_note_idx on public.note_sources (note_id);
create index thesis_sections_project_sort_idx on public.thesis_sections (project_id, sort_order);
create index conclusions_project_created_idx on public.conclusions (project_id, created_at desc)
  where deleted_at is null;
create index conclusion_citations_figure_idx on public.conclusion_citations (financial_figure_id);
create index audit_events_project_created_idx on public.audit_events (project_id, created_at desc);
create index audit_events_entity_idx on public.audit_events (entity_type, entity_id, created_at desc);
create index deletion_records_status_expiry_idx on public.deletion_records (deletion_status, recovery_expires_at);
create index processing_usage_recorded_provider_idx on public.processing_usage (recorded_at desc, provider, service);

-- Default deny: no client role receives access until Phase 3 installs explicit policies.
alter table public.contributors enable row level security;
alter table public.access_tokens enable row level security;
alter table public.research_projects enable row level security;
alter table public.project_companies enable row level security;
alter table public.companies enable row level security;
alter table public.company_aliases enable row level security;
alter table public.documents enable row level security;
alter table public.company_reports enable row level security;
alter table public.extraction_jobs enable row level security;
alter table public.extraction_pages enable row level security;
alter table public.metric_definitions enable row level security;
alter table public.extraction_candidates enable row level security;
alter table public.dataset_versions enable row level security;
alter table public.financial_figures enable row level security;
alter table public.calculation_definitions enable row level security;
alter table public.calculation_inputs enable row level security;
alter table public.calculation_results enable row level security;
alter table public.calculation_result_inputs enable row level security;
alter table public.research_notes enable row level security;
alter table public.note_sources enable row level security;
alter table public.thesis_sections enable row level security;
alter table public.conclusions enable row level security;
alter table public.conclusion_citations enable row level security;
alter table public.audit_events enable row level security;
alter table public.deletion_records enable row level security;
alter table public.processing_usage enable row level security;

-- No policies are intentionally defined in this phase. Browser access remains blocked
-- until Phase 3 adds reviewed, least-privilege policies. Supabase service_role bypasses RLS
-- and must only be used from trusted server-side code.
