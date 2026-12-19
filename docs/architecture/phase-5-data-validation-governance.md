# Phase 5 — Data Validation and Governance

**Milestone scope:** Companies research module  
**Implementation status:** Frontend deterministic validation and local/cloud-workspace dataset version snapshots are implemented in this milestone. A normalized Supabase governance ledger and immutable dataset guards are supplied as a migration. The migration must be applied and verified by the project owner before the database protections are considered active.

## Delivered application behavior

### 1. Duplicate-period detection
- The report review workflow identifies another approved, non-preview dataset for the same company and fiscal year.
- A duplicate blocks approval by default.
- A duplicate can proceed only when the researcher explicitly marks the new report as a formal restatement.
- Approval of a restatement moves the previous report out of the active approved state and retains its prior dataset snapshot/version history.

The current frontend does not infer whether a document is a genuine restatement. That remains a researcher-confirmed declaration.

### 2. Deterministic validation policy

Policy version: `bizpoint-governance-1.0`.

Blocking findings:
- Invalid reporting year.
- Empty dataset.
- Non-finite numeric values.
- Duplicate approved fiscal period without explicit restatement.

Warnings:
- Missing core coverage (revenue, total assets, total liabilities, equity).
- Gross profit does not reconcile to revenue less cost of sales.
- Balance sheet does not reconcile to total assets = total liabilities + equity.
- Hierarchy checks for current assets, current liabilities, debt and cash.
- Unexpected negative values for normally positive balance-sheet/income metrics.
- Missing page reference for a manually reviewed source figure.
- Restatement supersedes a currently approved dataset.

Accounting reconciliation uses a 1% or one-unit tolerance (whichever is larger) to avoid treating ordinary rounding differences as hard failures. These checks are review signals, not assertions that an issuer has misstated its accounts. Metric-specific accounting treatment, presentation and sign conventions can differ; researchers must inspect the source disclosure.

Warnings require a separate explicit acknowledgement. The researcher must also attest that values, reporting year, units and basis were checked against the source. Blocking findings cannot be acknowledged away.

### 3. Review and approval
- Findings appear in the report review panel with severity, explanation and metric context.
- Approval remains blocked until hard errors are resolved.
- Warning acknowledgement is separate from source-review attestation.
- Preview/illustrative data remains outside approved financial datasets.
- Existing analysis continues to consume only reports in the approved state.

### 4. Immutable dataset versions
- Every new approval creates a versioned snapshot containing normalized figures, timestamp, approval method, validation policy version and findings summary.
- Correcting an approved report reopens a review draft; it does not overwrite the existing snapshot.
- The next successful approval creates the next version number.
- Formal restatement supersedes the previous active report while retaining its historical version snapshot.
- Older approvals created before Phase 5 are labelled legacy; version snapshots begin with the next correction or restatement because prior approval details were not historically recorded in the frontend model.

### 5. Database governance foundation
Migration: `supabase/migrations/20261220000100_phase5_data_governance.sql`.

It adds:
- `dataset_validation_runs` and `dataset_validation_findings` for policy-versioned validation evidence.
- Owner-scoped read policies; no browser write policies.
- A partial unique index for one active approved dataset version per report.
- Database triggers preventing mutation/deletion of approved or superseded dataset versions and their financial figures.
- A database approval gate requiring a validation run with zero blocking findings and matching policy version; warnings require manual approval.

**Important integration boundary:** The current application still persists its report workspace as a per-user JSON snapshot. It does not yet write normalized `dataset_versions`, `financial_figures`, `dataset_validation_runs` or `dataset_validation_findings` rows. The new migration is the database integrity foundation for that later normalized write path, not proof that the app is already using those tables. Trusted server-side approval and audit writes remain future integration work.

## Acceptance checks

### Application checks
1. Valid year, source-reviewed figures, and no blocking findings can be approved.
2. Invalid year and empty figures cannot be approved.
3. Non-finite values cannot be approved.
4. An approved same-year duplicate blocks approval unless marked as a restatement.
5. A restatement requires explicit acknowledgement and supersedes the prior active report.
6. Gross-profit and balance-sheet mismatches create warnings, not automatic rejection.
7. Missing source page references create warnings.
8. Warnings require explicit acknowledgement in addition to source attestation.
9. A corrected approved report creates a new version and preserves the old snapshot.
10. Preview figures cannot enter an approved dataset.
11. Superseded reports no longer feed active analysis.

### Database checks — required after migration application
1. Both governance tables exist and have RLS enabled.
2. Authenticated users cannot insert/update/delete governance rows directly.
3. User A cannot read User B's validation runs or findings.
4. Duplicate active approved versions for one report are rejected.
5. Approved/superseded dataset versions cannot be edited or deleted, except approved-to-superseded status transition.
6. Figures belonging to approved/superseded versions cannot be inserted, updated or deleted.
7. A dataset cannot transition to approved without a matching passing validation run.
8. Warning-bearing runs require manual approval.
9. The policy version on the approved dataset matches the validation run.

## Known limitations and deferred integration

- The frontend workspace snapshot is still the operational persistence model; normalized governance rows are not yet written by the application.
- No server-side validation service or trusted approval API is implemented in this phase.
- The browser validation policy is deterministic and review-oriented; it is not a complete accounting standards engine and cannot interpret every sector-specific disclosure.
- No automated issuer/company master deduplication or source-document cryptographic duplicate detection is implemented.
- The migration has not been applied to the user's Supabase project unless separately confirmed by the user.
- Database acceptance checks must be run in Supabase after applying the migration.

## Phase 5 exit definition

The Companies report-review workflow now has deterministic governance gates, explicit review acknowledgements, duplicate-period/restatement handling and immutable version snapshots in its current workspace model. Database-side integrity protections are defined but remain pending application and validation in Supabase. Do not describe the normalized server-side governance pipeline as production-integrated until that follow-on work is complete.


## Shared company library duplicate prevention

The company creation flow now normalizes the entered company name (lowercase and punctuation/spacing normalization) and checks the shared company library before creating a new record. When a matching name exists, creation is stopped and the user is directed to link the existing company to the current project. This supports the single shared-company-record model and avoids common duplicate records.

**Scope note:** This is a deterministic name-based safeguard, not a definitive legal-entity identity service. It does not yet use registration numbers, exchange tickers, jurisdiction-aware identifiers, aliases or fuzzy matching. Names with non-Latin scripts may not normalize reliably under the current ASCII-oriented implementation. Ambiguous cases still require human review.

## Supabase migration application status

The project owner confirmed that 20261220000100_phase5_data_governance.sql executed successfully in the Supabase SQL Editor on 20 December 2026. The migration is therefore applied in the project database. This confirms successful execution, but does not by itself establish that every database acceptance check (cross-account isolation, immutable-row behavior and approval-gate behavior) has been exercised. Those behavioral checks remain part of the database verification checklist above.

## Phase 5 delivery status update — 20 December 2026

- Company-name duplicate prevention is merged into main (PR #9).
- The Phase 5 governance migration has been successfully applied by the project owner.
- Application-level validation and workspace versioning remain distinct from the normalized database governance ledger; the application-to-ledger trusted-server integration is still deferred.
