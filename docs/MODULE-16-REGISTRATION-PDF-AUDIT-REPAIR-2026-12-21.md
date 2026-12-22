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


## 2026-12-22 — byte-exact manual review of CODAL 32977 attachment 4

A locally supplied PDF copy was checked against the sanitized live-capture manifest from workflow run `50899228517` (artifact `17481356353`). The match is exact:

- Tracing number / attachment ordinal: `32977:4`
- Official source URL recorded in the manifest: `https://codal.ir/Reports/DownloadFile.aspx?id=QQQaQQQDwBefYLpcXOiDCoW9f3rQ%3d%3d`
- Byte count: `3,482,261`
- SHA-256: `7d6432a832d33953073f161a5b0dc5561f072575545cf4b94fe0cd4b1dbbafd3`
- PDF pages: `44`
- PDF metadata creation timestamp: `2011-01-18 05:37:16 UTC` (metadata only; not a legal or filing date)

The byte count and SHA-256 exactly match the manifest entry, whose `transportProvenanceVerified` value is `true`. This confirms that the supplied file is byte-identical to the official response previously captured through the CODAL relay. The raw PDF and OCR text were not added to Git or a public Actions artifact.

Manual visual review of key pages establishes the document type and the following facts:

- PDF page 1 (printed page 39) is part of the board's explanatory report to the extraordinary general meeting concerning a proposed capital increase. It states a proposed increase of 10,000,000 million rial (10,000 billion rial), split between 7,900,000 million rial from shareholder receivables/cash contributions and 2,100,000 million rial from retained earnings; the proposed post-increase capital is 25,080,000 million rial.
- PDF page 19 (printed page 57) is a dense comparative balance-sheet table. This is the page on which the earlier OCR attempt failed its confidence threshold (58.5%); visual inspection confirms a table-heavy page, not a corrupt or unsupported file.
- PDF page 44 (printed page 82) contains the board's request that the extraordinary general meeting approve the proposed increase, authorize handling of fractional shares through the Tehran Stock Exchange, and amend the company's articles after implementation.

Disposition: `32977:4` is now byte-identity-confirmed and its document type and key capital-increase terms are manually reviewed. It is an explanatory/justification report, **not** a registry certificate or registration notice. It does not establish the legal registration/effective date. Do not mark the six-document OCR audit complete on this basis: `32977:2` and the separate `176310:1` / `232739:1` legal-date gaps remain open, and all legal-date, correction-precedence, price-adjustment, total-return and independent-attestation gates remain closed.


## 2026-12-22 — byte-exact manual review of CODAL 32977 attachment 2

A locally supplied PDF copy (123.pdf) was checked against the sanitized live-capture manifest from workflow run 50899228517 (artifact 17481356353). The match is exact:

- Tracing number / attachment ordinal: 32977:2
- Official source URL recorded in the manifest: https://codal.ir/Reports/DownloadFile.aspx?id=w8cOOObOOOFplnAcKZQKCmp9RjTw%3d%3d
- Byte count: 4,027,755
- SHA-256: 7afda36cca6aefae51157382d65160b20495f322bb56dc59cb16342cab5dbde6
- PDF pages: 50
- PDF metadata creation timestamp: 2011-01-18 05:23:52 UTC (metadata only; not a legal or filing date)

The byte count and SHA-256 exactly match the manifest entry, whose transportProvenanceVerified value is true. This confirms that the supplied file is byte-identical to the official response previously captured through the CODAL relay. The raw PDF and OCR text were not added to Git or a public Actions artifact.

Manual review of the registration page and relevant report pages establishes:

- PDF page 1 is a cover/transmittal page dated 1389/10/27, reference DPM-IOP-89A-069.
- PDF page 2 is headed as a registration statement for shares in issue (form B-2/1). It identifies company registration no. 7841 and date 1369/12/28 at the Isfahan companies registry, and a separate issuer registration no. 10434 with the Securities and Exchange Organization dated 1385/12/06. These are company/issuer registration particulars, not the registration date of the capital increase under review.
- PDF page 3 states that the company's shares were admitted to the Tehran Stock Exchange on 1385/12/07. This is a listing date, not the legal effective date of the later proposed increase.
- PDF page 26 (printed page 25 of 49) is a dense comparative balance-sheet table explicitly presented on the assumption that the capital increase is not carried out. This is the page on which the earlier OCR attempt stopped at confidence 55.1%; visual inspection confirms a table-heavy page, not a corrupt or unsupported file.
- The report describes a proposed capital increase and its funding rationale. The reviewed registration particulars and report pages do not establish that the proposed increase was legally registered or its effective/ex-date.

Disposition: 32977:2 is now byte-identity-confirmed and its document type, registration-page fields, and OCR-failure page are manually reviewed. Its machine-readable capture status remains DOCUMENT_CAPTURED_TEXT_EXTRACTION_FAILED; manual review is not relabelled as successful OCR. Do not infer the capital-increase registration date from 1369/12/28, 1385/12/06, 1385/12/07, the PDF metadata timestamp, or the cover date. The six-document OCR audit remains incomplete, and legal-date, correction-precedence, price-adjustment, total-return and independent-attestation gates remain closed.


## 2026-12-22 — review of CODAL 176310:1 and 232739:1 attachment evidence

The existing sanitized capture artifact `module16-registration-audit-50992014943.zip` was re-read; no re-upload was requested. Its `capture.json` records two additional official CODAL attachment responses:

### 176310:1
- CODAL attachment-index title: «ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی عادی سالیانه سال مالی منتهی به ۲۹/۱۲/۱۳۹۳ (به پیوست)».
- Official DownloadFile URL: https://codal.ir/Reports/DownloadFile.aspx?id=BAJQQQaQQQ5zrQUbGepDUmOqiY2A%3d%3d
- Captured response: one-page JPEG, 255,414 bytes; SHA-256 `fc446c22853ee25b829995109f7605fca4a9f2e5369835fb129bea7ce9d84692`.
- OCR: Persian OCR, confidence 69.5, 952 extracted characters.
- PII-minimized result: capital-increase and AGM references present; no date candidates; no effective-date language detected.

### 232739:1
- CODAL attachment-index title: «تعهد ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی سالیانه سال مالی منتهی به ۱۳۹۴/۱۲/۲۹ (به پیوست)».
- Official DownloadFile URL: https://codal.ir/Reports/DownloadFile.aspx?id=RzQQQaQQQpvaA6AVrbIPSQQQaQQQPb9Cdw%3d%3d
- Captured response: one-page JPEG, 252,421 bytes; SHA-256 `a83ac11e95aacb18a3ef5ff2042da5994d4fad14f86ad08e9ccd9b0224efe46e`.
- OCR: Persian OCR, confidence 72.0, 1,008 extracted characters.
- PII-minimized result: capital-increase and AGM references present; no date candidates; no effective-date language detected.

Both records have `transportProvenanceVerified=true` in the capture manifest. The source index identifies them as issuer commitments to register the capital increase before the respective annual general meeting, not as registration certificates or proof that registration was completed. The fiscal-year-end dates embedded in the index titles (1393/12/29 and 1394/12/29) are not registration dates or ex-dates.

Privacy boundary: the two original image responses and extracted raw text were processed in memory and were not persisted in the ZIP, Git, or public Actions artifacts. This turn reuses the already-uploaded sanitized capture manifest; it does not claim a fresh visual review of those two image files. OCR confidence and absence of extracted date candidates are insufficient to establish the actual registration/effective date.

Disposition: `176310:1` and `232739:1` are now accounted for in the evidence ledger as official one-page issuer-commitment attachments with byte hashes and OCR diagnostics. They do not close the legal-date gap. Do not convert the promised-before-AGM wording or the fiscal-year-end dates into a completed registration date. Legal registration/effective date, ex-date, correction precedence, price-adjustment, total-return and independent-attestation gates remain closed.


## 2026-12-22 — next distinct operation: find official registration notices

The 176310:1 and 232739:1 files are issuer commitments, not registration notices. Their OCR outputs contain no legal registration-date candidates, and the original JPEG responses were not persisted for independent visual review. Re-downloading these same attachments is not the next step.

The next distinct task is the bounded official CODAL search described in **MODULE-16-REGISTRATION-NOTICE-DISCOVERY-2026-12-22.md**. It searches only the seven date windows after the two already-captured historical search windows, distinguishes registration notices from issuer commitments, and stores public filing metadata only. It does not download PDFs or change any acceptance gate.

Owner-triggered workflow details are recorded in that discovery plan. Until an official registration notice and its contents are independently reviewed, legal registration/effective dates and ex-dates remain unverified; price adjustment and total return remain unapproved.


## 2026-12-22 — وضعیت نهایی فایل‌های باقیمانده پس از تکمیل آگهی‌های 203229 و 256562

این یادداشت برای جلوگیری از درخواست فایل اشتباه اضافه می‌شود:

- فایل‌های PDF رهگیری‌های **203229** و **256562** قبلاً در run `51094723815` از CODAL رسمی دریافت، SHA-256 و متن‌خوانی شده‌اند. بازدانلود آن‌ها لازم نیست. خروجی پالایش‌شده در artifact `17561912681` است.
- دو فایل دستیِ باقی‌مانده در این شاخه **PDF نیستند**؛ دو پیوست تصویری JPEG هستند: **176310:1** و **232739:1**. manifest قبلی به‌ترتیب 255,414 و 252,421 بایت و SHA-256 آن‌ها را ثبت کرده و OCR با اطمینان 69.5 و 72.0 اجرا شده است. در OCR هیچ تاریخ حقوقی/مؤثر استخراج نشده است.
- متن و عنوان پیوست‌ها آن‌ها را «تعهد ثبت افزایش سرمایه پیش از مجمع عادی» معرفی می‌کند، نه گواهی ثبت نهایی. تصویر خام و متن کامل در artifact عمومی نگه‌داری نشده‌اند؛ بنابراین بازبینی بصری مستقل این دو JPEG در این گفتگو انجام‌پذیر نیست.
- 32977:2 (123.pdf) و 32977:4 (345.pdf) قبلاً با SHA-256 تطبیق داده و دستی بررسی شده‌اند؛ درخواست مجدد آن دو لازم نیست.

### وضعیت دقیق بستن کار

1. **حمل‌ونقل و capture دو آگهی رسمی 203229/256562:** کامل.
2. **تأیید ثانویه تاریخ ثبت 256562:** نامزد 1395/02/04؛ هنوز گواهی مستقل اداره ثبت نیست.
3. **تاریخ ثبت 203229:** حل‌نشده.
4. **بازبینی بصری JPEGهای 176310:1 و 232739:1:** فقط با ارائه دو تصویر اصل توسط مالک قابل تکمیل است؛ هیچ OCR یا تاریخ حدسی جایگزین آن نمی‌شود.
5. **قیمت تعدیل‌شده، total return و attestation:** همچنان مسدود.

درخواست فایل برای ادامه این بررسی فقط باید به دو تصویر **176310:1** و **232739:1** محدود شود؛ از کاربر PDFهای 203229/256562 یا 123.pdf/345.pdf دوباره درخواست نشود.


## 2026-12-22 — اصلاح درخواست فایل از مالک و تعیین تکلیف پیوست‌های JPEG

مالک تأیید کرد فقط دو PDF را دانلود کرده و هیچ‌یک از تصاویر JPEG با شناسه‌های 176310:1 و 232739:1 را در اختیار ندارد. بنابراین درخواست قبلی برای بارگذاری این دو تصویر از مالک **لغو می‌شود**؛ هیچ اقدام یا دانلود دیگری از مالک لازم نیست.

تفکیک فایل‌ها:
- `123.pdf` و `345.pdf`، پیوست‌های CODAL با شناسه‌های `32977:2` و `32977:4` هستند. این دو PDF قبلاً در مخزن تطبیق SHA-256 و بازبینی دستی شده‌اند؛ درخواست مجدد یا بارگذاری دوباره آن‌ها لازم نیست.
- `176310:1` و `232739:1` دو پیوست JPEG مستقل‌اند که capture/هش/OCR آن‌ها در manifest ثبت شده، اما بایت خامشان در artifact عمومی یا Git ذخیره نشده است. مالک آن‌ها را دانلود نکرده و نباید از او خواسته شود فایل ناموجود تهیه کند.
- این دو JPEG طبق عنوان رسمی فهرست پیوست‌ها «تعهد ثبت افزایش سرمایه پیش از مجمع سالیانه» هستند، نه گواهی ثبت نهایی. OCR پالایش‌شده هم تاریخ ثبت یا تاریخ مؤثر استخراج نکرده است. حتی بازبینی بصری آن‌ها به‌تنهایی خلأ تاریخ ثبت را نمی‌بندد.

### اقدام بعدی بدون دخالت مالک

1. از دو PDF موجود و شواهد رسمی/ثانویه ثبت‌شده در مخزن استفاده شود.
2. پیوست‌های JPEG در وضعیت `CAPTURED_METADATA_AND_OCR_ONLY` باقی بمانند؛ فقدان بایت خام به‌عنوان محدودیت نگهداری شواهد ثبت شود، نه کار کاربر.
3. تاریخ ثبت 203229 حل‌نشده و تاریخ 1395/02/04 برای 256562 صرفاً قرینه ثانویه باقی بماند.
4. این محدودیت نباید مانع تکمیل آزمون‌های آفلاین، پوشش رویدادها، بازبینی منطق محاسبات یا گزارش ماژول 16 شود؛ فقط گیت‌های حقوقی وابسته به تاریخ نامعلوم باید بسته بمانند.

**قاعده عملیاتی:** دیگر از مالک درخواست تصویر JPEGهای 176310:1 و 232739:1، یا بارگذاری مجدد 123.pdf و 345.pdf نشود.


## 2026-12-22 — نتایج CI تکمیلی ماژول ۱۶

روی head شاخه `a94ce34269de484db761bcf8d5acff33d5087bbb`، اجراهای مرتبط زیر بررسی شدند:

- **Run 51105426502 — CODAL regressions / relay:** موفق. 28/28 آزمون route/proxy و 5/5 آزمون worker موفق؛ تست‌های امنیتی، محدودسازی دامنه CODAL، اعتبارسنجی PDF/SHA-256، capture آگهی ثبت و ممیزی PII-minimized پیوست‌ها PASS شدند. probeهای live upstream که به credential/شرایط محیطی نیاز دارند، طبق گیت workflow اجرا نشدند؛ بنابراین این نتیجه را نباید تأیید دسترسی زنده CODAL دانست.
- **Run 51105426690 — local PDF OCR v165:** موفق. 24/24 تست واحد PASS؛ موتور واقعی Tesseract.js 7.0.0 با مدل فارسی در Chromium اجرا شد و نمونه متن با confidence برابر 89 استخراج شد. پیش‌نمایش PDF و OCR در viewport موبایل 390×844 در Chromium و WebKit موفق شد؛ هش محلی PDF، پیش‌نمایش XLSX و مقایسه سلول‌ها نیز انجام شد. فایل‌ها به سرور آپلود نشدند و نتیجه مالی همچنان unverified باقی ماند.
- **Run 51105426949 — smoke:** job مربوط به smoke موفق شد. گام‌های `module-16-history-analysis-v1.test.cjs`، capture آگهی ثبت، discovery محدود CODAL و آزمون‌های market-data/CSV/XLSX همگی PASS شدند. job مرورگرِ جداگانه در همان workflow هنگام ثبت این یادداشت هنوز در حال اجرا بود؛ بنابراین کل workflow در این لحظه PASS نهایی اعلام نمی‌شود.
- **Run 51105426362 — WebKit mobile acceptance proxy:** موفق؛ این فقط proxy مرورگر است و پذیرش سخت‌افزار Android واقعی نیست.
- **Run 51105426522 — Android pilot debug APK build:** موفق؛ build موفق، به معنی پذیرش فیزیکی ماژول ۱۶ روی دستگاه نیست.

### تفسیر پذیرش

این نتایج، پیاده‌سازی parser/preview/OCR محلی، capture محدود CODAL و آزمون‌های رگرسیون را تقویت می‌کنند. آن‌ها تاریخ ثبت حقوقی 203229، تاریخ مؤثر/ex-date، روش رسمی تعدیل یا زنجیره حقوقی کامل را اثبات نمی‌کنند. هیچ گیت مالی یا حقوقی با سبز شدن CI باز نشده است.


### جمع‌بندی نهایی ماتریس CI برای کد ماژول ۱۶

پس از تکمیل اجراها، تمام **۱۹/۱۹ workflow checks** مربوط به PR شماره 304 روی commit کد `a94ce34269de484db761bcf8d5acff33d5087bbb` با نتیجه `success` پایان یافتند؛ صفر failure، صفر cancelled و صفر queued/in-progress. سه اجرای مستقیم مرتبط نیز موفق‌اند: CODAL regressions `51105426502`، PDF/OCR موبایل `51105426690` و smoke `51105426949`.

Commit فعلی شاخه `8367e2a46b20e486ff950a4225b9acf6319aa54f` فقط مستندات را پس از آن نتایج به‌روزرسانی می‌کند و کد اجرایی را تغییر نداده است. این 19/19 نتیجه، CI نرم‌افزاری PR را سبز می‌کند؛ **به معنی پذیرش فیزیکی Android، احراز تاریخ‌های حقوقی، تأیید روش تعدیل یا مجوز Total Return نیست.**

PR شماره 304 همچنان Draft و باز است؛ به‌دلیل اینکه شاخه ترکیبی 11/16 است و نباید بدون بستن reviewهای باقیمانده ماژول 11 ادغام شود، merge انجام نشد.


## 2026-12-22 — بستن مرحله نرم‌افزاری ماژول ۱۶ و ادغام در main

- PR `#304` با عنوان «feat(market-data): complete offline history integrity for Modules 11 and 16» در وضعیت Ready for review قرار گرفت و با موفقیت در `main` ادغام شد.
- Merge commit: `34dee5db9b75a458f809028f5747a050eddf9834`.
- تأیید پس از ادغام: HEAD شاخه `main` دقیقاً برابر همین merge commit است؛ PR در GitHub بسته و `merged=true` است.
- CI مربوط به PR: **19/19 موفق** روی commit کد `a94ce34269de484db761bcf8d5acff33d5087bbb`. دو commit بعدی تا head پیش از ادغام فقط همین گزارش ممیزی را تغییر داده‌اند و هیچ فایل اجرایی/Workflow را تغییر نداده‌اند.
- بنابراین **پذیرش نرم‌افزاری ماژول ۱۶ برای صحت‌سنجی آفلاین تاریخچه، ورود CSV/XLSX، تحلیل سری، کنترل provenance و نگهداری شواهد تکمیل و در main ادغام شد.**
- این بسته‌شدن، مجوز تولید سری قیمت تعدیل‌شده یا Total Return نیست. به علت باقی‌ماندن شکاف تاریخ‌های حقوقی/ex-date و روش رسمی تعدیل، کنترل‌های `legalEffectiveDatesVerified`، `methodologyVerified`، `priceAdjustmentAllowed`، `totalReturnApproved` و `independentAttestationIssued` همچنان `false` هستند.
- هیچ Worker، Liara یا Production در این ادغام deploy نشد؛ هیچ سری مالی بازنویسی و هیچ سیگنال معاملاتی فعال نشد.
- هیچ فایل تازه‌ای از مالک لازم نیست؛ `123.pdf` و `345.pdf` همان دو PDF قبلاً بررسی‌شده‌اند و درخواست بارگذاری JPEGهای ناموجود لغو است.

**وضعیت خاتمه:** `MODULE_16_OFFLINE_SOFTWARE_ACCEPTANCE=COMPLETE`; `ADJUSTED_PRICE_AND_TOTAL_RETURN_AUTHORIZATION=NOT_APPROVED`.
