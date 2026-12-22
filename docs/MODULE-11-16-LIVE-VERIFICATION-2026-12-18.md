# گزارش وضعیت آزمون و شواهد زنده ماژول‌های ۱۱ و ۱۶ — ۱۸ دسامبر ۲۰۲۶

## دامنه و شناسه اجرا

- مخزن: `Raminhashemi1/sahamban`
- شاخه: `feat/modules-11-16-market-data-validation-v1`
- درخواست تغییر: #304 (Draft؛ باز)
- commit بررسی‌شده: `fcb342deef6ac9e3fe766d5ef2fb079c4dcb0337`
- CI مربوط به این commit: ۱۹ از ۱۹ workflow موفق؛ هیچ workflow ناموفق نیست.
- اجرای جامع `Sahamban smoke tests`: هر سه job یعنی `smoke`، `browser` و `module-3-live-three-mode` موفق‌اند.
- تست‌های رله CODAL ایران و preflight لیارا در job اصلی smoke اجرا شدند: ۱۷ تست، ۱۷ موفق، صفر ناموفق.

**تفسیر:** سبز بودن CI، صحت تست‌های قطعی و شبیه‌سازی‌شده را نشان می‌دهد؛ به‌تنهایی دسترسی زنده به TSETMC یا CODAL را اثبات نمی‌کند.

## ۱. ماژول ۱۶ — تاریخچه فولاد

### موارد تأییدشده آفلاین

ممیزی آفلاین فایل `TSDBtablereport.xlsx` نتیجه‌های زیر را ثبت کرده است:

- SHA-256: `dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5`
- ۴٬۰۴۰ ردیف داده با ۴٬۰۴۰ تاریخ یکتا و مرتب؛ بدون تاریخ تکراری.
- ۳٬۹۳۶ ردیف معاملاتی و ۱۰۴ ردیف بدون معامله.
- کنترل‌های عددی High/Low، Open/Last و VWAP برای ردیف‌های معاملاتی انجام شده‌اند.
- محاسبات SMA، RSI و MACD در ممیزی آفلاین بازتولید شده‌اند.
- ۱۴ فایل PDF آینه‌ای مرتبط با رویدادهای ۲۰۲۰ تا ۲۰۲۶، در مجموع ۳۶ صفحه OCRشده دارند؛ تطبیق hash/size فقط تمامیت نسخه‌های آینه‌ای را نشان می‌دهد.

### موارد تأییدنشده و مسدود

- اصل رسمی CODAL و منشأ رسمی هیچ‌یک از ۱۴ سند آینه‌ای تأیید نشده است.
- correction chain و تعیین سند حاکم برای موارد هم‌پوشان/اصلاحیه، از جمله 749046/751160 و 921904/922050، باز است.
- پنج سرنخ افزایش سرمایه پیش از ۲۰۲۰ هنوز اصل سند رسمی و شماره رهگیری تأییدشده ندارند.
- inventory کامل سود نقدی و تاریخ‌های ex-dividend پیش از ۲۰۲۰ موجود نیست.
- ضریب تعدیل، سری capital-adjusted قابل انتشار و سری total-return تأیید نشده‌اند؛ attestation مستقل صادر نشده و سیگنال معاملاتی غیرفعال می‌ماند.

## ۲. ماژول ۱۱ — اتصال زنده بازار

### Worker مستقر TSETMC

آزمون فقط‌خواندنی از مسیر Worker مستقر، با Origin دقیق PWA و نماد فولاد، به نتیجه زیر رسید:

- status: `UNVERIFIED_WORKER_UPSTREAM_NETWORK`
- مرحله شکست: `instrument-search`
- پاسخ Worker: HTTP 502 / `UPSTREAM_NETWORK_ERROR`
- `upstreamStatus` و علت شبکه در نسخه مستقر ثبت نشده‌اند؛ artifact مقدار `workerDiagnostics=UNAVAILABLE_OR_LEGACY` دارد.
- چون جست‌وجوی نماد شکست خورد، endpoint قیمت پایانی و تاریخچه روزانه در این اجرا آزمایش نشدند.

Artifact: run `50306194717`، artifact `17231775241`.

### مسیرهای جایگزین و تشخیص مرورگر

- GitHub runner به مسیر مستقیم بازار: `UNVERIFIED_NETWORK` با `UND_ERR_CONNECT_TIMEOUT`.
- درگاه رسمی TSE و دو endpoint عمومی Agah Research: هر چهار درخواست با `UND_ERR_CONNECT_TIMEOUT` خاتمه یافتند؛ داده‌ای دریافت نشد.
- صفحه عمومی TSEDB: `UNVERIFIED_NETWORK_TIMEOUT`.
- آزمون مرورگر برای CDN TSETMC: `UNVERIFIED_BROWSER_TIMEOUT`؛ شاهدی که CORS را به‌عنوان علت مستقل ثابت کند ثبت نشد.
- آزمون سه‌حالته Module 3 برای فولاد: `INSUFFICIENT_EVIDENCE`؛ دریافت TSETMC ناموفق و جست‌وجوی CODAL در نتیجه آن در دسترس نبود.

این نتایج «داده صفر» یا «نماد پیدا نشد» نیستند؛ همگی وضعیت عدم امکان راستی‌آزمایی به‌علت شبکه‌اند. همچنین از آن‌ها نمی‌توان HTTP 403، محدودیت جغرافیایی، CAPTCHA یا TLS failure را نتیجه گرفت.

## ۳. CODAL و رله ایران

- تست‌های واحد، schema و مرزهای امنیتی رله محلی موفق‌اند.
- workflow زنده Liara اجرا نشده است؛ runtime ایران provision نشده و Worker هنوز به relay وصل نیست.
- probeهای زنده مستقیم CODAL، دریافت اصل سند و بعضی probeهای دستی در workflow مربوطه عمداً به‌دلیل manual-only gate اجرا نشده‌اند.
- بنابراین اصل CODAL، جست‌وجوی زنده رسمی و انتقال از منطقه ایران همچنان تأییدنشده‌اند.

برای اجرای آزمون موقت، مالک باید ابتدا اپ Docker اختصاصی در پلن منطقه ایران ایجاد کند، secretهای `LIARA_API_TOKEN` و `CODAL_RELAY_TOKEN` و متغیر `LIARA_APP_NAME` را در GitHub تنظیم کند و سپس workflow دستی را با عبارت تأیید دقیق اجرا کند. هیچ‌یک از این مراحل به‌صورت خودکار یا از این commit انجام نشده است.

## ۴. وضعیت پذیرش

| بخش | وضعیت |
|---|---|
| Module 11 — تست‌های قطعی، schema و fail-closed | PASS |
| Module 11 — دسترسی زنده به TSETMC از Worker | BLOCKED / UNVERIFIED |
| Module 11 — quote و daily history زنده | NOT REACHED |
| Module 16 — تمامیت workbook و تحلیل آفلاین | PASS |
| Module 16 — تمامیت فایل‌های PDF آینه‌ای و OCR | PASS برای نسخه آینه‌ای؛ نه اصالت رسمی |
| Module 16 — منشأ رسمی CODAL و correction chain | BLOCKED / UNVERIFIED |
| Module 16 — رویدادهای پیش از ۲۰۲۰ و inventory سود نقدی | BLOCKED |
| Module 16 — تعدیل مستقل و total-return | NOT APPROVED |
| انتشار سیگنال معاملاتی | DISABLED |

## ۵. تغییرات و گام بعدی

- در این commit فقط اجرای `npm --prefix codal-iran-relay test` به smoke workflow افزوده شده است؛ این گام اکنون در CI موفق است.
- `main`، Worker مستقر، Production، secrets، bindingها و منابع ابری تغییر نکرده‌اند.
- هیچ منبع پولی یا اپ Liara ایجاد/شروع نشده است.
- گام بعدی Module 11: پس از بررسی و مجوز صریح مالک، workflow دستی Cloudflare روی `main` برای deploy تشخیصی و ثبت cause شبکه اجرا شود؛ این کار بخشی از CI عادی نیست.
- گام بعدی CODAL: فقط با دسترسی رسمی قابل‌دسترس، آزمون محدود relay در منطقه ایران و سپس دریافت اصل سندها و correction chain.
- گام بعدی Module 16: تکمیل اسناد رسمی و تاریخ مؤثر هر رویداد، inventory سود نقدی قبل از ۲۰۲۰ و attestation مستقل؛ تا آن زمان هیچ ضریب یا سری تعدیل‌شده‌ای منتشر نشود.

**نتیجه نهایی:** کیفیت و آزمون‌های آفلاین/قطعی هر دو ماژول سبز است؛ پذیرش زنده ماژول ۱۱ و تأیید منشأ/تعدیل ماژول ۱۶ هنوز مسدود است. این دو وضعیت نباید با یکدیگر یا با سبز بودن CI اشتباه گرفته شوند.
