# BizPoint System Architecture

## 1. Architecture overview

BizPoint will use a browser-based React application, Supabase as the managed PostgreSQL and access-control foundation, and server-side functions/background workers for privileged workflows. Vercel hosts the frontend and may host lightweight application endpoints where appropriate. GitHub remains the source of truth for code and migrations.

```mermaid
flowchart TB
  U[Researcher / Public visitor] --> FE[React + Vite frontend]
  FE -->|Public reads / scoped queries| DB[(Supabase PostgreSQL)]
  FE -->|Upload initiation / commands| API[Server-side API / Edge Functions]
  FE -->|Temporary upload| ST[(Private temporary object storage)]
  API --> DB
  API --> ST
  API --> Q[Processing job queue]
  Q --> W[Background processing worker]
  W --> OCR[OCR / text extraction provider]
  W --> AI[AI extraction provider]
  W --> DB
  W --> ST
  DB --> FE
  GH[GitHub repository] -->|CI / source| VD[Vercel deployment]
  VD --> FE
  API --> LOG[Audit, job and usage records]
  W --> LOG
```

## 2. Component responsibilities

| Component | Responsibility | Must not do |
|---|---|---|
| React + Vite frontend | User interface, form validation for usability, rendering research and evidence | Hold service-role keys, make privileged approval decisions, call paid providers with secret credentials |
| Supabase PostgreSQL | Canonical structured records, relational integrity, RLS, approved financial datasets | Store original PDFs permanently under the agreed deletion policy |
| Supabase Auth / contributor identity | Optional identity foundation if later enabled | Be assumed to exist in the current frontend |
| Supabase Storage | Private, short-lived source PDF staging | Publicly expose source documents |
| Edge Functions / server API | Validate commands, verify capabilities, issue signed upload permissions, enforce state transitions | Become a long-running OCR worker |
| Background worker | OCR, AI extraction, normalization, validation, cleanup and retries | Trust unvalidated AI output |
| OCR provider | Page text and layout extraction | Decide whether financial values are approved |
| AI provider | Map evidence to metric candidates and explain ambiguity | Be the source of truth for approval |
| Vercel | Frontend hosting and deployment; lightweight server routes if useful | Replace PostgreSQL, durable job processing or object storage |
| GitHub | Source control, reviewed changes, migration history | Store production secrets |

## 3. Trust boundaries

1. **Browser boundary:** all browser input is untrusted, including file metadata, project IDs, values, and capability tokens.
2. **Application boundary:** server-side handlers validate input, authorization and state transitions.
3. **Database boundary:** RLS protects row access; constraints protect relational and domain invariants.
4. **Provider boundary:** OCR/AI providers receive only the minimum necessary document data. Provider keys remain server-side.
5. **Storage boundary:** source PDFs are private, temporary objects with short-lived access.
6. **Public boundary:** public project data is intentionally readable; unlisted data is accessible only through an unguessable link/token and must not appear in public discovery.

## 4. Primary data flows

### 4.1 Research project read/write

- Browser requests project data.
- Server or RLS-scoped database access checks public visibility or a valid project capability.
- Public projects can be discovered and read according to the public projection.
- Unlisted projects are excluded from discovery and require the share capability.
- Writes pass through narrowly scoped server-side commands or constrained database functions.

### 4.2 Company library

- Company records are global shared entities.
- A project links to a company through a join table.
- Removing the link does not delete the company or its reports.
- Company creation/search must check aliases and exchange/ticker combinations to reduce duplicates.

### 4.3 Report processing

- Create report metadata and a processing job.
- Issue a short-lived signed upload URL for a private temporary object.
- Browser uploads directly to storage.
- Browser notifies the server that upload completed.
- Server verifies object existence, size, checksum and report ownership.
- Worker classifies, extracts, validates and persists evidence/candidates.
- Eligible candidates are assembled into a dataset version.
- Original object is deleted only after evidence persistence and integrity checks succeed.

### 4.4 Financial analysis

- Analysis reads approved dataset versions only.
- Each calculation is deterministic and versioned.
- Outputs retain links to input financial figures and calculation definitions.
- Missing values remain missing; the engine must not silently invent or impute financial data.

## 5. Deployment topology

| Environment | Purpose | Data |
|---|---|---|
| Local development | Feature work and migration testing | Synthetic or sanitized fixtures |
| Preview | Review pull requests and integration behavior | Non-production Supabase project or isolated test data |
| Production | Live public research platform | Production Supabase project |

Required environment separation:
- Separate Supabase projects for production and non-production where feasible.
- Separate Vercel environment variables.
- No production service-role key in Vite-exposed variables.
- Migrations committed to Git and applied deliberately.
- Production database changes must be backed up and reversible where possible.

## 6. Suggested repository structure

```text
docs/
  architecture/
    README.md
    system-architecture.md
    data-model.md
    security-and-access.md
    extraction-pipeline.md
    api-contracts.md
    cost-and-operations.md
    phase-1-checklist.md
supabase/
  migrations/
  functions/
src/
  components/
  features/
  lib/
  services/
  types/
tests/
  unit/
  integration/
  e2e/
```

The structure is a target organization, not a claim that these directories already exist.

## 7. Architectural decisions and caveats

- Use PostgreSQL as the canonical store; do not use GitHub as a database.
- Use Supabase Storage only for temporary document staging under the agreed deletion policy.
- Use a durable queue or database-backed job table with worker claiming/locking. Do not rely on a single browser request or short-lived serverless invocation for multi-page OCR.
- Use Edge Functions for orchestration and privileged commands, not long-running heavy processing.
- The precise worker host and queue mechanism must be selected after benchmarking provider limits, execution duration and free-tier constraints.
- The current frontend uses LocalStorage. Replacing it is a later implementation task, not part of this specification.
