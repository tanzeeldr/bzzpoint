# BizPoint API Contracts

## 1. Conventions

Base path: `/api/v1` for application-owned server endpoints. Supabase client queries may be used for safe RLS-scoped reads, but privileged writes and workflow transitions must use server-side commands or narrowly scoped database functions.

- JSON request/response bodies.
- UUID identifiers.
- UTC ISO-8601 timestamps.
- Validate every request server-side.
- Use idempotency keys for commands that create jobs, approve datasets, upload-complete and delete resources.
- Return stable error codes; do not expose stack traces, provider secrets or raw tokens.
- Pagination uses `limit` and opaque `cursor`.
- All mutation responses include the resulting resource state and request ID where possible.

## 2. Standard response envelope

Success:
```json
{
  "data": {},
  "meta": {
    "request_id": "uuid-or-correlation-id"
  }
}
```

Error:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be processed.",
    "details": []
  },
  "meta": {
    "request_id": "uuid-or-correlation-id"
  }
}
```

## 3. Research projects

| Method | Path | Purpose |
|---|---|---|
| GET | `/projects` | List discoverable public projects |
| POST | `/projects` | Create project; returns one-time capability material |
| GET | `/projects/:projectId` | Read public or capability-authorized project |
| PATCH | `/projects/:projectId` | Update allowed metadata |
| POST | `/projects/:projectId/archive` | Archive |
| POST | `/projects/:projectId/restore` | Restore archived project |
| DELETE | `/projects/:projectId` | Soft-delete project |
| POST | `/projects/:projectId/recover` | Recover within allowed window |

Create project request:
```json
{
  "name": "Example research",
  "description": "Research scope",
  "category": "equity_research",
  "tags": ["cement"],
  "visibility": "unlisted"
}
```

Response must expose any raw capability token only once over TLS. Store only its hash server-side. The exact token delivery/session mechanism must be finalized before implementation.

## 4. Company library

| Method | Path | Purpose |
|---|---|---|
| GET | `/companies` | Search shared company library |
| POST | `/companies` | Create company |
| GET | `/companies/:companyId` | Read company profile |
| PATCH | `/companies/:companyId` | Update profile |
| GET | `/companies/:companyId/reports` | List reports |
| POST | `/projects/:projectId/companies` | Link company to project |
| DELETE | `/projects/:projectId/companies/:companyId` | Unlink only |

Company creation should return a possible-duplicate warning when normalized name, alias or exchange/ticker matches existing records.

## 5. Reports and extraction

| Method | Path | Purpose |
|---|---|---|
| POST | `/reports` | Register report and create upload session |
| POST | `/reports/:reportId/upload-complete` | Verify completed upload and queue processing |
| POST | `/reports/:reportId/extract` | Start/restart extraction idempotently |
| GET | `/reports/:reportId/status` | Get report/job status |
| GET | `/reports/:reportId/extraction` | Read retained page evidence |
| GET | `/reports/:reportId/candidates` | Read candidate review projection |
| POST | `/reports/:reportId/retry` | Retry eligible failed processing |

Upload registration response contains:
- report ID;
- document ID;
- short-lived signed upload URL/required headers;
- maximum allowed size;
- upload expiry.

Never return a permanent public storage URL.

## 6. Dataset approval and corrections

| Method | Path | Purpose |
|---|---|---|
| GET | `/reports/:reportId/datasets` | List dataset versions |
| GET | `/datasets/:datasetId` | Read dataset |
| POST | `/datasets/:datasetId/approve` | Manual approval after server validation |
| POST | `/datasets/:datasetId/reject` | Reject candidate dataset |
| POST | `/datasets/:datasetId/corrections` | Create corrected version |
| GET | `/companies/:companyId/statements` | Read approved statements |
| GET | `/companies/:companyId/ratios` | Calculate/read ratios |
| GET | `/companies/:companyId/trends` | Historical trends |
| POST | `/analysis/compare` | Compare companies/datasets |

The client cannot set `status=approved` directly. Approval handler re-runs required checks and writes the approval method, policy version, approver/system identity and audit event atomically.

## 7. Research intelligence

| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/projects/:projectId/notes` | List/create notes |
| PATCH/DELETE | `/notes/:noteId` | Update/soft-delete note |
| POST | `/notes/:noteId/sources` | Attach evidence/source |
| GET/PUT | `/projects/:projectId/thesis` | Read/update thesis sections |
| GET/POST | `/projects/:projectId/conclusions` | List/create conclusions |
| POST | `/conclusions/:conclusionId/citations` | Attach financial figure citation |

Citations must reference immutable financial figures from a dataset version.

## 8. Governance and access

| Method | Path | Purpose |
|---|---|---|
| GET | `/projects/:projectId/history` | Project-visible history projection |
| POST | `/access/recovery` | Redeem recovery capability |
| POST | `/access/tokens/revoke` | Revoke a capability |
| GET | `/operations/jobs/:jobId` | Restricted job diagnostics |

Never expose unrestricted audit logs, token hashes, worker internals or provider billing metadata through public endpoints.

## 9. Error codes

- `VALIDATION_ERROR`
- `UNAUTHENTICATED`
- `FORBIDDEN`
- `NOT_FOUND`
- `CONFLICT`
- `IDEMPOTENCY_CONFLICT`
- `RATE_LIMITED`
- `UPLOAD_EXPIRED`
- `FILE_TOO_LARGE`
- `UNSUPPORTED_FILE_TYPE`
- `PROCESSING_FAILED`
- `DATASET_NOT_APPROVABLE`
- `RECOVERY_EXPIRED`
- `INTERNAL_ERROR`

## 10. API acceptance criteria

- Every mutation validates authorization and input on the server.
- Repeated idempotent requests do not create duplicate resources/jobs.
- Unlisted project access requires a valid capability.
- Public project listing never returns unlisted or deleted projects.
- Upload URLs expire and cannot be used to list or read arbitrary objects.
- Dataset approval cannot be performed by direct client-side status updates.
- Error responses do not leak secrets or internal stack traces.
- Pagination is stable under concurrent inserts.
