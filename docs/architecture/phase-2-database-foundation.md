# Phase 2 — Database Foundation

## Status

Migration files prepared on \`feat/phase-2-database-foundation\`. They have not been applied to any Supabase project in this step.

## Files

1. \`supabase/migrations/20261218000100_create_bizpoint_core.sql\`
   - Extensions and domain enums
   - Contributors and capability-token records
   - Projects, companies, aliases and project-company links
   - Temporary document metadata and company reports
2. \`supabase/migrations/20261218000200_create_extraction_financial_research.sql\`
   - Extraction jobs, pages and candidates
   - Metric definitions and versioned financial datasets
   - Financial figures and calculation lineage
   - Notes, sources, thesis, conclusions and citations
   - Audit, deletion and processing usage records
3. \`supabase/migrations/20261218000300_add_indexes_enable_rls.sql\`
   - Query indexes and partial uniqueness
   - RLS enabled on every application table with no client policies yet (default deny)

## Safety behavior

- Foreign keys use restrictive deletion behavior for shared companies, reports and cited financial evidence.
- Project-owned notes/thesis/conclusions and project-company links cascade only with the project record; soft deletion is the normal application behavior.
- Original PDF storage is represented by private object metadata; actual Storage bucket setup and upload policies are not included in these SQL migrations.
- Financial facts use NUMERIC types.
- Dataset versions carry approval method, policy version and validation summary.
- Approved figures are not updated by this schema design; corrections should create a new dataset version.
- RLS is enabled but no anon/authenticated policies are added. Client access is intentionally blocked until Phase 3.

## Important implementation notes

- \`contributors.auth_user_id\` references \`auth.users\`, available in Supabase. Apply these migrations to a Supabase database, not a generic PostgreSQL instance without the Supabase Auth schema.
- \`public_slug\` is optional and unique; unlisted projects must use capability-based access, not a guessable slug.
- Exchange/ticker uniqueness is enforced only where both values are present and the company is active.
- Dataset figure uniqueness is intentionally not restricted to metric alone; comparative periods and segments can coexist.
- A future migration should introduce a normalized financial dimensions table if the pilot proves the current period/segment representation insufficient.
- This migration set creates structure only. It does not implement API endpoints, capability verification, RLS policies, OCR workers or AI providers.

## Validation required before applying

1. Use a non-production Supabase project.
2. Apply migrations in filename order using Supabase CLI.
3. Run schema inspection and SQL smoke tests.
4. Confirm all expected tables/enums/indexes exist.
5. Confirm anon/authenticated roles cannot access tables while no policies exist.
6. Test inserts/foreign keys/check constraints using a privileged test context.
7. Confirm rollback/restore procedure before production deployment.

## Phase 2 completion gate

Phase 2 is complete only after these migrations have been applied and validated in a non-production Supabase environment. A Git commit alone is not database deployment.
