# Local CODAL PDF text extraction and Persian OCR — 2026-12-12

## Purpose
Add local-only PDF text extraction and Persian OCR to the CODAL review workflow, so the report type and the auditor/reviewer conclusion can be identified from the document body rather than inferred from the filing-list title.

## Source-specific report evidence
The user's screenshots show the CODAL-hosted report for Bank Eghtesad Novin (ونوین), six-month interim statements ended 1405/06/31. The report heading is «گزارش بررسی اجمالی حسابرس مستقل», it refers to Standard 2410, and paragraph 8 is headed «نتیجه‌گیری مشروط». The correct classification is limited review with a qualified review conclusion, not a full audit and not a full-audit qualified opinion.

A separate OCR excerpt fixture already retained in the repository was produced from the TSETMC-mirror PDF for the same ونوین filing (tracing number 1646290), physical PDF pages 3–8. That fixture contains the limited-review scope wording, the absence of an audit opinion, «مبانی نتیجه‌گیری مشروط», «نتیجه‌گیری مشروط», and the identified exception topics. The mirror provenance is retained explicitly; it is not represented as an authenticated CODAL original.

## Local processing
- PDF.js 4.10.38 extracts text-layer pages locally.
- Tesseract.js 7.0.0 with Persian (fas) language data OCRs image-only pages locally.
- The PDF and extracted text are not uploaded. Only pinned libraries and language data are fetched via GET from their configured CDNs.
- Bounds: 15 MiB per PDF, 200 total pages, 24 OCR pages, and 600,000 extracted text characters.
- OCR confidence below 60/100 is flagged for manual review.
- The classifier detects limited-review wording, qualified-conclusion wording, absence of an audit opinion, title/body conflicts, and several known exception-topic patterns.

## Human confirmation and safety
- OCR results remain INSUFFICIENT_EVIDENCE, originVerified=false, figuresVerified=false, and tradingSignalsEnabled=false.
- Only a high-confidence LIMITED_REVIEW result can be offered for transfer into the manual fundamental-evidence form, and only after the user presses the explicit transfer button. A full-audit candidate is not auto-accepted.
- The transfer sets LIMITED_REVIEW and, when detected, QUALIFIED; if the conclusion wording is not detected, it sets UNKNOWN, which remains blocked by the fundamental decision gate.
- OCR does not reconstruct financial tables, validate amounts/units, authenticate the file, or enable a trade signal.

## Validation scope
The PR adds unit tests for PDF bounds, Persian normalization, report classification, confidence gating, and user-confirmed transfer; a real Tesseract.js/Persian-model browser smoke; and Chromium/WebKit mobile-viewport checks for local preview and no-upload behavior.

Physical Android performance on the complete 21 image-only pages of the 192-page mirror PDF is still a manual acceptance item. This PR does not certify full-document OCR performance or any financial figure.
