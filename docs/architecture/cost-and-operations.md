# BizPoint Cost and Operations Plan

## 1. Cost principle

The target is to minimize recurring cost and keep the initial product within available free tiers where feasible. Zero-cost operation cannot be guaranteed, particularly for OCR, AI inference, background processing, storage, bandwidth and usage beyond provider free quotas.

A provider's free tier, limits and pricing may change. Verify current terms before selecting providers or deploying production workloads.

## 2. Cost categories

| Category | Likely driver | Control |
|---|---|---|
| Frontend hosting | Builds, bandwidth, function execution | Static hosting where possible; avoid unnecessary server functions |
| PostgreSQL | Database size, compute, backups | Index deliberately, archive/purge eligible data, monitor growth |
| Object storage | PDF bytes and retained files | Temporary bucket, strict size/page limits, cleanup verification |
| OCR | Pages processed | Native text extraction first; OCR only scanned/poor-text pages |
| AI | Input/output tokens, model choice | Page/section filtering, compact prompts, batch carefully, small models for classification |
| Worker compute | CPU/time and retries | Queue, bounded concurrency, timeouts, retry caps |
| Egress | PDF/provider transfers and API traffic | Minimize repeated transfers, avoid serving source PDFs publicly |
| Monitoring | Event volume and retention | Structured sampling and bounded retention |

## 3. Cost-minimization sequence

1. Inspect PDF text layer before OCR.
2. Skip blank pages and avoid OCR on pages with reliable native text.
3. Classify pages and prioritize financial statements/notes rather than sending every page to a large model.
4. Extract only relevant page regions where table detection is reliable.
5. Use schema-constrained structured output.
6. Cache page extraction by checksum and provider/model version where legally and technically appropriate.
7. Avoid duplicate jobs through idempotency.
8. Set maximum file size, page count, concurrent jobs and monthly usage.
9. Record provider units and estimated cost per job.
10. Pause processing when a configured quota or budget threshold is reached.

## 4. Operational limits to configure

Exact numeric limits should be set after testing representative reports and checking provider terms. Required configuration keys include:
- maximum PDF bytes;
- maximum page count;
- maximum upload duration;
- maximum pages OCR per job;
- maximum AI input/output tokens per job;
- maximum concurrent jobs;
- maximum retries;
- maximum processing wall-clock duration;
- maximum monthly pages/tokens/cost estimate;
- maximum public requests per IP/session;
- retention period for temporary objects, failed jobs and audit events.

Do not hard-code limits into multiple frontend components. Keep server-side configuration authoritative.

## 5. Job operations

Monitor:
- queued job count and oldest queue age;
- processing duration by stage;
- failed/retried jobs;
- stale worker locks;
- cleanup-pending objects;
- provider error rate and latency;
- pages/tokens per report;
- estimated cost per report and per approved metric;
- auto-approval rate and human-review rate.

A watchdog should recover stale jobs. A cleanup reconciler should find expired temporary objects and reconcile database/storage state.

## 6. Data retention

- Original PDFs: delete after evidence integrity checks and approval workflow requirements are satisfied.
- Extracted page text/evidence: retain while referenced by approved datasets or research citations, subject to product/legal policy.
- Failed processing artifacts: retain only as long as needed for retry/debugging, then purge according to retention policy.
- Audit events: retain according to a documented policy; avoid storing sensitive payloads.
- Usage records: retain aggregated data long enough for cost analysis.
- Soft-deleted projects: proposed 30-day recovery window before eligible purge.

## 7. Reliability and backup

- Keep database migrations in Git.
- Test backup/restore before production launch.
- Export or back up critical metadata and approved datasets according to an explicit recovery objective.
- Do not assume a free tier includes the backup/restore features or retention needed by the product.
- Test restoration in a non-production environment.
- Keep production and preview data separate.

## 8. Provider selection benchmark

Build a representative benchmark pack containing:
- native-text annual report;
- scanned annual report;
- multi-column financial statements;
- report with multiple currencies;
- consolidated and standalone statements;
- comparative and restated figures;
- segment disclosures;
- poor-quality scans.

Measure:
- page text extraction coverage;
- metric/value accuracy against manually verified ground truth;
- currency/scale/period accuracy;
- citation/evidence accuracy;
- review rate;
- processing latency;
- cost per report and per page.

Select the least expensive workflow that meets accuracy and evidence requirements, not simply the cheapest model.

## 9. Launch gates

Do not launch automated extraction broadly until:
- budget/usage caps are enforced server-side;
- provider usage is recorded;
- retries are bounded and idempotent;
- failed cleanup is visible;
- representative benchmark results are reviewed;
- auto-approval policy is versioned and tested;
- users can identify machine-extracted vs manually corrected data.
