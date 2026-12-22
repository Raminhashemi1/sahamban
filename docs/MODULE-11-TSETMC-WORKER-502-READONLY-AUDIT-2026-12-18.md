# ممیزی فقط‌خواندنی خطای 502 در Worker بازار TSETMC — ۱۸ دسامبر ۲۰۲۶

## خلاصه تصمیم

**نتیجه: خطای مشاهده‌شده در مرحله انتقال Worker → CDN بالادستی TSETMC رخ می‌دهد. شواهد فعلی، ایراد تنظیمات CORS یا Rate Limiter را نشان نمی‌دهند؛ اما علت دقیق شکست شبکه هنوز مشخص نیست.**

- هیچ کد Worker، فایل تنظیمات، secret، binding، سرویس ابری، Worker مستقر، main یا Production در این ممیزی تغییر نکرد.
- هیچ درخواست سفارش/سبد یا داده خصوصی استفاده نشد.
- هیچ deploy یا probe تازه‌ای آغاز نشد؛ فقط کد و شواهد اجرای قبلی GitHub Actions بازبینی شدند.

## ۱. شواهد اجرایی

| شاهد | زمان UTC | نتیجه | برداشت |
|---|---|---|---|
| Cloudflare pilot deploy، run `49490050969`، commit `dd05751e1b9b67c7a1c65fa7ff6463c6cf09f613` | 2026-12-15 07:40:15 | deploy موفق، health check موفق، سپس درخواست TSETMC با HTTP 502 و `UPSTREAM_NETWORK_ERROR` شکست خورد | Worker منتشر شده و route پاسخ می‌دهد؛ دریافت upstream موفق نیست |
| Worker live probe، run `50282398935`، artifact `17221160106` | 2026-12-18 11:08:24 | `UNVERIFIED_WORKER_UPSTREAM_NETWORK`، مرحله `instrument-search`، HTTP 502، `UPSTREAM_NETWORK_ERROR` | شکست همچنان در اولین درخواست جست‌وجوی نماد است |
| Direct GitHub runner market probe، run `50148126450`، artifact `17160771424` | 2026-12-17 20:17:31 | `UNVERIFIED_NETWORK`، `UND_ERR_CONNECT_TIMEOUT`، `TypeError` | مسیر مستقیم runner به CDN نیز در آن زمان timeout داشته است |
| ممیزی قبلی TSETMC mirror | 2026-12-15 تا 2026-12-16 | ۱٬۳۵۳ ردیف آماده‌سازی و ۲۸ پیوست PDF از mirror دریافت شده‌اند؛ اتصال TCP/TLS به CDN نیز در probe شبکه موفق ثبت شده بود | CDN در تمام زمان‌ها غیرقابل‌دسترس نبوده؛ دسترسی متناوب یا وابسته به مسیر/endpoint محتمل است |

شواهد direct runner، Worker و دریافت mirror مربوط به زمان‌ها و endpointهای متفاوت‌اند؛ نباید آن‌ها را یک آزمون هم‌زمان یا یکسان تلقی کرد.

## ۲. مرحله دقیق شکست

در آخرین artifact زنده:
- `stage = instrument-search`
- `httpStatus = 502`
- `workerError = UPSTREAM_NETWORK_ERROR`
- `upstreamStatus = null`
- `networkCategory = null`
- `upstreamErrorName / upstreamErrorCode / upstreamCauseCode = null`
- `workerDiagnostics = UNAVAILABLE_OR_LEGACY`

اسکریپت probe به ترتیب جست‌وجوی نماد، قیمت پایانی و تاریخچه روزانه را می‌خواند. چون اولین درخواست در مرحله `instrument-search` شکست خورده، در این اجرا نه endpoint قیمت پایانی و نه endpoint تاریخچه روزانه آزمایش زنده نشده‌اند.

## ۳. مسیر درخواست در کد Worker

فایل: `server/worker-api.mjs`

1. مسیر عمومی فقط `GET /api/v1/public/tsetmc` را می‌پذیرد.
2. `Origin` باید دقیقاً با `PWA_ORIGIN=https://raminhashemi1.github.io` برابر باشد؛ در غیر این صورت پاسخ 403 است.
3. query باید با resource و پارامترهای مجاز منطبق باشد.
4. binding اجباری `TSETMC_RATE_LIMITER` باید موجود و موفق باشد؛ نبود/خرابی آن 503 و رد سهمیه 429 می‌دهد.
5. سپس `proxyTsetmcRequest` فراخوانی می‌شود.

برای `instrument-search`، مقصد از کد ساخته می‌شود و ورودی کلاینت URL یا hostname دلخواه نیست:
`/api/Instrument/GetInstrumentSearch/فولاد`

دو میزبان ثابت و به‌ترتیب امتحان می‌شوند:
- `https://cdn.tsetmc.com`
- `https://cdn10.tsetmc.com`

برای هر میزبان:
- درخواست GET، `cache: no-store` و `redirect: error`؛
- timeout مستقل ۷ ثانیه؛
- هدرهای Accept، Accept-Language، User-Agent و Referer؛
- حداکثر پاسخ ۲ MiB؛
- کنترل Content-Type JSON و parse پاسخ.

کد میزبان دوم را فقط برای خطای شبکه/timeout یا پاسخ HTTP موقت 502/503/504 امتحان می‌کند. پاسخ 429 فوراً 429 می‌شود و access denial یا پاسخ غیرمجاز دور زده نمی‌شود. پس از خطای TypeError در تلاش نهایی، پاسخ Worker برابر 502 و `UPSTREAM_NETWORK_ERROR` است؛ اگر تلاش نهایی AbortError باشد، پاسخ 504 و `UPSTREAM_TIMEOUT` است.

## ۴. چه چیزی از HTTP 502 می‌توان نتیجه گرفت؟

با توجه به کد route و بدنه خطا:

- درخواست از بررسی Origin عبور کرده؛ در غیر این صورت route پاسخ 403 می‌داد.
- درخواست از Rate Limiter عبور کرده؛ در غیر این صورت route پاسخ 503 یا 429 می‌داد.
- query/resource پذیرفته شده و اجرا به تابع proxy رسیده است.
- `UPSTREAM_NETWORK_ERROR` به معنی دریافت یک پاسخ HTTP معتبر از TSETMC نیست؛ مسیر fetch در تلاش نهایی exception داده است.
- این نتیجه **اثبات HTTP 403/429، anti-bot، geo-blocking یا TLS certificate error نیست**. status بالادستی ثبت نشده است.
- این نتیجه به‌تنهایی ثابت نمی‌کند خطا از Cloudflare است یا از مسیر/مبدأ TSETMC؛ فقط شکست در مرحله fetch بالادستی را ثابت می‌کند.

## ۵. تنظیمات در برابر کد

### تنظیمات — شواهدی از خرابی پیدا نشد

در workflow استقرار:
- بررسی secret/token و متغیرهای Cloudflare موفق بود.
- ساخت dry-run bundle موفق بود.
- preflight فقط‌خواندنی D1 موفق بود.
- مرحله deploy موفق بود.
- health check Worker موفق بود.
- درخواست عمومی TSETMC پس از آن 502 داد.

فایل `server/generate-pilot-deploy-config.cjs` تنظیمات عمومی deployment را تولید می‌کند:
- `PWA_ORIGIN` دقیق و ثابت؛
- `TSETMC_RATE_LIMITER` با namespace ثابت و سهمیه ۱۲۰ درخواست در ۶۰ ثانیه؛
- binding مربوط به D1 برای مسیرهای حساب/اشتراک.

D1 در مسیر عمومی TSETMC خوانده نمی‌شود. پاسخ 502 به‌جای 403/429/503 نیز نشان می‌دهد Origin و Rate Limiter مانع اجرای proxy نشده‌اند. بنابراین تغییر CORS، سهمیه یا D1 بر اساس شواهد فعلی توجیه ندارد.

### کد — ایراد قطعی در ساخت URL یا اعتبارسنجی پیدا نشد

- منابع و مسیرهای مجاز ثابت‌اند.
- شناسه ابزار و نماد پیش از fetch اعتبارسنجی می‌شوند.
- retry فقط به میزبان ثابت دوم محدود است.
- کنترل پاسخ JSON و اندازه بدنه fail-closed است.
- تست‌های واحد، مسیر سه منبع، محدودیت Origin/Rate Limiter، retry و خطاهای پاسخ را با fetch ساختگی پوشش می‌دهند.

دو نکته همچنان نیازمند شاهد زنده‌اند:
1. `redirect: error` هر redirect را به خطای fetch تبدیل می‌کند. اگر یکی از CDNها اکنون redirect بدهد، می‌تواند به TypeError و سپس 502 منجر شود؛ اما هیچ شاهدی نداریم که این endpoint واقعاً redirect می‌دهد. فعلاً حذف این محافظت یا دنبال‌کردن redirect مجاز نیست.
2. دو hostname از یک خانواده سرویس TSETMC هستند و استقلال شبکه‌ای آن‌ها اثبات نشده است؛ fallback فعلی لزوماً مسیر مستقل از provider ایجاد نمی‌کند.

افزایش timeout نیز فعلاً پیشنهاد نمی‌شود: timeout کنترل‌شده AbortError باید 504 بدهد، درحالی‌که شاهد زنده 502/`UPSTREAM_NETWORK_ERROR` است. علت دقیق TypeError هنوز مشاهده نشده است.

## ۶. شکاف مشاهده‌پذیری و وضعیت شاخه

نسخه مستقر در run `49490050969` قدیمی‌تر از نسخه فعلی شاخه است. در کد مستقر، catch مربوط به TSETMC فقط دسته‌بندی محدود مبتنی بر `error.code` را برمی‌گرداند؛ نام خطا و زنجیره `cause` به پاسخ عمومی اضافه نمی‌شود. به همین دلیل artifact زنده مقدار `workerDiagnostics=UNAVAILABLE_OR_LEGACY` را ثبت کرده است.

در شاخه `feat/modules-11-16-market-data-validation-v1`، تابع `codalNetworkDiagnostics` در catch مربوط به TSETMC اضافه شده و می‌تواند این موارد را به‌صورت محدود و پاک‌سازی‌شده ثبت کند:
- `networkCategory`؛
- `errorName` و `errorCode`؛
- `causeName` و `causeCode`.

این تغییر **فقط مشاهده‌پذیری خطا را بهبود می‌دهد**؛ URL، میزبان، timeout، retry و رفتار fetch را عوض نمی‌کند. تست واحد مربوط به دسته‌بندی خطاها در CI شاخه اجرا شده است. این کد در Worker مستقر فعلی فعال نیست و تا merge و deploy مجاز نباید فرض شود.

## ۷. نتیجه و اقدام بعدی مجاز

| پرسش | نتیجه |
|---|---|
| آیا CORS علت 502 است؟ | شواهد رد می‌کنند؛ route به مرحله proxy رسیده است |
| آیا Rate Limiter علت 502 است؟ | شواهد رد می‌کنند؛ خطای آن 503/429 است |
| آیا تنظیمات D1 علت است؟ | خیر؛ مسیر عمومی TSETMC از D1 استفاده نمی‌کند |
| آیا کد path/validation معیوب است؟ | ایراد قطعی پیدا نشد |
| آیا upstream fetch شکست خورده؟ | بله؛ آخرین خطا در مرحله instrument-search برابر 502/`UPSTREAM_NETWORK_ERROR` است |
| آیا DNS/TLS/connect/redirect مشخص شده؟ | خیر؛ cause از نسخه مستقر ثبت نشده |
| آیا quote و daily history زنده آزمایش شده‌اند؟ | خیر؛ probe قبل از رسیدن به این دو مرحله متوقف شده است |

**تصمیم:** Module 11 همچنان `BLOCKED / UNVERIFIED` می‌ماند. هیچ تنظیمی تغییر نمی‌کند، timeout افزایش نمی‌یابد، redirect دنبال نمی‌شود و fallback تازه‌ای اضافه نمی‌شود.

گام تشخیصی بعدی، فقط پس از merge و تأیید صریح مالک برای اجرای workflow دستی Cloudflare روی `main` است. workflow به عبارت تأیید `DEPLOY_PILOT_NO_PAYMENTS` و محیط `cloudflare-pilot` نیاز دارد. پس از آن می‌توان یک درخواست read-only محدود برای `instrument-search` اجرا و category/cause واقعی را ثبت کرد؛ تا پیش از آن deploy یا probe تازه‌ای انجام نمی‌شود.

هیچ قیمت زنده‌ای تأیید نشده و هیچ سیگنال معاملاتی مجاز نیست.

## ۸. بازبینی مجدد مخزن و اجرای ۲۲ دسامبر ۲۰۲۶

این بخش وضعیت قدیمی ۱۸ دسامبر را بازنویسی نمی‌کند؛ شواهد جدیدتر را به‌عنوان الحاقیه ثبت می‌کند.

### ۸.۱ اجرای دستی deploy در ۲۲ دسامبر

- GitHub Actions run: `51122814537`
- workflow: `Sahamban approved free pilot deploy (no paid checkout)`
- branch: `main`
- SHA اجراشده: `3c045eb5e103cab340efff65239ca29309977d94`
- زمان شروع: `2026-12-22T17:26:34Z`
- نتیجه نهایی: `failure`
- گام deploy و بررسی Health موفق بودند؛ پرداخت و checkout همچنان غیرفعال تأیید شدند.
- گام ۱۳، یعنی درخواست زنده `instrument-search` از Worker، با HTTP 502 و `UPSTREAM_NETWORK_ERROR` شکست خورد.
- پاسخ Worker در آن اجرا: `attempts=2`، `errorName=TypeError`، `networkCategory=UNKNOWN` و بدون `causeCode`.

### ۸.۲ Artifact و تفسیر دقیق

Artifact: `sahamban-cloudflare-worker-tail-diagnostic`  
Artifact ID: `17573689848`  
SHA-256: `3fc96f9aeeb46d13ba194b1b03a20193dfa47fbf4479b8f590536d060abcab04`

دو فایل داخل Artifact ثبت شده‌اند:

- `cloudflare-worker-upstream-response.json`: پاسخ HTTP 502، خطای `UPSTREAM_NETWORK_ERROR`، دسته `UNKNOWN`، نوع `TypeError` و دو تلاش.
- `cloudflare-worker-tail-diagnostic.json`: مقدار `matchingEvents=0`، آرایه `events` خالی و `tailOutput` خالی.

بنابراین Artifact قدیمی علت شبکه را مشخص نمی‌کند؛ parser آن اجرا، رویدادهای Tail را استخراج نکرده است. در لاگ همان اجرا، عبارت `CONNECT_TIMEOUT / UND_ERR_CONNECT_TIMEOUT` در خروجی یکی از آزمون‌های واحد دیده می‌شود؛ این یک سناریوی تست‌شده است و **شاهد خطای واقعی همان درخواست Worker نیست**. نباید آن را علت قطعی live failure تلقی کرد.

### ۸.۳ تفاوت SHA اجراشده با کد فعلی

HEAD شاخه `main` اکنون:

`de4d6effd99121565b0f285f720a1e03ceea7ca2`

این SHA نسبت به SHA اجرای ناموفق، ۱۲ کامیت جلوتر است. تغییرات مرتبط در این فاصله شامل موارد زیرند:

- `server/worker-api.mjs`: استفاده از `redirect:'manual'` به‌جای `redirect:'error'` و ثبت محدود و پاک‌سازی‌شده `networkCategory/errorName/errorCode/causeName/causeCode`.
- `.github/workflows/cloudflare-pilot-deploy.yml`: بهبود parser چندخطی Cloudflare Tail و ثبت `scriptVersionId`.
- `.github/workflows/cloudflare-worker-upstream-diagnostic.yml`: تکمیل workflow تشخیصی مستقل و فقط‌خواندنی برای مقایسه دسترسی مستقیم دو CDN و مسیر Worker.
- آزمون‌های regression برای حالت Redirect، تشخیص خطای شبکه و parser گزارش Tail.

اعتبارسنجی کد Worker در workflow آفلاین `pilot-worker-build` با run `51126369905` روی SHA `0e37a0a4eab3def8f52037b5708acb9dd506315b` موفق شد؛ این اجرا Bundle و D1 محلی را آزمایش کرده و **deploy راه دور نبوده است**.

روی HEAD فعلی نیز:
- Smoke tests: run `51127121714`، موفق.
- آزمون `module11-live-probe-trigger-policy` و قرارداد آفلاین Worker: موفق.
- WebKit mobile acceptance proxy: run `51127121812`، موفق؛ این آزمون پذیرش فیزیکی روی دستگاه Android نیست.

در بررسی Actions، اجرای deploy جدیدی پس از run `51122814537` پیدا نشد. پس اصلاحات جدید منبع هنوز با موفقیت روی Worker راه دور اثبات نشده‌اند.

### ۸.۴ تشخیص بعدیِ آماده و بدون استقرار

Workflow فعال:

`.github/workflows/cloudflare-worker-upstream-diagnostic.yml`

نام: `Sahamban deployed Worker TSETMC upstream diagnostic (read-only)`

این workflow فقط با `workflow_dispatch` قابل اجراست و عملیاتش شامل موارد زیر است:

1. بررسی Health Worker؛
2. بررسی DNS و HTTP مستقیم `cdn.tsetmc.com` و `cdn10.tsetmc.com` از runner؛
3. یک درخواست GET به مسیر زنده Worker؛
4. ثبت رویدادهای Tail و `scriptVersionId` نسخه واقعاً مستقر؛
5. ذخیره Artifact تشخیصی پاک‌سازی‌شده.

این workflow دستور deploy، migration، تغییر secret یا تغییر تنظیمات Worker ندارد. در زمان این بازبینی، برای SHA فعلی اجرای `workflow_dispatch` از این workflow پیدا نشد.

**اقدام بعدی:** فقط همین workflow خواندنی را از branch `main` اجرا و Artifact آن را بررسی کن. workflow استقرار `cloudflare-pilot-deploy.yml` را دوباره اجرا نکن. بعد از دریافت نتیجه، درباره نیاز به deploy مجدد و فقط با تأیید صریح مالک تصمیم گرفته شود.

### ۸.۵ وضعیت پذیرش ماژول ۱۱

تا زمان دریافت شاهد زنده جدید، وضعیت‌ها بدون تغییر می‌مانند:

- `physicalDeviceAccepted = false`
- `priceAdjustmentAllowed = false`
- `totalReturnApproved = false`
- `legalEffectiveDatesVerified = false`
- `independentAttestationIssued = false`

**نتیجه:** ماژول ۱۱ هنوز `BLOCKED / UNVERIFIED` است. سبز بودن CI آفلاین یا WebKit proxy جایگزین اتصال زنده TSETMC، دریافت تاریخچه/قیمت معتبر و پذیرش واقعی Android نیست.
