# ممیزی و شروع تکمیل ماژول‌های ۱۱ و ۱۶ — ۱۷ دسامبر ۲۰۲۶

## نقطه شروع
- Repository: `Raminhashemi1/sahamban`
- Base branch: `main`
- Base SHA: `001b61fb1657c3d4403d0bfdfcc25786c479fb27`
- Work branch: `feat/modules-11-16-market-data-validation-v1`
- Scope: Module 11 (market information/quote) and Module 16 (market history)
- Production: unchanged; no deployment performed.

## ممیزی وضعیت موجود
1. مسیر اصلی برنامه در `app.js` از `https://cdn.tsetmc.com/api` برای جست‌وجوی نماد، قیمت پایانی و تاریخچه استفاده می‌کند.
2. صفحه تشخیص مستقل `market-connectivity-test.html` از Worker خواندنی استفاده می‌کند؛ بنابراین مسیر شبکه‌ای صفحه تشخیص با مسیر مستقیم برنامه اصلی یکسان نیست.
3. `tests/live-market-connectivity.cjs` پیش از این، خطای درخواست درون حلقه هر نامزد را فقط log می‌کرد و سپس ممکن بود خطا را به شکست عمومی assertion تبدیل کند. در نتیجه DNS، TLS، 403، 429 و پاسخ نامعتبر در تمام مسیرها به‌صورت مستقل ثبت نمی‌شدند.
4. دریافت تاریخچه در `app.js` ردیف‌های نامعتبر را با filter حذف می‌کرد و تکرار تاریخ، تاریخ تقویمی ناممکن و ناسازگاری InsCode را در تمام مسیرها رد نمی‌کرد.
5. تحلیل CSV ستون تاریخ را نادیده می‌گرفت؛ بنابراین ترتیب زمانی و تکراری بودن تاریخ‌های فایل قابل اعتبارسنجی نبود.
6. اجرای زنده GitHub Actions با شناسه `49873074426` دارای نتیجه job موفق بود، اما artifact نتیجه واقعی `UNVERIFIED_NETWORK` و کد `UND_ERR_CONNECT_TIMEOUT` را ثبت کرده است. سبز بودن Workflow به معنی تأیید قیمت بازار نیست.

## تغییرات این شاخه
- `market-data-quality-v1.js`:
  - اعتبارسنجی تاریخ Gregorian به‌صورت YYYYMMDD یا YYYY-MM-DD؛
  - رد تاریخ ناممکن، ردیف نامعتبر، قیمت غیرمثبت، تاریخ تکراری و InsCode ناسازگار؛
  - مرتب‌سازی صریح تاریخچه و ثبت اینکه ترتیب ورودی تغییر کرده است؛
  - پشتیبانی از CSV دارای ستون date و close، کنترل تاریخ تکراری و مرتب‌سازی زمانی؛
  - تفکیک خطاهای DNS، TLS، شبکه، HTTP 403، HTTP 429، پاسخ غیر JSON و JSON نامعتبر.
- `app.js`:
  - دریافت تاریخچه خام اکنون از اعتبارسنج مشترک استفاده می‌کند؛
  - تاریخ و قیمت در CSV داخلی حفظ می‌شوند؛
  - مقایسه قیمت پایانی با آخرین ردیف تاریخچه از داده نرمال‌شده و یکتا استفاده می‌کند؛
  - مسیر بررسی Watchlist نیز همان اعتبارسنج را مصرف می‌کند.
- `index.html` و `sw.js`:
  - فایل اعتبارسنج قبل از `app.js` بارگذاری و در cache آفلاین قرار گرفته است؛
  - نسخه asset برنامه به `app.js?v=152.6` و cache worker به `sahamban-static-v150-77` افزایش یافته است.
- `tests/live-market-connectivity.cjs`:
  - انتخاب نماد دقیق و یکتا اجباری شده است؛
  - خطاهای دریافت دیگر به نتیجه خالی یا نامزد ردشده تبدیل نمی‌شوند؛
  - اعتبارسنجی سخت‌گیرانه تاریخچه و ثبت وضعیت‌های مستقل اعمال شده است.
- `tests/after-close-summary.cjs`:
  - خطاهای DNS، TLS، 403، 429 و پاسخ غیر JSON با توضیح جداگانه گزارش می‌شوند.
- تست‌های جدید:
  - `tests/market-data-quality-v1.test.cjs`
  - `tests/market-data-app-integration-v1.test.cjs`
  - `tests/after-close-summary.test.cjs` گسترش یافته است.
- `.github/workflows/smoke-tests.yml`:
  - تست‌ها و syntax checkهای جدید به CI اضافه شده‌اند.

## شواهد شبکه فعلی
Artifact اجرای `49873074426`:
- status: `UNVERIFIED_NETWORK`
- network_error_code: `UND_ERR_CONNECT_TIMEOUT`
- checked_at: `2026-12-16T18:32:50.777Z`
- منبع: `https://cdn.tsetmc.com/api`
- این نتیجه درباره دسترسی شبکه GitHub Runner است؛ دسترسی مرورگر کاربر را اثبات یا رد نمی‌کند.

## ریسک تغییر سرویس TSETMC
- اطلاعیه شرکت مدیریت فناوری بورس تهران، توقف دسترسی به نسخه قدیمی وب‌سایت TSETMC را از ۳۰ آذر ۱۴۰۵ اعلام کرده است.
- این اطلاعیه به‌تنهایی ثابت نمی‌کند API دامنه `cdn.tsetmc.com` نیز در همان تاریخ متوقف می‌شود.
- راهنمای وب‌سرویس REST جدید در `https://api.tsetmc.com/docs/` معرفی شده است، اما در زمان این ممیزی از محیط بررسی قابل دریافت نبود.
- تا دریافت و بررسی مستندات رسمی و ثبت پاسخ واقعی read-only، مهاجرت endpoint، حدس مسیر یا تغییر قرارداد API ممنوع است.
- endpointهای CDN فعلی در مستندات پروژه به‌عنوان رابط عمومی مشاهده‌شده و فاقد قرارداد/SLA رسمی ثبت شده‌اند؛ نه API احرازاصالت‌شده.

## موارد باقی‌مانده
1. اجرای CI این شاخه و رفع هر خطای تست.
2. بررسی خروجی واقعی browser-origin و CORS؛ بدون فرض اینکه Worker و direct CDN معادل‌اند.
3. دریافت مستندات رسمی REST جدید و مقایسه قرارداد جست‌وجو، قیمت پایانی و تاریخچه.
4. اجرای read-only آزمون زنده در شبکه مجاز؛ تفکیک DNS/TLS/403/429/timeout/schema.
5. تأیید دستی روی دستگاه واقعی و بررسی تازگی قیمت در جلسه معاملاتی تهران.
6. تعیین وضعیت نهایی ماژول ۱۱ و ۱۶ بر اساس شواهد، نه صرفاً CI.

## محدودیت‌ها
- هیچ داده‌ای به‌عنوان قیمت زنده تأیید نشده است.
- هیچ fallback برای دور زدن 403/429 یا محدودیت شبکه اضافه نشده است.
- هیچ درخواست سفارش یا تغییر سبد ایجاد نشده است.
- هیچ Production deployment انجام نشده است.
- ماژول ۳ تغییر نکرده است.

## معیار پذیرش
Module 11/16 فقط زمانی PASS می‌شوند که هویت نماد، واحد ریال، تاریخ، قیمت، تازگی، پوشش تاریخچه و تطبیق قیمت پایانی با ردیف روزانه از منبع قابل دسترس و با شواهد قابل بازتولید تأیید شوند. در غیر این صورت وضعیت باید PARTIAL یا BLOCKED باقی بماند.


## شواهد تکمیلی اتصال و انتشار تاریخچه — ۱۶ دسامبر ۲۰۲۶
- اجرای `49733740197` در `2026-12-16T06:19:05Z` (حدود ۰۹:۴۹ تهران): endpoint قیمت برای فولاد `market_date=20261216` و `price_rial=6040` برگرداند؛ آخرین تاریخچه روزانه `20261215` با ۴۷۰۳ ردیف بود. نتیجه `UNVERIFIED_HISTORY_NOT_PUBLISHED` است؛ این lag را نباید به‌عنوان تطبیق روزانه یا قیمت تأییدشده تلقی کرد.
- در همان اجرا، مسیر `webgw.tse.ir` با `UND_ERR_CONNECT_TIMEOUT` ناموفق بود.
- اجرای `49857624305` در `2026-12-16T17:20:04Z` (حدود ۲۰:۵۰ تهران) برای CDN با `UND_ERR_CONNECT_TIMEOUT` پایان یافت. بنابراین دسترسی در طول روز متناوب بوده است؛ timeout عصر، مشاهده موفق‌تر صبح را نقض نمی‌کند.
- اجرای استقرار Cloudflare در `49490050969` در ۱۵ دسامبر: استقرار Worker و health check موفق بودند، اما درخواست فقط‌خواندنی TSETMC از مسیر Worker با `HTTP 502 / UPSTREAM_NETWORK_ERROR` برگشت.
- جمع‌بندی: سه حالت جدا نگه داشته شوند: پاسخ قیمت بدون تاریخچه همان‌روز، عدم دسترسی شبکه‌ای، و تطبیق کامل quote/history. هیچ‌یک از دو حالت اول مجوز استفاده از قیمت قدیمی، ادغام تاریخ‌ها یا صدور سیگنال نیست.


## مرز اعتبارسنجی و تحلیل تاریخچه
- اعتبارسنج مشترک فقط قالب تاریخ میلادی، مثبت‌بودن قیمت پایانی، یکتایی تاریخ، تطبیق InsCode در صورت وجود فیلد و ترتیب زمانی CSV را کنترل می‌کند.
- این اعتبارسنج به‌تنهایی مبنای قیمت (تعدیل‌شده/تعدیل‌نشده)، اثر افزایش سرمایه و سود نقدی، منشأ فایل CSV یا واحد پول دادهٔ کاربر را تصدیق نمی‌کند. برای CSV، واحد و مبنای قیمت باید جداگانه از منبع مشخص شوند.
- بنابراین خروجی ماژول ۱۶ در این مرحله صرفاً تحلیل توصیفی سری واردشده است؛ تا زمانی که مبنای قیمت و منشأ داده مستقل تأیید نشده، نباید به سیگنال خرید/فروش یا تصمیم تولیدی تبدیل شود.

- اجرای browser-origin diagnostic با شناسه `50009165496` در `2026-12-17T08:21:28Z`: درخواست مستقیم CDN از Node با `UND_ERR_CONNECT_TIMEOUT` و از مرورگر با timeout متوقف شد؛ `consoleErrors=[]` و `corsConsoleEvidence=false` بود. این شاهد، خطای CORS را اثبات نمی‌کند و آزمون مستقیم CDN است، نه پذیرش مسیر Worker یا دستگاه واقعی.

## تکمیل بازبینی و رگرسیون‌ها — ۱۷ دسامبر ۲۰۲۶
- طبقه‌بندی HTTP اکنون کدهای `TSETMC_HTTP_403` و `TSETMC_HTTP_429` را حتی وقتی فقط `error.code` موجود است، تشخیص می‌دهد؛ آزمون مستقل برای هر دو حالت افزوده شده است.
- parser تاریخچه CSV اکنون فیلدهای quoted، ویرگول داخل مقدار نقل‌قول‌شده و escape استاندارد `""` را می‌خواند. ردیف نامعتبر با ستون اضافه مانند `20261215,1,234` در CSV جداشده با کاما همچنان با `PRICE_CSV_COLUMN_COUNT_MISMATCH` رد می‌شود؛ مقدار هزارگان در این قالب باید quote شود. quote ناقص یا متن اضافی پس از quote نیز رد می‌شود.
- رگرسیون `watchlist-partial-sync` به قرارداد جدید انتخاب نماد به‌روزرسانی شد: نگاشت از metadata گزینهٔ صریح انتخاب‌شده (`selectedOptions[].dataset.symbol`) ساخته می‌شود و نام تایپ‌شدهٔ جست‌وجو به‌جای هویت نتیجه استفاده نمی‌شود. کلید ذخیره‌سازی همچنان نرمال‌سازی ی/ک و فاصله‌ها را اعمال می‌کند.
- اجرای PR در `50009735532`، jobهای `smoke` و `browser` را با موفقیت گذراند؛ artifact زنده در `2026-12-17T08:25:12Z` همچنان `UNVERIFIED_NETWORK / UND_ERR_CONNECT_TIMEOUT` بود.
- اجرای browser-origin در `50009736009` از نظر اجرای diagnostic موفق بود، اما نتیجهٔ واقعی `UNVERIFIED_BROWSER_TIMEOUT` با `corsConsoleEvidence=false` است؛ بنابراین CORS اثبات نشده و دسترسی زنده مرورگر همچنان تأییدنشده است.
- اجرای Android در `50009735052` قبل از build APK، در assertion قدیمی `tests/watchlist-partial-sync.test.cjs` متوقف شد. assertion با قرارداد جدید هم‌راستا شد؛ اجرای مجدد CI برای تأیید این اصلاح لازم است.

## وضعیت پس از اصلاح
- اصلاحات فوق فقط در شاخهٔ PR انجام شده‌اند؛ `main` و Production تغییر نکرده‌اند.
- هیچ قیمت زنده‌ای تأیید نشده است. timeout به معنی نبود داده بازار نیست و موفقیت job به معنی تأیید quote/history نیست.
- وضعیت پذیرش ماژول‌های ۱۱ و ۱۶ تا زمان CI مجدد، بررسی مستندات رسمی REST، آزمون مجاز منبع و پذیرش روی دستگاه واقعی همچنان `PARTIAL / NOT VERIFIED` است.

## نتیجه بازاجرای CI پس از اصلاح — ۱۷ دسامبر ۲۰۲۶
- commit بررسی‌شده: `cf28a354bbea5b933c4274b639d159d79ae80516`؛ هر ۱۹ اجرای PR-triggered Actions با نتیجه success پایان یافتند.
- `Sahamban smoke tests` شامل jobهای `smoke`، `browser` و `module-3-live-three-mode` موفق شد؛ آزمون‌های جدید market-data و syntax checks نیز در job اصلی اجرا شدند.
- اجرای Android با شناسه `50011067238` موفق شد؛ آزمون watchlist partial-sync، ساخت APK آزمایشی، بررسی هویت بسته و signature/digest همگی PASS شدند.
- اجرای Worker build verification با شناسه `50011067095` نیز موفق بود؛ این build verification است و به معنی deploy نیست.
- آخرین artifact زنده در اجرای `50011067264`، زمان `2026-12-17T08:34:21.143Z`، همچنان `UNVERIFIED_NETWORK / UND_ERR_CONNECT_TIMEOUT` را ثبت کرد.
- آخرین artifact مرورگر در اجرای `50011067106`، زمان `2026-12-17T08:34:10.187Z`، وضعیت `UNVERIFIED_BROWSER_TIMEOUT` و `corsConsoleEvidence=false` را ثبت کرد؛ خطای CORS اثبات نشده است.
- بنابراین آزمون‌های کد و CI سبز هستند، اما پذیرش داده زنده و پذیرش میدانی دستگاه هنوز انجام نشده‌اند. PR همچنان draft است و main/Production تغییر نکرده‌اند.


## وضعیت جاری پس از بازبینی شاخه و اصلاح رگرسیون — ۱۷ دسامبر ۲۰۲۶

این بخش مرجع جاری است و وضعیت‌های قدیمی‌تر «CI در انتظار» در بخش‌های قبلی را به‌روزرسانی می‌کند.

### شاخه و تغییر اصلاحی
- PR: #304 — OPEN / DRAFT / NOT MERGED؛ همچنان بدون انتشار Production.
- Base: `main` در SHA `001b61fb1657c3d4403d0bfdfcc25786c479fb27`.
- Head فعلی پس از اصلاح: `e7d4c3559c8ecc726ee9c099719b4bb29e1ebcff`.
- PR اکنون 46 commit و 16 فایل تغییرکرده دارد؛ GitHub در آخرین خواندن mergeable را true گزارش کرد، اما PR عمداً Draft است.
- بازبینی کد یک خطای نمایش در مسیر اختلاف قیمت همان‌روز پیدا کرد: شیء نرمال‌شده فیلد `close` دارد، ولی متن خطا از `last.price` استفاده می‌کرد. در commit `958ca96b3f325f53073df297ca2191706299fb0b` به `last.close` اصلاح شد.
- در commit `e7d4c3559c8ecc726ee9c099719b4bb29e1ebcff` تست رگرسیون اضافه شد تا شاخه اختلاف قیمت، فیلد `last.close` را مصرف کند و به `last.price` برنگردد.
- این اصلاح فقط متن خطا و تست آن را تغییر می‌دهد؛ منطق تأیید قیمت، محاسبات، API، داده بازار و مسیر Production تغییر نکرده‌اند.

### شواهد قطعی روی HEAD قبلی
روی HEAD قبلی `c6b54391be6642340587591af6cd09eeb0b8bc9d`، 19 اجرای PR-triggered Actions همگی با نتیجه success پایان یافتند. این نتیجه فقط اجرای تست‌ها را ثابت می‌کند، نه اعتبار داده زنده.

- Smoke run `50011935258`: هر سه job شامل `smoke`، `browser` و `module-3-live-three-mode` موفق شدند. خود تست زنده در همان job وضعیت `UNVERIFIED_NETWORK` و کد `UND_ERR_CONNECT_TIMEOUT` ثبت کرد.
- Artifact زنده `17095911479`: `UNVERIFIED_NETWORK`، خطای `TypeError / fetch failed`، کد `UND_ERR_CONNECT_TIMEOUT`، بدون HTTP status.
- Browser diagnostic run `50011935226`: job موفق بود، اما artifact `17095268323` وضعیت `UNVERIFIED_BROWSER_TIMEOUT` ثبت کرد. Node-side نیز `UND_ERR_CONNECT_TIMEOUT` و مرورگر `TimeoutError / signal timed out` داشت؛ `consoleErrors=[]`، `failedRequests=[]` و `corsConsoleEvidence=false`. بنابراین CORS failure اثبات نشده است.
- Android run `50011935167`: تست‌های watchlist، امنیت، bridge و ساخت TEST-ONLY debug APK و بررسی signature/digest موفق شدند. این نتیجه تست دستگاه فیزیکی نیست و پذیرش میدانی Android محسوب نمی‌شود.

### وضعیت CI روی HEAD اصلاح‌شده
- پس از دو commit اصلاحی، 19 اجرای PR-triggered جدید برای HEAD `e7d4c3559c8ecc726ee9c099719b4bb29e1ebcff` آغاز شدند.
- در زمان ثبت این بخش، اجراها هنوز در حال انجام یا queued بودند؛ تا دریافت نتیجه نهایی، هیچ PASS جدیدی برای HEAD اصلاح‌شده اعلام نمی‌شود.
- نتایج موفق HEAD قبلی به HEAD جدید تعمیم داده نمی‌شوند.

### وضعیت بازبینی و ادغام
- تنها review ثبت‌شده برای PR #304 از نوع `COMMENTED` است؛ review از نوع `APPROVED` ثبت نشده است.
- PR #304 باید Draft باقی بماند تا CI روی HEAD اصلاح‌شده، بررسی قرارداد منبع و پذیرش دستی دستگاه تکمیل شوند.
- PRهای ماژول ۳ (#300، #302، #303، #293، #290 و #291) دست‌نخورده باقی می‌مانند.
- PR #301 نیز باز و Draft است و با PR #304 در `app.js`، `index.html` و `sw.js` هم‌پوشانی دارد. ادغام موازی این تغییرات بدون بازبینی diff و حل تداخل ممنوع است.

### وضعیت پذیرش ماژول‌ها
- Module 11: **PARTIAL** — اعتبارسنجی کد و آزمون‌های CI روی HEAD قبلی موفق‌اند؛ دسترسی زنده مستقیم، تازگی/تطبیق quote-history و پذیرش گوشی واقعی هنوز تأیید نشده‌اند.
- Module 16: **PARTIAL** — اعتبارسنجی تاریخ، یکتایی، قیمت مثبت، ترتیب زمانی و CSV در آزمون‌های محلی/CI پوشش داده شده‌اند؛ منشأ CSV، واحد و مبنای قیمت (Raw/Adjusted) مستقلاً تأیید نشده‌اند. خروجی این مسیر صرفاً توصیفی است و نباید سیگنال معاملاتی تلقی شود.
- هیچ‌یک از دو ماژول PASS نهایی نیستند.
- هیچ تغییری در `main` یا Production انجام نشده؛ هیچ سرویس پولی یا زیرساخت جدیدی ایجاد نشده است.

### وابستگی‌های باقی‌مانده
1. تکمیل و بررسی 19 اجرای CI روی HEAD اصلاح‌شده.
2. دریافت و بررسی مستندات رسمی REST جدید TSETMC؛ تا آن زمان مهاجرت endpoint ممنوع است.
3. اجرای read-only از مسیر شبکه‌ای مجاز و ثبت quote، تاریخچه همان روز، InsCode، واحد و زمان آخرین معامله.
4. پذیرش دستی روی گوشی واقعی؛ APK آزمایشی یا مرورگر جایگزین این مرحله نیست.
5. تأیید مستقل واحد و مبنای قیمت هر فایل CSV پیش از استفاده در تحلیل مالی.


## ثبت نهایی اجرای CI روی HEAD فعلی — ۱۷ دسامبر ۲۰۲۶

این بخش جدیدترین وضعیت معتبر PR #304 را ثبت می‌کند و بر هر وضعیت قدیمی‌تر «در انتظار CI» یا «یک تست ناموفق» در همین سند اولویت دارد.

### شناسه و وضعیت شاخه
- PR: #304 — OPEN / DRAFT / NOT MERGED.
- Base: `main`، SHA `001b61fb1657c3d4403d0bfdfcc25786c479fb27`.
- HEAD تأییدشده برای این اجرا: `16616021849ce07e31e4daedb807e0ac4ed9a23d`.
- مقایسه شاخه: 48 commit جلوتر از main و صفر commit عقب‌تر؛ 16 فایل تغییرکرده.
- GitHub وضعیت mergeable را true گزارش کرد؛ این وضعیت به معنی approval یا مجوز merge نیست.
- یک اجرای پیشین روی HEAD پیش از اصلاح regex تست، در تست جدید integration شکست خورد. Commit `16616021849ce07e31e4daedb807e0ac4ed9a23d` فقط الگوی regex assertion را اصلاح کرد؛ اجرای جدید روی همین HEAD نتیجه کامل موفق داد.

### CI نهایی روی HEAD فعلی
- اجرای PR-triggered: 19 از 19 Workflow با conclusion برابر `success`؛ هیچ run در وضعیت queued یا in_progress باقی نماند.
- Smoke run: `50014382727`؛ هر سه job یعنی `smoke`، `browser` و `module-3-live-three-mode` موفق شدند.
- در job اصلی smoke:
  - syntax check فایل‌های validator، app و live probe موفق بود؛
  - `tests/market-data-quality-v1.test.cjs`، `tests/market-data-app-integration-v1.test.cjs` و `tests/after-close-summary.test.cjs` اجرا شدند؛ مجموع تست‌های مجموعه کیفیت داده 30 PASS و صفر FAIL بود و مجموعه summary نیز 3 PASS و صفر FAIL ثبت کرد؛
  - `tests/market-validation.cjs`، `tests/market-freshness-v111.test.cjs` و `tests/market-date-tehran-v127.test.cjs` موفق شدند؛
  - اجرای live probe به‌درستی نتیجه داده‌ای را `UNVERIFIED_NETWORK` ثبت کرد و workflow آن را به‌عنوان PASS بازار تفسیر نکرد.
- Android run: `50014382752`؛ regressionهای watchlist، امنیت بسته، bridge، backup، ساخت TEST-ONLY APK، هویت بسته و بررسی signature/digest موفق شدند. این یک build/CI acceptance است و تست نصب و کارکرد روی گوشی واقعی نیست.
- Worker build verification: `50014382724` موفق شد؛ این فقط بررسی build است و هیچ deploy جدیدی انجام نشده است.

### شواهد زنده همان HEAD
- Live artifact: run `50014382727`، artifact `17095839984`، زمان `2026-12-17T08:52:34.477Z`.
  - status: `UNVERIFIED_NETWORK`
  - error: `TypeError / fetch failed`
  - code: `UND_ERR_CONNECT_TIMEOUT`
  - category: `NETWORK`
  - HTTP status: null
  - منبع: `https://cdn.tsetmc.com/api`
  - نماد مورد آزمون: فولاد
- Browser-origin diagnostic: run `50014382822`، artifact `17097067045`، زمان `2026-12-17T08:53:00.282Z`.
  - status: `UNVERIFIED_BROWSER_TIMEOUT`
  - Node: `UND_ERR_CONNECT_TIMEOUT`
  - Browser: `TimeoutError / signal timed out`
  - `consoleErrors=[]`، `failedRequests=[]` و `corsConsoleEvidence=false`
  - بنابراین CORS failure اثبات نشده است؛ نتیجه، timeout شبکه‌ای است.
- Android artifactها TEST-ONLY و debug هستند؛ digest و signature بررسی شده‌اند اما پذیرش فیزیکی دستگاه انجام نشده است.

### قرارداد REST رسمی و تصمیم مهاجرت
- اطلاعیه منتشرشده در ۶ دی ۱۴۰۴ که به اعلام شرکت مدیریت فناوری بورس تهران استناد می‌کند، عرضه وب‌سرویس REST جدید و راهنمای آن در `https://api.tsetmc.com/docs/` را اعلام می‌کند؛ همان اطلاعیه می‌گوید سرویس قبلی و جدید تا اطلاع ثانوی هم‌زمان پشتیبانی می‌شوند، ولی توسعه‌های جدید روی REST API انجام می‌شود.
- در این بررسی، صفحه مستندات رسمی `api.tsetmc.com/docs/` از ابزار مرور وب قابل دریافت نبود؛ بنابراین schema، endpointها، authentication، rate limit و semantics آن هنوز از منبع رسمی قابل بازبینی نشده‌اند.
- endpointهای `cdn.tsetmc.com/api` که در برنامه فعلی استفاده می‌شوند را نباید بدون تطبیق رسمی با API جدید یکسان فرض کرد.
- تصمیم: هیچ مهاجرت endpoint، حدس مسیر، تغییر قرارداد یا deploy انجام نشود تا مستندات رسمی قابل دریافت و مقایسه شوند و پاسخ read-only واقعی از مسیر مجاز به دست آید.

### وضعیت پذیرش پس از CI
- Module 11: **PARTIAL** — همه تست‌های کد و CI روی HEAD فعلی PASS هستند؛ دسترسی مستقیم به منبع زنده، quote/history همان‌روز، تازگی معامله و پذیرش فیزیکی دستگاه هنوز تأیید نشده‌اند.
- Module 16: **PARTIAL** — اعتبارسنجی ساختار تاریخچه و CSV در CI PASS است؛ منشأ، واحد، مبنای قیمت (Raw/Adjusted) و تطبیق با مرجع مستقل هنوز تأیید نشده‌اند.
- خروجی CSV و تاریخچه فعلاً توصیفی است و نباید سیگنال معاملاتی معتبر تولید کند.
- PR #304 همچنان Draft باقی می‌ماند؛ هیچ merge، تغییر main، Production deployment یا هزینه زیرساختی انجام نشده است.


## تکمیل ممیزی پس از آزمون Worker و گیت مبنای CSV — ۱۷ دسامبر ۲۰۲۶

این بخش آخرین وضعیت کد و پذیرش را ثبت می‌کند. HEAD کد آزمایش‌شده `d1f9df6ffb56e425c064e7728a0b3e39b9fd9111` است؛ commit بعدی این سند فقط مستندات ممیزی را به‌روز می‌کند و منطق اجرایی را تغییر نمی‌دهد.

### اصلاحات نهایی در محدوده ماژول‌های ۱۱ و ۱۶
- خطای نمایشی مقایسه قیمت همان‌روز در `app.js` از `last.price` به `last.close` اصلاح شد و تست رگرسیون آن اضافه شد.
- parser تاریخچه CSV دیگر `Adj Close` / `adjclose` / `adjustedclose` را به‌عنوان قیمت پایانی خام نمی‌پذیرد، مگر آنکه ستون مستقل `Close` نیز وجود داشته باشد؛ در صورت وجود هر دو، ستون صریح `Close` انتخاب می‌شود.
- برای CSV دارای فقط قیمت تعدیل‌شده، وضعیت `PRICE_CSV_ADJUSTED_CLOSE_BASIS_UNVERIFIED` صادر می‌شود؛ بنابراین مبنای تعدیل‌شده و خام بی‌صدا با هم مخلوط نمی‌شوند.
- آزمون جدید Worker فقط از endpoint ثابت موجود، درخواست GET، Origin دقیق PWA و سه منبع عمومی جست‌وجو/قیمت/تاریخچه استفاده می‌کند. هیچ داده سبد، storage، سفارش، مسیر پرداخت یا درخواست نوشتنی در آن وجود ندارد.
- آزمون Worker صرفاً تشخیصی است؛ در این PR هیچ deploy جدیدی انجام نشده است. Worker پایلوت موجود قبلاً در ۱۵ دسامبر ۲۰۲۶ از طریق اجرای دستی `49490050969` مستقر شده بود؛ health check موفق بود، اما درخواست read-only TSETMC در همان workflow با `HTTP 502 / UPSTREAM_NETWORK_ERROR` شکست خورد. این استقرار Production deployment محسوب نمی‌شود.

### CI روی HEAD کد
- HEAD کد: `d1f9df6ffb56e425c064e7728a0b3e39b9fd9111`.
- نتیجه PR-triggered Actions: **19/19 SUCCESS**؛ صفر failure، صفر queued و صفر in_progress.
- Smoke run: `50016755150`؛ jobهای `smoke`، `browser` و `module-3-live-three-mode` همگی موفق شدند.
- مجموعه `market-data-quality-v1` + integration + after-close: **32 PASS / 0 FAIL**.
- تست قرارداد probe مسیر Worker: **5 PASS / 0 FAIL**.
- تست‌های market validation، freshness، Tehran-date، Android build/security و WebKit/Chromium proxy نیز موفق شدند.
- سبز بودن CI فقط پذیرش کد و تست‌ها را نشان می‌دهد؛ به‌هیچ‌وجه پذیرش داده زنده یا دستگاه فیزیکی نیست.

### نتایج زنده روی همان HEAD
- اتصال مستقیم CDN در run `50016755150`، artifact `17099135155`: `UNVERIFIED_NETWORK`، کد `UND_ERR_CONNECT_TIMEOUT`، HTTP status خالی.
- آزمون Worker در همان run، artifact `17097223421`: `UNVERIFIED_WORKER_UPSTREAM_NETWORK`، HTTP 502، خطای `UPSTREAM_NETWORK_ERROR` در مرحله `instrument-search`. به‌دلیل توقف در جست‌وجوی نماد، درخواست quote و history ارسال نشدند.
- در پاسخ Worker خطای `ORIGIN_NOT_ALLOWED` یا `RATE_LIMITED` ثبت نشد؛ مسیر تا مرحله خطای upstream پیش رفت. `networkCategory` و علت شبکه در پاسخ null/غایب بود، چون نسخه مستقرشده روی commit `dd05751e1b9b67c7a1c65fa7ff6463c6cf09f613` از helper تشخیصی جدید استفاده نمی‌کند؛ بنابراین نبود این فیلدها محدودیت telemetry نسخه مستقرشده است و علت دقیق upstream را مشخص نمی‌کند.
- Browser diagnostic در run `50016755237`، artifact همان اجرا: `UNVERIFIED_BROWSER_TIMEOUT`؛ Node `UND_ERR_CONNECT_TIMEOUT` و Browser `TimeoutError / signal timed out`، با `consoleErrors=[]`، `failedRequests=[]` و `corsConsoleEvidence=false`. بنابراین CORS failure اثبات نشده است.
- این سه شاهد از هم مستقل‌اند: timeout مستقیم CDN، timeout مرورگر، و HTTP 502 بالادستی در Worker.

### تصمیم پذیرش
- Module 11: **PARTIAL** — اعتبارسنج هویت نماد، quote/history، خطاهای شبکه و تست‌های CI موفق‌اند؛ دریافت واقعی TSETMC از مسیر مستقیم و Worker هنوز برقرار نشده و پذیرش فیزیکی گوشی انجام نشده است.
- Module 16: **PARTIAL** — تاریخ، ترتیب، یکتایی، قیمت مثبت، CSV quoted/column-width و گیت Adj Close پوشش داده شده‌اند؛ منشأ CSV، واحد و مبنای Raw/Adjusted و تطبیق با مرجع مستقل هنوز تأیید نشده‌اند.
- تا تأیید مستقل مبنای قیمت، خروجی تاریخچه/CSV فقط برای بررسی توصیفی است و نباید سیگنال معاملاتی معتبر تلقی شود.
- PR #304 همچنان OPEN / DRAFT / NOT MERGED است؛ review از نوع APPROVED ثبت نشده، main تغییر نکرده و Production deploy انجام نشده است.


## الحاقیه نهایی: طبقه‌بندی امن خطای upstream و وضعیت CI — ۱۷ دسامبر ۲۰۲۶

### اصلاح telemetry در کد Worker
- در `proxyTsetmcRequest`، مسیر TSETMC اکنون از helper موجود `codalNetworkDiagnostics` استفاده می‌کند.
- در صورت موجود بودن، پاسخ Worker فقط این metadataهای امن را برمی‌گرداند: `networkCategory`، `errorName`، `errorCode`، `causeName` و `causeCode`. متن خام خطا یا اطلاعات حساس برگردانده نمی‌شود.
- تست‌ها دو حالت را پوشش می‌دهند: `TypeError` با cause برابر `UND_ERR_CONNECT_TIMEOUT` باید `CONNECT_TIMEOUT` شود؛ `TypeError('fetch failed')` بدون cause باید `FETCH_FAILED_UNCLASSIFIED` شود.
- probe زنده در صورت نبود telemetry تشخیصی در نسخه مستقرشده، `workerDiagnostics=UNAVAILABLE_OR_LEGACY` ثبت می‌کند و فیلدهای خالی را به‌عنوان تشخیص قطعی تعبیر نمی‌کند.

### تأیید نسخه مستقرشده
- فایل Worker روی ref مستقرشده `dd05751e1b9b67c7a1c65fa7ff6463c6cf09f613`، blob SHA برابر `b5b3ad27da5810f17f572bfb4049a9d2b46d8577` دارد و هنوز از `codalNetworkCategory` استفاده می‌کند؛ helper تشخیصی جدید در نسخه مستقرشده فعال نیست.
- بنابراین تغییر telemetry فقط در شاخه و تست‌های CI قرار دارد. هیچ deploy جدیدی انجام نشده و پاسخ زنده همچنان از نسخه قبلی Worker می‌آید.

### اجرای نهایی روی HEAD فعلی PR
- HEAD بررسی‌شده PR: `eb386d099b39550fcd4b973e854e41170a0cfd8d`.
- اجرای PR-triggered Actions روی همین HEAD: **19/19 SUCCESS**؛ صفر failure، صفر queued و صفر in_progress.
- Smoke run `50022596204`: jobهای `smoke`، `browser` و `module-3-live-three-mode` موفق شدند. اجرای سه‌حالته Module 3 همچنان `INSUFFICIENT_EVIDENCE` است، زیرا دریافت TSETMC از CDN و CDN10 در آن اجرا شکست خورد؛ موفقیت workflow به معنی تأیید داده زنده نیست.
- Worker offline build و تست‌های worker، diagnostics، کیفیت/یکپارچگی داده بازار و regressionهای CSV/Adjusted Close موفق شدند. هیچ deploy در این workflow انجام نشده است.
- Android debug APK به‌صورت artifact با برچسب `TEST-ONLY` ساخته شد؛ این نتیجه، نصب یا پذیرش روی گوشی فیزیکی را اثبات نمی‌کند.

### آخرین شواهد زنده روی HEAD فعلی
- Worker artifact `17100541446` در `2026-12-17T09:39:30.142Z`: `UNVERIFIED_WORKER_UPSTREAM_NETWORK`، HTTP 502 در مرحله `instrument-search` و `workerDiagnostics=UNAVAILABLE_OR_LEGACY`. نسخه مستقرشده telemetry جدید را ندارد؛ علت دقیق upstream قابل استخراج نیست.
- Browser-origin artifact `17099364139` در `2026-12-17T09:39:14.311Z`: `UNVERIFIED_BROWSER_TIMEOUT`؛ Node با `UND_ERR_CONNECT_TIMEOUT` و مرورگر با `TimeoutError / signal timed out` متوقف شدند؛ `consoleErrors=[]`، `failedRequests=[]` و `corsConsoleEvidence=false`. خطای CORS اثبات نشده است.
- Direct CDN artifact `17100636489` در `2026-12-17T09:39:29.746Z`: `UNVERIFIED_NETWORK` با `UND_ERR_CONNECT_TIMEOUT`، `TypeError: fetch failed` و بدون HTTP status.
- Module 3 live artifact `17099649709` در `2026-12-17T09:39:07.857Z`: `INSUFFICIENT_EVIDENCE`؛ هر دو میزبان CDN و CDN10 در دریافت TSETMC ناموفق بودند. این شاهد نیز CORS را اثبات نمی‌کند.
- Chromium و WebKit holdings UI matrix در artifactهای `17101375786` و `17101171483` برای viewportهای 320، 360، 390، 520 و 768 موفق شدند؛ آزمون‌ها synthetic هستند، داده بازار را تأیید نمی‌کنند و هیچ تغییری در storage پایدار انجام نمی‌دهند.
- ممیزی دسترس‌پذیری Chromium/WebKit در artifactهای `17100461718` و `17101635737` در شش state هیچ violation ثبت نکرد؛ موارد incomplete باقی مانده‌اند و `physical_screen_reader=false` و `real_device=false` هستند.
- Android low-end proxy artifact `17101670403` با شبکه شبیه‌سازی‌شده 1.5 Mbps و CPU slowdown برابر 4، `PASS_PROXY_ONLY` است؛ device فیزیکی استفاده نشده است. PWA install proxy نیز prompt واقعی نصب را فعال نکرده است.
- مستندات رسمی `https://api.tsetmc.com/docs/` و صفحه راهنمای رسمی وب‌سرویس از محیط بررسی قابل دریافت نبودند. فهرست endpointهای موجود در مخازن عمومی، مستند رسمی TSETMC محسوب نمی‌شود؛ بنابراین هیچ مسیر جدیدی از روی منابع reverse-engineered حدس زده یا در کد فعال نشده است.

### تصمیم نهایی این دور
- Module 11 و Module 16 هر دو **PARTIAL** می‌مانند.
- اتصال زنده TSETMC همچنان به علت timeout/502 تأیید نشده است؛ قیمت یا تاریخچه قابل استفاده به‌عنوان داده معاملاتی معتبر اعلام نمی‌شود.
- هشدار صوتی بر اساس قیمت پایانی با پنجره هفت‌روزه بدون تأیید مالک تغییر نکرده است؛ freshness سخت‌گیرانه ۱۵ دقیقه‌ای فقط در diagnostic اعمال می‌شود.
- پذیرش نصب و کارکرد روی گوشی واقعی و screen reader فیزیکی هنوز انجام نشده است.
- PR #304 همچنان OPEN / DRAFT / NOT MERGED است؛ main و Production بدون تغییر هستند.


### آزمون واقعی اتصال مستقیم CODAL روی گوشی فیزیکی
- شاهد: تصویر نتیجه آزمون ارسال‌شده توسط مالک پروژه از برنامه Android آزمایشی، در تاریخ 2026-12-17.
- نتیجه نمایش‌داده‌شده در برنامه: `CODAL_DIRECT`، پاسخ `HTTP 200`، تعداد `20` اطلاعیه منطبق، و تصریح `بدون TSETMC`.
- این شاهد، موفقیت درخواست جست‌وجوی مستقیم از مسیر Native Android به سرویس رسمی جست‌وجوی CODAL را روی گوشی فیزیکی تأیید می‌کند؛ بنابراین مانع قبلی دسترسی مستقیم از مسیرهای GitHub runner/browser برای این مسیر Native تکرار نشده است.
- دامنه پذیرش محدود است: فقط جست‌وجوی فهرست اطلاعیه‌ها و پاسخ HTTP تأیید شده است. دریافت فایل اصل اطلاعیه (PDF/XLS)، هش/اصالت سند، تطبیق ارقام با صفحه و پیوست اصلی، pagination/تکرارپذیری نتایج و پوشش خطاهای 403/429 در اتصال واقعی هنوز تأیید نشده‌اند.
- وضعیت زیرمعیار «Native CODAL disclosure search on physical Android»: **PASS (single observed run)**.
- وضعیت کلی ماژول 8: **PARTIAL**؛ وضعیت ماژول‌های 9 و 10: **PARTIAL / NOT ACCEPTED** تا دریافت و بازبینی اصل اسناد و تطبیق مستقل.
- اقدام بعدی پذیرش: در همان برنامه، جست‌وجوی واقعی نماد «فولاد» از صفحه CODAL اجرا شود؛ سپس یک اطلاعیه مشخص انتخاب و اصل PDF/پیوست آن باز و بررسی شود. هیچ‌یک از این مراحل به‌تنهایی مجوز تغییر مبنای قیمت یا ارائه سیگنال معاملاتی نیست.


## ثبت وضعیت صفحه ماژول ۱۱ از تصویر دستگاه مالک — ۱۷ دسامبر ۲۰۲۶

- تصویر ارسالی مالک از صفحه ماژول ۱۱، وضعیت UI نماد `فولاد` را نشان می‌دهد: فیلد نماد پر شده، گزینه `فولاد — فولاد مبارکه اصفهان` در فهرست انتخاب دیده می‌شود و InsCode نمایش‌داده‌شده `46348559193224090` است.
- این تصویر، وجود وضعیت انتخاب نماد/شناسه در UI را ثبت می‌کند. نوار نتیجهٔ درخواست، HTTP status، زمان درخواست و payload خام در تصویر دیده نمی‌شوند؛ بنابراین از این تصویر به‌تنهایی نباید PASS برای اتصال زنده، quote یا تاریخچه اعلام کرد.
- کد جاری `app.js`، handler دکمهٔ `marketSearch` را به `tseFetch('/Instrument/GetInstrumentSearch/' + encodeURIComponent(name))` وصل می‌کند؛ `TSE_BASE` در همین فایل `https://cdn.tsetmc.com/api` است. این، مسیر مستقیم قدیمی CDN است و نباید با REST جدید مستندشده در `api.tsetmc.com/docs/` یکی فرض شود.
- در همان UI دکمهٔ «دریافت تاریخچه و تحلیل» جدا از جست‌وجوی نماد است. تصویر، اجرای آن دکمه یا خروجی تاریخچه را نشان نمی‌دهد. پیش از هر درخواست جدید از مالک، سوابق قبلی تاریخچه و شواهد موجود باید بررسی شود؛ آزمون جست‌وجوی نماد نباید دوباره درخواست شود.
- تصحیح شمارش: اعداد `19/19` در CI به معنی ۱۹ اجرای GitHub Actions موفق است، نه ۱۹ نماد بازار. عدد `32 PASS` نیز تعداد تست‌های مجموعه کیفیت/یکپارچگی است، نه تعداد نمادهای زنده تأییدشده. هیچ گزارش یا پاسخ قبلی نباید این اعداد را به پوشش ۱۹ نماد تعبیر کند.
- وضعیت ماژول ۱۱ پس از این شاهد: **PARTIAL**. فقط وضعیت UI انتخاب نماد ثبت شده؛ دسترسی زنده با HTTP قابل مشاهده، quote/history هم‌تاریخ، تازگی بازار و تطبیق مستقل همچنان به شواهد مستقل نیاز دارند.



## تکمیل سخت‌گیری هشدار و فراداده تاریخچه — ۱۷ دسامبر ۲۰۲۶

این الحاقیه، وضعیت کد پس از سخت‌گیری تازه‌بودن قیمت در ماژول ۱۱ و افزودن فراداده صریح در ماژول ۱۶ را ثبت می‌کند. این تغییرات در شاخه PR باقی مانده‌اند و به main یا Production منتقل نشده‌اند.

### ماژول ۱۱ — گیت تازه‌بودن قیمت و هشدار
- پیاده‌سازی مشترک `market-freshness-v111.js` اکنون در `app.js`، صفحه تشخیص `market-connectivity-test.html` و probeهای Node استفاده می‌شود؛ wrapper تستی فقط همان پیاده‌سازی را صادر می‌کند و منطق دومی وجود ندارد.
- هشدار صوتی/ارتعاشی قیمت تکی فقط در صورت تحقق هم‌زمان این شروط مجاز است:
  1. روز بازار با تاریخ جاری تهران برابر باشد؛
  2. زمان جاری داخل جلسه عادی شنبه تا چهارشنبه، ۰۹:۰۰ تا ۱۲:۳۰ تهران باشد؛
  3. زمان آخرین معامله معتبر و داخل همان جلسه باشد؛
  4. آخرین معامله حداکثر ۱۵ دقیقه قبل ثبت شده باشد؛
  5. قیمت و تاریخ با آخرین رکورد یکتای تاریخچه همان نماد تطبیق داشته باشند.
- همین گیت تازه‌بودن قبل از درخواست تاریخچه و قبل از هشدار در مسیر `verifyWatchQuote` نیز اعمال شده است؛ خارج از جلسه یا با زمان مفقود/قدیمی، هیچ هشدار صادر نمی‌شود.
- این تغییر، یادداشت قدیمی‌تر همین ممیزی را که گیت ۱۵ دقیقه‌ای را فقط در diagnostic می‌دانست، برای کد فعلی supersede می‌کند. گیت کد اکنون سخت‌گیرانه است، اما به علت عدم دسترسی زنده هنوز PASS عملیاتی محسوب نمی‌شود.

### ماژول ۱۶ — واحد، مبنا و منشأ تاریخچه
- رابط تحلیل تاریخچه، ورودی‌های صریح واحد قیمت (`RIAL/TOMAN`)، مبنای قیمت (`RAW/ADJUSTED/CAPITAL_ONLY/TOTAL_RETURN`) و منبع/نام فایل دارد.
- سرستون‌های صریح `close_rial` و `close_toman` (از جمله CSV نقل‌قول‌شده، جداکننده نقطه‌ویرگول و tab) واحد را تشخیص می‌دهند؛ سرستون عمومی `close` عمداً واحد را حدس نمی‌زند.
- انتخاب واحد، مبنا و منبع صرفاً metadata یا اظهار کاربر است و در خروجی با وضعیت «اعلام‌شده، اما تأیید مستقل نشده» نمایش داده می‌شود. هیچ‌یک به‌عنوان attestation مستقل، اصالت فایل یا مبنای تعدیل تلقی نمی‌شود.
- تغییر داده یا فراداده، نمودار و نتیجه قبلی را باطل می‌کند. پس از ورود فایل، مبنا تا اعلام صریح کاربر نامشخص می‌ماند؛ داده نمایشی نیز با منشأ ساختگی مشخص می‌شود.
- parser همچنان CSV دارای فقط `Adj Close` را به‌عنوان قیمت خام نمی‌پذیرد و در صورت وجود هر دو ستون، `Close` صریح را انتخاب می‌کند. خروجی صرفاً توصیفی است و سیگنال معاملاتی تولید نمی‌کند.

### بررسی منبع عمومی TSEDB
- برای بررسی یک مسیر رسمی جایگزین، فقط یک درخواست GET محدود و بدون credential به صفحه عمومی `https://www.tse.ir/tsedb/main-page` اضافه شد؛ هیچ حساب، دانلود داده، پرداخت یا درخواست نوشتنی انجام نشد.
- نتیجه اجرا: run `50036802409`، artifact `17108035204`، زمان `2026-12-17T10:58:39.932Z`؛ خطای `TimeoutError` و بدون HTTP status یا پاسخ HTML. بنابراین schema، فیلد قیمت، واحد، بازه تاریخی و شرایط استفاده قابل تأیید نشدند.
- این پورتال فعلاً فقط یک candidate برای بررسی دستی است؛ تا دریافت داده واقعی و تطبیق منشأ، مرجع مستقل قیمت محسوب نمی‌شود. نتیجه timeout نیز CORS را اثبات نمی‌کند.

### کنترل‌های ایزوله کد
- syntax check محتوای جاری ۱۱ فایل JavaScript/CommonJS و اسکریپت inline صفحه تشخیص: **12/12 OK**.
- قراردادهای parser، تشخیص واحد، freshness تهران و probe فقط‌خواندنی در harness ایزوله V8: **23 PASS / 0 FAIL**.
- آزمون‌های integration ماژول‌های ۱۱/۱۶ در harness ایزوله V8: **14 PASS / 0 FAIL**.
- مجموع قراردادهای اجراشده در harness: **37 PASS / 0 FAIL**. این اعداد، اجرای GitHub Actions یا پذیرش live/device نیستند. تمام ۱۸ اجرای PR-triggered مربوط به HEAD فعلی در GitHub هنوز `queued` هستند؛ نتیجه CI هنوز در دسترس نیست.

### تصمیم پذیرش به‌روز
- زیرمعیار کد ماژول ۱۱، گیت تازه‌بودن و fail-closed هشدار: **PASS (code-level)**؛ دریافت واقعی quote/history، تطبیق same-day، دسترسی منبع و پذیرش فیزیکی گوشی: **BLOCKED / NOT VERIFIED**.
- زیرمعیار کد ماژول ۱۶، CSV chronology، تشخیص واحد صریح، نمایش مبنا/منبع و invalidation نتیجه قدیمی: **PASS (code-level)**؛ منشأ مستقل داده و attestation مبنای Raw/Adjusted: **BLOCKED / NOT VERIFIED**.
- وضعیت کلی هر دو ماژول همچنان **PARTIAL** است؛ هیچ داده زنده یا مرجع مستقلی جعل یا از روی snippet جست‌وجو استنتاج نشده است.
- تصمیم معماری issue `#253` پابرجاست: اتصال عملیاتی Fundai و هرگونه credential/budget تا پس از اولین انتشار و مجوز صریح مالک شروع نمی‌شود. این PR فقط کد اعتبارسنجی/ایمنی و تشخیص read-only را تغییر می‌دهد.
- PR #304 همچنان OPEN / DRAFT / NOT MERGED است؛ main، Worker مستقرشده و Production بدون تغییر هستند.


## ثبت پذیرش نهایی کد و شواهد شبکه — HEAD مورخ ۱۷ دسامبر ۲۰۲۶

### شاخه و وضعیت PR
- PR #304: **OPEN / DRAFT / NOT MERGED**؛ HEAD: `08ec6f86b0883c87bdbbb53f92f0393e6afc614c`.
- Base SHA: `001b61fb1657c3d4403d0bfdfcc25786c479fb27`. GitHub وضعیت mergeable را true گزارش کرد؛ review تأییدشده (APPROVED) وجود ندارد.
- اجرای PR-triggered Actions روی همین HEAD: **19/19 SUCCESS**؛ صفر failure، صفر queued و صفر in_progress.
- Smoke run: `50082805250`؛ jobهای `smoke`، `browser` و `module-3-live-three-mode` هر سه موفق شدند. اجرای `tests/browser.cjs` نیز موفق بود؛ بخش quote با تاریخ ثابت چهارشنبه و ساعت ۱۱:۰۰ تهران و پاسخ‌های mock اجرا شد، نه با داده زنده.
- در job اصلی smoke:
  - market-data-quality + app integration + after-close: **40 PASS / 0 FAIL**؛
  - public market-history v113: **7 PASS / 0 FAIL**؛
  - market-validation: **6 سناریو PASS**؛
  - Tehran freshness: **2 PASS / 0 FAIL**؛ Tehran market-date: **3 PASS / 0 FAIL**؛
  - Worker live contract: **5 PASS / 0 FAIL**؛
  - watchlist portfolio sync: **7 PASS / 0 FAIL**.
- در workflow تشخیص TSETMC/TSEDB، قرارداد probe محدود و فقط‌خواندنی **2 PASS / 0 FAIL** شد. این PASS فقط صحت قرارداد و کنترل‌های probe را ثابت می‌کند، نه دسترسی یا دریافت داده از پورتال.
- Android debug APK و Worker build verification موفق شدند؛ APK صرفاً TEST-ONLY است و هیچ deploy جدیدی انجام نشد.

### شواهد زنده روی همین HEAD
- Direct CDN artifact: run `50082805250`، artifact `17129102491`، زمان `2026-12-17T15:01:47.381Z`:
  - `UNVERIFIED_NETWORK`؛ `UND_ERR_CONNECT_TIMEOUT`، بدون HTTP status.
- Worker artifact: همان run، artifact `17131010929`، زمان `2026-12-17T15:01:47.732Z`:
  - `UNVERIFIED_WORKER_UPSTREAM_NETWORK`؛ HTTP 502، کد `UPSTREAM_NETWORK_ERROR`، مرحله `instrument-search`.
  - telemetry نسخه مستقرشده `UNAVAILABLE_OR_LEGACY` است؛ علت دقیق upstream از این پاسخ قابل استخراج نیست.
- Browser-origin artifact: run `50082805133`، artifact `17129822042`، زمان `2026-12-17T15:02:02.039Z`:
  - `UNVERIFIED_BROWSER_TIMEOUT`؛ Node با `UND_ERR_CONNECT_TIMEOUT` و مرورگر با `TimeoutError / signal timed out` متوقف شدند.
  - `consoleErrors=[]`، `failedRequests=[]` و `corsConsoleEvidence=false`؛ بنابراین CORS failure اثبات نشده است.
- TSEDB artifact: همان run، artifact `17130052041`، زمان `2026-12-17T15:01:50.466Z`:
  - یک GET محدود به صفحه عمومی رسمی `https://www.tse.ir/tsedb/main-page` با `UNVERIFIED_NETWORK_TIMEOUT` پایان یافت؛ HTTP status و HTML دریافت نشد. schema، واحد، مبنای قیمت، بازه تاریخی و شرایط استفاده قابل تأیید نیستند.
- Module 3 live artifact `17131100644` نیز `INSUFFICIENT_EVIDENCE` ثبت کرد؛ دریافت TSETMC از CDN و CDN10 در آن اجرا ناموفق بود. این نتیجه جایگزین پذیرش ماژول ۱۱ نیست.

### وضعیت نهایی ماژول‌ها
- Module 11:
  - **PASS (code-level)** برای تطبیق هویت نماد، اعتبارسنج تاریخچه، مقایسه quote/history، گیت تاریخ جاری تهران، جلسه شنبه تا چهارشنبه ۰۹:۰۰ تا ۱۲:۳۰، زمان آخرین معامله داخل همان جلسه و حداکثر ۱۵ دقیقه تازگی، و fail-closed بودن هشدار قیمت تکی و watchlist.
  - **PARTIAL / NOT VERIFIED (operational)**؛ CDN مستقیم timeout می‌دهد، Worker از upstream خطای 502 می‌گیرد، مرورگر timeout دارد و CORS اثبات نشده است. پذیرش روی گوشی فیزیکی نیز انجام نشده است.
- Module 16:
  - **PASS (code-level)** برای تاریخ و ترتیب زمانی، یکتایی و اعتبار قیمت‌ها، CSV quoted و تطبیق تعداد ستون‌ها، رد Adj Close به‌عنوان Close خام، تشخیص واحد فقط از سرستون صریح Rial/Toman، و نمایش مبنا/منبع به‌صورت metadata اظهارشده و تأییدنشده. تغییر ورودی یا metadata نتیجه و نمودار قبلی را باطل می‌کند.
  - **PARTIAL / NOT VERIFIED (data provenance)**؛ واحد، منبع و مبنای Raw/Adjusted هیچ فایل یا منبع مستقلی attestation نشده‌اند. برای تاریخچه TSETMC نیز مبنا عمداً UNKNOWN باقی می‌ماند. تحلیل همچنان توصیفی است و نباید سیگنال معاملاتی تلقی شود.
- نتیجه: هر دو ماژول از نظر تغییرات کد و CI این HEAD تکمیل و آزمون شده‌اند، اما پذیرش عملیاتی و داده‌ای هر دو **PARTIAL** می‌ماند؛ timeout یا سبز بودن CI به معنی تأیید quote/history نیست.
- PR #304 همچنان Draft می‌ماند تا دسترسی مجاز به منبع، قرارداد رسمی REST، تطبیق مستقل داده و پذیرش واقعی دستگاه فراهم شود. هیچ merge، تغییر main، deploy Worker یا Production و هیچ تغییر سفارش/سبد انجام نشده است.


## افزوده ممیزی مستقل — HEAD جاری PR #304 در ۱۷ دسامبر ۲۰۲۶، ساعت ۱۵:۰۵ UTC

این افزوده، snapshotهای قدیمی‌تر همین سند را برای HEAD جاری PR به‌روزرسانی می‌کند. هیچ کد اجرایی در این تغییر مستنداتی عوض نشده است.

### شناسه و وضعیت دقیق مخزن
- Repository: `Raminhashemi1/sahamban`
- Base: `main` — `001b61fb1657c3d4403d0bfdfcc25786c479fb27`
- PR: `#304` — `OPEN / DRAFT / NOT MERGED`
- Branch: `feat/modules-11-16-market-data-validation-v1`
- HEAD بررسی‌شده: `928b1b48b5e0bf24c001057a457f029155018176`
- مقایسه با main: `ahead_by=136`, `behind_by=0`; تعداد فایل‌های تغییرکرده در PR: 29.
- اجرای PR-triggered Actions روی همین HEAD: `19/19 SUCCESS`. این عدد تعداد workflow run است، نه تعداد نمادهای بازار.
- Smoke run: `50083609138`; jobهای اصلی smoke، browser و module-3-live-three-mode موفق شدند.
- در job اصلی smoke:
  - market-data-quality + app integration + after-close: **40 PASS / 0 FAIL**؛
  - market-history v113: **7 PASS / 0 FAIL**؛
  - market-validation: **6 PASS**؛
  - Tehran freshness: **2 PASS / 0 FAIL**؛
  - Tehran market-date: **3 PASS / 0 FAIL**؛
  - Worker live contract: **5 PASS / 0 FAIL**؛
  - watchlist portfolio sync: **7 PASS / 0 FAIL**.
- Android debug build و browser workflow موفق‌اند؛ APKهای تولیدشده TEST-ONLY هستند و جایگزین پذیرش گوشی واقعی نیستند.

### شواهد زنده روی همین HEAD
- Direct CDN، artifact `17129468639`، زمان `2026-12-17T15:05:24.039Z`:
  - `UNVERIFIED_NETWORK`
  - `UND_ERR_CONNECT_TIMEOUT`
  - HTTP status دریافت نشده است.
  - نماد آزمون: فولاد؛ منبع: `https://cdn.tsetmc.com/api`.
- Worker، artifact `17129468633`، زمان `2026-12-17T15:05:24.294Z`:
  - `UNVERIFIED_WORKER_UPSTREAM_NETWORK`
  - HTTP 502 / `UPSTREAM_NETWORK_ERROR`
  - مرحله شکست: `instrument-search`
  - telemetry نسخه مستقرشده `UNAVAILABLE_OR_LEGACY` است؛ علت دقیق upstream قابل تعیین نیست.
- Browser-origin، artifact `17129697766`، زمان `2026-12-17T15:05:48.337Z`:
  - `UNVERIFIED_BROWSER_TIMEOUT`
  - Node: `UND_ERR_CONNECT_TIMEOUT`
  - Browser: `TimeoutError / signal timed out`
  - `consoleErrors=[]`, `failedRequests=[]`, `corsConsoleEvidence=false`.
  - این شواهد CORS failure را اثبات نمی‌کنند.
- TSEDB، artifact `17129968224`، زمان `2026-12-17T15:05:35.939Z`:
  - GET محدود و فقط‌خواندنی به `https://www.tse.ir/tsedb/main-page`
  - `UNVERIFIED_NETWORK_TIMEOUT`؛ HTTP status و HTML دریافت نشد.
  - schema، واحد، مبنای قیمت، پوشش تاریخی، شرایط دسترسی و هزینه از این اجرا قابل تأیید نیستند.

### وضعیت پذیرش ماژول‌ها
- **Module 11 — PARTIAL**
  - PASS در سطح کد برای انتخاب هویت دقیق نماد، اعتبارسنجی سخت‌گیرانه تاریخچه، کنترل تاریخ/قیمت تکراری و نامعتبر، تطبیق quote/history و گیت هشدار با تاریخ تهران و معامله حداکثر ۱۵ دقیقه قبل.
  - PARTIAL در سطح عملیاتی: دریافت زنده از CDN timeout، مسیر Worker با 502 و مرورگر با timeout روبه‌رو است. CORS اثبات نشده و پذیرش کامل روی گوشی واقعی انجام نشده است.
- **Module 16 — PARTIAL**
  - PASS در سطح کد برای chronology، تاریخ یکتا، قیمت مثبت، CSV quoted، تطبیق تعداد ستون‌ها، رد Adj Close به‌عنوان Close خام و تشخیص واحد فقط از header صریح.
  - PARTIAL در سطح منشأ داده: واحد، منبع و مبنای RAW/ADJUSTED/CAPITAL_ONLY/TOTAL_RETURN هنوز از مرجع مستقل تأیید نشده‌اند. metadata واردشده توسط کاربر attestation محسوب نمی‌شود.
  - خروجی همچنان صرفاً توصیفی است؛ تا تأیید مبنای قیمت، سیگنال معاملاتی معتبر نباید صادر شود.

### منابع مستقل جدید برای بررسی، بدون فعال‌سازی یا هزینه
1. **وب‌سرویس REST رسمی TSETMC:** اعلام عمومی شرکت مدیریت فناوری بورس تهران می‌گوید نسخه REST منتشر شده، هر دو سرویس قدیمی و جدید تا اطلاع ثانوی پشتیبانی می‌شوند و توسعه‌های جدید روی REST انجام خواهد شد. راهنمای معرفی‌شده: `https://api.tsetmc.com/docs/`. این مستندات در محیط این ممیزی قابل دریافت نبودند؛ هیچ endpoint یا schema از روی منابع reverse-engineered حدس زده نشود.
2. **پایگاه داده رسمی بورس تهران (TSEDB):** اطلاعیه رسمی بورس تهران دسترسی مستقیم به بیش از ۲۳۰۰ متغیر در دسته‌هایی شامل متغیرهای قیمت و بنیادی را اعلام می‌کند: `https://www.tse.ir/tsedb/main-page`. این منبع candidate مناسبی برای تطبیق مستقل است، اما تا دریافت یک فایل/پاسخ واقعی، بررسی schema و مشخص‌شدن واحد، مبنا و شرایط دسترسی، مرجع عددی پذیرفته‌شده نیست.
3. **سرویس داده‌ای رایان بورس (سدرا):** خبر منتشرشده به نقل از سنا، API ساختاریافته و ثبت‌نام/فعال‌سازی از وب‌سایت رایان بورس را معرفی می‌کند. دریافت رایگان داده برای پژوهشگران، استادان و دانشجویان از مسیر درخواست رسمی به مدیریت پژوهش سازمان بورس ذکر شده است؛ رایگان‌بودن برای استفاده عمومی/تجاری تأیید نشده است. هیچ حساب، credential، درخواست رسمی یا سرویس پولی فعال نشده است. منبع: `https://jeebnews.com/fa/news/166383/`.
4. **محدودیت‌های CODAL:** توضیح منتشرشده به نقل از سنا، تداوم دسترسی عمومی و در عین حال محدودیت درخواست‌های ماشینی پرتکرار و نمایش موردی CAPTCHA را اعلام می‌کند. مسیر مستقیم باید با نرخ درخواست محدود و احترام به 403/429 کار کند؛ bypass یا retry تهاجمی مجاز نیست. منبع: `https://dailyfeed.ir/news/`.

### اقدامات بعدی مبتنی بر شواهد
1. مستند رسمی REST TSETMC از مسیر قابل دسترس دریافت و قرارداد جست‌وجو، quote و history با endpoint جاری مقایسه شود؛ تا آن زمان مهاجرت یا حدس endpoint انجام نشود.
2. برای TSEDB یا SADRA، فقط پس از تأیید شرایط دسترسی و بدون هزینه/credential تأییدنشده، یک نمونه خام برای فولاد دریافت شود؛ فایل/پاسخ، timestamp، schema، واحد، basis، منبع و SHA-256 نگهداری و با TSETMC تطبیق داده شود.
3. پذیرش فیزیکی Module 11 باید quote و history هم‌تاریخ و تازگی معامله را روی دستگاه واقعی نشان دهد؛ تصویر صرفِ انتخاب نماد و InsCode کافی نیست.
4. تا دریافت مرجع مستقل و تطبیق بازتولیدپذیر، وضعیت هر دو ماژول PARTIAL باقی بماند.

### محدودیت تغییرات
- این افزوده فقط مستندات PR #304 را به‌روز می‌کند.
- هیچ کد اجرایی، main، Worker مستقرشده یا Production تغییر نکرده است.
- هیچ PR ادغام نشده، هیچ deploy انجام نشده و هیچ هزینه/زیرساخت پولی یا credential جدیدی فعال نشده است.
### Addendum — 2026-12-17 acceptance-only corrections (PR #304)
- Commit 6948696ab88b8861fe01c11db0998764255e354f invalidates the previously selected InsCode and clears the result selection when the user edits the symbol name. The previous quote status is explicitly marked as no longer attributable to the new symbol.
- The same commit makes the existing CSV parser reject multiple closing-price columns with PRICE_CSV_AMBIGUOUS_CLOSE_COLUMNS. Unit detection now returns UNKNOWN when both RIAL and TOMAN headers are present; it no longer labels a TOMAN-first/RIAL-second CSV as RIAL while parsing the first column.
- Regression coverage added to the existing market-data unit/integration tests. The browser test input order was corrected in commit bf0be1711a6951b4a27aca1f6bf584e314663f90 to follow the valid symbol-then-InsCode workflow; this is a test-sequence correction, not a feature addition.
- On bf0be1711a6951b4a27aca1f6bf584e314663f90, the existing PR check suite completed with 21 successes, 2 intentionally skipped manual Cloudflare deployment/probe checks, 0 failures and 0 in-progress checks. The combined market-data unit/integration group reported 42/42 passing; smoke, Chromium browser, WebKit mobile proxy, mocked-market browser and diagnostic-safety checks passed.
- These CI results establish software regression status only. They do not establish live market-data acceptance or physical-device field acceptance.
- Latest read-only external artifacts:
  - TSETMC CDN: UNVERIFIED_NETWORK / UND_ERR_CONNECT_TIMEOUT.
  - Existing Worker: HTTP 502 / UPSTREAM_NETWORK_ERROR.
  - Browser-origin TSETMC: UNVERIFIED_BROWSER_TIMEOUT; no console or failed-request evidence establishes CORS as the cause.
  - TSEDB public portal live probe: UNVERIFIED_NETWORK_TIMEOUT; a manually exported TSEDB XLSX workbook was nevertheless received locally on 17 Dec and fingerprinted. Its official provenance and price basis remain unverified.
  - Module 3 three-mode run: INSUFFICIENT_EVIDENCE; no event windows or attestation produced in this run.
- Module 11 and Module 16 remain PARTIAL. The code-level input/CSV defects above are corrected, but a TSEDB aggregate history workbook has been received and structurally checked, but it is not yet an accepted independent numeric reference; its unit/basis and cross-field discrepancies remain unresolved. No trading signal is authorized.
- PR #304 remains Draft and open. At the 2026-12-18 check, main HEAD is deaa09f305e074dd0a6e8c819d1d667772ac816f. No PR was merged, no deployment was performed, and no paid infrastructure or credentials were activated.


## Addendum — 2026-12-18: Module 16 TSEDB XLSX ingestion

### Workbook evidence (local file; not committed to Git)

- File: TSDBtablereport.xlsx; size 258,759 bytes; SHA-256 dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5.
- The binary remains local to the working session. data/market/folad/README.md records the expected path and fingerprint; the workbook itself is not in Git.
- Structural validation: 4,040 dated rows, 4,040 unique dates, no blank date or duplicate-date records; Jalali range 1387/09/16 through 1405/09/24 (Gregorian keys 20081206 through 20261215).
- 3,936 rows contain positive trade count, volume and value; 104 rows have all three activity fields zero. Those 104 non-trading rows are retained in the parsed evidence but excluded from the technical-indicator input.
- Last traded session 1405/09/24 / 20261215: close 5,950, last 5,990, first 5,790, high 5,990, low 5,760, value 9,867,850,572,880, volume 1,657,285,096, trade count 23,468. The workbook's unit and price basis are not independently attested.
- On the 3,936 traded closes, descriptive calculations reproduce SMA20 5,678, SMA50 4,931 and RSI14 63.36. These are calculation checks only, not a trading signal or proof of predictive performance.
- 285 traded rows have a closing value outside the same-row high/low interval. This is surfaced as a cross-field discrepancy, not silently corrected or treated as proof of a particular adjustment convention. The 104 non-trading rows are excluded from this count because their intraday high/low fields are zero.
- The file contains aggregate market activity only. It has no buyer/seller حقیقی/حقوقی classification and cannot establish net real-money flow or “smart money”.

### Module 16 implementation on PR #304 branch

- market-history-xlsx-v1.js imports the TSEDB workbook locally through the existing bounded XLSX preview parser. It enforces symbol identity, unique valid dates, required columns, safe integer activity values, consistent zero/non-zero trade statistics, and formula-cell rejection.
- The shared XLSX parser now accepts explicit bounded scan limits up to 50,000 cells; default CODAL preview limits remain unchanged. The TSEDB adapter uses a 5 MiB file limit, 5,000-row limit and 50,000-cell scan limit.
- Jalali slash/hyphen dates are validated and converted to Gregorian YYYYMMDD keys so chronology and TSETMC dates can be compared without mixing Jalali and Gregorian lexical order. Ambiguous eight-digit Jalali-looking dates are rejected.
- The Module 16 UI accepts CSV and TSEDB XLSX. It uses only traded sessions for SMA/RSI calculations and reports all-row/traded/no-trade counts, last-session aggregate values and close-vs-range discrepancies.
- Unit and price basis remain UNKNOWN; origin remains unverified; independentReference=false, tradingSignalsEnabled=false and financialEvidence=INSUFFICIENT_EVIDENCE. The import is local-only; it does not upload the workbook or persist it to browser storage.
- A 4,040-row synthetic XLSX regression exercises the 50,000-cell bounded parser path, alongside Jalali-date, wrong-symbol, duplicate-date, inconsistent-activity and formula-cell tests. CI status is pending until the workflow run completes.

### Relationship to Module 11

- The workbook's final session is 2026-12-15; it corroborates the history endpoint's last published session but does not close the freshness gap against the 2026-12-16 quote observed in the earlier Module 11 probe.
- The prior live TSETMC/WebGW diagnostic ended in a network timeout. It is not repeated here because no network path or source condition changed. Module 11 remains PARTIAL: the app must continue to distinguish quote date from history date and fail closed when they are not aligned.
- No new live market probe, CODAL provenance claim, production signal, merge or deployment is implied by this workbook import.


## Addendum — 2026-12-18: current Module 11/16 validation

### Repository and CI snapshot
- Main HEAD at this check: `deaa09f305e074dd0a6e8c819d1d667772ac816f`.
- PR #304 branch HEAD: `96093d3a674ca84d107dbb8f9bdf4a5efff723d6`.
- Current PR-head Actions: **19/19 workflows SUCCESS**, zero failures, zero queued or in-progress runs.
- The Smoke job's combined market-data quality, app integration, TSEDB XLSX, CODAL XLSX preview and after-close suite passed **61/61**. The watchlist integration regression passed **7/7**; Browser, WebKit and Module 3 jobs also passed.
- Two stale static-test assertions were corrected without changing runtime behavior: the market-data integration test now accepts the current service-worker cache generation, and the watchlist test verifies that the asset versions referenced by `index.html` are exactly the ones precached by `sw.js`, instead of hard-coding older app/validator versions.
- These results establish code and regression-test status only. They do not establish live TSETMC access, source provenance, price basis, or physical-device acceptance.

### Local TSEDB workbook — independent structural recheck
- Input: `TSDBtablereport.xlsx`; 258,759 bytes; SHA-256 `dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5`. The binary remains local to the working session and is not committed to Git.
- Read-only workbook inspection confirms 4,040 data rows, 4,040 unique dates, no blank dates, 104 rows with zero value/count/volume, and 3,936 traded rows. No partial zero/non-zero activity combinations were found.
- The 285 traded rows where closing price falls outside the same-row high/low interval split into **108 below the low** and **177 above the high**. First-trade and last-trade prices remain inside the high/low interval for all 3,936 traded rows. This isolates the anomaly to the closing-price field; it does not identify whether the cause is adjustment convention, field semantics, or a source-data issue. Do not silently normalize these rows or infer a price basis.
- The last traded row remains 1405/09/24 (Gregorian key 20261215): close 5,950; last 5,990; first 5,790; high 5,990; low 5,760; value 9,867,850,572,880; volume 1,657,285,096; trade count 23,468.
- Recalculation over the 3,936 traded closes reproduces SMA20 **5,678**, SMA50 **4,931**, and RSI14 **63.3625** (displayed as 63.36). These are descriptive calculation checks only.
- The workbook remains aggregate-only, with no حقیقی/حقوقی buyer/seller split. Unit, Raw/Adjusted/Capital-Only/Total-Return basis, official-origin attestation, and independent numeric reference remain **UNKNOWN / NOT ATTESTED**. `independentReference=false` and `tradingSignalsEnabled=false` remain mandatory.

### Latest bounded external diagnostics
- Official TSEDB landing-page probe, artifact `17201988669`, checked at `2026-12-18T06:37:35Z`: `UNVERIFIED_NETWORK_TIMEOUT`; no HTTP response, schema or export was received.
- TSETMC browser-origin probe, artifact `17202540333`, checked at `2026-12-18T06:37:47Z`: `UNVERIFIED_BROWSER_TIMEOUT`; Node reported `UND_ERR_CONNECT_TIMEOUT`, browser reported `TimeoutError`, with no console errors, no failed requests and `corsConsoleEvidence=false`. This does not establish a CORS defect.
- These are the latest available bounded probes. Do not repeat them unless a genuinely different permitted network path becomes available.

### Updated disposition
- **Module 11 — PARTIAL:** shared identity, history-quality, same-day quote/history and Tehran-session freshness code is covered by passing tests. The app and watchlist alert paths now require the current Tehran trading date, regular session, a valid last-trade time no more than 15 minutes old, and a matching same-day history record. Live quote/history access and physical-device quote/freshness acceptance remain unverified.
- **Module 16 — PARTIAL:** strict CSV and local TSEDB XLSX parsing, Jalali date normalization, traded-session filtering and fail-closed provenance are covered by passing tests. The workbook is structurally usable for descriptive analysis, but its unit, price basis, official origin and independent numeric corroboration remain unverified.
- PR #304 remains **OPEN / DRAFT / NOT MERGED**. No Worker deployment, Production deployment, main-branch change, paid infrastructure or credential activation occurred.


## Addendum — 2026-12-18: reject ambiguous CSV date headers

- The shared Module 16 CSV validator previously selected the first matching date alias when a CSV contained more than one recognized date column. It now rejects this input with `PRICE_CSV_AMBIGUOUS_DATE_COLUMNS` instead of silently choosing one and risking a different chronology.
- Added a regression using a real two-row CSV with both `date` and `marketdate` headers. The test uses an actual newline separator.
- Latest executable code head: `714cead60be481dbc3dcf29ae3e82ee91c46d984`. All **19/19** PR-triggered Actions workflows completed successfully. The combined market-data quality, app integration, TSEDB XLSX, CODAL XLSX preview and after-close suite passed **62/62**; the watchlist integration regression passed **7/7**. Smoke, Browser, WebKit and Module 3 jobs all passed.
- This is a validation-hardening change only. It does not change the unit/basis/origin attestation policy or enable trading signals.
- Module 11 and Module 16 remain **PARTIAL** for the external-evidence reasons above. PR #304 remains OPEN / DRAFT / NOT MERGED; no Worker or Production deployment occurred.


## Addendum — 2026-12-18: TSEDB closing-price field mapping and Module 11 boundary regressions

### Module 16 — unit and raw-close field semantics

- Re-inspected the local `TSDBtablereport.xlsx` (SHA-256 `dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5`): 4,040 dated rows; 3,936 traded rows; 104 no-trade rows; 4,040 unique dates.
- The closing-price column maps to **RIAL / RAW** for this recognized TSEDB schema. "RAW" here means the official daily closing-price field, not a corporate-action-adjusted or total-return series. It is not the same field as last traded price.
- Three public secondary-display checks match the workbook after the expected RIAL→TOMAN ÷10 conversion:
  - 1399/08/18: workbook close 12,040 RIAL vs. Bourseeye 1,204 TOMAN; volume 4,022,542 and trade count 1,530 match.
  - 1403/03/09: workbook close 4,803 RIAL (480.3 TOMAN) vs. Bourseeye display 480 TOMAN; volume 20,617,493 and trade count 706 match.
  - 1405/09/24: workbook close 5,950 RIAL vs. Bourseeye 595 TOMAN; volume 1,657,285,096 and trade count 23,468 match.
- Bourseeye labels these tables "real / unadjusted" and identifies TSETMC as its market-data source. These matches support the unit and field mapping, but **do not constitute an independent upstream reference** because the secondary display identifies TSETMC as its source. `originVerified=false` and `independentReference=false` remain unchanged.
- The 285 traded rows whose closing price lies outside same-row high/low (108 below, 177 above) are not automatically invalid. TSETMC's official closing-price mechanism incorporates base-volume weighting; it can differ from the prices actually traded during that session. The 1399/08/18 and 1403/03/09 cross-checks show the same pattern in Bourseeye's unadjusted display. The app now describes these as observations, not data errors, and never normalizes them away.
- The parser now returns `unit=RIAL`, `basis=RAW`, and explicit field-semantics evidence for this recognized schema. It continues to return `originVerified=false`, `independentReference=false`, `tradingSignalsEnabled=false`, and `financialEvidence=INSUFFICIENT_EVIDENCE`.
- Module 16 test coverage now includes: recognized RIAL/RAW mapping; close-outside-range acceptance without row rejection; Jalali date normalization; duplicate/invalid dates; formula-cell rejection; wrong-symbol rejection; and bounded 4,040-row XLSX import.

### Module 11 — Tehran freshness boundaries

- Added exact-boundary regressions for a trade exactly 15 minutes old (accepted), 15 minutes and 1 second old (rejected), a future last-trade timestamp (rejected), the inclusive 09:00 Tehran session start, the pre-open 08:59:59 rejection, and the exclusive 12:30 session end.
- The shared freshness implementation remains fail-closed and is used by single-quote and watchlist alert paths. No live quote is promoted to verified until the quote and same-day history are actually retrieved and reconciled.

### Current acceptance state

- Module 11 remains **PARTIAL**: code-level freshness gates and regression coverage pass; direct live quote/history access and physical-device quote/freshness evidence remain blocked.
- Module 16 is **PARTIAL**: unit and raw-close field mapping are now supported by three cross-published row matches; official file-origin attestation and an independent upstream numeric reference remain open. No adjusted/total-return series is inferred.
- No new API key, account, paid credit, proxy, Worker deployment, Production deployment, or main-branch change was created or activated.


## Addendum — 2026-12-18: latest integrated verification and external blockers

### Executable code head and regression results
- Executable code head: `ee32673830790e6acd6f9aca9600fb10ed170e75`.
- PR-triggered GitHub Actions: **19/19 workflows SUCCESS**, zero failed workflows.
- Module 11/16 quality + app integration + TSEDB XLSX + CODAL XLSX preview + after-close suite: **64/64 PASS**.
- Direct quote/history application validation: **7/7 PASS**, including same-day price/date mismatch, stale/future last-trade time, outside-session trade time, and request failure.
- Tehran freshness boundary regression: **PASS** for exactly 15 minutes, 15m01s, future timestamp, 09:00 inclusive start, 08:59:59 pre-open rejection and 12:30 exclusive end.
- Browser, WebKit and Module 3 CI jobs succeeded. These are code/browser proxy checks; they do not prove live TSETMC data acceptance.

### Latest read-only external diagnostics
- TSEDB official landing page artifact `17203986358`, checked `2026-12-18T07:03:32Z`: `UNVERIFIED_NETWORK_TIMEOUT`, no HTTP response or export.
- TSETMC browser-origin artifact `17203591556`, checked `2026-12-18T07:03:44Z`: `UNVERIFIED_BROWSER_TIMEOUT`; Node `UND_ERR_CONNECT_TIMEOUT`, browser `TimeoutError`, no console errors, no failed requests and `corsConsoleEvidence=false`. Do not classify this as a proven CORS failure.
- TSETMC direct quote/history artifact `17202723860`, checked `2026-12-18T07:02:59Z`: `UNVERIFIED_NETWORK`, `UND_ERR_CONNECT_TIMEOUT`, no HTTP status.
- Existing Worker artifact `17202818658`, checked `2026-12-18T07:02:59Z`: HTTP 502 `UPSTREAM_NETWORK_ERROR` at instrument search; `workerDiagnostics=UNAVAILABLE_OR_LEGACY`.
- These are bounded read-only diagnostics. No new proxy, account, API key, credential, paid credit or Worker deployment was created.

### Updated disposition
- **Module 11 — PARTIAL:** code and regression acceptance PASS; direct live quote/history, current-session reconciliation and physical-device quote/freshness acceptance remain unverified because the available network paths time out or return upstream 502.
- **Module 16 — PARTIAL:** recognized TSEDB schema maps to RIAL / RAW closing-price semantics and is cross-checked against three published TSETMC-derived rows. The third-party display uses TSETMC as its source, so it is not an independent upstream reference. Official origin attestation and an independent upstream numeric reference remain open.
- PR #304 remains **OPEN / DRAFT / NOT MERGED**. No `main` change, Worker deployment or Production deployment was made.


## Addendum — 2026-12-18: alternate public-source probe

### New bounded read-only diagnostic
- Added `tests/live-broker-market-connectivity.cjs` to the PR smoke workflow. It probes fixed, public, read-only endpoints only; it creates no session, does not submit orders, uses no credentials/API keys/proxies, and caps each request at 12 seconds.
- TSE web gateway endpoints `MarketWatchCash/fa` and `MarketDate/fa` returned `UND_ERR_CONNECT_TIMEOUT` in the CI runner. This does not establish that the endpoints are unavailable from an Iranian user network.
- Agah Research returned HTTP 200 for its public stock-list, stock-card, overview and trade-history endpoints in one bounded run. The exact instrument identity was `فولاد / IRO1FOLD0001`. The quote response reported last price **5,880 Rial**, closing price **6,000 Rial**, and `lastTradeDateTime=2026-12-16T00:00:00`. The midnight time is a sentinel/unknown time, not an attested last-trade time. The overview's final intraday bar label was 12:30; that is a bar timestamp, not proof of the last execution time.
- The successful Agah history response was JSON (~102 KB), but the diagnostic did not establish a valid date/close row schema or reconcile the latest history row to the quote. It therefore did **not** pass history acceptance or the TSEDB 1405/09/24 numeric cross-check.
- Subsequent bounded attempts to Agah Research and TSE web gateway timed out. The alternate path is therefore intermittent from the CI network, and is not promoted to a verified production fallback.
- The diagnostic deliberately keeps `module11=UNVERIFIED` and `module16=UNVERIFIED` unless both required data and evidence are actually present.

### Current verification
- Latest PR head: `77b63dbe0f02b8d701524bdca1f1906d2d96e28f`.
- Latest PR-triggered GitHub Actions: **19/19 SUCCESS**, zero failed workflows. The smoke job, including the new alternate-source diagnostic, completed successfully. A green diagnostic job means the probe ran; it does not mean the upstream data was accepted.
- No production Worker deployment, main-branch change, API key, broker account, paid service or proxy was activated.

### Updated acceptance decision
- **Module 11 — PARTIAL:** Tehran freshness logic and regression tests pass. Neither TSETMC nor the alternate broker path has yet provided a verified current last-trade timestamp plus matching same-day daily history. Physical-device acceptance remains open.
- **Module 16 — PARTIAL:** RIAL / RAW field semantics remain supported by the recognized TSEDB schema and three TSETMC-derived cross-published rows. Agah's intermittent HTTP 200 did not produce a verified historical-row cross-check. Official TSEDB file-origin attestation and an independent upstream numeric reference remain open.


## Addendum — 2026-12-18: local workbook fingerprint and final integrated CI

### Module 16 — byte-level workbook fingerprint
- `market-history-xlsx-v1.js` now reads the selected XLSX bytes once, checks that the actual `ArrayBuffer.byteLength` equals the declared file size, computes SHA-256, and passes a copy of that exact byte buffer to the existing bounded XLSX parser. It does not re-read a potentially different file between hashing and parsing.
- The importer returns `fileSha256` and `fileFingerprintStatus=LOCAL_SHA256_COMPUTED`. The app displays the full SHA-256 in the local import summary.
- The browser path uses Web Crypto SHA-256; the Node test path uses `node:crypto`. The workbook remains on the device and is not uploaded or persisted.
- Regression tests cover the digest against the exact parsed bytes, a declared-size mismatch, the browser WebCrypto path, and continued `originVerified=false`. A matching digest binds the local file bytes to a known fingerprint; it does not prove publisher origin, official provenance, unit/basis or independence.
- Asset versions updated together: `market-history-xlsx-v1.js?v=1.2`, `app.js?v=152.12`, service-worker cache `sahamban-static-v150-84`.

### Latest executable verification
- Executable code head: `3ae363f170c022a1110834a9493fd97d69ea2b0d`.
- PR-triggered GitHub Actions: **19/19 SUCCESS**, zero failed workflows. Smoke, Browser, Module 3, WebKit, Android debug and Worker build-verification jobs completed successfully. These establish software regression/build status, not market-data authenticity or physical-device field acceptance.
- The combined Module 11/16 quality, app integration, TSEDB XLSX, CODAL XLSX preview and after-close test step passed **66/66**, zero failures. This includes the new browser WebCrypto fingerprint test and file-size mismatch regression.
- Module 11 direct quote/history application validation remains **7/7 PASS**; Tehran freshness boundary tests remain PASS.

### Latest bounded external diagnostics from the same smoke run
- TSETMC direct read-only quote/history probe, artifact `17206821294`, checked at `2026-12-18T07:48:55Z`: `UNVERIFIED_NETWORK / UND_ERR_CONNECT_TIMEOUT`, no HTTP response.
- TSE web gateway market-watch and market-date requests both timed out (`UND_ERR_CONNECT_TIMEOUT`, approximately 10.5 seconds).
- Agah Research stock-card and daily-history requests also timed out (`UND_ERR_CONNECT_TIMEOUT`). No quote, last-trade timestamp, or history row was received. Artifact `17205473072` records `acceptance.module11=UNVERIFIED` and `acceptance.module16=UNVERIFIED`.
- This later timeout run does not erase the earlier single Agah HTTP 200 observation; together they show intermittent reachability from the CI network, not a dependable fallback. Do not repeat probes unless a genuinely different permitted network path becomes available.

### Repository synchronization and acceptance
- The feature branch includes the four latest main-branch Folad handoff/data-metadata commits through merge commit `192a720fb927b03dca8e1c8e31c2b2ccacf3d674`. At this check, branch `feat/modules-11-16-market-data-validation-v1` is **0 commits behind main**; main HEAD remains `deaa09f305e074dd0a6e8c819d1d667772ac816f`.
- **Module 11 — PARTIAL:** application validation and Tehran freshness tests pass. Live current-session quote, last-trade time, same-day history reconciliation and physical-device acceptance remain unverified due to network timeouts.
- **Module 16 — PARTIAL:** TSEDB XLSX structural validation, RIAL/RAW field mapping, local SHA-256 fingerprinting and regression tests pass. The uploaded workbook's official origin and an independent upstream numeric reference remain unverified; no adjusted, Capital-Only or Total-Return series is inferred.
- `originVerified=false`, `independentReference=false`, `tradingSignalsEnabled=false` and `financialEvidence=INSUFFICIENT_EVIDENCE` remain unchanged. No trading signal is enabled.
- PR #304 remains **OPEN / DRAFT / NOT MERGED**. No change was made to main or Production; no Worker deployment, marketplace submission, credential, account, proxy or paid service was activated.


## Addendum — 2026-12-18: Agah history normalization and cross-provider numeric match

### Diagnostic parser correction
- The Agah diagnostic's `dateOnly` matcher had an over-escaped digit pattern, which caused valid ISO dates to be ignored. This is corrected.
- Added a no-network unit-testable normalizer for Agah `dateOnly` rows. It validates real ISO calendar dates, sorts chronologically, and reports invalid-date and duplicate-date counts. Acceptance remains fail-closed unless both counts are zero.
- The smoke workflow now runs `tests/live-broker-market-connectivity.test.cjs` before the bounded public-source probe. The diagnostic remains read-only and does not change the production app's quote source.

### Latest Agah evidence
- Latest diagnostic artifact: `17207175483`, checked at `2026-12-18T08:00:51Z`.
- Agah Research returned HTTP 200 for both the public stock-card and daily-history endpoints. Instrument identity matched `فولاد / IRO1FOLD0001`.
- History contained **30** valid rows, **0** invalid dates and **0** duplicate dates, from `2026-11-07` through `2026-12-16`.
- Latest history row (`2026-12-16`): last price **5,880 Rial**, close **6,000 Rial**, volume **1,645,145,764**, traded capital **9,866,459,042,240 Rial**, trade count **27,583**. The Agah quote's date and closing price matched this latest history row.
- The quote timestamp was `2026-12-16T00:00:00`; `00:00:00` is an unknown/midnight sentinel, not a verified execution time. Therefore this does **not** satisfy Module 11's 15-minute freshness gate.
- Agah's daily-history row for `2026-12-15` (۱۴۰۵/۰۹/۲۴) reported a closing price of **5,950 Rial**, exactly matching the registered TSEDB export value of **5,950 Rial** for that date. The diagnostic status is `SECONDARY_BROKER_NUMERIC_MATCH_1405_09_24_ORIGIN_STILL_UNVERIFIED`.
- This is a useful second-publication-path numeric match, but Agah's upstream independence from TSETMC has not been established. Do not set `independentReference=true` or `originVerified=true` on this evidence alone.
- TSETMC direct CDN and both TSE web-gateway endpoints timed out during the same run. The Agah route has now returned HTTP 200 on more than one run, but it remains an intermittent secondary path, not an accepted live quote source.

### Latest executable verification and remaining acceptance
- Executable code head: `8021a9851a701510291cbbc0854413ddc7784f51`.
- PR-triggered GitHub Actions: **19/19 SUCCESS**, zero failed workflows.
- Combined Module 11/16 quality + app integration + TSEDB XLSX + CODAL XLSX preview + after-close suite: **67/67 PASS**, zero failures. Market validation scenarios: **7/7 PASS**. The new Agah history normalizer has three offline unit tests.
- The shared market-history validator now rejects conflicting date aliases and conflicting closing-price aliases instead of silently choosing one. Asset versions: `market-data-quality-v1.js?v=1.4`, `market-history-xlsx-v1.js?v=1.2`, `app.js?v=152.12`, service-worker cache `sahamban-static-v150-85`.
- The registered TSEDB export record lists SHA-256 `dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5`, 4,040 rows, and date range ۱۳۸۷/۰۹/۱۶–۱۴۰۵/۰۹/۲۴. The app now displays the SHA-256 of the exact local XLSX bytes it parses; the actual re-uploaded workbook has not yet been compared with this registered hash.
- **Module 11 — PARTIAL:** broker quote/history date and close reconcile, but the last-trade time remains an unverified midnight sentinel; TSETMC is unreachable from CI and physical-device acceptance is open.
- **Module 16 — PARTIAL:** one secondary broker daily close matches the TSEDB value on ۱۴۰۵/۰۹/۲۴, and local XLSX fingerprinting is implemented. The uploaded file still needs hash comparison; official TSEDB origin and Agah upstream independence remain unverified. No adjusted, Capital-Only or Total-Return series is inferred.
- `originVerified=false`, `independentReference=false`, `tradingSignalsEnabled=false` and `financialEvidence=INSUFFICIENT_EVIDENCE` remain unchanged. PR #304 is still **OPEN / DRAFT / NOT MERGED**; main and Production are unchanged.


## Addendum — 2026-12-18: scheduled Tehran continuous-session extension

- Tehran Stock Exchange's public company page announced that, from **۸ دی ۱۴۰۵**, continuous trading in the First and Second Equity Markets and the listed related markets runs **09:00–13:00**; the separate Trading-At-Last (TAL) phase runs **13:15–13:30**. Public announcement: `https://ir.linkedin.com/company/tehransecuritiesexchange` (the company profile identifies `https://tse.ir/` as its website).
- The effective date is **2026-12-29**. The regular-session freshness helper previously hard-coded 12:30 as the exclusive end of the session; it is now date-aware: 12:30 remains the cutoff through 2026-12-28, and 13:00 becomes the exclusive cutoff from 2026-12-29.
- TAL remains outside the regular continuous-session freshness gate. No 15-minute age threshold, trading weekday, quote-source, or production route was changed.
- Regression coverage now checks the pre-effective 12:30 cutoff, the new 12:59:59 acceptance, the exclusive 13:00 cutoff, and rejection of a 13:15 TAL timestamp.
- Asset version: `market-freshness-v111.js?v=111.2`; service-worker cache: `sahamban-static-v150-86`. The app and connectivity diagnostic load the same helper version.
- This is a scheduled compatibility correction, not evidence of live quote acceptance. Module 11 and Module 16 remain **PARTIAL**; `originVerified=false`, `independentReference=false`, `tradingSignalsEnabled=false` and `financialEvidence=INSUFFICIENT_EVIDENCE` remain unchanged. No merge, main-branch change, Worker deployment or Production deployment was performed.


## Addendum — 2026-12-18: uploaded TSEDB workbook fingerprint and row-structure audit

- The conversation-uploaded `TSDBtablereport.xlsx` was hashed from its exact local bytes. SHA-256 is `dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5`, exactly matching the previously registered TSEDB workbook fingerprint. File size: 258,759 bytes. This closes the re-upload fingerprint comparison; it does not independently prove TSEDB origin.
- Workbook structure: one worksheet (`TSD Data`), 4,040 data rows, nine columns, with the data range `۱۳۸۷/۰۹/۱۶` through `۱۴۰۵/۰۹/۲۴`. The two leading blank rows and two header/metadata rows are outside the 4,040-record data range.
- Local structural checks: 4,040 rows; 0 blank data rows; 0 malformed date-format rows; 0 duplicate dates; 0 non-chronological date transitions; 0 non-numeric measurement cells; and no row where high price is below low price.
- **No-trade candidates:** 104 rows have zero in high, low, traded value, trade count, volume, last price and first price while the closing-price column carries a positive value. They occur in three date runs: `۱۴۰۴/۰۳/۳۱–۱۴۰۴/۰۴/۰۴` (5 rows), `۱۴۰۴/۱۱/۱۸–۱۴۰۴/۱۱/۱۹` (2 rows), and `۱۴۰۴/۱۲/۰۹–۱۴۰۵/۰۵/۱۴` (97 rows). Preserve these rows; do not silently drop or reinterpret them. They are classified as `NO_TRADE_ROW_CANDIDATE` pending reconciliation with official exchange trading/suspension records.
- Result: local workbook fingerprint and structural integrity checks **PASS**; official TSEDB origin and the semantics/source of the 104 no-trade rows remain **UNVERIFIED**. Independent upstream status of the Agah numeric comparison also remains unverified.
- Module 11 remains **PARTIAL** pending a fresh current-session quote, a real last-trade timestamp (not midnight sentinel), same-day accepted-source history reconciliation and physical-device acceptance.
- No production code, `main`, deployed Worker or Production environment was changed. No merge or deployment was performed.


## Addendum — 2026-12-18: physical Android Chrome market-connectivity field test

**Evidence:** user-provided screenshot of the diagnostic page after pressing «آزمون اتصال» on Android Chrome (page version displayed: 2026-11-24; device clock displayed 12:58).

**Observed result:** the page loaded and the button returned the specific status `UPSTREAM_NETWORK_ERROR` mapped in `market-connectivity-test.html` to «ارتباط سرور واسط با منبع بورس پس از تلاش مجدد ناموفق بود». The page also stated that no portfolio information was read or changed.

**Interpretation:**
- Physical-device browser → GitHub Pages diagnostic: **PASS (page loaded and executed)**.
- Browser → proxy response path: **PASS at application level** (the UI displayed the proxy's structured upstream error rather than a browser CORS/network exception).
- Proxy → TSETMC upstream: **FAIL / BLOCKED for this attempt**. The proxy implementation has fixed upstreams `cdn.tsetmc.com` and `cdn10.tsetmc.com`, each bounded by a seven-second timeout; the displayed error indicates a network-layer failure after retry. The screenshot does not reveal the underlying DNS/TLS/socket cause.
- Quote retrieval, same-day history comparison, freshness and live-market acceptance: **NOT TESTED / NOT PASSED**.
- No holdings, broker file, credentials or personal portfolio data were accessed or changed.

**Documentation reconciliation:** `server/TSETMC-READONLY-PROXY.md` and the deployment note describe the proxy route as pending deployment, while this field result is consistent with a structured response from that route. This is a deployment-state discrepancy. Confirm the live Worker version/route and its Cloudflare logs before changing code or repeating mobile tests. Do not assume the route is absent or deployed solely from repository text.

**Next action:** operator with Cloudflare access should inspect the existing Worker `sahamban-pro-pilot` logs for the timestamp of this request, identify whether the failure is DNS, TLS, connect timeout, connection reset, or upstream HTTP, and perform one read-only probe to each fixed TSETMC mirror from the Worker runtime. Do not expose tokens/secrets. Do not deploy, alter bindings, or change `main` without explicit approval.

**Module 11 field status:** `PARTIAL`; mobile page execution is proven, upstream data retrieval and live freshness are not. This is not a market-data PASS.


## Addendum — 2026-12-18: independent GitHub Actions network probes

The PR #304 workflow run `50272987202` completed its read-only network diagnostic steps successfully as a workflow, but the preserved artifacts explicitly record **UNVERIFIED** source reachability (a successful workflow exit here means the probe classified a network limitation without falsely failing the whole CI job; it does not mean market connectivity passed).

1. `sahamban-tsetmc-browser-cors-v149` artifact:
   - Direct Node request to `https://cdn.tsetmc.com/api/Instrument/GetInstrumentSearch/فولاد`: `UNVERIFIED_NETWORK`, `TypeError`, `UND_ERR_CONNECT_TIMEOUT`.
   - Chromium browser request to the same direct public source: `UNVERIFIED_BROWSER_TIMEOUT`, `signal timed out`.
   - No browser console CORS error was observed; because the network request timed out before a response, this is **not** evidence that CORS passed or failed.
2. `sahamban-tse-db-public-portal-probe-v1` artifact:
   - Single bounded GET to the official TSE database landing page `https://www.tse.ir/tsedb/main-page`: `UNVERIFIED_NETWORK_TIMEOUT`.

**Combined interpretation:** the Android field test reached the diagnostic/proxy response path but received `UPSTREAM_NETWORK_ERROR`; independently, GitHub Actions could not establish a connection to the public TSETMC CDN or the official TSE DB landing page. This supports a network-reachability limitation from the tested cloud environments, not a phone permission or portfolio-data problem. It does not prove that the Iranian endpoints are globally down, and it does not identify whether the exact cause is routing, DNS, TLS, IP/geographic policy or transient upstream filtering.

**Acceptance:** Module 11 live market source connectivity remains **BLOCKED / UNVERIFIED**. Do not retry repeatedly, do not classify a workflow success as live PASS, and do not deploy or alter code to work around an unknown upstream restriction. A future retest should use an explicitly authorized network vantage point with permitted access to the official sources, then verify quote identity, date, timestamp, same-day history and freshness.


## Cloudflare Android field evidence — 2026-12-18

A real read-only request from the Android Chrome diagnostic page was captured in Workers Observability for Worker `sahamban-pro-pilot`:

- Request: `GET /api/v1/public/tsetmc?resource=instrument-search&symbol=فولاد`.
- Allowed request Origin: `https://raminhashemi1.github.io`.
- Worker response status: `502`.
- Cloudflare invocation outcome: `ok` (the Worker completed and returned an HTTP response; this is not application-level market-data success).
- Event type: `fetch`; method: `GET`; Android Chrome user agent.
- Worker script version ID observed: `dddc129d-f008-4fc8-9337-bdc7bcfefc13`.
- The diagnostic page displayed its specific mapped message for `UPSTREAM_NETWORK_ERROR`, which means the browser received and parsed the Worker JSON error response. Thus CORS/browser-to-Worker access worked for this request; the failure is downstream of that boundary.

**What this proves:** the request reached the intended Worker, passed the allowed PWA-origin check, and received an application-generated HTTP 502. The input symbol and resource were correctly formed.

**What it does not prove:** the Cloudflare invocation event does not include the upstream response body or the underlying fetch exception/cause. It therefore cannot distinguish DNS, connect timeout, TLS, reset, or another network failure. The UI maps `UPSTREAM_NETWORK_ERROR` to a generic message and does not display any `networkCategory` field. The event's `outcome: ok` and `wallTimeMs/cpuTimeMs: 0` must not be interpreted as a successful upstream request.

**Cross-check:** the existing Worker implementation retries only its two fixed, reviewed CDN hosts for a network exception/timeout and returns `UPSTREAM_NETWORK_ERROR` after the retry. Independent GitHub Actions probes had already observed `UND_ERR_CONNECT_TIMEOUT` against the TSETMC CDN. These observations are consistent with upstream network reachability trouble, but the exact cause for this Android invocation remains unverified.

**Privacy:** the full Cloudflare event contained client IP/account metadata. Those values were intentionally omitted from this repository record.

**Acceptance:** Module 11 live market source remains `BLOCKED / UNVERIFIED`; Module 16 live history remains `BLOCKED / UNVERIFIED`. No price or history is accepted as live, no signal is enabled, and no code, deployment, merge, or `main` update was made as part of this field diagnosis.


## Existing Worker diagnostic artifact cross-check — 2026-12-18

The existing read-only probe artifact `sahamban-tsetmc-worker-live-v1-outcome` from GitHub Actions run `50273312901` was inspected (artifact ID `17216600192`; check time `2026-12-18T10:10:57.715Z`, Asia/Tehran). It used the same Worker route, exact PWA Origin, and symbol `فولاد`.

Recorded result:
- status: `UNVERIFIED_WORKER_UPSTREAM_NETWORK`
- stage: `instrument-search`
- HTTP status: `502`
- worker error: `UPSTREAM_NETWORK_ERROR`
- `workerDiagnostics: UNAVAILABLE_OR_LEGACY`
- `networkCategory`, `upstreamStatus`, upstream error name/code, and upstream cause name/code: all `null`

This confirms the Worker-probe path independently reproduces the 502, but it does **not** reveal the transport cause. `UNAVAILABLE_OR_LEGACY` is the probe's classification when the response body has no `networkCategory`; it does not by itself prove which deployed code revision ran or whether the underlying error code was simply unrecognized. The Cloudflare invocation event similarly omits the response body and fetch exception.

**Decision:** do not make a code change or redeploy under the current no-development constraint. Exact DNS/TLS/connect-timeout attribution is not available from the currently exposed telemetry. Keep the upstream cause unclassified and the live market-data acceptance blocked until separately authorized diagnostic instrumentation or an independently observable network test is permitted.


## Workbook integrity and price-basis cross-check — 2026-12-18

The conversation attachment `TSDBtablereport.xlsx` was opened and compared with the fingerprint already stored in the repository. It matches exactly: 258,759 bytes; SHA-256 `dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5`. No re-upload or TSEDB re-extraction is required in this conversation.

### Structural checks
- Sheet: `TSD Data`; 4,040 daily rows; 4,040 unique dates; sorted ascending; no duplicate dates or blank numeric values.
- 3,936 rows have positive volume and trade count; 104 rows are no-trade rows. The earlier repository note that treated 3,936 as an incorrect total-row count was corrected: 3,936 is the traded-session count, while 4,040 is the total observation count.
- All 3,936 traded rows have `high >= low`, open and last within the daily range, and `value / volume` within low/high.
- In 285 traded rows (7.24%), the closing price is outside the intraday high/low range; all 285 are between the prior close and that day's VWAP, consistent with the TSE closing-price/base-volume mechanism. This is not a standalone data-integrity failure.
- Of 104 no-trade rows, 102 carry forward the prior close; two reset the close to a corporate-action reference price.

### Corporate-action basis observed in the workbook
- `1405/01/09`: prior close 3,359 → close 2,604, with no trades. The ratio (2,604/3,359 = 0.7752307) is within rounding distance of the existing Module 3 share-capital ratio 1,500/1,935 = 0.7751938 (29% increase). The workbook reset date is one day earlier than the existing TSETMC share-change event dated 2026-03-30; preserve this as a one-day date-offset requiring reconciliation, not an automatic shift.
- `1405/05/12`: close 2,604 → 2,549, with no trades; the difference is exactly 55 rials. This matches the already-recorded 55-rial DPS / TSETMC price-adjustment event dated 2026-08-03 in the Module 3 mirror reconciliation.
- The first traded row after the long suspension is `1405/05/17` (open 2,305; close 2,332). The last traded row before it is `1404/12/06` (close 3,359). Do not calculate ordinary daily returns across the suspension/corporate-action boundary.

The repository already contains the relevant Module 3 event inventory and mirror-evidence reconciliation (seven price-adjustment events and seven share-count events). This workbook comparison reuses that work; no duplicate TSETMC/CODAL event search was run. Official CODAL origin and independent price-basis attestation remain unverified under the existing Module 3 closure status. The file's closing-price column is therefore not a fully back-adjusted continuous history; it retains pre-event prices while reflecting event-day reference-price resets.

### Indicator reproducibility
The last 50 observations are all traded sessions. Recalculation on the supplied workbook exactly reproduces the preliminary recent indicators:
- SMA20: 5,678 rial.
- SMA50: 4,931 rial.
- Wilder RSI14: 63.4064.
- MACD(12,26): 320.58; signal(9): 368.46; histogram: −47.88.

These are reproducible short-term, post-reopening calculations, not a buy/sell signal. They do not validate the full 1387–1405 price basis.

### Module disposition refinement
- **Module 11:** live TSETMC instrument/quote access remains BLOCKED / UNVERIFIED (Cloudflare Worker HTTP 502 / `UPSTREAM_NETWORK_ERROR`; browser-to-Worker CORS passed).
- **Module 16 offline workbook intake:** structural integrity and recent-indicator reproducibility PASS.
- **Module 16 historical-price basis:** BLOCKED / UNVERIFIED until the existing Module 3 CODAL provenance/attestation gate is closed and the one-day event-date offset is reconciled.
- No new feature, code change, Worker change, deployment, merge, or main-branch update was made.


## Module 16 offline event crosswalk and short-term trend — 2026-12-18

The full reproducible report is `docs/MODULE-16-FOLAD-OFFLINE-AUDIT-2026-12-18.md`. This is an offline-only continuation using the verified workbook fingerprint; no repeated live TSETMC/CODAL requests were made.

### Event reconciliation update
- Seven capital and seven dividend events already recorded in the Module 3 mirror fixture were compared with the nearest TSEDB observations. The workbook shows near/exact reference-price correspondence for 2021/2024/2025 capital actions, the 2026 capital reset (one day earlier than the TSETMC event date), and the 2026 55-rial dividend reset. Several other events have material differences; 2022 must be assessed as a combined dividend-plus-capital event because the workbook has no separate trading row between them.
- Five pre-2020 secondary-source capital-increase leads were screened. 1392/05/05 has a close numerical/temporal match; 1394/06/18 is a numerical lead for the 1394/07/26 capital candidate but precedes it by 39 days. The other candidates do not closely reproduce the expected factor. All remain legally unverified.
- Of 21 absolute close changes above 10%, 20 occurred on traded sessions; 1405/01/09 is a zero-volume reference reset and must not be counted as a traded daily return.

### Short-term trend through 1405/09/24
- Returns over 5/10/20/50 sessions: +2.23% / −0.34% / +15.53% / +53.35%.
- SMA5/10/20/50: 5,902 / 5,972 / 5,678 / 4,931 rial.
- Wilder RSI14: 63.41; MACD: +320.58; signal: +368.46; histogram: −47.88.
- 20-session average volume is 8.29% above the preceding 20 sessions; average traded value is 35.77% higher. In the latest 20 sessions, average volume on down days exceeds up-day volume by 44.9%; this is consistent with heavier supply on down days but does not establish real/legal flow or smart-money activity.
- Interpretation: medium-term trend remains upward; short-term state is neutral-to-corrective/consolidating. Near support 5,760–5,820; dynamic SMA20 support near 5,678; resistance 5,990–6,140 and 6,220–6,300.

**Module 16 refinement:** offline workbook structure and recent indicator reproducibility PASS; event economics are only partially/arithmetically reconciled; official CODAL provenance and a continuous adjusted-price basis remain BLOCKED/UNVERIFIED. No signal or price-adjustment permission is enabled.


### یادداشت تکمیلی درباره فاصله مشاهدات — ۱۸ دسامبر ۲۰۲۶

در crosswalk رویدادهای پیش از ۲۰۲۰، درصد تغییر close بین دو ردیف متوالی فایل محاسبه شده است، نه الزاماً بین دو جلسه معاملاتی پشت‌سرهم. فاصله تقویمی در این رویدادها ۸ تا ۱۳ روز و در مورد 1394/06/18 برابر ۵۶ روز (از 1394/04/24) است. بنابراین این درصدها را نباید بدون بررسی توقف/روزهای مفقود به‌عنوان بازده یک‌روزه یا ضریب خالص اقدام شرکتی تفسیر کرد. برای 1394، فاصله 1394/06/18 تا سرنخ 1394/07/26 برابر ۳۹ روز است.


## نتیجه ممیزی Worker ماژول ۱۱ — ۱۸ دسامبر ۲۰۲۶

- گزارش: `docs/MODULE-11-TSETMC-WORKER-502-READONLY-AUDIT-2026-12-18.md`.
- آخرین probe Worker در ۱۸ دسامبر: `instrument-search` با HTTP 502 / `UPSTREAM_NETWORK_ERROR`; دریافت quote و daily history هنوز شروع نشده است.
- اجرای deploy قبلی Cloudflare، Worker deploy و health check را با موفقیت انجام داده بود، ولی نخستین fetch از CDN بالادستی شکست خورد.
- route از Origin و Rate Limiter عبور کرده؛ پاسخ‌های این دو گیت در کد به‌ترتیب 403 و 429/503 هستند. شواهدی برای ایراد CORS، binding سهمیه یا D1 وجود ندارد.
- تابع TSETMC دو hostname ثابت را با retry محدود امتحان می‌کند. خطای فعلی یک fetch exception است؛ artifact مستقر cause کافی برای تفکیک DNS/TLS/connect/redirect ندارد.
- شاخه جاری diagnostics را برای نام خطا و cause اضافه کرده، اما این تغییر فقط observability است و در Worker مستقر فعال نشده است.
- تصمیم: هیچ تنظیم/timeout/redirect/fallback جدیدی تغییر نکند؛ Module 11 BLOCKED بماند. برای diagnostic کامل‌تر، merge و deploy فقط با تأیید صریح مالک و اجرای workflow دستی مجاز است. هیچ کد Worker یا Production در این ممیزی تغییر نکرد.