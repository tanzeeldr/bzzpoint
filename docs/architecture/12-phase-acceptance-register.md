# BizPoint — 12-phase acceptance register

**Product scope:** Pakistan Stock Exchange (PSX) listed companies only. Commodities, digital assets and real estate are explicitly excluded from implementation and acceptance.

**Release rule:** A phase is accepted only when its product behavior, persistence, authorization, failure handling, automated tests and production evidence all pass. A merged PR or a successful frontend build alone is not phase acceptance.

## Current verified release baseline

- Production deployment: READY on commit `63236a51daf0e902d6806b60c5539183a470c8e7`.
- GitHub CI for that commit: success.
- Supabase-related environment variable names exist in Vercel production configuration. Values were not read.
- The Supabase migration files exist in GitHub. Their presence in GitHub does **not** prove they have been applied to the connected Supabase project.
- The application currently uses a per-user workspace snapshot for much of its data. The normalized schema is not yet the authoritative source for all product workflows.
- No live Supabase database migration status, two-account RLS test, production upload/extraction test, or backup/restore drill has been observed in this delivery.

## Phase-by-phase acceptance

| Phase | Scope | Implemented evidence | Acceptance status | Remaining release gate |
|---|---|---|---|---|
| 1 | Product foundation and company research | PSX company library, projects, company identity and reporting basis | Code present; prior phase test reported successful | Re-run current CI and verify create/edit/link/delete/recovery with persisted data |
| 2 | Database foundation | Ordered Supabase schema migrations and indexes | Migration files present | Confirm every migration in Supabase migration history; verify constraints, indexes and rollback/recovery plan |
| 3 | Authentication and private workspace | Supabase signup/sign-in, per-user workspace snapshots, temporary PDF upload ledger | Code present; email-confirmation signup fix merged | Test confirmation and immediate-session modes, expiry/refresh, logout, cross-account isolation and upload-resume |
| 4 | Document intelligence | PDF upload, OCR/AI extraction pipeline, candidate review and evidence UI | Product code and Edge Function sources present | Deploy functions; test real annual-report PDFs, OCR fallback, idempotency, retry, page provenance and original-file cleanup |
| 5 | Data governance | Validation, review/approval states, dataset versions and governance helpers | Code and migration present | Verify immutable approved versions, restatements, corrections, soft delete/recovery and server-enforced approval |
| 6 | Financial intelligence | Ratios, trend calculations, period handling, valuation helpers and calculation provenance | Engine and tests present; CI green on baseline | Complete golden financial-statement fixtures, edge cases, normalized persistence and reproducibility across versions |
| 7 | Research workspace | Notes, thesis, conclusions, source links, revision history and project exports | Client workflow present | Move normalized notes/thesis/conclusions/revisions to database; test multi-device sync and citation integrity |
| 8 | Security and access | RLS-enabled schema, owner-scoped policies, private temporary-report bucket | Some policies and migrations present | Apply migrations; execute negative tests with two users; close policy gaps; verify service-role isolation and signed upload lifecycle |
| 9 | Market intelligence | User-supplied CSV OHLCV observations with source metadata | Manual import present | Validate source/licence provenance, corporate-action and stale-data warnings; no live quote provider is currently accepted |
| 10 | Evidence-grounded AI research | No generative AI provider is currently wired for a research assistant | Not implemented | Build server-side grounded assistant with approved-data-only retrieval, page citations, abstention, prompt-injection isolation, quotas and audit |
| 11 | Monitoring and alerts | Watchlists, threshold rules and user-triggered evaluation | Client snapshot workflow present | Persist normalized watchlists/rules/events; add scheduled evaluation and delivery only after server worker and notification acceptance |
| 12 | Production maturity | CSV/JSON/print exports, OpenFIGI lookup, CI and Vercel deployment | First increments present; deployment READY | Add export jobs/signing/audit, integration health checks, observability, recovery drills, responsive/accessibility pass and full production smoke tests |

## Required test evidence

### Automated
- `pnpm test`
- `pnpm build`
- `deno check supabase/functions/calculate-financials/index.ts`
- `deno check supabase/functions/openfigi-mapping/index.ts`
- SQL migration lint/static checks and database-backed integration tests.
- Golden fixtures for at least 5 fiscal years, consolidated and standalone statements, restatements, missing inputs, negative/zero denominators, differing fiscal year ends, currency and scale changes.
- Export tests for formula injection, CSV quoting, excluded drafts and preserved source metadata.

### Database/security
- Confirm all migration versions are recorded in `supabase_migrations.schema_migrations`.
- Confirm all expected tables, constraints, indexes, triggers and Edge Functions exist.
- With two independent authenticated users, prove that each cannot read or mutate the other's projects, companies, workspace snapshots, uploads, annotations, notes, alert rules/events or export jobs.
- Prove anonymous users cannot read private records or temporary PDF objects.
- Prove clients cannot approve datasets or mutate immutable approved financial figures directly.
- Prove service-role credentials never enter the browser bundle.
- Test expired sessions, revoked sessions, failed uploads, orphan cleanup and retry idempotency.

### User acceptance
- Create a project, add a PSX company, attach reports, extract, review, approve, analyse, value, compare, write a thesis, add evidence, watchlist and export.
- Repeat after sign-out/sign-in and from a second browser/device.
- Verify all displayed figures have period, currency, basis, units and source provenance.
- Verify no illustrative/demo value is represented as live or approved company data.
- Verify mobile and desktop layouts, keyboard-only operation and screen-reader names for all controls.

## Known external execution boundary

This repository connection can change GitHub code and inspect Vercel deployment metadata. It does not provide a Supabase SQL execution/migration action or authenticated production test identities. Therefore migration application and database-backed RLS acceptance cannot honestly be marked complete from GitHub/Vercel status alone. Do not fetch or expose production database passwords or service-role keys to bypass this boundary.

## Release sign-off template

For each phase record:
- Commit SHA and PR
- CI run URL and passing job list
- Migration versions applied (if applicable)
- Database test run ID and sanitized results
- Preview and production deployment IDs
- Product-owner acceptance date
- Known limitations and rollback procedure

A phase remains **in progress** until all applicable gates above have evidence.