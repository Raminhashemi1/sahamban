# فولاد — بازبینی مقدماتی snapshot کدال شش‌ماهه ۱۴۰۵/۰۶/۳۱

**تاریخ بازبینی:** ۱۴۰۵/۱۰/۰۸ (۲۹ دسامبر ۲۰۲۶)  
**وضعیت شواهد:** `PROVISIONAL_SECONDARY_HTML_SNAPSHOT` — نه `VERIFIED` و نه مجاز برای ورود به تحلیل/معامله.

## ۱. منشأ و محدودیت شواهد

این بازبینی از fixtureهای HTML/JSON ثبت‌شده در مخزن غیررسمی و فقط‌خواندنی [sepehr071/codal-mcp](https://github.com/sepehr071/codal-mcp)، commit `ace3e81db645b3ca003cfa4aa7838d579e6ec065` استفاده می‌کند. فایل‌های مورد استفاده:

- `tests/fixtures/search_foolad.json`
- `tests/fixtures/search_tracing_1612323.json`
- `tests/fixtures/decision_1612323.html`
- `tests/fixtures/decision_1612323_sheet0.html`
- `tests/fixtures/search_tracing_1618277.json`
- `tests/fixtures/decision_1618277.html`
- `tests/fixtures/attachment_1618277.html`

این‌ها snapshot صفحه/داده ساختاریافته کدال در یک مخزن ثالث‌اند؛ **اصل PDF، Excel و فایل پیوست از کدال در این بازبینی دریافت و مستقل هش/بازخوانی نشده‌اند.** مختصات سلول در ادامه مختصات HTML datasource است، نه شماره صفحه PDF یا سلول فایل Excel اصلی. بنابراین هیچ‌یک از ارقام این سند شاهد مالی پذیرفته‌شده یا ورودی `VERIFIED` نیستند.

## ۲. شناسایی اطلاعیه‌ها

| رهگیری | نوع/عنوان | دوره و وضعیت | تاریخ انتشار | دامنه |
|---|---|---|---|---|
| `1612323` | `ن-۱۰` — اطلاعات و صورت‌های مالی میاندوره‌ای | شش‌ماهه منتهی به `1405/06/31`؛ حسابرسی‌نشده | `1405/07/30 14:37:13` | شرکت اصلی / غیرتلفیقی؛ datasource مقدار `isConsolidated=false` دارد |
| `1618277` | `ن-۲۶` — توضیحات در خصوص اطلاعات و صورت‌های مالی منتشرشده | اطلاعیه توضیحی | `1405/07/30 14:40:53` | صفحه توضیحی؛ فایل پیوست باید جداگانه خوانده شود |
| `1574326` | `ن-۱۰` — صورت‌های مالی تلفیقی سال مالی | سال منتهی به `1404/12/29`؛ حسابرسی‌شده | `1405/05/07 20:17:01` | تلفیقی؛ در این snapshot فقط فراداده و لینک‌ها موجود است، نه HTML صورت مالی |

گزارش شش‌ماهه `1612323` و سالانه `1574326` از نظر دوره، حسابرسی و دامنه تلفیقی/غیرتلفیقی یکسان نیستند و نباید ردیف‌های آن‌ها بدون تبدیل دامنه و دوره با هم ترکیب شوند.

### پیوندهای رسمی ثبت‌شده در fixture کدال

- شش‌ماهه `1612323`: [صفحه اطلاعیه](https://codal.ir/Reports/Decision.aspx?LetterSerial=qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg%3d%3d&rt=0&let=6&ct=0&ft=-1)، [PDF](https://codal.ir/DownloadFile.aspx?hs=qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg%3d%3d&ft=1005&let=6)، [Excel](https://excel.codal.ir/service/Excel/GetAll/qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg%3d%3d/0)
- سالانه `1574326`: [صفحه اطلاعیه](https://codal.ir/Reports/Decision.aspx?LetterSerial=TTKOOObOOOXJNiU1kizwMnWsrUeg%3d%3d&rt=0&let=6&ct=0&ft=-1)، [PDF](https://codal.ir/DownloadFile.aspx?hs=TTKOOObOOOXJNiU1kizwMnWsrUeg%3d%3d&ft=1005&let=6)، [Excel](https://excel.codal.ir/service/Excel/GetAll/TTKOOObOOOXJNiU1kizwMnWsrUeg%3d%3d/0)
- توضیحی `1618277`: [صفحه اطلاعیه](https://codal.ir/Reports/Decision.aspx?LetterSerial=q1TwzvITsscrZmqLPHatbw%3d%3d&rt=0&let=174&ct=0&ft=-1)، [PDF اطلاعیه](https://codal.ir/DownloadFile.aspx?hs=q1TwzvITsscrZmqLPHatbw%3d%3d&ft=1005&let=174)، [صفحه پیوست‌ها](https://codal.ir/Reports/Attachment.aspx?LetterSerial=q1TwzvITsscrZmqLPHatbw%3d%3d)

صفحه پیوست‌های `1618277` یک پیوست با شرح «تغییر بیش از 30 درصد سود عملیاتی» و زمان `1405/07/30 14:40` فهرست می‌کند. لینک فایل در snapshot برابر `DownloadFile.aspx?id=r3PEhjH9wSRoQQQaQQQj2QQQaQQQaPOOObOOOdfw%3d%3d` است. **محتوای فایل پیوست هنوز دریافت/خوانده نشده**؛ از عنوان پیوست به‌تنهایی نباید علت تغییر یا توضیح مدیریت استنباط کرد. متن HTML اطلاعیه ن-۲۶ شامل قالب‌های عمومی شفاف‌سازی است و متن پیوست، بخش ضروری برای فهم پاسخ ناشر است.

## ۳. ارقام مقدماتی صورت سود و زیان شش‌ماهه

واحد مندرج در خود HTML: «کلیه مبالغ درج شده به میلیون ریال می‌باشد». ارقام زیر از جدول «صورت سود و زیان» در `decision_1612323.html` استخراج شده‌اند. ستون B دوره جاری، ستون C دوره شش‌ماهه مقایسه‌ای ۱۴۰۴ و ستون E درصد تغییر گزارش‌شده است.

| قلم | سلول جاری | ۱۴۰۵/۰۶/۳۱ | سلول مقایسه‌ای | ۱۴۰۴/۰۶/۳۱ | تغییر گزارش‌شده |
|---|---:|---:|---:|---:|---:|
| درآمد عملیاتی | B4 | 2,509,422,184 | C4 | 1,608,734,238 | +56% |
| سود ناخالص | B6 | 749,835,220 | C6 | 483,792,490 | +55% |
| سود عملیاتی | B11 | 679,984,579 | C11 | 416,863,632 | +63% |
| هزینه مالی | B12 | (113,379,943) | C12 | (96,633,010) | -17% |
| سود قبل از مالیات | B14 | 685,311,347 | C14 | 295,403,121 | +132% |
| سود خالص | B21 | 591,629,286 | C21 | 253,913,965 | +133% |

EPS در همین جدول دو ردیف مجزا دارد و نباید با هم خلط شود:

- ردیف «سود(زیان) پایه هر سهم»: B27 = **308 ریال**؛ C27 = 132 ریال.
- ردیف «سود(زیان) خالص هر سهم – ریال»: B28 = **306 ریال**؛ C28 = 131 ریال.
- سرمایه در ردیف B29 برابر `1,935,000,000` میلیون ریال ثبت شده است.

مقادیر 308 و 306 متناقض تلقی نمی‌شوند؛ برچسب ردیف‌ها متفاوت است. برای محاسبه EPS مستقل، تعداد سهام میانگین موزون و جزئیات یادداشت‌های مربوط باید از سند اصلی خوانده شود؛ تقسیم سود خالص بر تعداد سهام پایان دوره جایگزین آن نیست.

## ۴. ترازنامه و کنترل داخلی مقدماتی

از جدول «صورت وضعیت مالی» در `decision_1612323_sheet0.html`:

| قلم | سلول | میلیون ریال |
|---|---:|---:|
| جمع دارایی‌های جاری | B21 | 5,195,934,452 |
| جمع دارایی‌ها | B22 | 7,791,006,795 |
| جمع حقوق مالکانه | B35 | 3,748,263,446 |
| جمع بدهی‌های غیرجاری | B42 | 512,107,536 |
| جمع بدهی‌های جاری | B52 | 3,530,635,813 |
| جمع بدهی‌ها | B53 | 4,042,743,349 |
| جمع حقوق مالکانه و بدهی‌ها | B54 | 7,791,006,795 |

کنترل حسابی در snapshot برقرار است:

`3,748,263,446 + 4,042,743,349 = 7,791,006,795`

یعنی اختلاف ترازنامه‌ای در این استخراج صفر است. نسبت‌های مشتق‌شده صرفاً برای کنترل اولیه snapshot:

- نسبت جاری: `5,195,934,452 / 3,530,635,813 = 1.4717`
- سرمایه در گردش: `1,665,298,639` میلیون ریال
- بدهی به دارایی: حدود `51.89%`
- حقوق مالکانه به دارایی: حدود `48.11%`

این نسبت‌ها هنوز خروجی پذیرفته‌شده سهمینو نیستند؛ چون منبع اصلی، صفحه/سلول فایل اصلی، یادداشت‌ها و طبقه‌بندی اقلام مستقلاً تطبیق نشده‌اند.

## ۵. سرنخ سالانه و منع اختلاط دامنه

خلاصه ثانویه منتشرشده برای رهگیری `1574326`، سود خالص شرکت اصلی را `1,003,001,014` میلیون ریال و سود خالص تلفیقی گروه را `1,419,690,154` میلیون ریال و EPS را 518 ریال گزارش می‌کند. این ارقام در این بازبینی با PDF/Excel اصلی تطبیق نشده‌اند و فقط سرنخ جست‌وجو هستند. گزارش سالانه تلفیقی حسابرسی‌شده را نباید با گزارش شش‌ماهه شرکت اصلی/غیرتلفیقی به‌عنوان یک سری هم‌دامنه ترکیب کرد.

## ۶. رفتار گیت سهمینو با همین داده مقدماتی

یک بازتولید محلی با ارقام شش‌ماهه بالا و `original_document_read=false`، بدون SHA-256 معتبر و بدون شماره صفحه اصلی، در گیت فعلی نتیجه زیر را داد:

- `status = FUNDAMENTAL_REVIEW_BLOCKED`
- `financialAnalysisStatus = BLOCKED_INVALID_EVIDENCE`
- `entryEligible = false`
- دلایل: `MISSING_OR_INVALID_SHA256`, `ORIGINAL_DOCUMENT_NOT_READ`, `UNTRACEABLE_FIELD`, `CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED`

این نتیجه مطلوب است: snapshot ثالث نباید به‌جای اصل سند به شواهد پذیرفته‌شده تبدیل شود.

## ۷. کارهای باز برای پذیرش واقعی

1. دریافت بایت‌های PDF و Excel اصلی `1574326` و `1612323` از لینک‌های رسمی کدال؛ ثبت SHA-256 و اندازه فایل.
2. دریافت و خواندن فایل پیوست `1618277` با شرح «تغییر بیش از 30 درصد سود عملیاتی»؛ استخراج متن و مقایسه با تغییرات عملیاتی گزارش.
3. تطبیق هویت حقوقی ناشر، عنوان، دوره، حسابرسی، تلفیقی/غیرتلفیقی، واحد و مقیاس در خود PDF/Excel.
4. ثبت صفحه PDF و شیت/آدرس سلول Excel برای هر قلم؛ تطبیق ارقام سود و زیان، ترازنامه، جریان وجوه نقد و یادداشت EPS.
5. بازاجرای gate فقط با سند اصلی و منبع‌ردیابی کامل؛ تا آن زمان داده‌ها در وضعیت `PROVISIONAL` بمانند و هیچ پذیرش، ارزش‌گذاری یا تصمیم معامله انجام نشود.


## ۸. تطبیق متقاطع داده‌نامه ثانویه با snapshot کدال

در ادامه، داده‌های منتشرشده برای فولاد در مخزن عمومی `mamadofski1984/market-outlook` نیز به‌صورت read-only بررسی شدند. این یک پروژهٔ ثالث جدا از `codal-mcp` است، اما برای همان اطلاعیه کدال از همان URL استفاده می‌کند؛ بنابراین **تطبیق دو استخراج/نمایش ثانویه است، نه دو منشأ رسمی مستقل**.

شناسه‌های بازتولید:
- مخزن: [mamadofski1984/market-outlook](https://github.com/mamadofski1984/market-outlook)
- HEAD شاخه main در زمان بررسی: `b4cd770af909b98699bce2a6102222a5de7227e1`
- `data.json` blob SHA: `cfdfd6fc4520722c7deccc8a75889949b032e23d`
- `reports.json` blob SHA: `154b0c57325edba428c52ad65c8e10a61d8872b6`
- فایل‌های snapshot در `sepehr071/codal-mcp` از commit `ace3e81db645b3ca003cfa4aa7838d579e6ec065`

### نتیجه تطبیق ۵۸ رکورد

برای URL اطلاعیه `1612323` در `data.json` تعداد ۵۸ رکورد وجود دارد: ۲۵ رکورد با برچسب داخلی `verified` و ۳۳ رکورد با برچسب `pending`. خود داشبورد نیز ردیف اطلاعیه را با عبارت `income_candidate` و «آماده بازرسی مجدد تیم» نمایش می‌دهد. این برچسب‌ها متعلق به پروژهٔ ثالث‌اند و نباید با وضعیت پذیرش اصل سند در سهمینو یکی گرفته شوند.

نتیجهٔ بازتطبیق با HTML ثبت‌شده در fixture کدال‌خوان:
- **۱۸ از ۱۸ قلم خام** از گروه `verified` با سلول متناظر HTML دقیقاً برابرند.
- **۳۳ از ۳۳ قلم خام** از گروه `pending` نیز پس از نرمال‌سازی واحد، دقیقاً با سلول متناظر HTML برابرند. این ۳۳ رکورد شامل ۱۱ قلم صورت سود و زیان در سه ستون/دوره است: ستون B برای شش‌ماهه جاری، ستون C برای شش‌ماهه مقایسه‌ای، و ستون D برای سال مالی کامل قبلی. مقدار ریالی داده‌نامه بر یک میلیون تقسیم شد تا با واحد میلیون ریال HTML مقایسه شود.
- **۶ از ۶ نسبت مشتق‌شده** با محاسبه مجدد از ارقام خام و گردکردن به دو رقم اعشار برابرند: حاشیه خالص 23.58٪، حاشیه ناخالص 29.88٪، حاشیه عملیاتی 27.10٪، حقوق مالکانه/دارایی 48.11٪، بدهی/دارایی 51.89٪ و بهای تمام‌شده/درآمد 70.12٪.
- تنها رکورد از ۵۸ که در fixtureهای موجودِ `codal-mcp` قابل تطبیق مستقیم نبود، جریان نقد عملیاتی `476,771,599` میلیون ریال است. این مقدار فقط در داده‌نامه ثانویه دیده شد؛ تا دریافت شیت جریان وجوه نقد اصل اطلاعیه، **تأییدنشده و خارج از محاسبات پذیرفته‌شده** می‌ماند.

نگاشت ۱۱ ردیف صورت سود و زیان که ۳۳ رکورد pending آن‌ها تطبیق شد: هزینه‌های فروش/اداری/عمومی (ردیف 7)، کاهش ارزش دریافتنی‌ها (8)، سایر درآمدها (9)، سایر هزینه‌ها (10)، هزینه مالی (12)، خالص سایر اقلام غیرعملیاتی (13)، سود قبل از مالیات (14)، مالیات سال جاری (16)، مالیات سنوات قبل (17)، سود خالص عملیات در حال تداوم (18)، و سود عملیات متوقف‌شده (20). تمام ۳۳ تطبیق در سه ستون B/C/D بدون اختلاف بودند.

### تشخیص نقدینگی تکمیلی — صرفاً بر مبنای سلول‌های تطبیق‌شده

| سنجه | نتیجه مقدماتی |
|---|---:|
| نسبت جاری | 1.4717 |
| نسبت وجه نقد به بدهی جاری | 0.0923 |
| سرمایه در گردش | 1,665,298,639 میلیون ریال |
| دریافتنی‌های تجاری و سایر دریافتنی‌ها / دارایی جاری | 48.50٪ |
| موجودی مواد و کالا / دارایی جاری | 26.67٪ |
| سفارشات و پیش‌پرداخت‌ها / دارایی جاری | 14.36٪ |
| وجه نقد / دارایی جاری | 6.27٪ |
| رشد دریافتنی‌های تجاری و سایر دریافتنی‌ها نسبت به پایان سال قبل | 46.36٪ |

این ترکیب نشان می‌دهد بخش بزرگی از دارایی جاری در دریافتنی‌ها، موجودی و پیش‌پرداخت‌ها متمرکز است؛ نسبت جاری به‌تنهایی تصویر نقدینگی فوری را کامل نمی‌کند. این یک مشاهدهٔ تحلیلی روی دادهٔ HTML است، نه نتیجه‌گیری درباره کیفیت وصول یا ریسک نکول. جریان نقد عملیاتی در این جدول عمداً استفاده نشده، چون تنها داده‌نامه ثانویه آن را گزارش کرده است.

**اثر بر وضعیت پذیرش:** تطبیق ۵۱ قلم خام و ۶ نسبت، اطمینان به خواندن و نرمال‌سازی snapshot HTML را بالا می‌برد، اما اصل PDF/XLSX، هش مستقل، هویت ناشر در سند اصلی و پیوست ن-۲۶ را جایگزین نمی‌کند. در نتیجه هیچ رکوردی به `VERIFIED` سهمینو ارتقا نمی‌یابد؛ `original_document_read` همچنان false، دروازه بنیادی همچنان مسدود و `entryEligible=false` باقی می‌ماند.

## 9. Cross-check against a separate primary registration notice — 2027-01-02

A private owner-controlled archive was re-opened and integrity-checked. Its ZIP is 3,060,964 bytes with SHA-256 `672c29a469e32d500cd0259766cec9dff9ce3eb6132f8e66c45971ddc384c420`; ZIP CRC passed. The one-page official CODAL PDF for tracing number `948692` is 36,292 bytes and its SHA-256 matches the capture manifest: `833068927920cbfc320181a0335f832c3b7ce83af27023d2f097f0456156d62d`.

The PDF text layer and a 300-DPI visual review show:
- Document issuer label: **فولاد مبارکه اصفهان**; symbol: **فولاد**.
- Document industry code: `271018` (recorded as printed; not independently mapped to the current TSE industry hierarchy).
- Permit date: `1401/04/08`; extraordinary-meeting date: `1401/05/11`.
- Registered capital before/after: `293,000,000` / `530,000,000` million Rial; increase: `237,000,000` million Rial.
- The notice states that the increase was registered with the Companies Registration Office on **`1401/07/30`**.

This confirms the **date stated in this specific CODAL notice**, and the displayed issuer name/symbol agree with the CODAL search metadata. It does **not** establish an independent registry extract, a national identifier or ISIN, the legal effective/ex-date, or the correction precedence of other corporate actions. The sanitized fact manifest and hash are retained; the original PDF and raw text remain outside public Git.

This is a different filing from the six-month 1405/06/31 statement (tracing `1612323`). It does not authenticate that statement's issuer identity, period, audit status, consolidation scope, units, or financial amounts. The original `1612323` PDF/XLSX and the explanatory attachment for `1618277` were not present in the archive reviewed; those items remain unverified, the fundamental gate remains blocked, and no price adjustment or trading eligibility is authorized.
## 10. Subsequent exchange compliance notice — 2027-01-02

A later notice associated with issuer **فولاد مبارکه اصفهان**, tracing number `1652717`, was identified in the public Codal360 channel archive. The channel transcription states that, due to non-compliance with Article 38 of the Tehran Stock Exchange Listing Rules and the requirement in Article 7(4) of the disclosure implementation directive for **audited consolidated six-month financial statements through `1405/06/31`**, the exchange granted the issuer a **45-day extension through `1405/10/30`**. The transcription timestamps the notice at `1405/09/16 10:30:26`.

- Secondary-source transcription: [Codal360 channel archive](https://t.me/s/Codal360_ir?after=311811&q=%23%D9%81%D9%88%D9%84%D8%A7%D8%AF_%D9%85%D8%A8%D8%A7%D8%B1%DA%A9%D9%87_%D8%A7%D8%B5%D9%81%D9%87%D8%A7%D9%86).
- Candidate official CODAL notice page: [tracing 1652717](https://www.codal.ir/Reports/Decision.aspx?LetterSerial=6DiAWXYwJE8gQQQaQQQOM2QLvajg%3D%3D&ct=0&ft=-1&let=132&rt=0).
- Candidate official notice PDF: [tracing 1652717 PDF](https://www.codal.ir/DownloadFile.aspx?ft=1005&hs=6DiAWXYwJE8gQQQaQQQOM2QLvajg%3D%3D&let=132).

**Evidence limitation:** the Codal page/PDF could not be fetched in this runtime. The text above is a third-party transcription of a notice that links to CODAL; it is not an independently hash-verified official PDF. A search for a later consolidated six-month filing did not produce a verifiable primary document. This is not proof that no later filing exists.

**Effect on financial acceptance:** the earlier `1612323` statement is explicitly an unaudited, company-only/non-consolidated interim statement. It must not be treated as satisfying the separately stated audited consolidated six-month reporting requirement. As of `2027-01-02` (approximately `1405/10/12`), the extension deadline `1405/10/30` had not yet elapsed; do not mark the issuer overdue based on this notice. Recheck CODAL after the deadline and obtain the audited consolidated statement, its audit report, PDF and Excel bytes, hashes, and page/sheet/cell provenance before changing the fundamental gate.

**EPS interpretation clarification:** the existing HTML snapshot has two distinct rows: `B27` “سود(زیان) پایه هر سهم” = `308` Rial, and `B28` “سود(زیان) خالص هر سهم” = `306` Rial. These are differently labelled measures, not a conflicting transcription of one EPS value. Neither is promoted to accepted evidence until the original PDF/Excel is independently checked.
## 11. Subsequent filing disambiguation and latest monthly activity — 2027-01-02

### 11.1 An audited consolidated six-month filing exists for a subsidiary, not the parent

A search result initially appeared to be the missing audited consolidated six-month statement. Inspection of the filing detail shows that tracing number `1649400`, published `1405/09/14 15:55`, is explicitly titled:

`اطلاعات و صورت‌های مالی میاندوره‌ای تلفیقی دوره ۶ ماهه منتهی به ۱۴۰۵/۰۶/۳۱ (حسابرسی شده) (شرکت تامین و فرآوری مواد معدنی فولاد مبارکه)`

The named reporting entity is **شرکت تأمین و فرآوری مواد معدنی فولاد مبارکه**, a subsidiary; it is not the parent issuer فولاد مبارکه اصفهان. The secondary filing page identifies the entity in its formal title and links to the official CODAL page.

- Secondary filing detail: [tracing 1649400 — Boorsi](https://boorsi.net/codal/%D9%81%D9%88%D9%84%D8%A7%D8%AF/letter/%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D8%A7%D8%B7%D9%84%D8%A7%D8%B9%D8%A7%D8%AA-%D9%88-%D8%B5%D9%88%D8%B1%D8%AA-%D9%87%D8%A7%DB%8C-%D9%85%D8%A7%D9%84%DB%8C-%D9%85%DB%8C%D8%A7%D9%86%D8%AF%D9%88%D8%B1%D9%87-%D8%A7%DB%8C-%D8%AA%D9%84%D9%81%DB%8C%D9%82%DB%8C-%D8%AF%D9%88%D8%B1%D9%87-6-%D9%85%D8%A7%D9%87%D9%87-%D9%85%D9%86%D8%AA%D9%87%DB%8C-%D8%A8%D9%87-1405-06-31-4htqsw).
- Linked official CODAL page: [tracing 1649400](https://codal.ir/Reports/Decision.aspx?LetterSerial=7I0Oh53BCMbL7QcD4HTQsw%3D%3D&ct=0&ft=-1&let=6&rt=5).

**Control:** do not use this subsidiary filing as evidence that the parent issuer fulfilled notice `1652717`. The CODAL page itself could not be fetched in this runtime, and the subsidiary PDF/XLSX bytes were not independently downloaded or hashed. As of this review, no primary-source evidence of the parent issuer's audited consolidated six-month filing was located. This is a bounded search result, not proof of non-publication.

### 11.2 Latest monthly operating report candidate — period ended 1405/09/30

The latest monthly data page located for the parent issuer reports the following figures, in million Rial:

| Item | 1405/09/30 | 1405/08/30 | Month-on-month |
|---|---:|---:|---:|
| Domestic sales | 531,246,677 | 441,117,218 | +20.43% |
| Export sales | 47,288,444 | 75,450,405 | -37.33% |
| Service revenue | 147,716,683 | 179,723,839 | -17.81% |
| Total | 726,251,804 | 696,291,462 | +4.30% |

The three components sum exactly to the reported total. December mix of the reported total is approximately 73.15% domestic sales, 6.51% exports, and 20.34% service revenue. Total revenue was also 9.60% above the October 1405 total of `662,639,489` million Rial.

- Secondary monthly-data page: [Foolad monthly reports — Fundai](https://fundai.ir/company/foulad/report/monthly), which displays periods `1405/09/30`, `1405/08/30`, and `1405/07/30`.
- A market-notice listing also identifies the `1405/09/30` monthly activity report as published on `1405/10/08`: [Foolad notice list — Shakhesban](https://www.shakhesban.com/markets/stock/%D9%81%D9%88%D9%84%D8%A7%D8%AF/news).

**Interpretation limit:** the 4.30% monthly increase was driven by higher domestic sales, while export sales and service revenue declined. This is a monthly operating-revenue observation only; it does not establish margins, cash conversion, audited consolidated earnings, or parent-level compliance with the audited-report requirement.

**Evidence status:** the monthly values are a secondary-source transcription/aggregation. The original CODAL notice, tracing number, PDF/XLSX bytes, SHA-256 hashes, and sheet/cell provenance have not been independently obtained in this review. Keep these values `PROVISIONAL_SECONDARY_MONTHLY_DATA`; do not promote them to `VERIFIED`, use them as accepted earnings, or use them to clear the fundamental gate.

### 11.3 Required next checks

1. Re-query CODAL for the parent issuer's audited consolidated six-month filing, using issuer identity and tracing number rather than title keywords alone.
2. If a candidate appears, verify the exact legal issuer name, symbol, reporting scope, audit status, period, and filing title on CODAL before downloading.
3. Obtain original PDF and Excel bytes, record byte counts and SHA-256, and map each accepted field to PDF page and Excel sheet/cell.
4. Obtain the original monthly report for `1405/09/30` and reconcile the four totals above to its source cells.
5. Keep the parent fundamental gate blocked until the parent audited consolidated report and the original source evidence pass the existing provenance gate.
