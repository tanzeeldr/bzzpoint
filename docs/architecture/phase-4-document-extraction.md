# Phase 4 — Document Processing, OCR and Evidence Extraction

## Scope
Convert uploaded annual reports into traceable page evidence and reviewable financial candidates. AI output is candidate generation only; it never approves a dataset.

## Verified database foundation
The migration was checked against the Phase 2 and Phase 3 schema:
- `companies.owner_contributor_id` and `current_contributor_id()` are introduced in Phase 3.
- `documents.uploaded_by`, report/job/page/candidate/dataset/figure foreign keys and the metric dictionary columns match the existing schema.
- Index creation uses `IF NOT EXISTS` where Phase 2 already created equivalent indexes.
- Authenticated read policies are scoped through the owning company. No browser write policies are added for extraction or dataset records.

## Processing contract
1. Register report/document metadata and an idempotent extraction job.
2. Verify private upload, size, PDF signature and checksum server-side.
3. Classify pages and prefer native PDF text when reliable.
4. OCR image-only pages; preserve page boundaries and layout.
5. Persist page text, checksum, extraction method and page type.
6. Generate candidates with metric, raw label/value, normalized value, currency, scale, period, page and exact excerpt.
7. Run deterministic evidence, numeric, period, currency and reporting-basis checks.
8. Route uncertain cases to human review.
9. Persist evidence before requesting source PDF deletion.
10. Verify deletion and expose cleanup exceptions.

## Provider and cost policy
Native text extraction is the first path. OCR and AI are provider adapters, with usage, latency, model version and sanitized errors recorded in `processing_usage`. No paid provider is silently enabled. Production OCR/AI requires an explicitly configured provider and server-side secrets; never put provider keys in Vite/browser variables. A free-tier provider is not assumed to be permanently free.

## Current implementation boundary
This PR is a database/security foundation, not the extraction worker. The current application still parses PDFs locally in the browser and does not yet persist normalized `documents`, `company_reports`, `extraction_jobs`, page evidence or candidates through a trusted server. No server-side OCR/AI provider is configured. Do not apply this migration or mark Phase 4 complete until the worker/runtime, integration, and migration checks are implemented and tested.

## Acceptance tests
- Native-text PDF creates page-level text evidence.
- Scanned PDF is routed to OCR or an explicit unsupported/review state; it is never silently treated as successfully extracted.
- Comparative periods, scale, currency and consolidated/standalone basis are represented.
- Every candidate has a valid page and evidence excerpt.
- AI candidates without evidence cannot pass validation.
- Duplicate requests do not duplicate jobs or page evidence.
- Failed jobs expose safe retry diagnostics.
- User A cannot read User B's report, job, pages, candidates or figures.
- Source PDF deletion occurs only after evidence verification and is independently confirmed.
- Cleanup failure remains visible and retryable.
