# BizPoint Security and Access Model

## 1. Identity model

The current product direction does not require mandatory account registration for initial research creation. Therefore:

- A contributor record represents an application actor, not a verified person.
- An anonymous contributor may create a project and receive a high-entropy recovery/edit capability.
- If Supabase Auth is introduced, `contributors.auth_user_id` links the application actor to the authenticated user.
- Never treat a browser-stored project ID as proof of authorization.
- Never store raw capability tokens in the database. Store a cryptographic hash and compare hashes server-side.

A later account-based identity model may replace or supplement anonymous capabilities, but must preserve explicit project ownership and recovery semantics.

## 2. Project visibility

| Visibility/status | Discovery | Read | Write |
|---|---|---|---|
| Public + active | Listed in public discovery | Anyone | Authorized project capability or authenticated role |
| Public + archived | Not in default discovery; may be accessible by direct URL | Public read projection | Authorized capability only |
| Unlisted + active | Never listed or indexed | Anyone holding valid unlisted capability/link | Separate edit capability |
| Deleted | Hidden from discovery | Recovery capability only during recovery window | Recovery/owner workflow only |

**Unlisted is not private.** Anyone who receives the unlisted link may share it. Do not place confidential personal, commercial or regulated information in an unlisted project under the assumption that it is access-controlled like a private workspace.

## 3. Capability tokens

Token types:
- `unlisted_view`: read-only access to one unlisted project.
- `project_edit`: scoped write access to one project.
- `project_recovery`: restore a soft-deleted project during the recovery window.
- `admin_recovery`: exceptional administrative recovery; not exposed to public clients.

Requirements:
1. Generate at least 256 bits of cryptographically secure randomness.
2. Store only a one-way hash (prefer keyed HMAC or a password-hash approach appropriate for high-entropy tokens).
3. Scope each token to one project and a small set of actions.
4. Support expiry and revocation.
5. Rate-limit verification attempts.
6. Never include tokens in analytics, logs, error messages or audit metadata.
7. Use HTTPS only.
8. Prefer secure, HttpOnly, SameSite cookies for browser sessions where the application architecture supports them; avoid long-lived tokens in LocalStorage.
9. Do not reuse one token for viewing, editing and recovery.

## 4. RLS policy principles

RLS is mandatory for tables reachable through the Supabase client.

- Default deny; explicitly grant only required SELECT/INSERT/UPDATE operations.
- Public reads must be restricted to public, active or explicitly allowed archived projects.
- Unlisted reads require a server-verified capability/session. A simple `visibility='unlisted'` check is insufficient.
- Public discovery queries must exclude unlisted and deleted projects.
- Project-owned notes, thesis, conclusions and links must inherit project authorization.
- Shared companies and approved public financial data may have public read policies only after product policy confirms those records are intended for public access.
- Sensitive tables (access_tokens, documents, extraction_jobs, raw candidates before approval, usage internals) must not be directly readable by anonymous clients.
- Service-role access is server-side only and bypasses RLS; every such operation must perform explicit authorization and validation.
- Use security-definer functions sparingly, set a safe search_path, validate caller scope, and avoid dynamic SQL.

### Policy matrix (logical)

| Data | Anonymous public visitor | Valid unlisted viewer | Project editor | Worker/service |
|---|---:|---:|---:|---:|
| Public active project | Read public projection | Read | Read/write | Required |
| Unlisted project | No | Read | Read/write | Required |
| Deleted project | No | No | Recovery only | Required |
| Shared company profile | Read approved public fields | Same | Create/update by authorized workflow | Required |
| Company reports | Public metadata only if policy allows | Same | Authorized workflow | Required |
| Original PDFs | No | No | No direct bucket listing; signed upload only | Temporary processing |
| Extraction pages/candidates | No | No | Authorized review projection only | Required |
| Approved financial figures | Read according to project/company publication policy | Same | Authorized correction via new version | Required |
| Access token hashes | No | No | No direct access | Required |
| Audit/usage internals | No | No | Limited project history projection | Required |

## 5. Storage security

- Use a private bucket for temporary PDFs.
- Upload only through short-lived signed upload permissions after a report/job is created.
- Enforce file size, MIME type and PDF signature checks server-side; MIME type alone is not trusted.
- Use random object paths, not user-supplied filenames as paths.
- Do not expose permanent public object URLs.
- Restrict worker access to the exact object/job.
- Delete originals after retained page text, excerpts and candidate evidence are committed and verified.
- Run a cleanup reconciler for objects left behind after failures.
- Do not store source documents in public project storage.

## 6. Application and API controls

- Validate all input server-side with schemas.
- Apply rate limits to project creation, token verification, upload initiation, extraction and public search.
- Add bot protection where abuse is likely.
- Use idempotency keys for upload completion, extraction start, approval and deletion commands.
- Enforce state transitions server-side.
- Return sanitized errors; log detailed diagnostics privately.
- Use CORS allowlists and secure headers.
- Keep provider keys and Supabase service-role key in server-only environment variables.
- Vite variables prefixed with `VITE_` are public and must never contain secrets.

## 7. Audit requirements

Record:
- project creation, visibility changes, archive, restore and deletion;
- company linking/unlinking;
- report creation and document upload/deletion;
- extraction job start, retry, failure and completion;
- candidate review and dataset approval/rejection;
- manual corrections and new dataset versions;
- capability creation/revocation (never the raw token);
- administrative actions.

Audit logs should be append-only to ordinary application roles. Metadata must not contain raw secrets, unnecessary personal data or complete source documents.

## 8. Threat model

| Threat | Mitigation |
|---|---|
| Guessable unlisted URL | High-entropy capability; no public listing; rate limits |
| Stolen edit token | Narrow scopes, expiry, revocation, secure cookie/session handling |
| Unauthorized database query | RLS default-deny and negative tests |
| Malicious PDF | File limits, parser isolation, content validation, worker timeouts |
| Prompt injection in report text | Treat document text as untrusted data; extraction prompt isolates instructions from source content |
| AI hallucinated financial value | Evidence requirement, deterministic validation, review thresholds |
| Duplicate/replayed job | Idempotency keys and atomic worker claim |
| Public API abuse | Rate limits, quotas, bot controls |
| Secret leakage | Server-only secrets, sanitized logs, secret scanning |
| Premature PDF deletion | Evidence commit verification and cleanup state machine |
| Accidental shared-company deletion | Restrict cascades; block deletion while linked/referenced |

## 9. Security acceptance tests

Before launch:
- Anonymous user cannot read unlisted project without a valid view capability.
- Unlisted project never appears in discovery or sitemap.
- Public visitor cannot access deleted projects.
- Viewer cannot write.
- Editor cannot read access token hashes or original PDFs.
- Revoked/expired token is rejected.
- Client cannot directly approve a dataset by updating a status field.
- Client cannot change a figure in an approved dataset.
- Worker can process only authorized job objects.
- No secret is present in browser bundle, logs or repository.
