# Phase 6 — trusted calculation persistence

## Edge Function
`POST /functions/v1/calculate-financials`

Request body: `{"datasetVersionId":"UUID"}`. Send the user's Supabase access token in the Authorization bearer header.

The function validates the bearer token with Supabase Auth, resolves the active contributor, checks that the dataset is approved, and verifies ownership of its non-deleted company before loading figures. It reads only figures belonging to the requested immutable dataset version.

The service-role key is used only inside the Supabase Edge Function. It is never included in Vite environment variables or browser code. Gateway JWT verification is disabled to allow the function to return controlled authentication errors; the function performs its own mandatory JWT validation before any privileged query.

## Calculation and storage
- Reuses the versioned calculation engine and canonical metric-code mapping.
- Produces all 17 ratio definitions for each disclosed period label.
- Missing inputs remain explicit; duplicate canonical source figures invalidate that calculation rather than silently choosing a value.
- Stores formula and engine versions, exact input snapshots, normalized figure IDs, source page/excerpt, dataset ID, approval context and a SHA-256 fingerprint.
- A unique dataset/definition/formula-version/period key makes requests idempotent.
- A service-role-only Postgres RPC writes each result and its source-figure links atomically. Result and input rows remain immutable.

## Deployment and prerequisites
Apply migrations in chronological order: Phase 2 core schema; Phase 4 evidence access; Phase 5 governance; Phase 6 calculation provenance; then `20261220000300_phase6_calculation_persistence.sql`. Deploy the Edge Function with Supabase CLI. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions; do not copy the service-role key into Vercel or the browser.

## Integration boundary
The current browser review flow still stores workspace JSON snapshots and does not create normalized `company_reports`, `dataset_versions` or `financial_figures` rows. Therefore this endpoint can calculate and persist normalized datasets once those rows exist, but the existing approval button cannot call it yet. A separate normalized ingestion/approval bridge and explicit period metadata in the report UI remain required before this becomes an end-to-end user workflow. No live database or function deployment has been performed by this repository change.
