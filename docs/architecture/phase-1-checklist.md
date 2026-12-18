# Phase 1 Completion Checklist

**Status:** Architecture draft prepared; awaiting product-owner review and sign-off.

## Deliverables

- [x] 1.1 System architecture and component responsibilities
- [x] 1.2 Database entity inventory
- [x] 1.3 Field-level data dictionary draft
- [x] 1.4 Primary/foreign-key relationships and ERD
- [x] 1.5 Constraints and index recommendations
- [x] 1.6 Deletion, recovery and retention rules
- [x] 1.7 Logical RLS/security matrix
- [x] 1.8 Versioned API contract draft
- [x] 1.9 OCR/AI extraction and evidence-retention workflow
- [x] 1.10 Cost and operational control plan

## Sign-off items before Phase 2

These items require explicit review; they must not be treated as silently approved merely because the draft exists.

- [ ] Confirm anonymous contributor/capability model for the first release.
- [ ] Confirm whether unlisted viewing links are bearer capabilities and how they are stored in the browser.
- [ ] Confirm whether public company profiles and approved financial datasets are globally readable, or only readable through public projects.
- [ ] Confirm report period/dimension model supports comparative periods, quarters, segments, per-share values and restatements.
- [ ] Confirm which metrics may be auto-approved and the initial conservative validation thresholds.
- [ ] Confirm recovery period (30 days proposed).
- [ ] Confirm retention policy for extracted page text and audit events.
- [ ] Select OCR/AI provider strategy after benchmark and pricing review.
- [ ] Select durable queue/worker hosting after execution-limit and cost testing.
- [ ] Confirm upload limits and monthly processing quotas.

## Phase 1 exit criteria

Phase 1 is complete for implementation planning when:
1. Product-owner decisions above are resolved.
2. Data model has no unresolved critical ambiguity.
3. Security model has an implementable RLS/capability design.
4. Extraction workflow has testable approval and cleanup gates.
5. API contracts align with the existing frontend features.
6. Phase 2 can begin without guessing core entities, permissions or lifecycle behavior.

## Next phase

Phase 2 begins with a Supabase environment review and migration plan. No migration should be applied to production until schema review, backup strategy and non-production validation are complete.
