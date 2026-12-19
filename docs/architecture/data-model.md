# BizPoint Data Model and Field Dictionary

## 1. Conventions

- Primary keys use UUIDs unless an external provider identifier is explicitly required.
- Timestamps are stored as `timestamptz` in UTC.
- Monetary and financial values use `numeric`, never floating-point types.
- Currency uses ISO 4217 three-letter codes where applicable.
- Country uses ISO 3166-1 alpha-2.
- JSONB is reserved for provider metadata/layout payloads that are not core relational facts.
- Use explicit status columns and database constraints; do not encode state only in frontend logic.
- Every mutable business record should have `created_at` and `updated_at` where meaningful.
- Soft-deletable records use `deleted_at`; normal queries must filter them out.

## 2. Entity inventory

### Identity and access
- `contributors`
- `access_tokens`

### Research workspace
- `research_projects`
- `project_companies`

### Shared company library
- `companies`
- `company_aliases`

### Reports and temporary documents
- `documents`
- `company_reports`

### Extraction and evidence
- `extraction_jobs`
- `extraction_pages`
- `extraction_candidates`

### Financial datasets
- `metric_definitions`
- `dataset_versions`
- `financial_figures`
- `calculation_definitions`
- `calculation_inputs`
- `calculation_results`
- `calculation_result_inputs`

### Research intelligence
- `research_notes`
- `note_sources`
- `thesis_sections`
- `conclusions`
- `conclusion_citations`

### Governance and operations
- `dataset_validation_runs`
- `dataset_validation_findings`
- `audit_events`
- `deletion_records`
- `processing_usage`

## 3. Field-level dictionary

Notation: **PK** = primary key; **FK** = foreign key; **UQ** = unique; **NN** = not null. Default values are recommendations.

### 3.1 contributors

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| display_name | text | Optional display label; not verified identity |
| auth_user_id | uuid | Nullable FK to auth.users if account authentication is enabled |
| contributor_type | text | NN; constrained to anonymous, registered, system |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |
| deleted_at | timestamptz | Nullable soft-delete timestamp |

Do not assume an anonymous contributor is a verified real-world person.

### 3.2 access_tokens

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| contributor_id | uuid | Nullable FK contributors.id |
| project_id | uuid | Nullable FK research_projects.id; scope target |
| token_hash | text | NN, unique; store hash only, never raw token |
| token_type | text | NN; project_edit, project_recovery, unlisted_view, admin_recovery |
| scopes | text[] | NN; narrowly enumerated allowed operations |
| expires_at | timestamptz | Nullable; expiration |
| last_used_at | timestamptz | Nullable |
| revoked_at | timestamptz | Nullable |
| created_at | timestamptz | NN, default now() |

Raw capability tokens are generated with cryptographically secure randomness and shown only at creation/recovery time.

### 3.3 research_projects

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| name | text | NN; trimmed, non-empty |
| description | text | Optional |
| category | text | Optional controlled category |
| tags | text[] | NN, default empty array |
| visibility | text | NN; public or unlisted |
| public_slug | text | Nullable; unique when present |
| status | text | NN; active, archived, deleted |
| created_by | uuid | FK contributors.id |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |
| archived_at | timestamptz | Nullable |
| deleted_at | timestamptz | Nullable |
| recovery_expires_at | timestamptz | Nullable; proposed 30-day recovery deadline |

Public slug is for discoverable public projects. Unlisted access should use an unguessable capability, not a predictable slug alone.

### 3.4 project_companies

| Column | Type | Rules / purpose |
|---|---|---|
| project_id | uuid | PK part; FK research_projects.id |
| company_id | uuid | PK part; FK companies.id |
| linked_by | uuid | Nullable FK contributors.id |
| linked_at | timestamptz | NN, default now() |

Composite primary key: `(project_id, company_id)`. Unlinking never deletes the company.

### 3.5 companies

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| name | text | NN; trimmed, non-empty |
| normalized_name | text | NN; normalized search/deduplication key |
| symbol | text | Nullable ticker/symbol |
| exchange | text | Nullable exchange code |
| sector | text | Nullable |
| industry | text | Nullable |
| country_code | char(2) | Nullable ISO country |
| default_currency | char(3) | Nullable ISO currency |
| website_url | text | Nullable |
| description | text | Nullable |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |
| deleted_at | timestamptz | Nullable |

Ticker uniqueness should be partial on normalized `(exchange, symbol)` where both are present and the company is not deleted. Company names are not globally unique.

### 3.6 company_aliases

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| company_id | uuid | NN, FK companies.id |
| alias | text | NN |
| normalized_alias | text | NN |
| alias_type | text | NN; former_name, abbreviation, local_name, ticker, other |
| created_at | timestamptz | NN, default now() |

Add an index on normalized_alias. Avoid global uniqueness where the same alias can legitimately refer to different entities; ambiguity should be surfaced.

### 3.7 documents

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| filename | text | NN; original display filename, sanitized |
| storage_bucket | text | NN; private temporary bucket |
| storage_path | text | NN; unique object path |
| mime_type | text | NN; validate PDF only initially |
| file_size_bytes | bigint | NN; positive and capped |
| checksum_sha256 | text | Nullable until verified; then immutable |
| storage_status | text | NN; pending_upload, uploaded, processing, delete_pending, deleted, failed |
| uploaded_by | uuid | Nullable FK contributors.id |
| created_at | timestamptz | NN, default now() |
| uploaded_at | timestamptz | Nullable |
| deleted_at | timestamptz | Nullable |
| deletion_error | text | Nullable operational diagnostic |

Document metadata may remain for audit after the binary object is deleted. Do not retain a working public URL.

### 3.8 company_reports

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| company_id | uuid | NN, FK companies.id |
| document_id | uuid | Nullable FK documents.id; null after source cleanup |
| report_title | text | Nullable |
| report_type | text | NN; annual, interim, quarterly, half_year, sustainability, other |
| fiscal_year | integer | Nullable; reporting label, not a substitute for period dates |
| period_start | date | Nullable |
| period_end | date | NN |
| reporting_basis | text | NN; consolidated or standalone |
| currency | char(3) | Nullable ISO currency |
| unit_scale | text | NN; units, thousands, millions, billions, other |
| filing_date | date | Nullable |
| is_restated | boolean | NN, default false |
| status | text | NN; registered, processing, available, failed, archived |
| created_by | uuid | Nullable FK contributors.id |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |
| deleted_at | timestamptz | Nullable |

Require period_end after period_start when both exist. Do not impose uniqueness on company + fiscal year alone: restatements, interim periods, reporting basis and report type can coexist.

### 3.9 extraction_jobs

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| report_id | uuid | NN, FK company_reports.id |
| attempt_number | integer | NN, positive |
| idempotency_key | text | NN, unique |
| status | text | NN; queued, uploading, classifying, ocr_processing, ai_processing, validating, needs_review, approved, failed, cleaning, completed |
| ocr_provider | text | Nullable |
| ocr_model_version | text | Nullable |
| ai_provider | text | Nullable |
| ai_model_version | text | Nullable |
| prompt_version | text | Nullable |
| worker_id | text | Nullable worker claim |
| locked_at | timestamptz | Nullable |
| heartbeat_at | timestamptz | Nullable |
| retry_count | integer | NN, default 0 |
| error_code | text | Nullable |
| error_message | text | Nullable; sanitized, no secrets |
| started_at | timestamptz | Nullable |
| completed_at | timestamptz | Nullable |
| created_at | timestamptz | NN, default now() |

Use a unique idempotency key per logical attempt/request. Worker claiming must be atomic to prevent two workers processing the same job concurrently.

### 3.10 extraction_pages

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| job_id | uuid | NN, FK extraction_jobs.id |
| page_number | integer | NN, positive, 1-based |
| extracted_text | text | NN; retained page text |
| page_type | text | Nullable; text, table, image, mixed, blank |
| ocr_status | text | NN; native_text, ocr_completed, failed, skipped |
| language_code | text | Nullable |
| layout_metadata | jsonb | NN, default empty object; coordinates/table layout |
| content_checksum | text | Nullable integrity checksum |
| created_at | timestamptz | NN, default now() |

Unique `(job_id, page_number)`. Retained text and evidence are required before PDF deletion.

### 3.11 extraction_candidates

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| job_id | uuid | NN, FK extraction_jobs.id |
| page_id | uuid | Nullable FK extraction_pages.id |
| metric_code | text | Nullable FK metric_definitions.code |
| raw_label | text | NN |
| extracted_value | numeric(24,6) | Nullable; raw parsed numeric value |
| normalized_value | numeric(24,6) | Nullable; normalized value |
| currency | char(3) | Nullable |
| unit_scale | text | Nullable |
| reporting_period | text | Nullable; period descriptor before normalization |
| excerpt | text | NN; exact supporting excerpt |
| bounding_box | jsonb | Nullable page coordinate data |
| confidence_score | numeric(5,4) | Nullable, range 0..1; not sufficient for approval alone |
| validation_status | text | NN; pending, passed, warning, failed, needs_review |
| rejection_reason | text | Nullable |
| candidate_group | text | Nullable grouping key for statement/table context |
| created_at | timestamptz | NN, default now() |

Candidates are immutable after being consumed by an approved dataset; corrections create new candidate/dataset records.

### 3.12 metric_definitions

| Column | Type | Rules / purpose |
|---|---|---|
| code | text | PK; stable machine identifier |
| name | text | NN |
| category | text | NN; balance_sheet, income_statement, cash_flow, segment, other |
| unit_type | text | NN; currency, percentage, count, per_share, days, multiple, text |
| description | text | Nullable |
| aliases | text[] | NN, default empty array |
| sign_convention | text | Nullable; metric-specific sign semantics |
| is_active | boolean | NN, default true |
| definition_version | integer | NN, default 1 |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |

Metric codes are stable. Changes to meaning require a definition version and migration plan.

### 3.13 dataset_versions

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| report_id | uuid | NN, FK company_reports.id |
| version_number | integer | NN, positive |
| extraction_job_id | uuid | Nullable FK extraction_jobs.id |
| status | text | NN; draft, processing, approved, rejected, superseded |
| approval_method | text | Nullable; automatic or manual |
| validation_summary | jsonb | NN, default empty object |
| approval_policy_version | text | Nullable |
| approved_by | uuid | Nullable FK contributors.id; null for system approval |
| approved_at | timestamptz | Nullable |
| supersedes_version_id | uuid | Nullable self-FK |
| created_at | timestamptz | NN, default now() |

Unique `(report_id, version_number)`. Only approved versions feed normal analysis. Approval requires a passed validation policy.

### 3.14 financial_figures

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| dataset_version_id | uuid | NN, FK dataset_versions.id |
| metric_code | text | NN, FK metric_definitions.code |
| value | numeric(24,6) | NN |
| currency | char(3) | Nullable |
| unit_scale | text | NN |
| period_label | text | NN; e.g. FY2025 or 6M2025 |
| period_start | date | Nullable |
| period_end | date | Nullable |
| segment_key | text | Nullable; future dimensional support |
| page_number | integer | Nullable, positive |
| evidence_excerpt | text | NN |
| candidate_id | uuid | Nullable FK extraction_candidates.id |
| entry_method | text | NN; ai, ocr, manual, calculated, imported |
| created_at | timestamptz | NN, default now() |

Do not enforce only one figure per metric per dataset: a report may contain comparative periods, segments, or multiple dimensions. Add a uniqueness rule over dataset, metric, period and dimension keys after the dimensional model is finalized.

### 3.15 calculation_definitions

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| code | text | NN, unique stable calculation key |
| name | text | NN |
| formula_expression | text | NN; controlled formula DSL or versioned implementation key |
| definition_version | integer | NN, positive |
| description | text | Nullable |
| is_active | boolean | NN, default true |
| created_at | timestamptz | NN, default now() |

Never execute arbitrary user-supplied SQL from formula_expression.

### 3.16 calculation_inputs

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| calculation_definition_id | uuid | NN, FK calculation_definitions.id |
| input_code | text | NN |
| metric_code | text | NN, FK metric_definitions.code |
| required | boolean | NN, default true |

Unique `(calculation_definition_id, input_code)`.

### 3.17 calculation_results

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| company_id | uuid | NN, FK companies.id |
| calculation_definition_id | uuid | NN, FK calculation_definitions.id |
| calculation_version | integer | NN |
| period_label | text | NN |
| value | numeric(24,6) | Nullable when not computable |
| result_status | text | NN; calculated, missing_inputs, invalid_inputs, error |
| created_at | timestamptz | NN, default now() |

Calculation results are reproducible outputs. They must identify the exact source dataset/figures through calculation_result_inputs.

### 3.18 calculation_result_inputs

| Column | Type | Rules / purpose |
|---|---|---|
| calculation_result_id | uuid | PK part, FK calculation_results.id |
| financial_figure_id | uuid | PK part, FK financial_figures.id |
| input_code | text | NN |
| input_value_snapshot | numeric(24,6) | NN; value used at calculation time |

Composite PK `(calculation_result_id, financial_figure_id, input_code)`. Snapshot supports reproducibility; figure FK preserves traceability.

### 3.19 research_notes

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| project_id | uuid | NN, FK research_projects.id |
| company_id | uuid | Nullable FK companies.id |
| title | text | NN |
| content | text | NN |
| tags | text[] | NN, default empty array |
| created_by | uuid | Nullable FK contributors.id |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |
| deleted_at | timestamptz | Nullable |

### 3.20 note_sources

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| note_id | uuid | NN, FK research_notes.id |
| report_id | uuid | Nullable FK company_reports.id |
| financial_figure_id | uuid | Nullable FK financial_figures.id |
| page_number | integer | Nullable, positive |
| excerpt | text | Nullable |
| created_at | timestamptz | NN, default now() |

Require at least one source target (report or financial figure). Keep source references immutable or versioned when a note is edited.

### 3.21 thesis_sections

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| project_id | uuid | NN, FK research_projects.id |
| section_key | text | NN; stable section identifier |
| title | text | NN |
| content | text | NN |
| sort_order | integer | NN, default 0 |
| updated_by | uuid | Nullable FK contributors.id |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |

Unique `(project_id, section_key)`.

### 3.22 conclusions

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| project_id | uuid | NN, FK research_projects.id |
| title | text | NN |
| content | text | NN |
| conclusion_type | text | Nullable |
| created_by | uuid | Nullable FK contributors.id |
| created_at | timestamptz | NN, default now() |
| updated_at | timestamptz | NN, default now() |
| deleted_at | timestamptz | Nullable |

### 3.23 conclusion_citations

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| conclusion_id | uuid | NN, FK conclusions.id |
| financial_figure_id | uuid | NN, FK financial_figures.id |
| citation_context | text | Nullable; how the figure supports the conclusion |
| created_at | timestamptz | NN, default now() |

Citations point to immutable financial figures in versioned datasets.

### 3.24 audit_events

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| actor_contributor_id | uuid | Nullable FK contributors.id |
| actor_type | text | NN; contributor, system, worker |
| action | text | NN; controlled event key |
| entity_type | text | NN |
| entity_id | uuid | Nullable |
| project_id | uuid | Nullable FK research_projects.id |
| request_id | text | Nullable correlation ID |
| metadata | jsonb | NN, default empty object; no secrets or raw tokens |
| created_at | timestamptz | NN, default now() |

Append-only to application roles. Never store raw capability tokens or provider secrets in metadata.

### 3.25 deletion_records

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| entity_type | text | NN |
| entity_id | uuid | NN |
| requested_by | uuid | Nullable FK contributors.id |
| deletion_status | text | NN; pending, recoverable, purging, purged, blocked, failed |
| deleted_at | timestamptz | NN, default now() |
| recovery_expires_at | timestamptz | Nullable |
| purged_at | timestamptz | Nullable |
| reason | text | Nullable |
| metadata | jsonb | NN, default empty object |

### 3.26 processing_usage

| Column | Type | Rules / purpose |
|---|---|---|
| id | uuid | PK |
| extraction_job_id | uuid | Nullable FK extraction_jobs.id |
| provider | text | NN |
| service | text | NN; OCR, AI, storage, compute |
| model_or_plan | text | Nullable |
| units | numeric(20,6) | NN, non-negative |
| unit_type | text | NN; pages, tokens, bytes, seconds, requests |
| estimated_cost | numeric(18,8) | Nullable |
| currency | char(3) | Nullable |
| recorded_at | timestamptz | NN, default now() |
| metadata | jsonb | NN, default empty object |

Usage data is an estimate unless reconciled against provider billing. Never represent estimated cost as an invoice amount.

### 3.27 dataset_validation_runs and dataset_validation_findings

| Column | Type | Rules / purpose |
|---|---|---|
| dataset_validation_runs.id | uuid | PK |
| report_id | uuid | NN, FK company_reports.id |
| extraction_job_id | uuid | Nullable FK extraction_jobs.id |
| dataset_version_id | uuid | Nullable FK dataset_versions.id |
| policy_version | text | NN; deterministic validation policy identifier |
| validation_status | text | NN; passed, blocked, warnings |
| blocking_count / warning_count / info_count | integer | NN, non-negative finding counts |
| summary | jsonb | NN, object summary |
| executed_at | timestamptz | NN, default now() |
| executed_by | uuid | Nullable FK contributors.id |
| dataset_validation_findings.id | uuid | PK |
| validation_run_id | uuid | NN, FK dataset_validation_runs.id |
| finding_code / severity / title / message | text | NN; stable finding code, blocking/warning/info severity and explanation |
| metric_code | text | Nullable FK metric_definitions.code |
| context | jsonb | NN, object context |
| created_at | timestamptz | NN, default now() |

Validation records are append-only evidence written by a trusted server. Authenticated browser users receive owner-scoped SELECT only. An approved dataset requires a validation run with zero blocking findings; warnings require manual approval. Approved and superseded dataset versions and their financial figures are immutable; corrections create new versions.

## 4. Relationships

```mermaid
erDiagram
  CONTRIBUTORS ||--o{ RESEARCH_PROJECTS : creates
  CONTRIBUTORS ||--o{ ACCESS_TOKENS : owns
  RESEARCH_PROJECTS ||--o{ PROJECT_COMPANIES : contains
  COMPANIES ||--o{ PROJECT_COMPANIES : linked_to
  COMPANIES ||--o{ COMPANY_ALIASES : has
  COMPANIES ||--o{ COMPANY_REPORTS : publishes
  DOCUMENTS o|--o{ COMPANY_REPORTS : source_for
  COMPANY_REPORTS ||--o{ EXTRACTION_JOBS : processed_by
  EXTRACTION_JOBS ||--o{ EXTRACTION_PAGES : produces
  EXTRACTION_JOBS ||--o{ EXTRACTION_CANDIDATES : proposes
  EXTRACTION_PAGES o|--o{ EXTRACTION_CANDIDATES : evidence_for
  METRIC_DEFINITIONS o|--o{ EXTRACTION_CANDIDATES : classifies
  COMPANY_REPORTS ||--o{ DATASET_VERSIONS : versions
  DATASET_VERSIONS ||--o{ FINANCIAL_FIGURES : contains
  METRIC_DEFINITIONS ||--o{ FINANCIAL_FIGURES : defines
  EXTRACTION_CANDIDATES o|--o{ FINANCIAL_FIGURES : source_of
  RESEARCH_PROJECTS ||--o{ RESEARCH_NOTES : has
  RESEARCH_NOTES ||--o{ NOTE_SOURCES : cites
  RESEARCH_PROJECTS ||--o{ THESIS_SECTIONS : has
  RESEARCH_PROJECTS ||--o{ CONCLUSIONS : has
  CONCLUSIONS ||--o{ CONCLUSION_CITATIONS : cites
  FINANCIAL_FIGURES ||--o{ CONCLUSION_CITATIONS : supports
```

## 5. Constraints and indexes

### Required constraints
- Trim and reject empty project/company/report/metric names where required.
- `period_end > period_start` when both dates exist.
- `file_size_bytes > 0` and within configured upload maximum.
- `confidence_score between 0 and 1` when present.
- Positive page numbers, version numbers and attempt numbers.
- ISO currency/country validation at application boundary plus database check where practical.
- Unique project-company pair.
- Unique dataset version number per report.
- Unique page number per extraction job.
- Unique token hash.
- Unique idempotency key.
- Partial unique ticker per exchange when both are present and record is active.
- Foreign-key deletion behavior must be explicitly selected per relationship; do not rely on implicit cascades.

### Recommended indexes
- `research_projects(status, visibility, created_at desc)`
- `companies(normalized_name)`
- `companies(exchange, symbol)` partial where symbol/exchange are present and not deleted
- `company_aliases(normalized_alias)`
- `company_reports(company_id, period_end desc)`
- `extraction_jobs(status, created_at)`
- `extraction_jobs(locked_at, heartbeat_at)` for worker recovery
- `extraction_pages(job_id, page_number)`
- `extraction_candidates(job_id, validation_status)`
- `dataset_versions(report_id, version_number desc)`
- `financial_figures(dataset_version_id, metric_code, period_label)`
- `research_notes(project_id, updated_at desc)`
- `audit_events(project_id, created_at desc)`
- `deletion_records(deletion_status, recovery_expires_at)`
- `processing_usage(recorded_at, provider, service)`

## 6. Deletion behavior

- Deleting a project soft-deletes the project and project-owned research content; it does not delete shared companies, reports, or company financial datasets.
- Unlinking a company deletes only the project-company relationship.
- Deleting a company must be blocked while active reports or project links exist, unless a separately approved archival workflow handles them.
- Deleting a report must be blocked or explicitly handled if cited by research notes, conclusions, or datasets.
- Deleting a source PDF sets `documents.storage_status=deleted` and nulls `company_reports.document_id` only after evidence integrity checks; report and extracted evidence remain.
- Approved dataset versions and their figures are immutable. Corrections supersede a version.
- Purging must respect the recovery window, audit retention and evidence/citation dependencies.

## 7. Open design item: dimensional financial facts

The initial financial_figures shape supports period labels and an optional segment key. Before migration, validate whether the existing frontend requires multiple comparative columns, quarterly/annual periods, segment dimensions, per-share values and restated comparative values. If needed, introduce a dedicated `financial_dimensions` / `financial_figure_dimensions` model rather than relying on a single segment_key string.

This item is a schema sign-off gate, not permission to silently discard dimensions present in source reports.
