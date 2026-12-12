# Paddle.js report-reading pilot

The pilot is experimental. Clinicians must compare the original report with the current patient, date, test, numeric value and unit, then confirm each manually entered result before it is saved. OCR text can be incorrect or out of order; it is never automatically mapped to lab values. Existing results created by other workflows are not changed.

The pilot reads stored lab and diagnostic reports, including PDFs (up to 10 pages) and JPEG, PNG and WebP images, up to 10 MB. The clinician's browser downloads the report from the authenticated API and runs Paddle.js locally. Model files and the PDF worker are served by the application, not an external inference service. Drive-backed PDF files are retrieved by the API using the existing Drive integration. Unsupported, missing or unreadable files produce an error; no alternate OCR provider is called.

Local builds remain disabled by default; set `VITE_PADDLE_REPORT_OCR_PILOT=true` before building or starting Vite to test locally. The production frontend deployment workflow enables the pilot by default and reads the GitHub Actions variable with the same name. To disable it, set that variable to `false` and redeploy the frontend. Any activation requires a new frontend build and clinician validation and approval.

The self-hosted Paddle.js PP-OCRv2 assets in `artifacts/saivie/public/paddle-ocr/` are from:

- `https://paddlejs.bj.bcebos.com/models/fuse/ocr/ch_PP-OCRv2_det_fuse_activation/`
- `https://paddlejs.bj.bcebos.com/models/fuse/ocr/ch_PP-OCRv2_rec_fuse_activation/`

The accompanying `LICENSE` is from the Paddle.js repository. The models are evaluated locally and must not be used as evidence of clinical accuracy without representative validation.
