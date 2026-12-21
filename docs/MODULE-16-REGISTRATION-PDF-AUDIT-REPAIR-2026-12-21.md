# Module 16 — registration PDF audit repair (2026-12-21)

## Live failure diagnosis

GitHub Actions Run 37 (head `d3afbef300ad2ce63f08e3fc8ebfddcf457a6847`) reached the live capture stage. The deployed Iran relay source SHA matched the checked-out source, the app was stopped and stop verification passed, and the offline relay/OCR tests passed. The live audit correctly failed closed.

The six attachment outcomes in Run 37 were:

- `32977:1`: official PDF hash/provenance verified and text extracted, but no legal date candidates were found. This is not a legal-date approval.
- `32977:2`, `32977:3`, `32977:4`: official PDF bytes and hashes were verified, but extraction stopped at the hard 24-page cap before the OCR path could run.
- `176310:1`, `232739:1`: the relay returned `CODAL_DOCUMENT_FORMAT_UNRECOGNIZED`. No PDF bytes or extracted text were persisted for these requests. Run 37 did not include enough safe format metadata to distinguish an offset PDF header from a different official file type.

The Persian Tesseract package installation itself succeeded. The primary extraction defect was the 24-page ceiling; the OCR branch had not been reached for the three large documents.

## Repairs committed

1. The relay now recognizes a PDF header located within the first 1024 bytes, consistent with PDF reader header-location rules. It still rejects unknown formats and does not infer a file type from a filename or content-type alone.
2. Unsupported document responses now carry only bounded, non-content diagnostics: upstream MIME type, byte count and the first 16 bytes as hex. The relay does not include document text or document bytes in this diagnostic.
3. The capture client applies the same first-1024-byte PDF signature rule and preserves only validated diagnostic metadata.
4. The extractor now reads the PDF text layer in one Poppler pass rather than launching a separate text extraction process for every page.
5. The hard page limit is raised from 24 to 180, with explicit page-count reporting on failure.
6. Persian OCR is performed only for pages without selectable text, at 180 DPI, with a maximum of 80 OCR pages, a four-minute extraction budget, a 600,000-character output cap and a minimum confidence threshold of 60. All PDF/image/text processing remains in memory.
7. The workflow push path filter now includes the Module 16 audit and CODAL capture scripts/tests, so subsequent changes to these files actually trigger the regression workflow.

## Regression validation

GitHub Actions Run 1474 passed at head `0f2da16750a231e78ff1d5eb05de935189d83162`.

- Relay security/schema tests: passed.
- Official CODAL document-capture tests: passed.
- Registration-notice capture tests, including offset-header and bounded-diagnostic cases: passed.
- Module 16 six-document audit tests, including long PDFs, single-pass extraction, selective Persian OCR, OCR confidence limits and PII-minimized diagnostics: passed.
- Immutable archive audit and 23/12 event-coverage audit: passed.
- Module 16 market-data, CSV/XLSX and app integration tests: passed.
- Overall Run 1474: `success`.

## Still pending — do not mark accepted

The repaired live six-document capture has not yet been dispatched. It must be run through the manual workflow `Temporary Liara Iran CODAL egress test` with the exact approval input:

`RUN_FOLAD_REGISTRATION_ATTACHMENT_AUDIT`

Expected sanitized artifact:

`sahamban-codal-folad-registration-pdf-audit-v1`

The run must verify all six exact source URLs, relay provenance, PDF signatures and SHA-256 values, and complete text/OCR extraction. Unsupported formats or OCR/page/time limits must remain explicit failures, not be reclassified as successful PDFs.

Even if all six documents are captured and extracted, this alone does not verify legal effective dates, correction precedence, price-adjustment methodology or total return. The following gates remain closed until separately evidenced:

- `legalEffectiveDatesVerified = false`
- `correctionPrecedenceVerified = false`
- `priceAdjustmentAllowed = false`
- `totalReturnApproved = false`
- `independentAttestationIssued = false`

Physical-device acceptance for Module 11 is also unaffected by this Module 16 repair.


## 2026-12-22 — وضعیت پس از اجرای زنده و اصلاح زنجیره OCR

اجرای زنده `50899228517` روی HEAD قدیمی `c0a0b6ea9a54c78adbaac2af2f4d0b1c9f3f5d2b` انجام شد. اجرای زنده با نسخه 20-pass به‌درستی fail-closed شد:

- `32977:2`: اعتماد OCR برابر 55.1٪؛ زیر آستانه پذیرش.
- `32977:4`: اعتماد OCR برابر 58.5٪؛ زیر آستانه پذیرش.
- `176310:1` و `232739:1`: OCR تصویر موفق، اما تاریخ حقوقی/مؤثر قابل استخراج نبود.
- توقف برنامه موقت Liara و تأیید `scale=0` پس از اجرا موفق بود.
- Artifact خروجی این ممیزی فقط manifest/نتایج حداقلی را نگه می‌دارد؛ PDF خام به این گزارش یا Git افزوده نشده است.

زنجیره OCR در evidence snapshot `418f61672284f4cb9aa206c1cca9c21b6bfaff76` به 26 گذر توسعه یافته است؛ از جمله پیش‌پردازش 600dpi و fallback با مدل `tessdata_best`. آزمون آفلاین OCR در Run `50902002827` روی همان snapshot سبز است. این زنجیره در audit/guard commit `40e84496f3f1cbdeaa42c32627f1760b32b0cab8` حفظ شده و آخرین regression run روی آن commit، یعنی `50910125268`، موفق شده است. با این حال، اجرای زنده روی دو PDF شکست‌خورده هنوز انجام نشده و موفقیت آزمون آفلاین جایگزین آن نیست.

### اقدام زنده باقیمانده

- Workflow: https://github.com/Raminhashemi1/sahamban/actions/workflows/codal-iran-relay-pilot.yml
- Branch: `feat/modules-11-16-market-data-validation-v1`
- Approval phrase: `RUN_FOLAD_REGISTRATION_ATTACHMENT_AUDIT`

این workflow فعلاً هر شش سند ثابت را دوباره می‌خواند؛ ورودی مستقلی برای اجرای صرفاً دو PDF شکست‌خورده ندارد. تا ثبت موفق دو PDF، ممیزی زنده شش‌سندی کامل محسوب نمی‌شود و تاریخ‌های 176310/232739 نیز همچنان تأیید نشده‌اند.


## 2026-12-22 — regression run نهایی پس از fail-closed کردن ورودی‌های ناشناخته

Commit `bb9e22954911c0c4a87d8400e151558c53aef2c6` نگاشت ورودی workflow را سخت‌گیرانه‌تر کرد: فقط چهار حالت تعریف‌شده پذیرفته می‌شوند و هر ورودی ناشناخته به `UNCLASSIFIED` تبدیل و توسط guard رد می‌شود.

Run `50910125268` (1534) روی همین commit موفق شد. کنترل حریم خصوصی 6/6، ممیزی آفلاین پیوست‌ها 19/19 و یکپارچگی ماژول 16 برابر 55/55 موفق شدند. هیچ اجرای زنده OCR انجام نشد؛ وضعیت قبلی دو PDF کم‌اعتماد و دو تصویر بدون تاریخ حقوقی باز باقی می‌ماند.
