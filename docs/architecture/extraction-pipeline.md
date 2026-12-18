# BizPoint OCR and AI Extraction Pipeline

## 1. Objective

Convert a financial disclosure PDF into a traceable, normalized and reviewable dataset while retaining enough evidence to support every accepted value after the original PDF is deleted.

AI extraction is a candidate-generation mechanism. It is not an approval authority.

## 2. Job state machine

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> uploading
  uploading --> uploaded
  uploaded --> classifying
  classifying --> ocr_processing
  ocr_processing --> ai_processing
  ai_processing --> validating
  validating --> needs_review
  validating --> approved
  needs_review --> approved
  needs_review --> failed
  approved --> cleaning
  cleaning --> completed
  queued --> failed
  uploading --> failed
  uploaded --> failed
  classifying --> failed
  ocr_processing --> failed
  ai_processing --> failed
  validating --> failed
  failed --> queued: retry
  cleaning --> cleaning: cleanup retry
```

Terminal business outcome and cleanup outcome must be tracked distinctly. An approved dataset may exist while source-file cleanup is pending; do not report the entire job completed until cleanup is confirmed.

## 3. Processing sequence

1. **Register report:** create report metadata and extraction job with idempotency key.
2. **Initiate upload:** server returns a short-lived signed upload target for a private object path.
3. **Upload:** browser uploads the PDF; server verifies object existence, byte size, PDF signature and checksum.
4. **Classify:** detect page count, native text availability, language, document type and likely statement sections.
5. **Extract text:** use native PDF text extraction where reliable; OCR scanned/image pages. Preserve page boundaries and layout.
6. **Persist page evidence:** save page-level text, page number, page type, layout metadata and checksums.
7. **AI candidate extraction:** map evidence to metric codes, values, units, currencies, reporting periods, comparative periods and source excerpts.
8. **Normalize:** normalize numeric formats, signs, currency, scale and period labels without losing raw values.
9. **Validate:** run deterministic checks and evidence checks.
10. **Decide:** auto-approve only if all mandatory validation gates pass; otherwise send to review.
11. **Freeze dataset:** create a version and financial figures; approved versions are immutable.
12. **Verify evidence:** confirm each persisted figure links to an excerpt/page and the extraction output is complete.
13. **Delete PDF:** mark cleanup pending, delete the exact private object, verify absence, update document status.
14. **Complete:** mark processing complete only after cleanup confirmation or explicitly surface a cleanup exception.

## 4. Evidence retention contract

For every retained page:
- report ID and extraction job ID;
- 1-based page number;
- extracted page text;
- OCR/native text status;
- language where detected;
- page classification;
- layout/table metadata where useful;
- content checksum.

For every financial candidate/figure:
- metric code and raw source label;
- raw value and normalized value;
- currency and scale;
- reporting period;
- page number;
- exact evidence excerpt;
- optional bounding box/table coordinates;
- provider/model/prompt versions;
- confidence score (informational, never sole approval gate);
- validation results and reasons.

The evidence viewer after PDF deletion must display retained page text/excerpts and source page references. It must not promise to reopen or render the original PDF.

## 5. Validation gates for automatic approval

All mandatory gates must pass. Initial policy should be conservative and versioned.

### Structural checks
- Expected pages were processed or explicitly classified as skipped.
- No unresolved processing error remains.
- Candidate references an existing retained page.
- Excerpt is non-empty and can be found in page text or matched to retained layout evidence.
- Page number is within the source page count.
- Required report metadata is present.

### Numeric checks
- Value parses without locale ambiguity.
- Currency/scale is identified or explicitly marked unknown and routed to review.
- Negative values and parentheses are interpreted consistently.
- Percentages, per-share values and absolute currency values are not mixed.
- Normalized value is consistent with raw value and scale.
- Duplicate candidates for the same metric/period are reconciled or flagged.
- Financial statement arithmetic checks are warnings or gates according to metric-specific policy; rounding tolerances are explicit.

### Context checks
- Consolidated vs standalone basis is known.
- Reporting period is consistent with the report metadata.
- Comparative columns are not confused with current-period columns.
- Restated figures are labelled correctly.
- Metric mapping is sufficiently unambiguous.
- Segment, unit and note disclosures are not mistaken for consolidated totals.

### Approval policy
- Confidence score alone never triggers approval.
- High-impact metrics or ambiguous labels may always require human review initially.
- Any failed mandatory check => `needs_review` or `failed`, never approved.
- Warnings may be auto-approved only if explicitly allowed by a versioned metric-specific policy.
- Record policy version and complete validation summary with each dataset version.

## 6. Retry and idempotency

- Every logical processing request has an idempotency key.
- Worker claims jobs atomically and writes a lock/heartbeat.
- A watchdog detects stale locks and requeues eligible jobs.
- Retry only transient failures; permanent parse/format errors require user action.
- Retries must not duplicate extraction pages, candidates or dataset versions.
- Preserve failed attempt metadata for diagnosis.
- Use bounded retries with backoff and a maximum retry count.

## 7. Cleanup safety

Original PDF deletion is conditional:
- page text and evidence are persisted;
- candidates/approved dataset references are persisted;
- evidence integrity checks pass;
- cleanup intent is audited;
- exact object path is deleted;
- storage confirms the object no longer exists.

If deletion fails:
- keep status as delete_pending/cleanup retry;
- do not claim cleanup completed;
- retry with backoff;
- alert/record persistent cleanup failure;
- keep the dataset/evidence available if already approved.

## 8. Provider abstraction

Define provider interfaces so OCR/AI vendors can be swapped without changing the domain model. Store provider, model/version, prompt version, usage units, latency, and sanitized errors.

Do not choose a paid provider solely on model quality. Benchmark on a representative set of local and international annual reports, including scanned documents, complex tables, multiple currencies and comparative periods.

## 9. Human review experience

Review UI should show:
- extracted metric and value;
- normalized value, currency and scale;
- reporting period and basis;
- source page and retained excerpt;
- confidence and validation warnings;
- accept, correct, reject and request-re-extraction actions.

Manual corrections create a new candidate/dataset version and audit event. They do not mutate previously approved figures.

## 10. Extraction acceptance tests

- Native-text PDF and scanned PDF both process.
- Multi-column financial tables preserve row/column context sufficiently for review.
- Comparative periods are distinguished.
- Currency and scale normalization are correct.
- Uncertain metric mapping goes to review.
- AI output without evidence cannot be approved.
- Duplicate job submission does not duplicate data.
- Worker crash can be recovered.
- Original PDF is not deleted before evidence verification.
- Failed cleanup remains visible and retryable.
- After deletion, every approved figure remains traceable to page text and excerpt.
