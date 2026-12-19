# عملیات دو قله — ماژول‌های ۱۱ و ۱۶
تاریخ: ۱۸ دسامبر ۲۰۲۶

## خلاصه اجرایی

در این نوبت دو پیشرفت عملی و دو مانع حل‌نشده ثبت شد:
1. مسیر رسمی جدید REST شرکت مدیریت فناوری بورس تهران شناسایی و به‌صورت فقط‌خواندنی از GitHub Actions آزمایش شد؛ اما صفحه مستندات رسمی از Runner با `UND_ERR_CONNECT_TIMEOUT` پاسخ نداد. بنابراین هنوز endpoint مستند و قابل اجرا برای قیمت/تاریخچه استخراج نشده است.
2. در ابزار دریافت اسناد رسمی CODAL یک خطای واقعی نگاشت شناسه پیدا و اصلاح شد: URLهای رهگیری 921899 و 921904 جابه‌جا شده بودند و رهگیری 922050 به‌اشتباه به‌عنوان رکورد عادی/اصلاحیه قطعی برچسب خورده بود. اکنون هر سه رکورد و URLهای مستقل آن‌ها پوشش داده می‌شوند.

هیچ سند اصلی CODAL هنوز دریافت نشده، هیچ قیمت تعدیل‌شده‌ای مجاز نشده و هیچ Production/Worker deploy انجام نشده است.

## قله اول — اتصال پایدار TSETMC

### ۱. مسیر رسمی REST کشف شد، اما از Runner در دسترس نبود

اطلاعیه عمومی منتشرشده در ۶ دی ۱۴۰۴ به نقل از روابط عمومی شرکت مدیریت فناوری بورس تهران اعلام می‌کند سرویس REST جدید منتشر شده و راهنمای رسمی آن در `https://api.tsetmc.com/docs/` قرار دارد. طبق همان اطلاعیه، سرویس SOAP قبلی تا اطلاع ثانوی نیز پشتیبانی می‌شد، ولی توسعه‌های جدید روی REST انجام می‌شود.

منبع خبری بازنشرکننده اطلاعیه سنا:
- https://www.tasnimnews.ir/fa/news/1404/10/06/3481080/نسخه-جدید-وب-سرویس-tsetmc-منتشر-شد
- https://armaneghtesadi.com/954797/1404/10/06/نسخه-جدید-وب-سرویس-tsetmc-منتشر-شد/

آزمایش مستندات رسمی:
- Workflow run: `50327849465`
- Job: `discover-official-rest-contract`
- Artifact: `17238979187`
- زمان نمونه: `2026-12-18T15:34:23Z`
- نتیجه: `OFFICIAL_DOCS_NETWORK_ERROR`
- خطا: `UND_ERR_CONNECT_TIMEOUT` پس از حدود 10.5 ثانیه
- OpenAPI/Swagger spec: کشف نشد؛ هیچ مسیر endpoint حدس زده یا فراخوانی نشد.
- پنج تست قطعی parser و محدودسازی same-origin: PASS.

### ۲. مسیرهای موجود همچنان در این Runner شکست می‌خورند

در Smoke run `50327858983`:
- CDN اصلی `cdn.tsetmc.com`: `UND_ERR_CONNECT_TIMEOUT`.
- Worker مستقر: HTTP 502 / `UPSTREAM_NETWORK_ERROR` در مرحله `instrument-search`.
- TSETMC three-mode: `INSUFFICIENT_EVIDENCE`; هر دو میزبان CDN ناموفق و هیچ رویدادی در پنجره ۱۴۰۱/۰۵ دریافت نشد.
- TSE web gateway MarketWatch و MarketDate: هر دو timeout.

این شواهد خطای CORS یا Rate Limiter را اثبات نمی‌کنند؛ شکست در مسیر شبکه/دریافت upstream است. علت دقیق upstream همچنان نامشخص است.

### ۳. منبع جایگزین Agah — دو نمونه موفق و یک timeout؛ ثبات تأیید نشده

دو اجرای مستقل read-only در همان روز:
- `2026-12-18T15:14:10.255Z`
- `2026-12-18T15:34:40.628Z`

در هر دو، Agah Research برای نماد دقیق `فولاد` و ISIN `IRO1FOLD0001` دو پاسخ HTTP 200 داد:
- تاریخچه ۳۰ ردیفی از 2026-11-07 تا 2026-12-16؛
- صفر تاریخ نامعتبر و صفر تاریخ تکراری؛
- آخرین ردیف: آخرین قیمت 5,880 ریال، قیمت پایانی 6,000 ریال، حجم 1,645,145,764 و 27,583 معامله؛
- تاریخ و قیمت پایانی quote با آخرین ردیف history تطبیق دارد.

اجرای سوم Smoke در `2026-12-18T15:47:37.348Z`، هر دو endpoint کارگزاری Agah را با `UND_ERR_CONNECT_TIMEOUT` پس از حدود 10.5 ثانیه ثبت کرد؛ در همان اجرا هر دو endpoint درگاه TSE نیز timeout شدند. بنابراین دو پاسخ موفق قبلی، پایداری مسیر را ثابت نمی‌کنند و مسیر ثانویه نیز متناوب است.

محدودیت‌ها:
- `lastTradeDateTime=2026-12-16T00:00:00`؛ زمان دقیق معامله تأیید نشده است.
- منبع، API پژوهشی کارگزاری است، نه منبع رسمی بورس.
- تطبیق 5,950 ریالی ۱۴۰۵/۰۹/۲۴ فقط با مقدار hard-coded در اسکریپت مقایسه شده؛ artifact اکنون صریحاً baselineIsHardCoded=true و originalWorkbookReRead=false را ثبت می‌کند؛ workbook اصلی دوباره خوانده نشده است.
- در artifact اجرای 50328704124، آرایه todayCandles شامل ۲۱۱ کندل بود؛ اولین کندل 09:00|6030 و آخرین کندل 12:30|5880 بود. قیمت آخرین کندل با lastPrice برابر ۵٬۸۸۰ ریال تطبیق دارد. این ساعت، زمان آخرین کندل منبع ثانویه است و زمان دقیق آخرین معامله یا پذیرش رسمی بورس محسوب نمی‌شود.

**Disposition قله اول:** `PARTIAL / UNVERIFIED`. منبع ثانویه دو بار داده منسجم داده و در اجرای سوم timeout شده است؛ بنابراین fallback پایدار هم تأیید نشده. پذیرش TSETMC رسمی/زنده همچنان مسدود است.

## قله دوم — اصل اسناد CODAL و زنجیره اقدامات فولاد

### ۱. خطای نگاشت واقعی در probe اسناد پیدا و اصلاح شد

بازبینی کد `tests/codal-original-candidate-probe-v1.cjs` نشان داد:
- candidate با برچسب 921899 در واقع LetterSerial و فایل minutes مربوط به 921904 را فراخوانی می‌کرد؛
- candidate با برچسب 922050 در واقع LetterSerial و فایل minutes مربوط به 921899 را فراخوانی می‌کرد؛
- candidate مستقل 921904 اصلاً در فهرست probe نبود؛
- URL اصلی PDF هر filing نیز از URL جداگانه صورت‌جلسه تفکیک نشده بود.

اصلاح در commit `c05c8bae076b0b1b69267fca91da4580980c2138`:
- سه رکورد مستقل: 921899، 921904، 922050؛
- برای هر رکورد سه GET ثابت و فقط‌خواندنی: صفحه تصمیم، PDF اصلی و PDF صورت‌جلسه؛
- مجموعاً ۹ URL رسمی از `codal.ir`؛
- LetterSerial، نوع نامه و شناسه فایل صورت‌جلسه برای هر رکورد در تست کنترل می‌شود؛
- رابطه 921904 و 922050 همچنان `UNRESOLVED` است و 922050 به‌عنوان سود نقدی دوم شمرده نمی‌شود.

نتیجه آزمون:
- CODAL candidate probe: 10/10 PASS.
- CODAL Worker regression/security job: موفق؛ تست‌های اصلی Worker 45/45، proxy/document 28/28 و network probe 5/5 PASS.
- این CI فقط آزمون آفلاین است؛ هیچ URL رسمی CODAL در این اجرا فراخوانی نشد.

### ۲. اصل سندها هنوز دریافت نشده‌اند

برای 921899، 921904 و 922050:
- PDF رسمی CODAL: NOT CAPTURED.
- PDF صورت‌جلسه رسمی: NOT CAPTURED.
- SHA-256 بایت‌های رسمی: NOT CAPTURED.
- metadata correction/republication chain: NOT VERIFIED.
- تاریخ مؤثر قانونی و ex-date: NOT VERIFIED.
- ابهام واحد مبلغ افزایش سرمایه 921899: باز.
- انتساب resetهای TSEDB به هر اقدام: باز.

آینه TSETMC و آرشیو ثانویه فقط سرنخ و byte-integrity فایل‌های آینه‌ای را می‌دهند؛ منشأ رسمی CODAL را اثبات نمی‌کنند.

### ۳. مسیر مجاز بعدی برای CODAL

Workflow آماده `.github/workflows/codal-iran-relay-pilot.yml` فقط پس از:
- وجود یک app اختصاصی از پیش ساخته‌شده در منطقه ایران؛
- تنظیم secretهای `LIARA_API_TOKEN` و `CODAL_RELAY_TOKEN` و متغیر `LIARA_APP_NAME` در GitHub؛
- تأیید صریح عبارت `RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST`؛
اجرا می‌شود. workflow plan/app را preflight می‌کند، relay را موقتاً بالا می‌آورد، یک جست‌وجوی read-only رسمی CODAL را بررسی می‌کند و در پایان app را متوقف و توقف آن را verify می‌کند.

در این نوبت هیچ app، secret، پرداخت، deploy یا اجرای Liara انجام نشده است.

**Disposition قله دوم:** ابزارها و نگاشت candidate اصلاح شدند؛ اصل اسناد و تاریخ‌های قانونی هنوز BLOCKED / UNVERIFIED هستند.

## CI، شاخه و ایمنی

- commit عملیاتی: `c05c8bae076b0b1b69267fca91da4580980c2138`.
- PR-triggered CI: 19/19 success.
- workflow مستقل کشف REST: job success از نظر اجرای diagnostic و artifact upload؛ محتوای artifact صریحاً `OFFICIAL_DOCS_NETWORK_ERROR` است.
- PR304 همچنان OPEN / DRAFT؛ هیچ merge انجام نشده است.
- main، Worker مستقر، Production، secrets، holdings، سفارش‌ها و داده‌های قیمت خام تغییر نکرده‌اند.
- هیچ هزینه ابری جدید یا deployment انجام نشده است.
- تعدیل، total-return و trading signals همچنان DISABLED هستند.

## معیار اعلام فتح

قله اول فقط با دریافت پاسخ quote و daily history از مسیر رسمی، تطبیق ISIN/نماد، واحد ریال، تاریخ و زمان معامله و آزمون تکرارپذیر در نشست بازار PASS می‌شود.

قله دوم فقط با دریافت بایت‌های اصل CODAL، تطبیق LetterSerial/TracingNo/نوع نامه، PDF و صورت‌جلسه، SHA-256، زنجیره اصلاحیه، تاریخ مؤثر و ex-date از منبع رسمی و attestation مستقل PASS می‌شود.


## تکمیل آماده‌سازی قله CODAL — ۱۸ دسامبر ۲۰۲۶

- بررسی کد نشان داد relay ایران از قبل endpoint محدود GET /v1/codal/document را دارد: فقط HTTPS رسمی CODAL، فقط مسیرهای گزارش/دانلود، فقط PDF/XLS/XLSX با امضای فایل، حداکثر ۱۵ MiB، بدون redirect، با SHA-256 و headerهای منشأ.
- یک capture runner جدید آماده شد تا از طریق همان relay شش PDF رسمی را فقط‌خواندنی دریافت کند: سه PDF اصلی برای 921899/921904/922050 و سه PDF صورت‌جلسه متناظر. برای هر فایل، X-Sahamban-Relay-Transport=iran, Source=CODAL_DIRECT, upstream-status=200, URL upstream دقیق، MIME، امضای %PDF- و SHA-256 دوباره بررسی می‌شود.
- runner هیچ retry یا fallback ندارد؛ 403/429/redirect/HTML/مغایرت SHA را رد می‌کند؛ فایل‌ها و manifest فقط به artifact موقت workflow می‌روند. حتی در صورت شکست دریافت، workflow app را متوقف و scale=0 را بررسی می‌کند.
- workflow manual-only .github/workflows/codal-iran-relay-pilot.yml اکنون پس از یک CODAL search، تا شش PDF را نیز capture و artifact می‌کند. عبارت تأیید صریح همان RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST است. اجرای واقعی هنوز انجام نشده است.
- این آماده‌سازی هیچ app، secret، پرداخت، deployment یا هزینه‌ای ایجاد نکرده است. تا تأیید صریح مالک و تنظیم secrets/variable، قله CODAL باز باقی می‌ماند.


## وضعیت نهایی این نوبت — ۱۸ دسامبر ۲۰۲۶

- آخرین HEAD کد/داده که CI کامل روی آن اجرا شد: c2a76bc8bfad6bae4199ed363d673942b0193cb5.
- PR-triggered Actions روی همین HEAD: ۱۹/۱۹ موفق.
- اجرای push workflow برای آزمون‌های offline CODAL و capture runner: 50330342162 موفق؛ شامل تست‌های relay و شش تست capture. هیچ Liara app، deploy یا live CODAL fetch اجرا نشد.
- HEAD فعلی شاخه پس از مستندسازی: 5357aa17ace1c6272b6e3ac76376f663f8600a15. تغییرات پس از HEAD آزموده‌شده صرفاً مستندات و حافظه پروژه هستند.
- اجرای سوم Agah در 50330353847 / artifact 17242371373 هر دو endpoint Agah را timeout کرد؛ بنابراین دو پاسخ موفق قبلی پایداری منبع جایگزین را ثابت نمی‌کنند.
- Module 11: PARTIAL / UNVERIFIED; TSETMC REST docs، CDN، TSE gateway و مسیر Worker در این نوبت به دسترسی قابل پذیرش نرسیدند. Agah داده ثانویه منسجم را دو بار برگرداند و بار سوم timeout شد.
- Module 16: UNVERIFIED; نگاشت سه filing اصلاح شده و مسیر capture شش PDF از طریق relay ایران آماده و با تست آفلاین پوشش داده شده است، اما هیچ سند رسمی هنوز دریافت نشده است.
- دو خطای CI میانی هنگام توسعه diagnostic (newline escape و انتظار اشتباه test برای ساختار candle) در commitهای بعدی اصلاح شدند؛ روی HEAD کد/داده نهایی فوق، ۱۹/۱۹ CI سبز است.
- PR304 همچنان OPEN/DRAFT و بدون merge؛ هیچ تغییر main/Production/Worker انجام نشده است.


## سخت‌سازی نهایی capture اسناد — ۱۸ دسامبر ۲۰۲۶

- دریافت PDF اکنون به‌صورت stream و chunk-by-chunk با سقف واقعی ۱۵ MiB انجام می‌شود؛ پاسخ بزرگ یا Content-Length نامعتبر/ناسازگار قبل از ذخیره رد و stream لغو می‌شود.
- مجموعه ورودی capture به سه رکورد و شش URL بررسی‌شده pin شد؛ caller نمی‌تواند با آرایه جایگزین، URL دیگری از همان host را وارد workflow کند.
- capture runner فقط وقتی exit code موفق می‌دهد که هر شش سند، منشأ Iran/CODAL، URL/status upstream، MIME، امضای PDF و SHA-256 معتبر داشته باشند.
- در workflow دستی، خطای capture دیگر با continue-on-error پنهان نمی‌شود؛ با این حال artifact manifest و cleanup/توقف app به‌واسطه if: always() اجرا می‌شوند. بنابراین شکست دریافت به‌صورت CI failure قابل مشاهده است و پاک‌سازی همچنان اجرا می‌شود.
- فقط تست‌ها و کنترل‌های کد تغییر کرده‌اند؛ workflow دستی اجرا نشده، app/secret/payment/deploy ساخته یا استفاده نشده است.


## پوشش حالت شکست نیمه‌کاره در شروع Liara — ۱۸ دسامبر ۲۰۲۶

بازبینی چرخه cleanup یک edge case را مشخص کرد: ممکن است فرمان `liara app start` پس از شروع ناقص منابع، exit code ناموفق برگرداند و خروجی `started=true` را ننویسد. شرط stop/verify از خروجی موفق به `steps.start-app.outcome` تغییر کرد تا پس از هر دو حالت success و failure در خود مرحله start، cleanup اجرا شود. اگر مرحله start اصلاً اجرا نشده باشد، cleanup فراخوانی نمی‌شود. آزمون زنده/دپلوی انجام نشده است.


## راستی‌آزمایی نهایی CI و بسته زنده در HEAD عملیاتی — ۱۸ دسامبر ۲۰۲۶

HEAD کد/Workflow آزموده‌شده: `47ad3dfc80af8bb9a70a47e3053c638ac80fd5d1`.

- CI: **۲۰/۲۰ موفق**؛ شامل ۱۹ اجرای `pull_request` و یک اجرای `push`، بدون failure.
- آزمون bounded CODAL capture، تست relay آفلاین و Liara CLI preflight همگی PASS. مراحل واقعی CODAL origin/search و دریافت PDF همچنان به علت گیت manual approval اجرا نشدند.
- بسته زنده جدید:
  - `17244030889`: TSETMC CDN با `UND_ERR_CONNECT_TIMEOUT`.
  - `17243546149`: Worker با HTTP 502 / `UPSTREAM_NETWORK_ERROR` در instrument-search.
  - `17244125328`: هر دو endpoint درگاه TSE و هر دو endpoint Agah با `UND_ERR_CONNECT_TIMEOUT`.
  - `17242972528`: browser diagnostic با `UNVERIFIED_BROWSER_TIMEOUT`؛ هیچ console CORS evidence ثبت نشد.
  - `17243201962`: صفحه رسمی TSE DB با `UNVERIFIED_NETWORK_TIMEOUT`.
- بنابراین Module 11 همچنان `PARTIAL / UNVERIFIED` است؛ quote جاری، زمان آخرین معامله معتبر و تطبیق همان‌روز به دست نیامده است.
- Module 16 همچنان `UNVERIFIED` است؛ هیچ PDF اصل CODAL از مسیر رسمی دریافت نشده و نسبت اصلاحیه/بازانتشار 921904 و 922050 حل نشده است.
- شاخه در زمان این بررسی ۲۹۶ commit جلوتر و صفر commit عقب‌تر از main بود. PR304 باز و draft، با ۶۳ فایل تغییرکرده؛ PR301 نیز باز و draft و چهار مسیر مشترک دارد: `app.js`, `index.html`, `sw.js`, `tests/watchlist-portfolio-sync-v152.test.cjs`. ادغام مستقل هیچ‌کدام انجام نشود.
- این یادداشت فقط مستندات است؛ ۲۰/۲۰ به HEAD کد/Workflow بالا تعلق دارد. هیچ merge، تغییر main، Worker/Production deploy، Liara dispatch، پرداخت یا مجوز تعدیل/total-return/معامله انجام نشد.
