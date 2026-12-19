# BizPoint — Phase 1 Architecture Blueprint

**Status:** Draft for product-owner review  
**Branch:** `docs/phase-1-architecture`  
**Scope:** Architecture and implementation specifications only. No production schema, application code, or infrastructure has been changed by this phase.

## Purpose

This document set translates the approved product decisions into an implementable technical design for BizPoint, a financial-disclosure research platform.

## Approved product decisions

1. Research projects support **Public** and **Unlisted** visibility.
2. Companies live in one shared company library and can be linked to multiple projects.
3. Original report PDFs are temporary processing inputs and are deleted after extraction evidence has been safely retained and verified.
4. Dataset approval may be automatic, but only after deterministic validation and evidence requirements pass. Uncertain or failed records require review.
5. Project deletion is soft deletion with a proposed 30-day recovery window.
6. OCR and AI-assisted extraction are part of the initial product architecture, not a later add-on.

## Documents in this blueprint

| Document | Purpose |
|---|---|
| [System architecture](./system-architecture.md) | Components, trust boundaries, deployment and data flow |
| [Data model](./data-model.md) | Entity inventory, field-level dictionary, relationships and constraints |
| [Security and access](./security-and-access.md) | Identity assumptions, visibility, RLS, capability tokens and threat controls |
| [Extraction pipeline](./extraction-pipeline.md) | Upload, OCR, AI extraction, validation, approval, evidence retention and cleanup |
| [API contracts](./api-contracts.md) | Versioned application operations and request/response conventions |
| [Cost and operations](./cost-and-operations.md) | Usage controls, observability, retries, retention and free-tier risk |
| [Phase 1 checklist](./phase-1-checklist.md) | Completion gates and decisions requiring approval |

## Non-goals for Phase 1

- Creating Supabase tables or migrations.
- Implementing authentication or authorization code.
- Implementing OCR/AI provider integrations.
- Replacing the frontend's LocalStorage persistence.
- Changing the production Vercel deployment.
- Promising that all OCR/AI processing can operate at zero cost.

## Architecture principles

- **Evidence first:** every accepted financial value must be traceable to a report, page, excerpt and immutable dataset version.
- **Shared entities, scoped research:** company identity is global; project-specific research remains project-scoped.
- **Immutable approved datasets:** corrections create a new version; they do not rewrite previously cited evidence.
- **Server-side trust:** provider secrets, approval decisions, token verification and privileged writes never run in the browser.
- **Recoverable deletion:** soft deletion is explicit and auditable; shared companies are not deleted when unlinked from a project.
- **Cost-aware processing:** avoid unnecessary OCR/AI calls, record usage, cap file size/pages and support retries without duplicate work.
- **Incremental delivery:** each implementation milestone must have acceptance tests before the next is started.

## Key terminology

- **Report:** a disclosure document's logical record, including period, basis and type.
- **Document:** the temporary binary file used to process a report.
- **Extraction job:** one processing attempt with provider/model/prompt versions.
- **Candidate:** an extracted value awaiting validation or review.
- **Dataset version:** a frozen, approved or rejected set of financial figures for a report.
- **Financial figure:** a normalized metric value within a dataset version.
- **Evidence:** retained page text and excerpt metadata that supports a candidate or figure.
- **Capability token:** a high-entropy secret granting a narrow action, such as editing or recovering a project. It is not a verified user identity.


## Approved multi-asset direction

BizPoint's long-term product scope is a multi-asset investment research platform. Companies is the only active asset module for the current development focus. Commodities, Digital Assets and Real Estate are visible as Coming Soon modules, but their research engines and domain schemas are not part of the current implementation. See [Multi-asset product scope](./multi-asset-product-scope.md).


## Phase 5 — Data Validation and Governance

See [Phase 5 data validation and governance](./phase-5-data-validation-governance.md) for the deterministic Companies validation policy, duplicate/restatement handling, immutable workspace dataset snapshots and Supabase migration application confirmed; behavioral database acceptance checks remain to be completed.


## Phase 6 — Financial Intelligence Engine

See [Phase 6 financial intelligence](./phase-6-financial-intelligence.md) for the typed calculation engine, average-balance returns, statement-label normalization, period-aware comparison safeguards, growth/CAGR helpers and deferred analytics integration.
