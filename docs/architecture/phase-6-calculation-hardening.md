# Phase 6 — calculation hardening and acceptance tests

## Delivered in this increment

### Deterministic tests
The Node.js built-in test runner executes financial calculation fixtures in CI without adding a paid service or runtime dependency. Tests cover the ratio catalogue, missing/non-finite inputs, zero and negative denominators, quick-ratio and ROIC denominator semantics, capex sign normalization, growth edge cases, CAGR constraints, average balances, period validation/comparability, statement alias collisions, and calculation provenance.

### Calculation correctness and provenance
- Calculation engine and formula versions are explicit: bizpoint-financial-engine-2.0.0, formula version 2.
- buildCalculationProvenance captures exact input values, optional normalized financial-figure IDs, page/excerpt evidence, dataset version, reporting period, currency, accounting basis, calculation timestamp, formula expression, result status/value and a deterministic source fingerprint.
- The fingerprint is deterministic FNV-1a 32-bit for change detection, not a cryptographic checksum or security boundary.
- CAGR requires a positive integer period count.
- Statement alias normalization correctly collapses whitespace and reports conflicts only when multiple source labels map to different values. It does not silently choose a winner.

### Period controls
- Added annual, half-year, quarterly, interim and TTM period descriptors.
- ISO calendar dates and start/end ordering are validated; quarterly and half-year duration checks flag obviously mislabeled periods.
- Exact period comparability requires the same period type and exact start/end dates. Mere overlap is not sufficient.
- commonPeriodKeys returns the intersection of periods present for every selected company.

### Database provenance foundation
Migration 20261220000200_phase6_calculation_provenance.sql extends the normalized calculation-result schema with dataset-version linkage, engine/formula versions, formula text, input snapshots, structured provenance and a deterministic source fingerprint. Result and input rows are immutable after insertion. Owner-scoped read policies are added; browser/client writes remain denied.

## Important integration boundary

The live application still calculates from the per-user workspace snapshot and does not yet write normalized calculation_results / calculation_result_inputs rows. The provenance builder is implemented and tested as a deterministic domain function, and the database is prepared for trusted writes, but a server-side worker/API and normalized dataset write path are still required before durable provenance is populated in production. No service-role secret belongs in the browser.

The current UI still models uploaded reports primarily as fiscal-year labels. Period descriptors are available as domain primitives, but report upload/review forms and the comparison UI have not yet been migrated to store/select quarterly, interim and TTM period metadata. Do not claim those period types are live in the product until that integration is complete.

## Acceptance checks
- pnpm test passes deterministic tests.
- pnpm build passes TypeScript and Vite production build.
- CI runs both commands for pull requests and pushes to main.
- Supabase migration must be applied and validated by the project owner. This repository change does not apply it automatically.
- Interactive browser acceptance, real-report comparisons and normalized server-side persistence remain separate acceptance gates.

## Remaining beyond this milestone
- Server-side calculation API/worker that writes immutable result and figure-level input rows.
- Migrate report metadata and UI to explicit reporting period descriptors.
- End-to-end tests using real annual/interim/quarterly disclosures and actual normalized figure IDs.
- Dated FX conversion, inflation adjustment, sector normalization, TTM construction and accounting-policy harmonization.
