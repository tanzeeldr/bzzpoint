# Phase 4 — Document Processing, OCR and Evidence Extraction

## Scope
Convert uploaded annual reports into traceable page evidence and reviewable financial candidates. AI output is candidate generation only; it never approves a dataset.

## Secure database foundation
Migration 007 adds owner-scoped read policies and indexes for reports, documents, extraction jobs, page evidence, candidates, dataset versions and financial figures. It seeds the initial canonical metric dictionary. Worker-owned writes remain denied to browser clients.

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
Native text extraction is the first path. OCR and AI are provider adapters, with usage, latency, model version and sanitized errors recorded in processing_usage. No paid provider is silently enabled. Production OCR/AI requires an explicitly configured provider and server-side secrets; never put provider keys in Vite/browser variables. A free-tier provider is not assumed to be permanently free.

## Security
Authenticated clients may read only records belonging to their own company records. Browser clients cannot create or mutate jobs, extraction pages, candidates, dataset approvals or worker usage. Those operations require trusted server-side functions.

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

## Explicit boundary
This migration establishes the secure evidence read model and canonical metric dictionary. It does not deploy a background worker or enable a third-party OCR/AI provider. Those require a trusted runtime and provider credentials/configuration. The current browser-side PDF parser remains a local fallback until the worker is deployed and tested.