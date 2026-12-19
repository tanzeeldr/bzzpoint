# BizPoint — Research Platform Expansion (Phases 7–12)

## External integration: OpenFIGI
BizPoint now includes an authenticated OpenFIGI ticker-to-security mapping integration. The browser calls the BizPoint Supabase Edge Function; the function validates the user Supabase access token and proxies the public OpenFIGI v3 mapping endpoint. No OpenFIGI API key is required for the basic mapping endpoint. Requests are rate-limited by the provider. The user must select the correct returned listing; a ticker may map to multiple securities or exchanges.

The lookup is an identity-resolution aid, not a quote or valuation feed. FIGI identifiers are retained in the current company research draft. OpenFIGI data must not be presented as audited financial disclosure. The Edge Function must be deployed after the migration/configuration changes are applied.

## Phase 7 — Research workspace
Existing project notes, thesis sections, conclusions and source citations remain available in the client workspace. This migration adds append-only note revision snapshots and source-linked annotations as normalized database foundations. Full normalized note/thesis/conclusion CRUD and cross-device synchronization remain outstanding.

## Phase 8 — Security and production readiness
The new tables are RLS-enabled and use owner-scoped policies. External mapping calls require an authenticated session. No provider secret is placed in the browser. Production acceptance is not complete until all outstanding migrations are applied, policy behavior is tested with separate accounts, function JWT handling is tested, and storage cleanup/backup/monitoring are exercised.

## Phase 9 — Advanced financial analytics
The schema adds timestamped external market-data observations as a separate data class from disclosed financial figures. No market quote provider, FX conversion, sector normalization, segment model or anomaly detector is activated by this migration. Those require source coverage, licensing review and explicit period/currency treatment.

## Phase 10 — AI research assistant
No generative model provider is wired in this increment. Any future assistant must ground claims in approved dataset versions and page evidence, cite each material claim, distinguish disclosed facts from calculations and model interpretation, and abstain when evidence is missing. Provider keys must remain server-side and cost controls must be enforced.

## Phase 11 — Collaboration and research intelligence
The migration adds watchlists, saved comparisons, annotations, alert rules/events and activity-event foundations. Real-time collaboration, comments/mentions, team membership/role management and notification delivery remain outstanding.

## Phase 12 — Product maturity and ecosystem
The migration adds export-job, alert and activity foundations. Actual export workers, download signing, watchlist monitoring schedules, notification delivery, API access controls, billing and subscription enforcement remain outstanding.

## Database migration order
After the earlier Phase 2, Phase 3, Phase 4, Phase 5 and Phase 6 migrations, apply:
- 20261220000300_phase6_calculation_persistence.sql
- 20261220000400_research_platform_expansion.sql

The Supabase project must also deploy calculate-financials and openfigi-mapping. The repository CI type-checks both Edge Functions. This code change does not apply SQL to the user Supabase project or deploy Edge Functions by itself.


## Phase 12 — user-initiated research exports (first increment)

The project overview now offers CSV and JSON exports without requiring a paid provider or background worker.

- CSV exports one row per verified financial figure and includes project, company, symbol, sector, exchange, currency, accounting basis, report, period, metric, value, source page and excerpt.
- JSON exports the project research context (notes, thesis and conclusions) plus linked company metadata and verified report datasets with evidence.
- Draft, unapproved and illustrative preview reports are excluded from both formats.
- CSV text cells are quoted and escaped; formula-like text is prefixed to reduce spreadsheet formula injection risk. Numeric financial values remain numeric.
- Exports retain each company's original currency and accounting basis. No currency conversion, fiscal normalization or inferred data is applied.

**Boundary:** This is a browser-generated, user-initiated export. The database export-job table, background workers, signed download URLs, XLSX/PDF generation, export audit trail and expiry cleanup remain outstanding. The UI must not imply those server-side services are active.


## Phase 7 — note revision history (client workspace increment)

Research Notes now support explicit, user-created content snapshots. Each snapshot preserves the note title, body and tags; restoring an earlier snapshot appends a new revision rather than rewriting prior snapshots. Duplicate snapshots of unchanged content are suppressed. Company, metric and document links remain attached to the live note.

**Persistence boundary:** These revisions are stored inside the existing per-user workspace snapshot and therefore follow that snapshot's current local/cloud persistence behavior. They are not yet written to the normalized `research_note_revisions` table, and this client-side history is not a tamper-proof audit log. Trusted normalized note CRUD, server-generated revisions and cross-device database synchronization remain outstanding.


## Phase 9 — user-supplied PSX market history (first increment)

A company-level Market Data workspace accepts user-supplied CSV OHLCV observations. Imports require a source name and an explicit confirmation that the user has rights to use the data in their private workspace. Rows are validated for ISO dates, finite non-negative values, valid high/low relationships, duplicate dates, and bounded file/row sizes. Market observations remain separate from approved statement figures and preserve source metadata. The latest imported close may be used as the valuation comparison price unless the user manually overrides it.

This increment is not a live feed, does not scrape PSX, and does not authorize redistribution. Automated provider integration, data licensing, refresh schedules, corporate-action adjustments, FX, and sector benchmarking remain outstanding.


## Phase 11 — PSX watchlists and user-evaluated threshold alerts (first increment)

The workspace now supports a cross-project company watchlist, alert rules for imported market prices and the latest approved revenue, net profit, operating cash flow and net profit margin, plus an in-app event history. Alert rules fire on a false-to-true threshold transition and retain their last observed state to avoid repeated events on every evaluation. Users explicitly run evaluation after updating their data.

**Boundary:** Watchlists, rules and event history are currently stored in the existing per-user workspace snapshot. Evaluation is user-initiated, not scheduled. Email/push notifications, background monitoring, multi-user collaboration and normalized server-side alert persistence remain outstanding.


## Phase 12 — print-ready research report (first increment)

Project-level Print Report now creates an A4 print layout containing the project scope, latest approved non-preview company financial figures with source pages, imported market-price source details, thesis sections, research notes and conclusions. The user can save it as PDF through the browser print dialog. The report clearly states its data boundaries and is generated locally in the browser.

**Boundary:** This is user-initiated browser printing, not a server-generated PDF job. Background export workers, XLSX generation, signed download URLs, audit/expiry and automated delivery remain outstanding.
