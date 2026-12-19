# Phase 4 — Document Processing, OCR and Evidence Extraction

## Status
**Phase 4 is considered complete for the current development milestone (December 2026).** This is a scoped milestone close, not a claim that the full production extraction pipeline is finished. Remaining server-side and live-document acceptance work is explicitly deferred to a later hardening milestone.

## Delivered foundation
- Phase 4 database/security migration is merged in PR #4.
- Owner-scoped read access and indexes are defined for report, document, extraction job, page, candidate, dataset and financial figure records.
- Canonical financial metric definitions are seeded.
- Browser PDF processing uses PDF.js for native text extraction.
- Tesseract.js 7 provides a free English OCR fallback for pages with insufficient selectable text.
- OCR is loaded only when needed; PDF page rendering and recognition happen locally in the browser.
- OCR candidate excerpts retain page references and include the OCR engine's page-level confidence.
- Extracted values remain suggestions; human review is required before dataset approval.
- OCR cost, privacy model and limitations are documented in free-browser-ocr.md.

## Deferred work — not delivered in this milestone
1. Trusted server-side extraction worker and server-side PDF signature/size/checksum verification.
2. Normalized persistence of documents, company_reports, extraction_jobs, page evidence and candidates from the application.
3. Server-side job locking, retries, idempotency and observable cleanup orchestration.
4. Live end-to-end acceptance tests using native-text and scanned annual reports, including cross-account isolation and verified source-PDF deletion.
5. More robust table/layout reconstruction and optional AI-assisted candidate interpretation.
6. Additional OCR languages beyond English.

No service-role key or paid OCR/AI provider is required for the current browser OCR implementation. A service-role key must remain server-only if a future trusted worker is introduced.

## Current processing path
1. PDF.js extracts selectable native text page by page.
2. Pages with fewer than 35 non-whitespace native-text characters are rendered locally at 2× scale.
3. Tesseract.js recognizes English text in the browser.
4. Native and OCR text pass through the conservative financial-label matcher.
5. Candidates preserve page references and OCR confidence context where applicable.
6. The existing user verification step remains the approval boundary.

## Known limitations
- OCR is English-only in this milestone.
- Tesseract recognizes text; it does not reliably reconstruct financial table structure.
- Page-level confidence is not a guarantee that an individual number is correct.
- Rotated, low-quality, multi-column and dense financial statements may need manual correction.
- OCR assets and language data are fetched from public CDNs on first use; a network connection is needed for first load.
- Browser processing requires the report view to remain open until extraction finishes.

## Future phase gate
Before representing the full extraction pipeline as production-ready, complete the deferred worker, normalized persistence, security and cleanup tests above. This milestone close does not waive those requirements.
