# CODAL XLSX cell match and explicit manual-draft transfer — 2026-12-12

## Existing local extraction
The XLSX preview reads bounded workbook cells locally. It does not evaluate formulas, interpret Excel number formats, infer financial units, calculate ratios, authenticate the issuer, or verify the file against CODAL. The parser limits file size, archive members, decompressed bytes, worksheet count, and cell preview size; unsupported legacy XLS is not parsed.

## Change in this release
- The original file selected and SHA-256 fingerprinted in the CODAL intake takes priority over a separately selected XLSX preview file. A different workbook cannot silently be combined with the fingerprint of the original report.
- Exact cell matching now returns the matched sheet index/name, label text, label cell, amount cell, and raw amount.
- After a successful cell match, an explicit button may transfer the row label, raw amount, worksheet index/name, and exact label/value cell addresses into the manual evidence draft.
- The user must still select the financial metric and manually verify the period, unit, statement basis, report type, and assurance conclusion. XLSX rows retain sheet/cell provenance as an alternative to a PDF page; a worksheet index is never misrepresented as a PDF page.
- The transfer does not add a row automatically. The user must separately review and press the existing «افزودن ردیف» action. Changing the original file clears prior draft rows and report-specific form values so stale amounts cannot be carried into a different document.
- Editing the match inputs or changing the source file invalidates the pending transfer. A transfer is unavailable until the same original XLSX has been fingerprinted.

## Evidence and safety state
A matching label and raw cell value are only a local byte-level comparison. They do not authenticate the document or verify the financial statement. All evidence remains LOCAL / UNVERIFIED, `financialEvidence=INSUFFICIENT_EVIDENCE`, `originVerified=false`, `figuresVerified=false`, and `tradingSignalsEnabled=false`. No portfolio data or trading signal is modified.

## Validation
The change adds unit tests for the XLSX archive parser and cell matcher, worksheet-source traceability tests for both the local row packet and fundamental evidence validator, and Chromium/WebKit mobile browser checks for explicit transfer, stale-match invalidation, source-file reset, no automatic row insertion, and prevention of mixing a separately selected workbook with the fingerprinted source file.
