# Free browser OCR

BizPoint uses a hybrid PDF extraction path: PDF.js first extracts selectable text. Pages with fewer than 35 non-whitespace native-text characters are rendered at 2× and recognized with Tesseract.js 7 (English) in the browser. OCR candidates retain their source page and include the engine's page-level confidence in the excerpt. All candidates remain suggestions and require the existing human verification and approval step.

## Cost and privacy

Tesseract.js is open-source (Apache-2.0) and runs in the browser using WebAssembly. The Tesseract JavaScript bundle, worker, WASM core, and English language data are fetched from public CDNs on first use and cached by the browser. The PDF page image is processed locally; BizPoint does not send the PDF or rendered page to an OCR API. A network connection is needed the first time OCR assets load. No paid API key or server OCR secret is required.

## Limitations

- English only in this first implementation.
- OCR text recognition does not reliably reconstruct financial table structure.
- Confidence is a page-level engine score, not a guarantee that an individual amount is correct.
- Low-quality scans, rotated pages, multi-column layouts, and dense tables may produce incomplete or incorrect text.
- OCR candidates are never automatically approved.
- Browser processing requires the report view to remain open until extraction finishes.
