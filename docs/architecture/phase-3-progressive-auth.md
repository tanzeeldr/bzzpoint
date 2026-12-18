# Phase 3 — Progressive Registration, Private Workspace and Temporary Reports

## Agreed experience
- The app opens without registration.
- Registration is requested when the visitor first selects a PDF report.
- Signup fields: full name, email, country and password (minimum 8 characters).
- No OTP/email confirmation is used; disable email confirmations in Supabase Auth settings.
- The selected PDF remains in tab memory during signup and is resumed after signup/sign-in.
- Subsequent visits restore the Supabase session.
- Each authenticated user has a private workspace.

## Migrations
Apply in order after Phase 2:
1. `20261218000400_progressive_auth_private_workspace.sql`
2. `20261218000500_private_workspace_snapshots.sql`
3. `20261218000600_temporary_report_upload_ledger.sql`

Migration 004 creates the user profile and contributor on signup, initial owner-scoped policies for projects/companies/links, and a private PDF-only `temporary-reports` bucket (50 MiB maximum; object paths begin with the Auth UUID).

Migration 005 creates `workspace_snapshots`, one JSONB workspace document per authenticated user, with RLS restricting reads and writes to `auth.uid()`. This is the cloud persistence bridge for the current nested React data model. Migration 006 adds an owner-scoped ledger for temporary PDF objects. The normalized financial/research tables remain in the schema but are not yet the app's write model. Do not claim normalized per-table persistence until that migration path is implemented.

## Supabase configuration
1. Authentication → Providers → Email: disable email confirmations for the agreed no-OTP signup.
2. Set the password minimum to 8 characters or higher.
3. Keep `temporary-reports` private.
4. Ensure the API exposes the `public` schema and default PostgREST access is enabled for authenticated users.
5. Vercel environment variables for Production, Preview and Development: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
6. Never expose the service-role key in Vite/browser variables.

## Frontend behavior
- Supabase Auth REST endpoints are used directly; no service-role credential is shipped to the browser.
- The app loads/saves the workspace snapshot through PostgREST using the user's access token.
- Existing local preview data is imported into the account only when that account has no cloud snapshot; the local copy is then removed.
- PDF files are uploaded to the private bucket before the report workflow resumes. The app records each temporary object in an owner-scoped ledger, extracts the PDF in the browser, and deletes the object and ledger row after extraction/preview or report removal. On sign-in, expired objects from previous sessions are cleaned up for that account.
- PDF file objects are held only in tab memory and must be reattached after reload.

## Security and operational boundary
- Snapshot RLS is owner-scoped and the table is not granted to anon.
- Temporary Storage object policies restrict access to paths prefixed by the caller's Auth UUID.
- This client-side flow does not provide a server-side extraction worker, OCR/AI provider, scheduled orphan cleanup, malware scanning, or a transactional upload ledger. If the browser closes before cleanup, a temporary object may remain until that user signs in again and the client-side expiry cleanup runs. Add a trusted scheduled cleanup function before production use.
- JSONB snapshot persistence is a transitional cloud store, not the final normalized financial database. Large workspaces may eventually exceed practical request/row limits; split the payload into relational records before scaling.
- Do not relax RLS on sensitive normalized tables to make browser writes succeed.

## Validation checklist
Run in a non-production Supabase project first:
- Confirm both migrations appear in Supabase migration history.
- Signup creates one Auth user, contributor and profile.
- Confirm no email confirmation step is required.
- Account A can create/load its own snapshot; Account B cannot read or overwrite it.
- Anonymous access to snapshots is denied.
- Storage accepts PDF files up to 50 MiB only and rejects non-PDFs or another user's folder.
- Temporary upload ledger rows are owner-scoped and expired objects are removed on the next sign-in.
- Select a PDF while logged out, complete signup, and confirm the selected report appears in the report workflow.
- Extract/preview a report and confirm the temporary object is deleted from Storage.
- Sign out and confirm the previous account's workspace is not displayed.
- Reopen the app and confirm the authenticated workspace reloads from Supabase.
