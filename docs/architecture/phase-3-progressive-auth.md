# Phase 3 — Progressive Registration and Private Workspace

## Agreed experience
- App opens without registration.
- Registration is requested only when the user first attempts to upload a report.
- Fields: full name, email, country, password.
- No OTP/email confirmation. Disable email confirmations in Supabase Auth settings.
- Preserve the pending selected File in application state and resume upload after signup.
- Subsequent visits use the persisted Supabase browser session.
- Research is private to the authenticated user; no public projects or cross-account access.

## Migration
Apply `20261218000400_progressive_auth_private_workspace.sql` after Phase 2. It adds profile metadata, creates the contributor record on Auth signup, adds company ownership, installs initial RLS policies for profiles/projects/companies/company links, and creates a private PDF-only `temporary-reports` bucket (50 MiB maximum; object paths start with the user's Auth UUID).

Sensitive report, extraction, dataset and research-detail tables deliberately remain default-deny until their owner-scoped application flows are implemented. Do not loosen them to make the current prototype work.

## Supabase configuration
1. Authentication → Providers → Email: disable email confirmations to meet the no-OTP requirement.
2. Set password minimum to 8 characters or higher.
3. Keep `temporary-reports` private.
4. Add Vercel Production and Preview environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
5. Never expose the service-role key in Vite/browser variables.

## Implementation boundary
This migration is the first Phase 3 security slice, not a production-ready app integration. The current frontend still persists its research model in localStorage and performs browser PDF parsing. Remaining work: add Supabase JS client, progressive signup/sign-in UI, resume the pending upload after signup, migrate localStorage data to owner-scoped DB records, add RLS for report/extraction/financial/research detail tables, and implement server-verified upload/evidence cleanup.

## Validation
Test in a non-production Supabase project with two accounts:
- Signup creates exactly one Auth user, contributor and profile.
- No confirmation step appears when disabled in Auth settings.
- Each account reads/writes only its own profile/projects/companies.
- Cross-account project/company access is denied.
- Anonymous access is denied.
- Storage rejects non-PDFs and paths not prefixed by the user's Auth UUID.
- Sensitive tables remain inaccessible to authenticated and anonymous clients until their dedicated policies exist.
