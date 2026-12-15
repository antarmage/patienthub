# Automatic report imports and legacy Paddle.js pilot

## Default workflow: automatic server import

The primary report workflow no longer requires Paddle.js or per-result entry. Uploading a classified lab/investigation report queues automatic server processing, including reception uploads and standalone patient diagnostic uploads. PDF pages use Poppler's native layout text first; pages without supported numeric rows and image reports use local Tesseract. No external inference service is called.

All supported rows from a report are saved together in one transaction, with source-file provenance, raw values, reference ranges and recorded flags. Values are marked `autoRead: true`, `reviewed: false`; qualifiers such as `<0.01` are retained verbatim without inventing an exact numeric value. Retrying is idempotent for a source report and does not overwrite existing clinician-reviewed results. Failed imports do not leave partial results.

The pre-consultation summary and Investigations show originals independently of results, import progress/errors, warnings and an expandable list of all associated saved values. The doctor views the report rather than entering each test. Records refresh every 10 seconds on Summary, Record and Investigations; **Refresh / retry imports** retries failed jobs. Missing collection/report dates are explicitly labelled as upload-date fallbacks and do not establish pregnancy linkage. Extraction can miss unsupported layouts and qualitative results; the original remains the complete report and auto-import is not clinical verification.

The worker starts by default. `TESSERACT_REPORT_READING_ENABLED=false` explicitly disables it; the UI reports that state. Deploy API and frontend together. On startup, the API adds import-completion columns to `report_ocr_jobs`; older ready OCR jobs without an import receipt are reread automatically, so an existing upload does not need re-uploading. There is no automatic production deployment from a local code change.

The API container already includes Poppler, Tesseract English and ImageMagick. Local development needs those binaries. Limits remain 10 MB, 10 PDF pages and 20 megapixels per image. Keep the CPU/memory and clinical extraction limitations in mind when enabling the worker.

## Optional legacy browser pilot

The browser pilot below remains experimental tooling, but is no longer selected by the primary report action or `VITE_PADDLE_REPORT_OCR_PILOT`. Its per-result confirmation flow is not the default upload workflow.

The pilot is experimental. Clinicians must compare the original report with the current patient, date, test, numeric value, unit, reference range and recorded flag, then confirm each result before it is saved. Supported single-line numeric rows with explicit units become unverified drafts for review; they are not saved automatically. Clinicians can select each draft, correct it and save it, or enter missing results manually. Extraction is incomplete and is not evidence of clinical accuracy. Existing results created by other workflows are not changed.

The pilot reads stored lab and diagnostic reports, including PDFs (up to 10 pages) and JPEG, PNG and WebP images, up to 10 MB. For each PDF page, it extracts the text layer using PDF.js first. Pages without text or containing images also run through Paddle.js OCR; the two outputs are shown separately. Image reports use OCR. Image detection can cause OCR to run for a logo and cannot guarantee all scanned content is detected. PDF text layers may themselves contain inaccurate hidden OCR. The clinician's browser downloads the report from the authenticated API and processes it locally. Model files and the PDF worker are served by the application, not an external inference service. Drive-backed PDF files are retrieved by the API using the existing Drive integration. Unsupported, missing or unreadable files produce an error; no alternate OCR provider is called.

For horizontal, positioned PDF text, items are grouped by baseline and ordered left-to-right before suggesting rows. The conservative row/date parser is shared with the existing server reader. Drafts retain their page, source and extracted line; PDF and OCR suggestions are separate because they may overlap or disagree. Only explicitly labelled collection/report dates are suggested; missing dates must be entered from the original, never inferred from upload dates. Unsupported layouts and qualitative results require manual review of the original. The save form continues to accept exact numeric values only: do not strip a qualifier such as `<` or `>` to save a result. Ranges and flags are saved only after confirmation and are never inferred from a value.

The legacy component is retained for isolated experiments; `VITE_PADDLE_REPORT_OCR_PILOT` no longer switches the primary report action. Reintroducing a browser pilot requires an explicit UI integration and clinician validation, not just changing that flag.

The self-hosted Paddle.js PP-OCRv2 assets in `artifacts/saivie/public/paddle-ocr/` are from:

- `https://paddlejs.bj.bcebos.com/models/fuse/ocr/ch_PP-OCRv2_det_fuse_activation/`
- `https://paddlejs.bj.bcebos.com/models/fuse/ocr/ch_PP-OCRv2_rec_fuse_activation/`

The accompanying `LICENSE` is from the Paddle.js repository. The models are evaluated locally and must not be used as evidence of clinical accuracy without representative validation.
