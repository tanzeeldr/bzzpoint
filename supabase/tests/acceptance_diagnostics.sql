-- BizPoint database acceptance diagnostics
-- Read-only. Run in the Supabase SQL Editor after applying all repository migrations.
-- This checks schema presence and RLS posture; it does not replace two-user authorization tests.

with expected_migrations(version) as (
  values
    ('20261218000100'),
    ('20261218000200'),
    ('20261218000300'),
    ('20261218000400'),
    ('20261218000500'),
    ('20261218000600'),
    ('20261219000100'),
    ('20261220000100'),
    ('20261220000200'),
    ('20261220000300'),
    ('20261220000400')
),
migration_status as (
  select e.version,
         exists(select 1 from supabase_migrations.schema_migrations m where m.version=e.version) as applied
  from expected_migrations e
),
expected_tables(table_name) as (
  values
    ('contributors'),('research_projects'),('companies'),('company_reports'),
    ('extraction_jobs'),('extraction_pages'),('extraction_candidates'),
    ('dataset_versions'),('financial_figures'),('calculation_results'),
    ('research_notes'),('research_note_revisions'),('research_annotations'),
    ('research_watchlists'),('research_watchlist_items'),('saved_comparisons'),
    ('external_company_identifiers'),('market_data_observations'),
    ('research_alert_rules'),('research_alert_events'),('research_export_jobs'),
    ('research_activity_events'),('workspace_snapshots'),('temporary_report_uploads')
),
table_status as (
  select e.table_name,
         c.oid is not null as exists,
         coalesce(c.relrowsecurity,false) as rls_enabled,
         coalesce(c.relforcerowsecurity,false) as rls_forced
  from expected_tables e
  left join pg_class c on c.oid=to_regclass('public.'||e.table_name)
)
select 'migration' as check_type, version as item, applied as passed, null::boolean as rls_enabled, null::boolean as rls_forced
from migration_status
union all
select 'table', table_name, exists, rls_enabled, rls_forced
from table_status
order by check_type, item;

-- Review effective policies on all user-data tables.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public','storage')
  and tablename in (
    'workspace_snapshots','temporary_report_uploads','research_projects','companies',
    'company_reports','extraction_jobs','extraction_candidates','dataset_versions',
    'financial_figures','research_notes','research_note_revisions','research_annotations',
    'research_watchlists','research_watchlist_items','saved_comparisons',
    'market_data_observations','research_alert_rules','research_alert_events',
    'research_export_jobs','objects'
  )
order by schemaname, tablename, policyname;
