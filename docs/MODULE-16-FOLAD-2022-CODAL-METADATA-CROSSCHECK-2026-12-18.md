# Folad 2022 CODAL metadata cross-check
Date: 2026-12-18
Scope: secondary archive metadata cross-check reconciled against a locally supplied CODAL capture bundle; not a legal attestation.

## 1. Records found in the Codal360 archive

The archive's public channel pages list the following three tracking IDs for Folad around the meetings of 1401/05/11.

| Tracking ID | Archive publication timestamp | Filing subject | Meeting date/time | Key summary |
|---|---|---|---|---|
| 921899 | 1401/05/11 23:09:47 | Extraordinary general assembly decisions | 1401/05/11 09:00 | 81% capital increase; current capital 293,000,000 million rial; increase 237,000,000 million rial; source: retained earnings |
| 921904 | 1401/05/11 23:39:48 | Annual general assembly decisions for FY ending 1400/12/29 | 1401/05/11 10:00 | EPS 2,868 rial; DPS 1,700 rial; registered capital 293,000,000 million rial; retained earnings 1,098,364,923 million rial |
| 922050 | 1401/05/12 16:14:46 | Annual general assembly decisions for the same FY | 1401/05/11 10:00 | Same displayed EPS 2,868, DPS 1,700, registered capital and retained-earnings figures as 921904 |

Archive evidence:
- Codal360 public channel page, lines around 249–290: https://t.me/s/Codal360_ir?after=172465
- Codal360 public post for tracking ID 922050, lines around 493–517: https://t.me/s/Codal360_ir/172558

## 2. Important interpretation

### 2.1 921899 is a separate capital-action filing

The archive describes 921899 as the extraordinary-assembly decision and says the meeting was at 09:00 on 1401/05/11. The annual-assembly decision 921904 is separately listed for 10:00 that day. These are separate meetings and separate corporate actions, not two descriptions of one meeting.

### 2.2 921904 and 922050 have matching displayed summary fields

The two annual-assembly archive entries share:
- issuer and fiscal-year description;
- meeting date/time (1401/05/11 10:00);
- registered capital (293,000,000 million rial);
- EPS (2,868 rial);
- DPS (1,700 rial);
- retained earnings (1,098,364,923 million rial).

But the archive publication timestamps and tracking IDs differ by about 16 hours 35 minutes. Both listings show a PDF and an attachment labelled as the annual general meeting minutes dated 1401/05/11.

**Classification:** `SAME_DISPLAYED_SUMMARY / SECOND_TRACKING_ID / POSSIBLE_REPUBLICATION_OR_SUPPLEMENT`.

Do not label 922050 as a correction, replacement, or legally controlling version without comparing the official CODAL metadata, LetterSerial, original PDF bytes, attachment bytes, and any explicit correction/revision relationship. Matching summary values alone do not prove identical documents.

### 2.3 LetterSerials and official originals

The first archive-to-identifier association was reversed for 921899 and 921904. The corrected mapping below is grounded in the uploaded capture bundle: the `mrtz...` decision page was observed redirecting to `/Reports/ExtraAssembly.aspx`, and its returned PDF body prints tracking number 921899; the `8YID...` PDF body prints tracking number 921904 and describes the annual meeting. The corresponding scanned minutes independently agree:
- 921899: `mrtzW2jwxRIc2tDPLpJVxg==` (letter type 20; extraordinary meeting)
- 921904: `8YIDClFbo3ePgKAywImC5A==` (letter type 22; annual meeting)
- 922050: `dUFz+szGGVoQmQ1nCyQYxw==` (letter type 20; annual-meeting second tracking ID)

The current web retrieval route returned an internal/access error for the official CODAL decision pages. Separately, the owner-supplied local ZIP contains six PDF byte streams captured from `codal.ir`; its manifest records HTTP 200, `application/pdf`, and final host `codal.ir`, and the independent SHA-256 recomputation matches all six entries. The content/identity mapping is recorded in section 8 and the detailed capture audit. This supports transport provenance and byte integrity, but not a cryptographic signature or legal attestation.

## 3. Relationship to the TSEDB price observations

This metadata cross-check does **not** prove that either TSEDB price transition (3359→2604 or 2604→2549) is caused by the 81% capital increase or the 1,700-rial DPS. No effective date, ex-date, exchange adjustment formula, or official price-action record was captured here.

The capital action and cash dividend must remain separate event classes. A later second tracking ID for the same AGM summary must not be counted as a second dividend event.

## 4. Disposition

- 921899: extraordinary-meeting/capital-increase report and minutes captured in the local ZIP; content identity and SHA-256 verified.
- 921904: annual AGM/DPS report and minutes captured in the local ZIP; content identity and SHA-256 verified.
- 922050: same displayed AGM/DPS summary under a second tracking ID; main report differs in board-attendance fee and other-matters text, while the minutes bytes are identical to the annual-minutes attachment captured under the 921899 candidate label.
- Six CODAL PDF byte streams: CAPTURED in the local ZIP; SHA-256 matched to its manifest. The original filenames for the first two candidate records were mislabeled and are not filing identities.
- Official correction chain: NOT VERIFIED.
- Legal effective date / ex-date: NOT VERIFIED.
- TSEDB price-transition attribution: NOT VERIFIED.
- No dividend/capital adjustment factor authorized.
- Total-return series and trading signals remain disabled pending original evidence and independent attestation.

## 5. Safety

This is a metadata and local-capture reconciliation. The local bundle records official-domain transport and byte integrity, but does not replace a signed/legal original, company-registration notice, exchange notice, or independent legal/financial review.

The three archive records and their separate official URL targets are normalized in `data/market/folad/2022-08-codal-tracking-ledger.csv`. That CSV is a metadata ledger only; it is not an adjustment input.


## ۶. Additional archive-field consistency check — 18 December 2026

A closer reading of the 921899 archive summary reveals a unit-label inconsistency that must be preserved rather than silently normalized:

- The line for current capital is displayed as `293,000,000 million rial`.
- The line for percentage increase is `81%`.
- The line labelled “amount of capital increase” is displayed as `237,000,000 rial` (without the word “million”).
- The source-of-increase line says retained earnings `237,000,000 million rial`.

The 237,000,000 figure is arithmetically consistent with approximately 81% of 293,000,000 when both are expressed in the same unit, and the retained-earnings line explicitly carries “million rial”. However, the archive's amount line omits that unit marker. The summary therefore contains a display/label ambiguity. Do not copy the amount field as an unqualified raw rial amount or use it to create a share/capital factor without the official decision and registered-capital notice.

The 921899 and 921904 entries are also separate filings for separate meetings on 1401/05/11 at 09:00 and 10:00 respectively. The 921904 and 922050 annual-meeting entries repeat the same displayed summary fields; the archive alone does not establish whether the latter is a republication, a second submission, a correction, or a duplicate with different underlying bytes.

## ۷. Official CODAL links reconciled to captured filing identities

The following endpoints are the corrected filing-to-source mapping established from the captured PDF bodies, scanned minutes, and observed page redirect:
- 921899 decision: `https://codal.ir/Reports/Decision.aspx?LetterSerial=mrtzW2jwxRIc2tDPLpJVxg%3D%3D&ct=0&ft=-1&let=20&rt=0`
- 921899 PDF: `https://codal.ir/DownloadFile.aspx?ft=1005&hs=mrtzW2jwxRIc2tDPLpJVxg%3D%3D&let=20`
- 921899 extraordinary-assembly minutes: `https://codal.ir/Reports/DownloadFile.aspx?id=NfPp8NDziP3bmXn0JB67tA%3D%3D`
- 921904 decision: `https://codal.ir/Reports/Decision.aspx?LetterSerial=8YIDClFbo3ePgKAywImC5A%3D%3D&ct=0&ft=-1&let=22&rt=0`
- 921904 PDF: `https://codal.ir/DownloadFile.aspx?ft=1005&hs=8YIDClFbo3ePgKAywImC5A%3D%3D&let=22`
- 921904 annual-assembly minutes: `https://codal.ir/Reports/DownloadFile.aspx?id=DRLwcmSkxaOAd9n%2BpumK2A%3D%3D`
- 922050 decision: `https://codal.ir/Reports/Decision.aspx?LetterSerial=dUFz%2BszGGVoQmQ1nCyQYxw%3D%3D&ct=0&ft=-1&let=20&rt=0`
- 922050 PDF: `https://codal.ir/DownloadFile.aspx?ft=1005&hs=dUFz%2BszGGVoQmQ1nCyQYxw%3D%3D&let=20`
- 922050 annual-assembly minutes: `https://codal.ir/Reports/DownloadFile.aspx?id=I5bTOMTLjUXy9QPrFLTgsQ%3D%3D`

The separate web retrieval attempt returned internal/access errors, and the later GitHub Actions network probe timed out. Those tool/network failures do not contradict the already uploaded local capture bundle: its six PDF files were independently extracted, opened, checked for `%PDF-`, and hashed. The bundle does not establish a legal correction chain, registration date, ex-date, embedded digital signature, or price-adjustment authorization.


## 8. Correction to the previous cross-artifact identity correction — 18 December 2026

The prior version of this note (and the earlier ledger/test edit) incorrectly reversed the 921899 and 921904 LetterSerial/attachment mapping by trusting the then-current candidate definitions. The candidate definitions themselves were wrong. Reinspection of the owner's uploaded ZIP, the PDF body tracking numbers, OCR of the scanned minutes, and the recorded CODAL page redirect establishes this corrected mapping:

- 921899 — extraordinary general meeting/capital increase: LetterSerial=`mrtzW2jwxRIc2tDPLpJVxg==`, letter type `20`, minutes attachment `NfPp8NDziP3bmXn0JB67tA==`.
- 921904 — annual general meeting/DPS: LetterSerial=`8YIDClFbo3ePgKAywImC5A==`, letter type `22`, minutes attachment `DRLwcmSkxaOAd9n+pumK2A==`.
- 922050 — annual general meeting second tracking ID: LetterSerial=`dUFz+szGGVoQmQ1nCyQYxw==`, letter type `20`, minutes attachment `I5bTOMTLjUXy9QPrFLTgsQ==`.

The capture bundle's original member names were generated from the incorrect candidate labels. The actual content mapping is: the PDF named `codal-921904-main-report.pdf` contains tracking number 921899 and the extraordinary-meeting decision; the PDF named `codal-921899-main-report.pdf` contains tracking number 921904 and the annual-meeting decision. The scan named `codal-921904-assembly-minutes.pdf` is the extraordinary-meeting minutes; `codal-921899-assembly-minutes.pdf` is the annual-meeting minutes. The 921899-labelled and 922050-labelled annual-minutes PDFs are byte-identical (SHA-256 `dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803`).

The candidate source, regression tests, ledger and machine-readable capture audit have now been aligned to the content-resolved mapping. The original ZIP members have not been renamed or modified. This correction establishes identity/content correspondence for the captured bytes; it does not prove a legal registration/effective date, establish the 921904/922050 correction chain, or authorize a price adjustment.


## ۹. تفکیک تاریخ ثبت حقوقی از تاریخ رویداد بازار — ۱۸ دسامبر ۲۰۲۶

بازبینی PDF اصلی 921899 (عضو محلی ZIP با نام `codal-921904-main-report.pdf`، SHA-256=`86c437f5dbf91c06dee593115928c6005dd2aa80f227703ffcb03e9e0175462d`) در صفحه ۲ نشان می‌دهد افزایش سرمایه تا زمان برگزاری مجمع عادی سالیانه نزد مرجع ثبت شرکت‌ها ثبت نخواهد شد. مجمع عادی 921904 در 1401/05/11 ساعت 10:00 برگزار شده است. این عبارت حد زمانی می‌دهد، نه تاریخ ثبت نهایی.

بسته زنده Module 3 در 2026-12-15 (run `49573025960`, artifact `16896636815`) ردیف‌های نرمال‌شده TSETMC را برای price adjustment در 2022-08-03 با نسبت 0.8478066248880931 و share change در 2022-08-09 با 293,000,000,000 به 530,000,000,000 سهم ثبت کرده است. بدنه خام JSON در artifact نگهداری نشده؛ re-probe مورخ 2026-12-18 با CONNECT_TIMEOUT شکست خورد. بنابراین تاریخ 1401/05/18 تاریخ رویداد تغییر تعداد سهام در TSETMC است، نه تاریخ حقوقی ثبت افزایش سرمایه.

گزارش 984139 سرمایه 530,000,000 میلیون ریال را برای پایان دوره 1401/06/31 نشان می‌دهد، اما آگهی ثبت نیست. حکم: `legal_registration_date=UNRESOLVED`، `ex_date=UNVERIFIED`، `priceAdjustmentAllowed=false` و `totalReturnApproved=false`. جزئیات در `docs/MODULE-16-FOLAD-REGISTRATION-DATE-RESOLUTION-2026-12-18.md` آمده است.


## ۱۰. نامزدهای ثانویه آگهی تأخیر و آگهی ثبت — ۱۸ دسامبر ۲۰۲۶

آرشیو event-window مربوط به TSETMC mirror در run `49591322117` (artifact `16905471832`) دو ردیف مرتبط را نشان می‌دهد:
- 944069 — `اطلاع رسانی در خصوص علت تاخیر در ثبت افزایش سرمایه`، تاریخ انتشار 2022-10-08 / 1401/07/16؛ در mirror بدون PDF و HTML. CodalPlus در همان تاریخ 09:06:30 موردی با برچسب پیوست `دلایل عدم ثبت افزایش سرمایه` منتشر کرده است: https://t.me/s/Codalplus_ir/168306.
- 948692 — `آگهی ثبت افزایش سرمایه`، تاریخ انتشار 2022-10-22 / 1401/07/30؛ در mirror دارای PDF و HTML، اما بایت فایل دریافت نشده. این نامزد 148 روز پیش از رویداد تغییر تعداد سهام 2023-03-19 ظاهر شده و از پنجره اولیه 60روزه خارج بوده است.

این دو مورد یک candidate window ثانویه از 1401/07/16 تا 1401/07/30 می‌سازند؛ تاریخ انتشار آگهی ثبت الزاماً تاریخ حقوقی ثبت نیست. workflow دستی Iran relay اکنون exact search برای 944069 و 948692 انجام می‌دهد و PDF 948692 را با LetterSerial/LetterType برگشتی از CODAL capture می‌کند. تا خواندن اصل PDF، تاریخ ثبت حقوقی نامشخص و گیت تعدیل بسته است.


## ۱۱. استخراج اصل PDF آگهی ثبت 948692 — ۲۲ دسامبر ۲۰۲۶

بخش ۱۰ این یادداشت در خصوص «دریافت‌نشدن PDF» با این الحاقیه به‌روزرسانی می‌شود: بسته `sahamban-codal-iran-original-documents-v1` شامل PDF رسمی آگهی ثبت 948692 است. بایت‌های PDF از بسته استخراج، با SHA-256 مستقل تطبیق و متن آن با `pdftotext -layout` خوانده شد. متن خام یا خطوط هویتی اشخاص در مخزن نگهداری نشده است.

- شماره رهگیری: `948692`
- نوع سند: آگهی ثبت افزایش سرمایه
- نشانی رسمی: https://codal.ir/DownloadFile.aspx?hs=LypcDTg2GUw9509DN7ZBHw%3d%3d&ft=1005&let=28
- اندازه PDF: 36,292 بایت؛ 1 صفحه
- SHA-256: `833068927920cbfc320181a0335f832c3b7ce83af27023d2f097f0456156d62d`
- تطبیق هش با manifest capture: موفق
- تاریخ مجمع فوق‌العاده در آگهی: 1401/05/11
- تاریخ مجوز درج‌شده: 1401/04/08
- تاریخ ثبت اظهارشده در متن آگهی: **1401/07/30**
- سرمایه قبلی: 293,000,000 میلیون ریال
- سرمایه جدید: 530,000,000 میلیون ریال
- مبلغ افزایش: 237,000,000 میلیون ریال
- محل افزایش: سود انباشته

این سند ابهام واحد مبلغ را برای سرمایه ثبت‌شده رفع می‌کند: متن آگهی 948692 صراحتاً مبالغ را بر حسب میلیون ریال بیان می‌کند. با این حال، تاریخ 1401/07/30 در این ممیزی «تاریخ ثبت اظهارشده در آگهی رسمی کدال» است؛ گواهی مستقل مرجع ثبت شرکت‌ها دریافت نشده است. بنابراین:

- `document_stated_registration_date=1401/07/30`
- `independent_registry_verification=false`
- `legal_effective_date_verified=false`
- `ex_date_verified=false`
- `priceAdjustmentAllowed=false`
- `totalReturnApproved=false`

تاریخ رویداد تغییر تعداد سهام TSETMC برابر 2022-08-09 / 1401/05/18 است؛ این تاریخ بازار، تاریخ ثبت اظهارشده در آگهی را جایگزین نمی‌کند. تصمیم 921899 و آگهی ثبت 948692 دو لایه شواهد جداگانه‌اند.

جزئیات ماشینی استخراج در `docs/evidence/2026-12-19/folad-2022-registration-notice-text-audit-v1.json` ثبت شده است.
