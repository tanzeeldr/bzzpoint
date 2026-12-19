# Free browser OCR

BizPoint uses a hybrid PDF extraction path:

1. PDF.js extracts selectable/native text page by page.
2. Pages with fewer than 35 non-whitespace native-text characters are rendered at 2× scale.
3. Tesseract.js 7 recognizes English text in the rendered page image.
4. OCR text is passed through the same conservative financial-label matcher as native text.
5. OCR-derived candidate excerpts are marked with their reported recognition confidence and source page. They remain suggestions and require the existing human verification step.

## Cost and privacy

Tesseract.js is open-source (Apache-2.0) and runs in the browser using WebAssembly. The Tesseract JavaScript bundle, worker, WASM core, and English language data are fetched from public CDNs on first use and cached by the browser. The PDF page image is processed locally; BizPoint does not send the PDF or rendered page to an OCR API.

A network connection is needed the first time the OCR assets are loaded. The OCR engine is only loaded if a page appears to lack selectable text. No paid API key or server OCR secret is required.

## Known limitations

- English only in this first implementation.
- OCR text recognition does not reconstruct financial table structure reliably.
- Confidence is a page-level engine score, not a guarantee that an individual amount is correct.
- Low-quality scans, rotated pages, multi-column layouts, and dense tables may produce incomplete or incorrect text.
- OCR candidates are never automatically approved. Users must verify values, reporting year, units, basis, and page evidence.
- The existing browser processing flow requires the report view to remain open until extraction finishes.
