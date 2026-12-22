# Module 16 — ممیزی اصل اسناد CODAL فولاد پیش از ۲۰۲۰

تاریخ ممیزی: ۲۱ دسامبر ۲۰۲۶  
شاخه: `feat/modules-11-16-market-data-validation-v1`  
دامنه: ۱۳ پنجره جست‌وجوی رسمی CODAL در سال‌های ۲۰۰۹ تا ۲۰۱۹؛ ۲۲ PDF تصمیم/ثبت مستقیم CODAL در دو batch، به‌علاوه دو PDF پیوست پرداخت capture‌شده (جمعاً ۲۴ PDF).  
این گزارش تکمیل دریافت اسناد منتخب است؛ **گواهی حقوقی جامع، inventory کامل سود نقدی/ex-date یا مجوز تعدیل قیمت نیست.**

## ۱. زنجیره منشأ و تمامیت

سه دسته capture محدود از workflowهای read-only مالک پروژه بازبینی شد:

| منبع | Workflow / Artifact | اندازه | SHA-256 |
|---|---:|---:|---|
| پاسخ‌های جست‌وجوی CODAL برای پنج پنجره | 50513508063 / 17320141092 | 15,352 bytes | `e199b825b737ad19f9261a300b565a8261ee4bafae384f9bcea0a853c60556b4` |
| سیزده PDF اولیه | 50514774334 / 17320413199 | 503,989 bytes | `9f6df8eea67d5b303582793aaaa9d9cfcd6f4cdbd1ce42d430e5ad27a691e74d` |
| هشت پنجره جست‌وجوی تاریخی | 50518717449 / 17321832228 | 25,339 bytes | `95e52187ee463d258dfbcd4332326bccd9ab27c2cf6478a1ef9900af70bd506b` |
| نه PDF تاریخی دیگر | 50518717449 / 17322689095 | 376,179 bytes | `5eefc3c673178e0f0c59071ff480c5e48def792dbfc5e85b587e9dcf9d95a0b8` |
| دو index پیوست پرداخت | 50518717449 / 17323966691 | 6,270 bytes | `b2429ee8933f297678420eaebb63f700d6f801277ad685bcaee7fa9be911e64f` |

- تمام ۱۳ پنجره جست‌وجوی رسمی CODAL در دو batch با HTTP 200 capture شدند؛ هر صفحه و hash آن در fixture ثبت شده است. پنجره ۱۳۹۳ دو صفحه و مجموعاً ۲۵ ردیف داشت.
- هر ۲۲ PDF با مسیر `CODAL_DIRECT`، انتقال Iran، میزبان `codal.ir`، وضعیت upstream=200 و نوع `application/pdf` دریافت شده‌اند.
- اندازه و SHA-256 هر ۲۲ PDF در محیط محلی مجدداً محاسبه و با Manifest capture تطبیق داده شد: **۲۲/۲۲ منطبق**.
- تمام ۲۲ فایل متن قابل استخراج دارند؛ ۱۳ فایل batch اول پیش‌تر بازبینی متنی/تصویری شده‌اند و ۹ فایل batch دوم در این نوبت از نظر صفحات تصمیم/ثبت و مبالغ کلیدی متنی بررسی شده‌اند. PDFهای خام به‌دلیل احتمال وجود شناسه‌های شخصی در مخزن عمومی قرار نگرفته‌اند؛ فقط metadata، هش‌ها و یافته‌های غیرشخصی ثبت شده‌اند.
- ZIP اصلی باید در آرشیو محدود مالک حفظ شود؛ artifact در ۱۸ ژانویه ۲۰۲۷ منقضی می‌شود.

جزئیات machine-readable در `docs/evidence/2026-12-19/folad-pre2020-official-capture-audit-v1.json` و inventory قبلی در `folad-pre2020-candidates.json` ثبت شده است.

## ۲. تطبیق تصمیم‌های افزایش سرمایه

| رهگیری CODAL | تاریخ مجمع | سرمایه قبل → بعد (میلیارد سهم) | مبلغ افزایش سرمایه (میلیون ریال) | محل تأمین ثبت‌شده در تصمیم |
|---|---|---:|---:|---|
| 34346 | ۱۳۸۹/۱۱/۱۹ | ۱۵٫۸ → ۲۵٫۸ | ۱۰٬۰۰۰٬۰۰۰ میلیون ریال | ۷٬۹۰۰٬۰۰۰ مطالبات/آورده نقدی؛ ۲٬۱۰۰٬۰۰۰ سود انباشته |
| 128179 | ۱۳۹۲/۰۴/۲۹ | ۲۵٫۸ → ۳۶ | ۱۰٬۲۰۰٬۰۰۰ میلیون ریال | ۴٬۲۰۰٬۰۰۰ مطالبات/آورده نقدی؛ ۶٬۰۰۰٬۰۰۰ سود انباشته |
| 176171 | ۱۳۹۳/۰۵/۱۲ درج‌شده در PDF | ۳۶ → ۵۰ | ۱۴٬۰۰۰٬۰۰۰ میلیون ریال | ۱۲٬۵۰۰٬۰۰۰ مطالبات/آورده نقدی؛ ۱٬۵۰۰٬۰۰۰ سود انباشته |
| 230402 | ۱۳۹۴/۰۷/۲۰ | ۵۰ → ۷۵ | ۲۵٬۰۰۰٬۰۰۰ میلیون ریال | ۲۰٬۰۰۰٬۰۰۰ مطالبات/آورده نقدی؛ ۵٬۰۰۰٬۰۰۰ سود انباشته |
| 515298 | ۱۳۹۷/۱۱/۲۷ | ۷۵ → ۱۳۰ | ۵۵٬۰۰۰٬۰۰۰ میلیون ریال | ۵۵٬۰۰۰٬۰۰۰ سود انباشته |

مقادیر سرمایه در جدول بر اساس تعداد سهام و ارزش اسمی ۱٬۰۰۰ ریال است. این پنج تصمیم، پنج رویداد سرمایه‌ای منتخب‌اند؛ اسناد اصلاحی و دعوت‌نامه‌ها به‌عنوان رویداد مستقل شمرده نشده‌اند. رهگیری 49363 نیز بررسی شد؛ مجمع فوق‌العاده ۱۳۹۰/۰۴/۲۸ صرفاً محل قانونی شرکت را تغییر داده و افزایش سرمایه‌ای تصویب نکرده است.

## ۳. رویدادهای سود نقدی و اصلاحیه ۱۳۹۳

نه رویداد سود نقدی متوالی برای سال‌های مالی ۱۳۸۹ تا ۱۳۹۷ اکنون PDF تصمیم مجمع مستقیم دارند:

| رهگیری | تاریخ مجمع | DPS | سود نقدی مصوب کل |
|---|---|---:|---:|
| 49365 | ۱۳۹۰/۰۴/۲۸ | ۳۰۰ ریال | ۷٬۷۴۰٬۰۰۰ میلیون ریال |
| 83508 | ۱۳۹۱/۰۴/۲۸ | ۳۰۰ ریال | ۷٬۷۴۰٬۰۰۰ میلیون ریال |
| 128112 | ۱۳۹۲/۰۴/۲۹ | ۶۵۰ ریال | ۱۶٬۷۷۰٬۰۰۰ میلیون ریال |
| 175511 (اصلاحیه 175444) | ۱۳۹۳/۰۴/۲۹ | ۶۶۰ ریال | ۲۳٬۷۶۰٬۰۰۰ میلیون ریال |
| 221500 | ۱۳۹۴/۰۴/۳۰ | ۴۵۰ ریال | ۲۲٬۵۰۰٬۰۰۰ میلیون ریال |
| 286638 | ۱۳۹۵/۰۴/۲۹ | ۵۰ ریال | ۳٬۷۵۰٬۰۰۰ میلیون ریال |
| 363426 (اصلاحیه 366524) | ۱۳۹۶/۰۴/۲۸ | ۱۰۰ ریال | ۷٬۵۰۰٬۰۰۰ میلیون ریال |
| 457311 | ۱۳۹۷/۰۴/۳۰ | ۲۵۰ ریال | ۱۸٬۷۵۰٬۰۰۰ میلیون ریال |
| 557772 | ۱۳۹۸/۰۴/۳۰ | ۳۰۰ ریال | ۳۹٬۰۰۰٬۰۰۰ میلیون ریال |

فراداده رسمی CODAL، 175444 را تصمیم اولیه و 175511 را صریحاً «اصلاحیه» نشان می‌دهد. زمان انتشار نسخه اولیه ۱۳۹۳/۰۵/۰۴ ساعت ۱۷:۲۰:۵۲ و نسخه اصلاحی ۱۸:۱۶:۵۰ همان روز است. متن دو PDF نیز اختلاف را نشان می‌دهد: DPS اولیه ۴۶۵٫۸۳ ریال و توزیع ۱۶٬۷۷۰٬۰۰۰ میلیون ریال؛ نسخه اصلاحی DPS برابر ۶۶۰ ریال و توزیع ۲۳٬۷۶۰٬۰۰۰ میلیون ریال. بنابراین این‌ها **یک رویداد سود نقدی** هستند، نه دو رویداد.

برای رهگیری 366524 نیز metadata رسمی CODAL برچسب «اصلاحیه» دارد؛ مقایسه 363426 و 366524 نشان می‌دهد DPS=100 و کل توزیع 7,500,000 میلیون ریال تغییر نکرده و اصلاحیه فقط واحد مبلغ پاداش هیئت‌مدیره را از 4,000,000 به 4,000 میلیون ریال اصلاح کرده است. این زوج یک رویداد سود نقدی است. برچسب اصلاحیه و تقدم زمانی انتشار از metadata رسمی تأیید شده است؛ این موضوع جایگزین نظر حقوقی مستقل درباره آثار اصلاحیه یا مدرک ex-date نیست.

## ۴. زنجیره مجمع فوق‌العاده ۱۳۹۳ — اصلاح مهم طبقه‌بندی

فراداده رسمی CODAL و محتوای PDFها توالی زیر را نشان می‌دهد:

1. **175504 — نسخه اولیه، انتشار ۱۳۹۳/۰۵/۰۴ ۱۷:۲۴:۰۷:** مجمع مورخ ۱۳۹۳/۰۴/۲۹ با تنفس مواجه شد؛ در PDF صریحاً عدم موافقت با افزایش سرمایه ثبت شده و جلسه بعدی برای ۱۳۹۳/۰۵/۱۲ اعلام شده است.
2. **175929 — اصلاحیه، انتشار ۱۳۹۳/۰۵/۱۱ ۱۲:۲۷:۱۱:** عنوان رسمی دارای برچسب «اصلاحیه» است. PDF همچنان عدم تصویب و تنفس جلسه ۱۳۹۳/۰۴/۲۹ را نشان می‌دهد و فهرست حاضران را تصحیح می‌کند.
3. **176116 — اصلاحیه دوم، انتشار ۱۳۹۳/۰۵/۱۳ ۱۱:۲۸:۰۲:** عنوان رسمی دارای برچسب «اصلاحیه» است. PDF همان شرح تنفس را تکرار می‌کند، تعداد حاضران/سهام را تصحیح می‌کند و **جدول تصمیم نهایی افزایش سرمایه ندارد**. این سند به‌تنهایی تصویب افزایش سرمایه نیست.
4. **176171 — تصمیم جلسه بعدی، انتشار ۱۳۹۳/۰۵/۱۴ ۰۹:۰۳:۵۸:** PDF تصویب افزایش سرمایه از ۳۶ به ۵۰ میلیارد سهم را ثبت می‌کند. این تنها تصمیم تصویب‌شده این پنجره است.

### ناسازگاری زمانی باز

PDF رهگیری 176171 جلسه را مورخ ۱۳۹۳/۰۵/۱۲ معرفی می‌کند، اما هم‌زمان می‌گوید جلسه بر اساس اطلاعیه منتشرشده در ۱۳۹۳/۰۵/۱۳ برگزار شده است؛ یعنی تاریخ اطلاعیه یک روز بعد از تاریخ جلسه درج‌شده است. این اختلاف در سند اصلی وجود دارد و نباید با حدس اصلاح شود. تاریخ بازار ۲۰۱۴-۰۸-۰۶ نیز تاریخ رویداد بازار است، نه اثبات تاریخ ثبت حقوقی یا ex-date.

فراداده رسمی، رهگیری 176310 را با عنوان تعهد/اعلام «ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی عادی سالیانه» و فقط پیوست (بدون PDF) نشان می‌دهد. پیوست آن هنوز دریافت نشده است.

## ۵. تاریخ‌های ثبت افزایش سرمایه که در PDF رسمی ناشر اعلام شده‌اند

PDF رسمی رهگیری 47709 با عنوان «آگهی ثبت افزایش سرمایه» می‌گوید افزایش سرمایه ۱۵٬۸۰۰٬۰۰۰ به ۲۵٬۸۰۰٬۰۰۰ میلیون ریال، در تاریخ **۱۳۹۰/۰۴/۱۶** در مرجع ثبت شرکت‌ها ثبت شده است. این آگهی مربوط به افزایش سرمایه مصوب مجمع فوق‌العاده ۱۳۸۹/۱۱/۱۹ (رهگیری 34346) است؛ تاریخ انتشار آگهی ۱۳۹۰/۰۴/۱۷ ساعت ۱۸:۵۷:۲۵ است. این نیز تاریخ اعلام‌شده توسط ناشر در اصل CODAL است، نه گواهی مستقل مرجع ثبت.

## ۵.۱. تاریخ ثبت افزایش سرمایه ۱۳۹۷

PDF رسمی رهگیری 519147 عنوان «آگهی ثبت افزایش سرمایه» دارد و می‌گوید افزایش سرمایه ۷۵٬۰۰۰٬۰۰۰ به ۱۳۰٬۰۰۰٬۰۰۰ میلیون ریال، در تاریخ **۱۳۹۷/۱۲/۱۲** نزد مرجع ثبت شرکت‌ها به ثبت رسیده است. فراداده CODAL زمان انتشار اطلاعیه را ۱۳۹۷/۱۲/۱۳ ساعت ۱۱:۲۱:۳۹ ثبت می‌کند.

این یک **تاریخ ثبت اعلام‌شده توسط ناشر در اصل اطلاعیه CODAL** است؛ گواهی مستقل صادرشده از مرجع ثبت شرکت‌ها در این بسته وجود ندارد. تاریخ ثبت ۱۳۹۷/۱۲/۱۲ با تاریخ انتشار ۱۳۹۷/۱۲/۱۳ یکی نیست.

## ۶. پیوست‌های مهمِ دریافت‌نشده

این موارد در پاسخ رسمی جست‌وجوی CODAL دیده شده‌اند، اما `HasPdf=false` و فقط پیوست دارند؛ PDFهای ۲۲گانه بالا آن‌ها را شامل نمی‌شوند:

| رهگیری | انتشار | عنوان / اهمیت |
|---|---|---|
| 32977 | ۱۳۸۹/۱۰/۲۸ | مجوز، بیانیه ثبت و گزارش توجیهی افزایش سرمایه |
| 176310 | ۱۳۹۳/۰۵/۱۴ | اعلام/تعهد ثبت افزایش سرمایه پیش از مجمع عادی |
| 232739 | ۱۳۹۴/۰۸/۰۶ | تعهد ثبت افزایش سرمایه پیش از مجمع عادی |
| 13632 | ۱۳۸۸/۰۳/۱۸ | جدول زمان‌بندی پرداخت سود سال مالی ۱۳۸۷؛ PDF مستقیم capture شده، اما DPS/مصوبه مجمع را ندارد |
| 19587 | ۱۳۸۹/۰۵/۲۱ | آگهی پرداخت سود سال مالی ۱۳۸۸؛ PDF مستقیم capture شده، تاریخ مجمع را گزارش می‌کند اما DPS/مصوبه را ندارد |
| 13663 | ۱۳۸۹/۰۴/۱۴ | خلاصه تصمیمات مجمع عادی سال مالی ۱۳۸۸؛ صفحه پیوست در capture محدود HTTP 404 داد |

برای 13632 و 19587 صفحه index رسمی CODAL با HTTP 200 دریافت شد و هرکدام یک ردیف PDF در جدول legacy `tr[onclick]` داشتند. parser امن، URLهای دقیق را بدون اجرای JavaScript استخراج کرد؛ سپس در run 29 / attempt 3 هر دو PDF مستقیم دریافت و SHA-256 آن‌ها به‌طور مستقل تأیید شد. PDFهای پرداخت، DPS یا متن تصمیم مجمع را ندارند. برای 13663 صفحه index در capture محدود 404 داد.

این پیوست‌ها می‌توانند به تکمیل زنجیره پرداخت/ثبت کمک کنند، اما schedule جایگزین مصوبه مجمع یا ex-date رسمی نیست. inventory تصمیم DPS برای سال‌های مالی ۱۳۸۷ و ۱۳۸۸ هنوز ناقص است.

## ۷. حکم پذیرش

| گیت | وضعیت |
|---|---|
| سیزده پنجره جست‌وجوی رسمی CODAL | PASS — bounded windows |
| دریافت PDFهای تبلیغ‌شده در دو batch | PASS — 22/22 |
| تطبیق SHA-256 فایل‌های PDF با Manifest | PASS — 22/22 |
| پوشش تصمیم DPS سال‌های مالی ۱۳۸۹ تا ۱۳۹۷ | PASS — 9 سال متوالی؛ ۱۳۸۷ و ۱۳۸۸ باز |
| تشخیص metadata رسمی اصلاحیه‌های 175929، 176116، 175511 و 366524 | PASS |
| تقدم حقوقی مستقل اصلاحیه‌ها | UNVERIFIED |
| تاریخ ثبت اعلام‌شده برای افزایش سرمایه ۱۳۹۰ (47709) و ۱۳۹۷ (519147) | CAPTURED — issuer-declared |
| تاریخ ثبت حقوقی جامع برای همه رویدادها | UNVERIFIED |
| ex-date رسمی برای رویدادهای پیش از ۲۰۲۰ | UNVERIFIED |
| inventory کامل DPS پیش از ۲۰۲۰ | INCOMPLETE |
| روش رسمی محاسبه تعدیل و ترتیب رویدادها | UNVERIFIED |
| بازبین مستقل و attestation | NOT CONFIGURED |

**نتیجه:** دریافت و تمامیت فنی ۲۲ PDF و metadata منتخب تأیید شد؛ پنج افزایش سرمایه منتخب سند تصمیم مستقیم دارند، دو تاریخ ثبت توسط ناشر در اصل CODAL اعلام شده، و ۹ سال متوالی DPS از ۱۳۸۹ تا ۱۳۹۷ پوشش مستقیم دارند. دو سال مالی ۱۳۸۷ و ۱۳۸۸، تاریخ‌های مؤثر/بدون سود، تقدم حقوقی، روش رسمی تعدیل و بازبینی مستقل هنوز بسته نشده‌اند.

`allHistoryCovered=false`  
`legalEffectiveDatesVerified=false`  
`correctionPrecedenceIndependentlyVerified=false`  
`priceAdjustmentAllowed=false`  
`totalReturnApproved=false`  
`attestationIssued=false`

هیچ PDF خام یا شناسه شخصی به Git عمومی اضافه نشده است؛ هیچ قیمت تاریخی، ضریب تعدیل، سری total-return، Worker، Production یا سیگنال معاملاتی تغییر نکرده است.


## گام اجرایی قبلی — تکمیل‌شده

این بخش در زمان ثبت اولیه، دریافت بایت دو پیوست پرداخت را به‌عنوان اقدام بعدی معرفی می‌کرد. اقدام در run 29 / attempt 3 با موفقیت انجام شد؛ جزئیات capture، هش‌ها و بررسی محتوایی در بخش پایانی همین گزارش ثبت شده‌اند. هیچ اجرای دستی دیگری برای دریافت همین دو PDF لازم نیست. این اسناد همچنان فقط برنامه/آگهی پرداخت‌اند و جایگزین تصمیم مجمع یا ex-date نیستند.


## سابقه تلاش ناموفق دوم — superseded by successful attempt 3

در attempt 2 از run 29، Liara توکن را رد کرد و هیچ capture انجام نشد. مالک Secret را به‌روزرسانی کرد؛ attempt 3 در همان run با موفقیت احراز هویت، start/deploy، دریافت دو PDF و توقف برنامه را انجام داد. نتیجه فعلی، موفقیت attempt 3 است؛ خطای attempt 2 فقط به‌عنوان سابقه نگهداری شده است.


## تکمیل capture پیوست‌های پرداخت — ۲۱ دسامبر ۲۰۲۶

اقدام دستی مالک برای به‌روزرسانی `LIARA_API_TOKEN` انجام شد. اجرای مجدد همان workflow، بدون تغییر دامنه یا تکرار جست‌وجو، در **run 29 / attempt 3** موفق شد:

- Workflow run: `50800571086`; job: `156976685716`.
- احراز هویت Liara، بررسی اپ Docker منطقه ایران، تنظیم relay token، start و deploy اپ موفق بود.
- دو URL دقیق رسمی CODAL با پاسخ upstream برابر 200 دریافت شدند.
- Artifact: `sahamban-codal-folad-old-payment-pdf-v1`, ID `17462634594`, حجم ZIP برابر 138,110 بایت.
- SHA-256 فایل ZIP دانلودشده: `1673bca91d5684202de288e2f27d27aaecd55b1fe7f14530da5630082ed526c9`.
- SHA-256 فایل capture.json: `53b247b76378e7e508861dac645282c72c9650337e71d8277e11676c9640a28e`.
- هر دو PDF از ZIP استخراج شدند؛ ZIP integrity test موفق بود؛ SHA-256 هر دو PDF به‌طور مستقل روی فایل‌های دانلودشده محاسبه و با Manifest/relay report برابر یافت شد.

| CODAL tracing | فایل | بایت | صفحه | SHA-256 |
|---|---|---:|---:|---|
| 13632 | `codal-13632.pdf` | 89,416 | 1 | `0da83673e9cefae2ca0d165b57a10d17130451a6b4c9a7d991a41ac0b619ddb9` |
| 19587 | `codal-19587.pdf` | 64,367 | 1 | `63647da54329fc3b5ff859904985dc027675c3e6e7c4386d793b4c74bd84d570` |

### نتیجه محتوایی؛ مهم برای جلوگیری از پذیرش اشتباه

- **13632**: جدول زمان‌بندی پرداخت برای سال مالی منتهی به ۱۳۸۷/۱۲/۳۰ است. تاریخ‌ها و گروه‌های پرداخت را نشان می‌دهد، اما مبلغ DPS و متن تصمیم مجمع را ندارد.
- **19587**: آگهی پرداخت سود برای سال مالی منتهی به ۱۳۸۸/۱۲/۲۹ است؛ تاریخ مجمع عادی سالیانه را ۱۳۸۹/۰۴/۱۴ و شروع پرداخت را ۱۳۸۹/۰۸/۱۴ اعلام می‌کند. مبلغ DPS و متن مصوبه مجمع را ندارد.

بنابراین این دو PDF **سند پرداخت** هستند، نه **تصمیم مجمع**. شکاف اصل تصمیم DPS برای سال‌های مالی ۱۳۸۷ و ۱۳۸۸ همچنان باز است. ردیف‌های 001 و 002 در ledger عمداً `official_codal_original_captured=false` باقی می‌مانند؛ فقط منشأ پیوست پرداخت به آن‌ها اضافه شده است. این دریافت هیچ ex-date، تاریخ مؤثر حقوقی یا ضریب تعدیلی را تأیید نمی‌کند.

پس از capture، برنامه موقت متوقف شد و گام `Verify the temporary app is stopped` موفق بود. Artifact در ۲۰۲۷-۰۱-۲۰ ساعت ۱۷:۳۵:۵۷ UTC منقضی می‌شود؛ مالک باید ZIP خام را پیش از آن در آرشیو خصوصی و امن نگهداری کند. Manifest، هش‌ها و تفسیر محتوایی در فایل‌های JSON و تست‌های همین شاخه ثبت شده‌اند.

وضعیت‌های `legalEffectiveDatesVerified=false`, `priceAdjustmentAllowed=false`, `totalReturnApproved=false`, `attestationIssued=false` بدون تغییر باقی می‌مانند.


## نتیجه اجرای محدود شناسه 13663 — ۲۱ دسامبر ۲۰۲۶

- اطلاعیه 13663 با عنوان «خلاصه تصمیمات مجمع عمومی عادی سال مالی منتهی به ۲۹/۱۲/۸۸ (به پیوست)» همچنان شکاف مستقیم تصمیم DPS سال مالی ۱۳۸۸ است.
- صفحه رسمی CODAL از مسیر `Attachment.aspx` در capture قبلی HTTP 404 داده بود؛ همان URL تکرار نشد.
- اجرای شماره 31 با approval صحیح `RUN_FOLAD_CODAL_13663_ATTACHMENT` انجام شد. استقرار Relay، آزمون‌های امنیتی، تطبیق SHA منبع مستقر و خاموش‌کردن سرویس موفق بودند.
- درخواست یکتای TSETMC به `/api/Codal/GetFileAttachmentByTracingNo/13663` پاسخ HTTP 200 با ۲۱ بایت داد. اندازه و SHA-256 پاسخ با JSON خالی `{"fileAttachment":[]}` مطابقت دارد؛ تعداد ردیف‌ها صفر است. payload خام ذخیره نشد.
- به همین دلیل capture داده‌ای برای دانلود PDF یا شناسه فایل ارائه نکرد و workflow در مرحله capture با نتیجه `ATTACHMENT_METADATA_ROW_COUNT_UNEXPECTED` قرمز شد؛ این شکست ناشی از خالی بودن داده است، نه اشتباه approval یا استقرار.
- Artifact با نام `sahamban-tsetmc-folad-13663-attachment-v1` و شناسه `17467475786` با موفقیت بارگذاری شد و بررسی محتوای آن نیز rowCount=0 را تأیید کرد. [اجرای GitHub](https://github.com/Raminhashemi1/sahamban/actions/runs/50867914078) · [Artifact](https://github.com/Raminhashemi1/sahamban/actions/runs/50867914078/artifacts/17467475786).
- اجرای قبلی شماره 29 / attempt 3 یک ردیف ۹۲ بایتی شمرده بود، اما payload خام عمداً نگهداری نشده است؛ بنابراین شناسه فایل آن قابل بازیابی نیست. این اختلاف در دو capture ثبت می‌شود، نه اینکه با حدس حل شود.
- کد و آزمون‌ها اکنون پاسخ خالی را به‌عنوان وضعیت صریح `ATTACHMENT_METADATA_EMPTY` می‌شناسند؛ این وضعیت به معنی موفقیت دریافت سند نیست و نباید به‌عنوان PDF یا تصمیم مجمع تأییدشده تفسیر شود.

### تصمیم عملیاتی

همان endpoint TSETMC و همان صفحه Attachment.aspx مجدداً فراخوانی نمی‌شوند. هیچ fileId یا URL دانلودی حدس زده نمی‌شود. اصل تصمیم مجمع ۱۳۸۸ همچنان دریافت‌نشده و DPS آن برای پذیرش مستقیم تأییدنشده است. گام بعدی باید از یک منبع رسمی مستقل و متفاوت باشد؛ تمام gateهای تعدیل قیمت و بازده کل بسته می‌مانند.


## گام بعدی بدون تکرار — سه پیوست مستقل ثبت سرمایه

پس از بسته‌شدن مسیر ناموفق 13663، سه سرنخ مستقل و هنوز دریافت‌نشده از همان آرشیو رسمی برای ماژول ۱۶ انتخاب شدند:
- 32977: «صدور مجوز، بیانیه ثبت و گزارش توجیهی افزایش سرمایه»؛
- 176310: «ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی عادی سالیانه»؛
- 232739: «تعهد ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی سالیانه».

URLهای Attachment.aspx هر سه از metadata رسمی قبلی گرفته شده‌اند و در allowlist ثابت Relay ثبت شده‌اند. اجرای جدید دقیقاً سه GET به همین سه صفحه می‌فرستد؛ هیچ‌یک از endpointهای 13663، 13632، 19587، تاریخچه قیمت یا معاملات تکرار نمی‌شود.

خروجی فقط SHA-256، اندازه صفحه، تعداد پیوست و URLهای دانلودی است که parser از HTML رسمی و فقط برای `https://codal.ir/Reports/DownloadFile.aspx?id=...` استخراج کند. HTML خام و بایت PDF ذخیره نمی‌شوند. اگر صفحه بیش از دو لینک معتبر داشته باشد، دانلود خودکار انجام نمی‌شود و نتیجه برای بازبینی دستی علامت می‌خورد. این capture به‌تنهایی گواهی ثبت یا تاریخ مؤثر حقوقی نیست.

### اقدام مالک

Workflow: `Temporary Liara Iran CODAL egress test`  
Branch: `feat/modules-11-16-market-data-validation-v1`  
Approval دقیق: `RUN_FOLAD_REGISTRATION_ATTACHMENT_INDEXES`  
Artifact: `sahamban-codal-folad-registration-attachment-indexes-v1`

پس از دریافت artifact، فقط لینک‌های رسمی و hashها بررسی می‌شوند. تا دریافت و ارزیابی اصل اسناد، `legalEffectiveDatesVerified`، `priceAdjustmentAllowed` و `totalReturnApproved` بسته می‌مانند.


## CI verification after the 21 December reconciliation — 2026-12-21

The pre-2020 evidence audit and Module 16 market-data regression suite were run on the active PR branch after correcting two stale audit scopes.

- Run 1461 passed after the 16-row secondary-ledger test was aligned with the captured evidence: 14 rows have direct CODAL originals and only FOLAD-PRE2020-001/002 remain uncaptured. All 16 rows still have blank legal-effective/ex dates and both adjustment/total-return approvals false.
- The Python archive audit initially exposed a stale assertion: the reconciliation file contains nine annual DPS rows, while the 13-PDF source batch covers only 2013–2015. The audit now checks the full nine-row inventory, checks those three rows against the 13-PDF batch, and leaves the other six to the separate old-dividend audit.
- Runs 1463 and 1464 passed the immutable archive audit. Run 1465 passed the same audit plus Module 16 market-data validation, CSV/XLSX import, history and app-integration tests. Current tested code head at that point: `b5fe2b24db5ec4bb5b32d0d235df5282c1753aff`.

Verified offline audit results:
- Pre-2020 batch: five capital share-count matches, three direct dividend matches, four mixed-funding capital events and five diagnostic reference residuals below one rial.
- Separate historical batch: five capital and five dividend events; old-dividend batch: six events; early distribution batch: two reported-distribution amount matches, with direct AGM decisions still missing.
- Event coverage: 23/23 adjustment observations; five capital amount-correlated; 18 dividend amount-correlated (16 direct CODAL decisions, two reported-distribution corroborations); zero unattributed adjustments; 12/12 share-change observations linked to source documents.
- The two missing direct AGM decisions remain the market observations 20090623 and 20100707. No unsupported source attribution was added.
- Reference diagnostic: 27 windows and 35 raw observations; 16 exact matches, 24 residuals below one rial, and three retained exceptions (20200810, 20210525, 20220809). This remains an offline diagnostic, not an official exchange methodology or total-return proof.

All legal-effective-date, correction-precedence, methodology, price-adjustment, total-return, physical-device and independent-attestation gates remain closed.

### Registration attachment-index capture — run 33

Run 33 (head `41cd1ee292ff903a5495264d126bb379a7e102c0`) captured all three exact CODAL attachment index pages with HTTP 200. Sanitized artifact `sahamban-codal-folad-registration-attachment-indexes-v1`, ID `17467189373`, size 1,293 bytes, SHA-256 `6fae4b7c62832fb48315e263eea55d8236d78da0aec4f72d175e4f74de0bcc6f`, expires 2027-01-20 18:45:22 UTC. The indexes advertise four official DownloadFile URLs for 32977, one for 176310 and one for 232739.

The artifact contains only page sizes/hashes and literal official URLs. Raw HTML and all six PDF byte streams were not persisted; no PDF content or legal date was verified. Preserve any downloaded originals only in owner-controlled restricted storage. Do not use the existing `RUN_CODAL_OLD_ATTACHMENTS` mode for these three records: it targets a different historical index set and uploads raw PDFs to a workflow artifact. The existing Module 16 index mode is metadata-only.


## Secure six-PDF registration attachment audit pipeline — 2026-12-21

The three registration-index pages captured in Run 33 advertise six exact PDF URLs (four under tracing 32977, one under 176310, and one under 232739). A new fail-closed capture path was added; it does not reuse the older raw-PDF artifact modes.

Implementation:
- `tests/codal-folad-registration-attachment-audit-v1.cjs` fixes all six URLs and pins each to its source index-page SHA-256 from the Run 33 sanitized manifest.
- Each PDF is fetched through the existing Iran relay document endpoint. Relay origin, HTTP status, PDF signature and relay SHA-256 are checked.
- `pdftotext` extracts text from stdin to stdout in memory. The parser emits only bounded date candidates, financial-number candidates and Boolean document hints; identity-bearing lines are excluded. Raw PDF bytes and raw text are not written to disk, logs or artifacts.
- The only uploaded file is `capture.json`, with 30-day retention. The workflow stops the dedicated Liara app after the run.
- Scanned/unselectable PDFs, failed provenance, incomplete requests or access denial fail closed and cannot be treated as legal review.
- Legal-effective-date, correction-precedence, price-adjustment and total-return approvals remain false regardless of capture success.

Offline test coverage: five tests passed locally, including exact six-target pinning, PII exclusion, no raw-PDF/text persistence, access-denial stop behavior, and scanned-PDF fail-closed behavior. GitHub Actions Run 1467 passed the same test and the full existing Module 16 offline regression/audit suite at head `29e0617d8e4ea5537856834dbabf053ffb3ab6b2`.

The live six-PDF capture has NOT yet been dispatched. It requires an owner-triggered workflow dispatch because this GitHub connection exposes read/write repository contents and workflow-run inspection, but no workflow-dispatch action. To execute it, open the Actions workflow `Temporary Liara Iran CODAL egress test`, select branch `feat/modules-11-16-market-data-validation-v1`, and enter the exact approval phrase `RUN_FOLAD_REGISTRATION_ATTACHMENT_AUDIT`. Expected artifact name: `sahamban-codal-folad-registration-pdf-audit-v1`. No legal or market-data acceptance gate is to be opened solely from this extraction report.


## 2026-12-22 — superseding result for the six-document registration attachment audit

The earlier statement above that the repaired six-document live capture had not yet been dispatched was accurate when that section was written, but is now superseded by workflow run **50992014943**. The run reached the official CODAL capture stage and returned all six exact documents with verified relay provenance. Its final status was **PARTIAL_OR_UNVERIFIED_DOCUMENT_AUDIT**, not a successful OCR audit.

| Attachment | Format | Bytes | Pages | Extraction result |
|---|---:|---:|---:|---|
| 32977:1 | PDF | 63,230 | 1 | PDF text layer; no date candidates or effective-date language |
| 32977:2 | PDF | 4,027,755 | 50 | OCR failed closed at page 26; confidence 55.1%, below 60% |
| 32977:3 | PDF | 2,709,909 | 41 | Persian OCR completed; minimum confidence 60%; no effective-date language |
| 32977:4 | PDF | 3,482,261 | 44 | OCR failed closed at page 19; confidence 58.5%, below 60% |
| 176310:1 | JPEG | 255,414 | 1 | Persian OCR confidence 69.5%; no date candidates or effective-date language |
| 232739:1 | JPEG | 252,421 | 1 | Persian OCR confidence 72.0%; no date candidates or effective-date language |

The six response hashes and detailed PII-minimized dispositions are recorded in **MODULE-16-REGISTRATION-PDF-AUDIT-REPAIR-2026-12-21.md**. The two below-threshold OCR pages were subsequently byte-identity-confirmed and visually reviewed from owner-supplied local copies; their manual review does not change their machine OCR status. The two one-page JPEG responses were not persisted as source images and have not received a fresh independent visual review.

The run's sanitized artifact was **sahamban-codal-folad-registration-pdf-audit-v1** (artifact ID **17518887910**). Raw PDFs/JPEGs and extracted text were not persisted in the public repository or public Actions artifact. The run stopped the dedicated Liara app and the stop/scale-zero verification passed.

**Current disposition:** six source responses captured; four documents had accepted text/OCR extraction; two PDF pages remain machine-OCR failures; the 176310/232739 commitments do not establish completed registration. The older "not yet dispatched" statement above is historical and must not be used as current status. All legal-effective-date, correction-precedence, price-adjustment, total-return and independent-attestation gates remain closed.

The next non-duplicative operation is the seven-window official registration-notice discovery documented in **MODULE-16-REGISTRATION-NOTICE-DISCOVERY-2026-12-22.md**. It does not repeat the five previously captured historical search windows or download any of the six attachments again.
