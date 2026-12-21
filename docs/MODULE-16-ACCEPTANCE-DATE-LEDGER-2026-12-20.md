# Module 16 — acceptance handoff and date evidence ledger

Baseline 520 (0aed9afda92a488cf955a036673dbc24878387a9), 19/19 PR workflows successful. Scope: Folad 46348559193224090. This ledger is a derivative of existing evidence, not fresh authentication or independent approval. Blank means not transcribed in this ledger, not proof of absence. Market dates are observations, not legal dates or ex-dates. The 35 rows are raw observations, not 35 distinct economic events.

| Market date (Gregorian YYYYMMDD) | Stream | CODAL tracing | Meeting (Jalali, reported) | Issuer-declared registration (Jalali / tracing) | Amount status |
|---|---|---|---|---|---|
| 20090623 | price adjustment | 13637, 13638, 13666 | 1388/03/27 | — | Indirect amount only |
| 20100707 | price adjustment | 13666 | 1389/04/14 | — | Indirect amount only |
| 20110214 | price adjustment | 34346 | 1389/11/19 | — | Amount corroborated |
| 20110214 | share change | 34346, 47709 | 1389/11/19 | 1390/04/16 / 47709 | Capital amount corroborated |
| 20110720 | price adjustment | 49365 | — | — | Amount corroborated |
| 20120729 | price adjustment | 83508 | — | — | Amount corroborated |
| 20130722 | price adjustment | 128112 | 1392/04/29 | — | Amount corroborated |
| 20130727 | price adjustment | 128179 | 1392/04/29 | — | Amount corroborated |
| 20130727 | share change | 128179 | 1392/04/29 | — | Capital amount corroborated |
| 20140721 | price adjustment | 175511 | 1393/04/29 | — | Amount corroborated |
| 20140806 | price adjustment | 176171 | 1393/05/12 | — | Amount corroborated |
| 20140806 | share change | 176171 | 1393/05/12 | — | Capital amount corroborated |
| 20150725 | price adjustment | 221500 | 1394/04/30 | — | Amount corroborated |
| 20151018 | price adjustment | 230402 | 1394/07/20 | — | Amount corroborated |
| 20151018 | share change | 230402 | 1394/07/20 | — | Capital amount corroborated |
| 20160723 | price adjustment | 286638 | — | — | Amount corroborated |
| 20170723 | price adjustment | 363426, 366524 | — | — | Amount corroborated |
| 20180723 | price adjustment | 457311 | — | — | Amount corroborated |
| 20190219 | price adjustment | 515298 | 1397/11/27 | — | Amount corroborated |
| 20190219 | share change | 515298, 519147 | 1397/11/27 | 1397/12/12 / 519147 | Capital amount corroborated |
| 20190722 | price adjustment | 557772 | — | — | Amount corroborated |
| 20200112 | share change | 599752 | — | — | Capital amount corroborated |
| 20200805 | price adjustment | 662313 | — | — | Amount corroborated |
| 20210524 | share change | 749046, 751160 | — | — | Capital amount corroborated |
| 20210803 | price adjustment | 779976 | — | — | Amount corroborated |
| 20220803 | price adjustment | 921904, 922050 | 1401/05/11 | — | Amount corroborated |
| 20220809 | share change | 921899, 948692 | 1401/05/11 | 1401/07/30 / 948692 | Capital amount corroborated |
| 20230319 | share change | 1003037 | — | — | Capital amount corroborated |
| 20230722 | price adjustment | 1059109 | — | — | Amount corroborated |
| 20240227 | share change | 1154650 | — | — | Capital amount corroborated |
| 20240721 | price adjustment | 1215186 | — | — | Amount corroborated |
| 20250312 | share change | 1314193 | — | — | Capital amount corroborated |
| 20250804 | price adjustment | 1388394 | — | — | Amount corroborated |
| 20260330 | share change | 1502445, 1502666 | 1404/12/23 | 1404/12/24 / 1502666 | Capital amount corroborated |
| 20260803 | price adjustment | 1582657 | 1405/05/11 | — | Amount corroborated |

## Required external acceptance evidence

1. Original direct decisions for meetings 1388/03/27 and 1389/04/14: 600 and 500 rial amounts already corroborated by issuer subsequent reports; direct minutes missing. Candidate 13663 attachment index previously examined; payment schedules are not decisions. Do not retry unchanged blocked egress or promote indirect evidence to direct.
2. Legal chronology: four issuer-declared registration dates above, remaining eight not established in this ledger; independently authenticate registry dates and exchange entitlement/ex-dates. Resolve 2014 adjournment/approval sequence and printed invitation anomaly (176171); use 175511 correction amount, not a second dividend. Review precedence 363426/366524, 749046/751160, 921904/922050, 1582657 and 2026 invitation anomaly 1502445. No blanket legal approval.
3. Methodology: obtain authoritative exchange adjustment convention including pre-event reference, cash/receivables contribution, rounding and event ordering. Existing diagnostic 24/27 within one rial; exceptions +5, -1050/293, +249/53 rial remain. Do not fit rounding solely to these observations. Distinguish theoretical adjustment from shareholder cash flows and reinvestment, including rights subscription, sales, set-off, dividends and fractional shares. Five capital pairs must not be double-counted. Existing v1 attestor rejects unresolved overlaps; resolution must be explicit, evidence-bound, independently reviewed, not achieved by clearing overlap flags.
4. Independent reviewer: owner selects an independent qualified reviewer, securely provides restricted originals, obtains documented review and public Ed25519 key through approved process; no self-attestation or production private key in Git. Registry remains unconfigured. Restricted artifacts expire 2027-01-18; custody confirmation remains required.

## Disposition

23/23 amounts corroborated, 21/23 direct, 12/12 share changes with related documents. Four issuer-declared registration dates recorded, no independently verified comprehensive effective-date series. No new originals, external reviewer or official methodology obtained here. All acceptance gates remain false. No Liara, main, deployment, or trading changes. This is a closure checklist, not final acceptance.

Sources: [coverage](evidence/2026-12-19/folad-event-coverage-v1.json), [pre2020](evidence/2026-12-19/folad-pre2020-financial-reconciliation.json), [historical](evidence/2026-12-19/folad-historical-financial-reconciliation.json), [early](evidence/2026-12-19/folad-2009-2010-distribution-reconciliation.json), [manifest](evidence/2026-12-19/folad-evidence-manifest.json), [registration resolution](MODULE-16-FOLAD-REGISTRATION-DATE-RESOLUTION-2026-12-18.md), [retention](MODULE-16-RESTRICTED-EVIDENCE-RETENTION-2026-12-20.md).


## Additional public registration leads — 20 December 2026

Secondary republication of issuer notices, not newly authenticated official documents. Amounts match the previously captured financial reconciliation.

| Market share-change date | Registration date lead (Jalali) | CODAL tracing | Capital change (million rial) | Secondary source |
|---|---|---|---|---|
| 20210524 | 1400/04/09 | 765506 | 209000000 → 293000000 | https://t.me/s/Codal360_ir/125187 |
| 20250312 | 1403/12/20 | 1319725 | 1080000000 → 1500000000 | https://t.me/s/Codal360_ir/283572 |
| 20200112 | 1399/02/08 | Unknown | 130000000 → 209000000 | https://www.shakhesban.com/markets/stock/فولاد/capital |

The first two republications supply exact official links:
- 765506: https://codal.ir/DownloadFile.aspx?ft=1005&hs=YMUHsCQ7I1rsWZlKEc1kBg%3D%3D&let=28
- 1319725: https://codal.ir/DownloadFile.aspx?ft=1005&hs=Q82aQ4hemfQCFgPDmZPLHQ%3D%3D&let=28

Both decision and PDF links were inaccessible in the public web retrieval environment. No original bytes or hashes obtained. The third lead is a lower-confidence aggregator value; the same page contains malformed dates elsewhere, so it must not be used as registry proof. Four previously reviewed issuer-stated dates remain unchanged. No legal/ex-date, methodology, price adjustment, total return or attestation gate opened. No new Liara execution.

### Additional corroboration, not independent authentication

- 20230319 share-change: secondary copies of the issuer notice state registration 1401/12/25, meeting 1401/12/24, permit DPM-IOP-01A-228, capital 530000000 to 800000000 million rial, retained earnings 270000000 million rial. Matches existing financial evidence. Candidate tracing 1004878 remains to be authenticated. Sources: https://t.me/s/afzayeshs/8105?q=%23%D9%81%D9%88%D9%84%D8%A7%D8%AF and https://telegram.me/s/sahm_golchin_bourse/149099?q=%23%DA%A9%D8%A8%D8%A7%D8%AF%D9%87 . No original bytes obtained.
- 20130727 mixed funding: contemporary republication dated 1392/08/21 attributes to issuer shareholder affairs chief the use of dividend receivables for subscribing eligible shareholders (approximately 163 rial per old share), and pending sale of unused rights. Source https://tsetmc.blogfa.com/1392/08/3 . This corroborates the theoretical 7000/43 rights per 1000 old shares, equal to 7000/43 rial nominal subscription per old share. It does not establish individual payments, exact registry date or universal participation. The report's subscription start date precedes the stated meeting; chronology requires original notices. Do not treat republication as official original.

Coverage: four original issuer-stated registration dates and four secondary date leads (one lower-confidence aggregator), four remaining without date leads. All acceptance gates remain closed.

### Two further registration leads from public sources

- 20151018 market share-change: 1395/02/04 issuer-stated registration date in a secondary republication by Tammadon brokerage. Old/new capital 50,000,000/75,000,000 million rial, combined receivables/cash 20,000,000 and retained earnings 5,000,000 million rial, matching reviewed financial tables. Source: https://telegram.me/s/edbibroker?q=%23%D8%B3%DA%A9%D8%A7%D8%B1%D9%88%D9%86 . Original tracing number and bytes not established.
- 20240227 market share-change: 1402/12/23 registration-date lead; meeting 1402/12/02 and capital 800,000,000 to 1,080,000,000 million rial from retained earnings. Sources: https://t.me/s/afzayeshbors1/40674?q=%23%D9%81%D9%88%D9%84%D8%A7%D8%AF and https://t.me/s/bourse24ir/339549 . Candidate 1168889 remains to be authenticated. No original bytes obtained.

Coverage is now four official issuer-stated dates and six secondary date leads; two remaining (20130727 and 20140806). Secondary sources are not independent registry authentication, and all acceptance gates remain closed.


## 2026-12-21 update — selected pre-2020 CODAL originals reviewed

The bounded five-window CODAL search and the thirteen advertised PDFs are now captured and locally re-hashed. Workflow run 50513508063 / artifact 17320141092 contains the official search metadata; run 50514774334 / artifact 17320413199 contains the 13 PDFs. The PDF archive SHA-256 is `9f6df8eea67d5b303582793aaaa9d9cfcd6f4cdbd1ce42d430e5ad27a691e74d`; all 13 member hashes and byte counts match the capture manifest. Raw PDFs remain in owner/restricted storage.

- Five selected capital decisions now have direct CODAL PDFs: 34346, 128179, 176171, 230402 and 515298.
- Three annual-dividend events now have direct decision PDFs: 128112, the corrected 175444/175511 event (one event, not two), and 221500.
- Official CODAL search metadata explicitly marks 175929 and 176116 as corrections to the 1393 extraordinary-meeting report, and 175511 as the correction to the 1393 annual-meeting report.
- The 1393 capital-meeting chain is now classified as an initial adjourned meeting (175504), two correction reports (175929/176116), and one resumed-meeting approval (176171). The 176116 PDF has no decision table. The 176171 PDF still has an unresolved chronology anomaly: its stated meeting date is 1393/05/12, while its text refers to a notice dated 1393/05/13.
- CODAL 519147 states that the 75bn-to-130bn increase was registered on 1397/12/12; the filing itself was published on 1397/12/13. This is issuer-declared date evidence, not an independently authenticated registry certificate.
- Attachment-only leads 32977, 176310 and 232739 remain uncaptured. They are not registration certificates or proof of effective dates.

Detailed evidence: `MODULE-16-PRE2020-CODAL-ORIGINAL-CAPTURE-AUDIT-2026-12-21.md` and `evidence/2026-12-19/folad-pre2020-official-capture-audit-v1.json`.

This update improves direct document coverage and correction metadata; it does **not** close the complete pre-2020 DPS/ex-date inventory, legal effective-date series, correction precedence review, official exchange adjustment methodology, or independent attestation. All publication gates remain false: `priceAdjustmentAllowed=false`, `totalReturnApproved=false`, `attestationIssued=false`.


## 2026-12-21 batch 2 update — nine further CODAL PDFs

The historical search artifact (17321832228) and original-document artifact (17322689095) add eight bounded search windows and nine direct CODAL PDFs. All nine PDF member sizes/SHA-256 values were independently recomputed locally and match the capture manifest. Combined with the earlier batch, the audit now records **22 direct CODAL PDF records** across 13 bounded search windows.

- Six additional unique annual DPS decisions are now direct-captured: 49365 (300 rial), 83508 (300), 286638 (50), 363426/366524 (100; one corrected event), 457311 (250), and 557772 (300).
- Together with the previously captured 128112, 175511/175444 and 221500, the issuer's annual decisions now cover **nine consecutive fiscal years, 1389–1397**. Fiscal years 1387 and 1388 still lack the direct AGM decision PDF; payment schedules are not substitutes for the decision.
- Official registration notice 47709 links to the 34346 capital increase and states that registration occurred on 1390/04/16. Together with 519147 (issuer-stated 1397/12/12), two pre-2020 registration dates are now recorded from direct CODAL notices. Neither is an independently authenticated registry certificate.
- Official metadata marks 366524 as a correction to 363426. DPS and approved distribution are unchanged; the correction changes the board-reward unit only. Count one dividend event.
- 49363 was reviewed and is a registered-office change only; it is not a capital increase.
- The captured attachment indexes for 13632 and 19587 each contain one PDF row in legacy `tr[onclick]` markup. The hardened parser accepts only the exact inert `window.open(...)` form without executing JavaScript. Both official PDF bytes were subsequently captured in run 29 / attempt 3 and locally SHA-256 verified; 13663 attachment index returned HTTP 404.

Updated reconciliation: `evidence/2026-12-19/folad-pre2020-financial-reconciliation.json`; complete audit and hashes: `evidence/2026-12-19/folad-pre2020-official-capture-audit-v1.json`; detailed report: `MODULE-16-PRE2020-CODAL-ORIGINAL-CAPTURE-AUDIT-2026-12-21.md`.

This batch does not close 1387/1388 DPS decisions, ex-dates, the full capital-action inventory, legal precedence, official adjustment methodology, or independent attestation. `priceAdjustmentAllowed=false`, `totalReturnApproved=false`, and `attestationIssued=false` remain unchanged.


## به‌روزرسانی ۲۱ دسامبر ۲۰۲۶ — دو پیوست پرداخت قدیمی

در اجرای موفق Liara/CODAL با run `50800571086`، attempt `3`، دو PDF رسمی پیوست‌های 13632 و 19587 دریافت شدند. Artifact ID برابر `17462634594` است و ۲/۲ هش PDFها به‌صورت مستقل روی بایت‌های دانلودشده با Manifest برابر شد.

- 13632، جدول پرداخت سال مالی ۱۳۸۷ است؛ مبلغ DPS و تصمیم مجمع را نشان نمی‌دهد.
- 19587، آگهی پرداخت سال مالی ۱۳۸۸ است؛ تاریخ مجمع را ۱۳۸۹/۰۴/۱۴ و شروع پرداخت را ۱۳۸۹/۰۸/۱۴ اعلام می‌کند، اما مبلغ DPS و متن تصمیم مجمع را نشان نمی‌دهد.

در نتیجه، تعداد پیوست‌های PDF مستقیم CODAL در این دامنه به ۲۴ رسیده است: ۲۲ سند تصمیم/ثبت قبلی + دو سند برنامه/آگهی پرداخت. عدد ۲۲ در شمارش اسناد تصمیم و ثبت حفظ شده و به‌اشتباه با دو جدول پرداخت افزایش داده نشده است. اصل تصمیمات DPS سال‌های مالی ۱۳۸۷ و ۱۳۸۸ همچنان دریافت نشده‌اند؛ دو ردیف نخست ledger همچنان فاقد اصل تصمیم مجمع‌اند.

برنامه موقت Liara پس از دریافت متوقف و توقف آن تأیید شد. هیچ‌یک از وضعیت‌های تعدیل قیمت، بازده کل، تاریخ مؤثر حقوقی یا attestation تغییر نکرده‌اند.


## نتیجه پیگیری تک‌درخواستی شناسه 13663 — ۲۱ دسامبر ۲۰۲۶

اجرای 31 با approval صحیح انجام شد. استقرار Relay و آزمون‌های امنیتی موفق بودند؛ تنها درخواست جدید به endpoint رسمی TSETMC برای 13663 پاسخ HTTP 200 و ۲۱ بایت داشت. SHA-256 و طول پاسخ با `{"fileAttachment":[]}` مطابقت دارد؛ بنابراین ردیف پیوست صفر است. payload خام ذخیره نشد. Artifact `sahamban-tsetmc-folad-13663-attachment-v1` (ID: `17467475786`) با موفقیت بارگذاری و بررسی شد؛ capture هیچ fileId یا PDF معتبری ندارد. workflow به‌درستی به علت نبود ردیف قابل‌استفاده شکست خورد، نه به علت approval یا استقرار.

در اجرای 29 / attempt 3 یک ردیف ۹۲ بایتی شمرده شده بود، اما payload خام عمداً حذف شد و شناسه فایل قابل بازیابی نیست. صفحه `Attachment.aspx` کدال نیز قبلاً HTTP 404 داده است. هیچ‌یک تکرار نمی‌شوند و هیچ شناسه یا URL دانلودی حدس زده نخواهد شد. پاسخ خالی اکنون در کد با وضعیت صریح `ATTACHMENT_METADATA_EMPTY` ثبت می‌شود؛ این وضعیت به معنی دریافت سند نیست.

اصل تصمیم مجمع سال مالی ۱۳۸۸ همچنان مفقود است؛ DPS مستقیم و تاریخ مؤثر حقوقی تأیید نشده‌اند. برای ادامه باید منبع رسمی متفاوتی پیدا شود. همه gateهای تعدیل قیمت و بازده کل بسته می‌مانند. [اجرای 31](https://github.com/Raminhashemi1/sahamban/actions/runs/50867914078) · [Artifact](https://github.com/Raminhashemi1/sahamban/actions/runs/50867914078/artifacts/17467475786).


## گام بعدی ماژول ۱۶ — سه پیوست مستقل ثبت سرمایه

سه پیوست 32977، 176310 و 232739 در آرشیو رسمی قبلی به‌عنوان سرنخ پیوست ثبت شده‌اند، اما هنوز صفحه پیوست آن‌ها دریافت نشده است. برای جلوگیری از تکرار، یک mode جداگانه با دقیقاً سه URL ثابت CODAL اضافه شده است. این mode فقط اندازه، SHA-256، تعداد پیوست و URLهای دقیق رسمی DownloadFile را ثبت می‌کند؛ HTML خام و PDFها را ذخیره نمی‌کند و هیچ تاریخ مؤثر حقوقی را تأیید نمی‌کند.

اجرای مالک: `RUN_FOLAD_REGISTRATION_ATTACHMENT_INDEXES` در workflow `Temporary Liara Iran CODAL egress test`. Artifact مورد انتظار: `sahamban-codal-folad-registration-attachment-indexes-v1`. این سه درخواست با 13663 و دو PDF پرداخت قبلاً دریافت‌شده هم‌پوشانی ندارند.
