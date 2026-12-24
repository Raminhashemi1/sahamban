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

این workflow دستور deploy، migration، تغییر secret یا تغییر تنظیمات Worker ندارد. اجرای قبلی آن با run `51125900425` روی SHA `2205e6a00e2977807fe6143388b4e9246343656d` و رویداد `push` انجام شد و علت خطای redirect را آشکار کرد؛ برای SHA اصلاح‌شده `de4d6effd99121565b0f285f720a1e03ceea7ca2` هنوز اجرای تازه‌ای از این workflow وجود ندارد.

**اقدام بعدی:** چون کد Worker پس از اجرای deploy قبلی اصلاح شده ولی هنوز روی Cloudflare مستقر نشده است، ابتدا به تأیید صریح مالک برای یک deploy جدید از workflow دستی نیاز است. پس از deploy، همین workflow خواندنی باید یک‌بار روی `main` اجرا شود تا نسخه جدید Worker، DNS/HTTP دو CDN و رویداد Tail بررسی شوند. اجرای deploy بدون تأیید مالک یا تکرار آن صرفاً برای retry ممنوع است.

### ۸.۵ وضعیت پذیرش ماژول ۱۱

تا زمان دریافت شاهد زنده جدید، وضعیت‌ها بدون تغییر می‌مانند:

- `physicalDeviceAccepted = false`
- `priceAdjustmentAllowed = false`
- `totalReturnApproved = false`
- `legalEffectiveDatesVerified = false`
- `independentAttestationIssued = false`

**نتیجه:** ماژول ۱۱ هنوز `BLOCKED / UNVERIFIED` است. سبز بودن CI آفلاین یا WebKit proxy جایگزین اتصال زنده TSETMC، دریافت تاریخچه/قیمت معتبر و پذیرش واقعی Android نیست.

## ۹. نتیجه تکمیلی از Artifact تشخیصی ۲۲ دسامبر

### ۹.۱ علت واقعی 502 تأیید شد

Workflow خواندنی `51125900425` روی commit `2205e6a00e2977807fe6143388b4e9246343656d` اجرا شد و Artifact زیر را تولید کرد:

- Artifact ID: `17576235990`
- نام: `sahamban-cloudflare-worker-upstream-diagnostic-v2`
- SHA-256: `fedf264a370d7f3708640419c1c85b060f1faf799dccae0847e796095706a13e`

Artifact، Health را با HTTP 200 و هر دو پرچم پرداخت/checkout را `false` ثبت کرد. مهم‌تر از آن، Tail واقعی درخواست Worker را ثبت کرد:

- Worker version: `f962a661-c1ff-43af-b35a-fc414d0af54d`
- رویداد: `TSETMC_UPSTREAM_NETWORK_FAILURE`
- message hint: `Invalid redirect value`

بنابراین علت 502 آن نسخه مشخص است: Cloudflare Workers مقدار `redirect:'error'` را برای fetch بالادستی نپذیرفته است. این علت از لاگ اجرای واقعی Worker به‌دست آمده، نه از سناریوی تست واحد.

### ۹.۲ اصلاح و پوشش regression

- کامیت `dccf96ee1995e27f23cc8c016b04da9ca84388da` هر سه fetch مربوط به مسیرهای TSETMC/CODAL را به `redirect:'manual'` تغییر داد.
- حالت manual هیچ redirectی را دنبال نمی‌کند؛ پاسخ 3xx به‌عنوان پاسخ غیرموفق رد می‌شود.
- کامیت `0e37a0a4eab3def8f52037b5708acb9dd506315b` آزمون regression برای رد پاسخ 302 بدون follow یا retry اضافه کرد.
- اجرای build آفلاین Worker در run `51126369905` موفق شد؛ اما این run نسخه اصلاح‌شده را به Cloudflare deploy نکرد.
- آخرین smoke run `51127121714` نیز موفق بود، ولی Artifact تشخیصی Module 3 با شناسه `17575418626` وضعیت `INSUFFICIENT_EVIDENCE` و خطای fetch برای هر دو CDN را ثبت کرد. این مشاهده مربوط به مسیر مستقیم runner است و به‌تنهایی دسترسی egress خود Worker را تعیین نمی‌کند.

### ۹.۳ وضعیت دسترسی CDN و نسخه مستقر

در Artifact run `51125900425`، از runner:
- `cdn.tsetmc.com`: DNS با پنج رکورد resolve شد، اما HTTPS در مهلت آزمون timeout شد.
- `cdn10.tsetmc.com`: DNS با `ENOTFOUND` شکست خورد.

این دو مشاهده، مستقل از خطای redirect نسخه مستقر هستند. پس از اصلاح redirect هنوز باید از Cloudflare Worker یک آزمون زنده انجام شود تا مشخص شود CDN اصلی از egress خود Cloudflare قابل دسترسی است یا خیر.

آخرین نسخه‌ای که در سوابق deploy مشاهده می‌شود همان `f962a661-c1ff-43af-b35a-fc414d0af54d` است. کامیت‌های اصلاحی `dccf96ee` و `0e37a0a4` و HEAD بعدی `de4d6eff` روی GitHub قرار دارند، اما deploy راه دور پس از آن‌ها ثبت نشده است.

### ۹.۴ ترتیب اقدام با مجوز مالک

۱. تأیید صریح مالک و اجرای یک‌باره workflow `cloudflare-pilot-deploy.yml` از branch `main` با ورودی دقیق `DEPLOY_PILOT_NO_PAYMENTS`. این workflow یک استقرار واقعی است؛ در صورت تشخیص D1 خالی، منطق نصب اولیه schema را دارد. آخرین preflight مشاهده‌شده D1 را کامل تشخیص داده و migrationها را رد کرده بود، ولی preflight در اجرای بعدی دوباره بررسی می‌شود.

۲. پس از deploy، اجرای یک‌باره workflow `cloudflare-worker-upstream-diagnostic.yml` از branch `main` برای تأیید version ID جدید، درخواست Worker و Tail.

۳. اگر پس از اصلاح redirect، دسترسی CDN همچنان از مسیر Cloudflare شکست خورد، هیچ hostname جدید یا redirect-follow اضافه نشود. Relay ایران/Liara در مخزن موجود است، اما راه‌اندازی آن نیازمند تأیید جداگانه مالک و پذیرش هزینه/منبع موقت است؛ خودکار آغاز نشود.

تا تکمیل این دو گام، `physicalDeviceAccepted` و `liveQuoteVerified` تغییر نمی‌کنند.


## ۱۰. استقرار تشخیصی محدود و تأیید علت 530 — ۲۲ دسامبر ۲۰۲۶

### ۱۰.۱ دامنه و نتیجه استقرار

با تأیید مالک، استقرار تشخیصی فقط برای Worker انجام شد:

- اجرای deploy تشخیصی: 51136213394
- Worker version مستقر: 267bf143-aaad-476d-8541-12a24c5605e9
- بررسی read-only deployment list: run 51136637119
- Deployment فعال: 70198b54-fc0e-4acc-b6a0-6c2298d3944b
- سهم ترافیک نسخه فعال: 100%
- Health: HTTP 200
- paymentsEnabled = false
- checkoutEnabled = false

پیش از deploy فقط یک query از نوع SELECT برای inventory جدول‌های D1 اجرا شد. Schema کامل بود؛ هیچ دستور D1 write، migration، تغییر Secret یا تغییر داده اجرا نشد. بررسی Secret نیز فقط نام AUTH_HMAC_SECRET را خواند.

### ۱۰.۲ علت دقیق پاسخ 530

Artifact اجرای 51136213394 و Tail همان درخواست نشان داد:

- Worker response: HTTP 502, error=UPSTREAM_HTTP_ERROR
- Upstream HTTP status: 530
- Attempts: 2
- Host: cdn10.tsetmc.com
- Attempt: 2
- Server: cloudflare
- Content-Type: text/plain; charset=UTF-8
- Cloudflare Ray ID: a6e1331df989ec58-SEA
- Cloudflare error code: 1016
- Worker version ثبت‌شده در Tail: 267bf143-aaad-476d-8541-12a24c5605e9

معنای 1016 طبق مستندات رسمی Cloudflare، Origin DNS Error است: Cloudflare نمی‌تواند IP سرور مبدأ را resolve کند. علت‌های متداول شامل A record مفقود/نامعتبر یا CNAME با مقصد غیرقابل‌resolve است. جزئیات رسمی:
https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1016/

بنابراین علت فعلی دیگر redirect یا کد Worker نیست؛ پاسخ 530/1016 از لایه Cloudflare مربوط به میزبان بالادستی cdn10.tsetmc.com می‌آید. مشاهده قبلی runner مبنی بر ENOTFOUND برای cdn10.tsetmc.com با این تشخیص هم‌راستاست، اما به‌تنهایی جایگزین شاهد Tail از مسیر Worker نیست.

### ۱۰.۳ اقدام بعدی و وضعیت پذیرش

۱. مالک DNS/زیرساخت TSETMC باید رکورد A یا زنجیره CNAME و origin مربوط به cdn10.tsetmc.com را اصلاح کند، یا یک hostname رسمی و پایدار دیگر معرفی کند.

۲. تا دریافت پاسخ معتبر از upstream، هیچ hostname جایگزین حدسی، redirect-follow یا bypass شبکه‌ای اضافه نشود.

۳. پس از اصلاح DNS توسط مالک upstream، فقط یک GET زنده برای تأیید دریافت داده معتبر و سپس پذیرش دستگاه واقعی اجرا شود.

وضعیت ماژول ۱۱ همچنان BLOCKED / UNVERIFIED است:
- liveQuoteVerified = false
- physicalDeviceAccepted = false
- independentAttestationIssued = false

استقرار تشخیصی موفق بوده، اما دریافت قیمت زنده و پذیرش واقعی محصول هنوز تأیید نشده‌اند.


### ۱۰.۴ تأیید نهایی فقط‌خواندنی پس از deploy

Workflow مستقل read-only در run 51137176633 با نتیجه success اجرا شد و Artifact 17579787409 را ساخت.

این اجرا تأیید کرد:
- Health Worker برابر HTTP 200 است.
- پرداخت و Checkout هر دو false هستند.
- Tail درخواست health و درخواست TSETMC را روی نسخه 267bf143-aaad-476d-8541-12a24c5605e9 ثبت کرد.
- اجرای Worker outcome=ok داشت و exception/runtime error ثبت نشد.
- درخواست TSETMC به‌صورت کنترل‌شده HTTP 502 با upstreamStatus=530 و attempts=2 برگرداند.
- جزئیات upstream: host=cdn10.tsetmc.com، server=cloudflare، errorCode=1016، Ray ID=a6e137361e172ea8-LAX.

مقایسه مستقیم runner در همان Artifact:
- cdn.tsetmc.com: پنج رکورد DNS resolve شدند، اما HTTPS با TimeoutError پایان یافت.
- cdn10.tsetmc.com: DNS با ENOTFOUND شکست خورد.

این شواهد، تشخیص 1016 را از مسیر واقعی Worker و Tail تأیید می‌کنند؛ خطای فعلی در دسترسی به origin/DNS بالادستی است، نه exception یا خطای runtime در Worker. با این حال، دریافت داده معتبر بازار هنوز انجام نشده و وضعیت پذیرش ماژول تغییر نمی‌کند.


## ۱۱. تفکیک Loader قدیمی از REST API و اثر توقف نسخه قدیمی — ۲۲ دسامبر ۲۰۲۶

### ۱۱.۱ بررسی URL ارسالی کاربر

URL بررسی‌شده:
\`https://www.tsetmc.com/Loader.aspx?ParTree=15\`

این مسیر از خانواده صفحه‌های قدیمی \`Loader.aspx / ParTree\` است و نباید به‌عنوان endpoint سلامت REST API تلقی شود. در تاریخ ۱۸ آبان ۱۴۰۵، شرکت مدیریت فناوری بورس تهران اعلام کرده بود دسترسی به نسخه قدیمی وب‌سایت از ۳۰ آذر ۱۴۰۵ متوقف می‌شود و کاربران باید از نسخه جدید در \`https://www.tsetmc.com/\` استفاده کنند.

منبع اطلاعیه:
\`https://www.tasnimnews.ir/fa/news/1405/08/18/3743860/\`

تاریخ جاری این ممیزی ۱ دی ۱۴۰۵ است؛ بنابراین URL قدیمی ارسالی کاربر پس از تاریخ اعلام‌شده توقف نسخه قدیمی آزمایش شده است. سفید ماندن این مسیر با بازنشستگی نسخه قدیمی سازگار است و به‌تنهایی نه خرابی گوشی/مرورگر را ثابت می‌کند و نه خطای 1016 مربوط به CDN را.

### ۱۱.۲ تفکیک دو مسیر فنی

- صفحه مرورگر کاربر: \`www.tsetmc.com/Loader.aspx?ParTree=15\` — مسیر legacy و متوقف‌شده.
- مسیر Worker ماژول ۱۱: REST API روی \`cdn.tsetmc.com/api/...\`؛ کد فعلی در \`server/worker-api.mjs\` برای جست‌وجوی نماد از \`/api/Instrument/GetInstrumentSearch/{symbol}\` و برای قیمت/تاریخچه از endpointهای \`ClosingPrice\` استفاده می‌کند.
- میزبان دوم \`cdn10.tsetmc.com\` فقط fallback ثابت Worker است؛ پاسخ 530/Cloudflare 1016 که قبلاً ثبت شد مربوط به همین میزبان دوم است. این شاهد را نباید به URL قدیمی Loader نسبت داد.

شرکت مدیریت فناوری بورس تهران پیش‌تر انتشار REST API جدید را اعلام کرده و راهنمای رسمی را در \`https://api.tsetmc.com/docs/\` معرفی کرده است. توسعه‌های جدید وب‌سرویس طبق همان اطلاعیه بر REST API متمرکز شده‌اند.

منبع:
\`https://www.tasnimnews.ir/fa/news/1404/10/06/3481080/\`

### ۱۱.۳ اقدام بعدی

۱. صفحه قدیمی Loader از آزمون دسترسی کاربر و معیار سلامت ماژول حذف شود؛ برای مشاهده وب‌سایت، فقط \`https://www.tsetmc.com/\` استفاده شود.

۲. کد Worker فعلی را به‌عنوان REST API جداگانه بررسی کنیم؛ از روی بازنشستگی Loader نتیجه نمی‌گیریم که REST API نیز متوقف شده است.

۳. گلوگاه live data همچنان unresolved است: primary CDN \`cdn.tsetmc.com\` در probe قبلی timeout شد و fallback \`cdn10.tsetmc.com\` خطای 530/1016 داد. پیش از هر تغییر کد، endpoint رسمی و قابل‌دسترسی باید از مستندات رسمی یا پاسخ مالک سرویس تأیید شود.

وضعیت پذیرش ماژول ۱۱ بدون تغییر می‌ماند: live quote و Android acceptance هنوز تأیید نشده‌اند. هیچ deploy، D1 write/migration، تغییر Secret یا تغییر وضعیت پرداخت/Checkout در این بررسی URL انجام نشد.


## ۱۲. شواهد مرورگر کاربر از نسخه جدید TSETMC — ۲۲ دسامبر ۲۰۲۶

کاربر از مرورگر موبایل خود صفحه جدید اطلاعات نماد را با مسیر \`/InstInfo/\` باز کرد و تصویر صفحه را ارائه داد. در تصویر، اطلاعات نماد «فولاد» شامل پنل اطلاعات قیمت، سفارش‌های خریدوفروش، فهرست معاملات و جدول سابقه روزانه نمایش داده می‌شود.

این شاهد تأیید می‌کند که:
- دامنه وب‌سایت جدید \`www.tsetmc.com\` از مرورگر موبایل کاربر قابل دسترسی است.
- صفحه اطلاعات نماد جدید رندر شده و داده‌هایی در UI نمایش داده می‌شود.
- سفید ماندن \`/Loader.aspx?ParTree=15\` مربوط به مسیر قدیمی است و نباید به‌عنوان معیار سلامت نسخه جدید استفاده شود.

محدودیت شاهد:
- تصویر به‌تنهایی زمان‌به‌روز بودن داده‌ها، پاسخ مستقل REST API، یا سلامت endpoint مورد استفاده Worker را اثبات نمی‌کند.
- بنابراین معیارهای \`liveQuoteVerified\` و \`physicalDeviceAccepted\` همچنان false باقی می‌مانند.

گام تفکیکی بعدی، آزمایش مستقیم endpoint جست‌وجوی REST API از همان مرورگر موبایل است:
\`https://cdn.tsetmc.com/api/Instrument/GetInstrumentSearch/%D9%81%D9%88%D9%84%D8%A7%D8%AF\`

اگر پاسخ JSON دریافت شود، دسترسی موبایل به REST CDN تأیید می‌شود و تمرکز عیب‌یابی به مسیر Worker/محیط استقرار محدودتر خواهد شد. اگر timeout یا خطای CDN رخ دهد، مشکل دسترسی به REST CDN از شبکه کاربر نیز محتمل است. این endpoint به‌عنوان مسیر شناخته‌شده در پیاده‌سازی فعلی Worker استفاده شده است؛ تا مشاهده پاسخ واقعی، نتیجه آزمایش باز می‌ماند.


## ۱۳. تست مستقیم REST API از شبکه موبایل کاربر — ۲۲ دسامبر ۲۰۲۶

کاربر URL زیر را مستقیماً در Chrome موبایل باز کرد و تصویر پاسخ را ارائه داد:

\`https://cdn.tsetmc.com/api/Instrument/GetInstrumentSearch/%D9%81%D9%88%D9%84%D8%A7%D8%AF\`

مشاهدات قابل اتکا از تصویر:
- پاسخ JSON با ریشه \`instrumentSearch\` دریافت شد.
- چندین رکورد جست‌وجوی ابزار/نماد نمایش داده شد.
- نتایج شامل نماد و نام شرکت‌های بورسی، از جمله «فولاد»، بودند.
- بنابراین hostname اصلی \`cdn.tsetmc.com\` و endpoint جست‌وجوی REST از شبکه موبایل کاربر قابل دسترسی‌اند.

این شاهد فرض «CDN اصلی به‌طور عمومی از دسترس خارج است» را رد می‌کند. Timeout قبلی primary در GitHub runner/محیط Worker یک مشکل مسیر-وابسته است و نباید به کل سرویس TSETMC تعمیم داده شود. خطای Cloudflare 1016 همچنان فقط برای fallback میزبان \`cdn10.tsetmc.com\` ثابت شده است.

### آزمایش تفکیکی بعدی — مسیر خود Worker از همان گوشی

لطفاً همین درخواست را از طریق Worker فعال اجرا کنید:

\`https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/public/tsetmc?resource=instrument-search&symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF\`

- اگر JSON با \`instrumentSearch\` برگردد: مسیر کامل Worker و upstream در زمان آزمایش سالم است؛ سپس باید باقی منابع قیمت و تاریخچه را جداگانه تست کرد.
- اگر \`UPSTREAM_TIMEOUT\`، \`UPSTREAM_NETWORK_ERROR\` یا \`UPSTREAM_HTTP_ERROR\` برگردد: خود Worker/مسیر egress آن با وجود دسترسی مستقیم موبایل به CDN مشکل دارد. در این حالت باید محیط اجرا، خروجی شبکه و تفاوت fetch سمت Worker با درخواست مرورگر بررسی شود؛ نه DNS عمومی سایت.

این آزمایش فقط GET خواندنی است و هیچ داده‌ای را تغییر نمی‌دهد. تا زمان مشاهده پاسخ آن، \`liveQuoteVerified\` و پذیرش نهایی ماژول ۱۱ باز می‌مانند.


## ۱۴. اصلاح روش تست Worker از نوار آدرس مرورگر — ۲۲ دسامبر ۲۰۲۶

بازبینی کد route و تست‌های آن نشان داد endpoint عمومی TSETMC عمداً فقط درخواست دارای Origin دقیق PWA را می‌پذیرد:

- \`PWA_ORIGIN\` در پیکربندی نمونه برابر \`https://raminhashemi1.github.io\` است.
- در \`server/worker-api.mjs\`، اگر \`cors\` برای درخواست خالی باشد، route مربوط به \`/api/v1/public/tsetmc\` پاسخ HTTP 403 با \`ORIGIN_NOT_ALLOWED\` می‌دهد.
- تست خودکار \`tests/worker-api.test.cjs\` صراحتاً درخواست بدون Origin را با status 403 تأیید می‌کند.

بازکردن URL در نوار آدرس Chrome یک navigation مستقیم است و هدر \`Origin\` موردنیاز این route را مانند fetch جاوااسکریپتی از مبدأ PWA ارسال نمی‌کند. بنابراین خطایی که کاربر با بازکردن مستقیم URL Worker مشاهده کرده، ممکن است صرفاً پاسخ امنیتی مورد انتظار \`ORIGIN_NOT_ALLOWED\` باشد؛ این روش برای نتیجه‌گیری درباره خرابی egress یا upstream معتبر نیست.

روش صحیح بعدی: درخواست GET باید از یک صفحه/کد اجراشده روی مبدأ مجاز PWA با هدر Origin طبیعی مرورگر انجام شود؛ یا از runner مورداعتماد با هدر \`Origin: https://raminhashemi1.github.io\`. تا دریافت متن دقیق خطای کاربر یا اجرای درخواست با Origin مجاز، هیچ نتیجه‌ای درباره سلامت یا خرابی egress Worker ثبت نمی‌شود.

هیچ کد اجرایی، پیکربندی، D1، Secret، deploy، پرداخت یا Checkout در این بازبینی تغییر نکرد.


## ۱۵. تأیید Health از موبایل و اجرای مجدد تشخیص upstream با Origin مجاز — ۲۲ دسامبر ۲۰۲۶

### ۱۵.۱ Health از مرورگر موبایل

کاربر URL زیر را مستقیماً در Chrome باز کرد و پاسخ JSON را ارائه داد:

\`https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/health\`

پاسخ مشاهده‌شده:
\`{"status":"prototype","paymentsEnabled":false,"checkoutEnabled":false}\`

بنابراین endpoint سلامت Worker از شبکه موبایل قابل دسترسی است و هر دو قابلیت پرداخت و Checkout غیرفعال‌اند. این تست، سلامت endpoint دریافت داده TSETMC را اثبات نمی‌کند.

### ۱۵.۲ اجرای تشخیص read-only با Origin دقیق PWA

- GitHub Actions run: 51142957724
- نتیجه workflow: success (تشخیص read-only کامل شد؛ موفقیت workflow به معنی موفقیت upstream نیست)
- Artifact: 17581323873 — \`sahamban-cloudflare-worker-upstream-diagnostic-v2\`
- Worker version ثبت‌شده در Tail: \`267bf143-aaad-476d-8541-12a24c5605e9\`
- درخواست Worker با \`Origin: https://raminhashemi1.github.io\` انجام شد؛ بنابراین خطای 403 ناشی از نبود Origin در navigation مستقیم کاربر، علت این پاسخ نیست.

نتایج:
- Worker Health: HTTP 200
- درخواست Worker TSETMC: HTTP 502، \`UPSTREAM_HTTP_ERROR\`، upstream status 530، دو attempt
- آخرین پاسخ upstream: میزبان \`cdn10.tsetmc.com\`، Cloudflare error 1016، Ray ID: \`a6e15e7b58da6e08-EWR\`
- GitHub runner برای \`cdn.tsetmc.com\`: DNS با پنج رکورد resolve شد، اما HTTPS در مهلت ۹ ثانیه Timeout شد.
- GitHub runner برای \`cdn10.tsetmc.com\`: DNS با \`ENOTFOUND\` شکست خورد.
- Worker Tail: outcome=ok از نظر اجرای runtime، پاسخ route برابر 502، بدون exception؛ نسخه ثبت‌شده همان نسخه فعال \`267bf143\`.

### ۱۵.۳ تفسیر مشترک شواهد موبایل و runner

۱. موبایل کاربر مستقیماً از \`cdn.tsetmc.com/api/Instrument/GetInstrumentSearch/...\` پاسخ JSON واقعی دریافت کرده است؛ پس CDN اصلی در شبکه موبایل قابل دسترسی است.

۲. همان موبایل از Worker پاسخ Health=200 گرفته است؛ پس دامنه Worker و route سلامت در شبکه موبایل قابل دسترسی‌اند.

۳. آزمون read-only با Origin مجاز نشان می‌دهد route TSETMC در Worker هنوز 502 می‌دهد. runner نیز به CDN اصلی Timeout دارد و fallback دوم به علت DNS/Cloudflare 1016 شکست می‌خورد.

بنابراین مشکل، «قطع کامل TSETMC» یا «خاموش بودن Worker» نیست؛ مسیر دسترسی خروجی از محیط Worker/runner به CDN اصلی با مسیر مرورگر موبایل تفاوت دارد. علت ریشه‌ای دقیق egress هنوز اثبات نشده است. همچنین چون کد فعلی خطای attempt اول را هنگام fallback ثبت نمی‌کند، شاهد کافی برای تشخیص دقیق اولین تلاش Worker نداریم.

### ۱۵.۴ اقدام بعدی محدود و ایمن

- هیچ deploy یا تغییر production در این مرحله انجام نشد.
- هیچ D1 write/migration، تغییر Secret یا تغییر وضعیت پرداخت/Checkout انجام نشد.
- پیش از هر اصلاح اجرایی، کد تشخیصی باید هر دو attempt را جداگانه ثبت کند: میزبان، مدت درخواست، نتیجه HTTP یا نوع خطای شبکه/timeout، بدون ثبت body خام یا داده حساس.
- سپس فقط بر مبنای شواهد attempt اول تصمیم گرفته شود که timeout، TLS/egress، DNS یا پاسخ HTTP عامل شکست است. افزودن hostname حدسی یا bypass محدودیت upstream مجاز نیست.

وضعیت پذیرش Module 11 همچنان BLOCKED / UNVERIFIED است؛ دریافت قیمت زنده و پذیرش Android هنوز تأیید نشده‌اند.


## ۱۶. ثبت خطای هر دو تلاش upstream و آزمون‌های رگرسیون — ۲۲ دسامبر ۲۰۲۶

پس از تشخیص اینکه خطای تلاش اول در زمان fallback ثبت نمی‌شد، logging محدود و redacted برای هر دو attempt اضافه شد.

تغییر کد:
- Commit: \`4be0a3b94a7a64758a95b79fb918e7f7ca07a4a6\`
- هر رویداد شکست شامل hostname ثابت، شماره attempt، مدت درخواست، طبقه‌بندی خطا و پیام‌های کوتاه پاک‌سازی‌شده است.
- برای AbortError، دسته \`TIMEOUT\` ثبت می‌شود.
- URL کامل، IP، token، secret و بدنه خام پاسخ upstream ثبت نمی‌شود.
- رفتار fallback و سیاست منع redirect/bypass تغییر نکرده است.

تست‌ها:
- تست‌های Worker و بسته‌بندی آفلاین در run \`51144091765\` با نتیجه success کامل شدند.
- کل smoke suite در run \`51144091714\` با نتیجه success کامل شد.
- در job مربوط به smoke، تمام 37 تست \`worker-api.test.cjs\` موفق بودند.
- تست‌های بسته‌بندی و D1 فقط روی محیط محلی/ایزوله اجرا شدند؛ هیچ D1 عملیاتی تغییر نکرد.

وضعیت استقرار:
- این اصلاح هنوز روی Worker فعال deploy نشده است.
- نسخه فعال همچنان \`267bf143-aaad-476d-8541-12a24c5605e9\` است.
- پرداخت و Checkout خاموش‌اند.
- برای مشاهده log جدید هر دو attempt، باید نسخه تشخیصی با workflow رسمی و تأیید صریح مالک deploy شود؛ پس از deploy، workflow read-only upstream diagnostic دوباره اجرا شود.

این commitها صرفاً کد، تست و مستندات را در مخزن تغییر داده‌اند؛ هیچ D1 write/migration، تغییر Secret، فعال‌سازی پرداخت/Checkout یا deploy عملیاتی انجام نشده است. وضعیت پذیرش live quote و Android همچنان BLOCKED / UNVERIFIED باقی است.


## ۱۷. نتیجه استقرار کنترل‌شده و شکست آزمون live TSETMC — ۲۲ دسامبر ۲۰۲۶

کاربر workflow رسمی \`cloudflare-pilot-deploy.yml\` را اجرا کرد. نتیجه run شماره \`51146453482\`:

- Workflow: \`Sahamban approved free pilot deploy (no paid checkout)\`
- GitHub Actions conclusion: failure
- مرحله fail: \`Verify live TSETMC data through the proxy and capture private Worker diagnostics\`
- مراحل پیشین deploy، build، بررسی Secret names، بررسی schema فقط‌خواندنی، استقرار Worker و بررسی Health همگی success شدند.
- نسخه جدید Worker با ID برابر \`e6aec343-8607-4da9-a113-378431c64b8e\` مستقر شد.
- endpoint Health پس از استقرار پاسخ مورد انتظار را داد و paymentsEnabled=false و checkoutEnabled=false تأیید شدند.

### شواهد دقیق TSETMC در نسخه جدید

- پاسخ route از Worker: HTTP 502 / \`UPSTREAM_HTTP_ERROR\` / دو attempt
- attempt 1: \`cdn.tsetmc.com\`، مدت 7000ms، \`AbortError\`، طبقه‌بندی \`TIMEOUT\`
- attempt 2: \`cdn10.tsetmc.com\`، HTTP 530، Server=Cloudflare، Content-Type=\`text/plain; charset=UTF-8\`
- CF-Ray: \`a6e17581acb85e7d-EWR\`
- Worker Tail: \`outcome=ok\`، بدون exception، responseStatus=502
- Artifact: \`17584199274\`، نام \`sahamban-cloudflare-worker-tail-diagnostic\`

### تفسیر

این بار شواهد attempt اول و دوم از خود Worker فعال به دست آمده‌اند. مشکل صرفاً تست CI یا Origin/CORS نیست: Worker واقعاً در اتصال به CDN اصلی Timeout می‌شود و mirror نیز پاسخ Cloudflare 530 می‌دهد. در عین حال runtime و Health سالم‌اند.

### وضعیت ایمنی و اقدام بعدی

- استقرار نسخه تشخیصی انجام شده است؛ این استقرار پرداخت/Checkout را فعال نکرده است.
- Health صریحاً پرداخت و Checkout را false تأیید کرده است.
- هیچ D1 migration/write، تغییر Secret یا bypass دسترسی upstream در این اقدام ثبت نشده است.
- اقدام بعدی باید بررسی upstream از مسیر شبکه‌ای مجاز/ارائه‌دهنده رسمی یا مسیر relay مجاز باشد؛ نباید hostname تصادفی اضافه شود یا محدودیت Cloudflare دور زده شود.
- پذیرش live quote همچنان BLOCKED است تا Worker از یک منبع رسمی و مجاز داده معتبر دریافت کند و پاسخ زنده با قرارداد داده تطبیق داده شود.


## ۱۸. مسیر آزمایشی موجود برای تفکیک egress ایران از Cloudflare — ۲۲ دسامبر ۲۰۲۶

### ۱۸.۱ نتیجه بازبینی مخزن

بازبینی دوباره نشان داد لازم نیست hostname یا proxy تازه‌ای حدس زده شود. در مخزن، یک relay موقت و محدود برای آزمون دسترسی از runtime منطقه ایران از قبل پیاده‌سازی شده است:

- Workflow: \`.github/workflows/codal-iran-relay-pilot.yml\`
- سرویس: \`codal-iran-relay/server.mjs\`
- آزمون TSETMC: \`tests/tsetmc-iran-relay-capture-v1.cjs\`
- راهنمای عملیاتی: \`codal-iran-relay/README.md\`

این relay، سرویس رسمی TSETMC نیست؛ فقط از یک runtime موقت در منطقه ایران، درخواست‌های GET ثابت را به API عمومی HTTPS خود TSETMC ارسال می‌کند و provenance پاسخ را ثبت می‌کند. مسیر upstream همچنان \`https://cdn.tsetmc.com\` است.

### ۱۸.۲ دامنه دقیق آزمون آماده

ورودی دستی Workflow باید دقیقاً این عبارت باشد:

\`RUN_TEMPORARY_TSETMC_IRAN_EGRESS_TEST\`

این حالت فقط پنج GET عمومی و ثابت برای نماد فولاد با InsCode برابر \`46348559193224090\` اجرا می‌کند:

1. جست‌وجوی نماد؛
2. اطلاعات قیمت جاری؛
3. تاریخچه روزانه؛
4. رویدادهای تعدیل قیمت؛
5. تغییرات تعداد سهام.

کنترل‌های موجود:
- URL، نماد و InsCode از ورودی کاربر دریافت نمی‌شوند؛ مقصدها در کد ثابت‌اند.
- فقط GET؛ بدون سفارش، حساب، سبد یا داده خصوصی.
- redirect رد می‌شود؛ retry خودکار ندارد.
- پاسخ هر درخواست حداکثر ۲ MiB است.
- 401/403/429 یا محتوای غیرمعتبر موفقیت تلقی نمی‌شود.
- پاسخ‌ها با hash و نشانه‌های provenance ثبت می‌شوند؛ freshness و تطبیق داده جداگانه ارزیابی می‌شوند.
- این آزمون به‌تنهایی liveQuoteVerified یا پذیرش Android را true نمی‌کند.

### ۱۸.۳ هزینه و مجوز اجرا

این workflow صرفاً یک تست محلی نیست: برنامه Docker از پیش ساخته‌شده Liara را در region ایران بررسی می‌کند، token خصوصی را تنظیم می‌کند، برنامه را start می‌کند، relay را deploy می‌کند، آزمون را اجرا می‌کند و در پایان stop و scale=0 را دوباره بررسی می‌کند.

با وجود cleanup، توقف برنامه تضمین نمی‌کند همه هزینه‌های احتمالی/منابع رزروشده صفر شوند؛ راهنمای مخزن صراحتاً بررسی billing و حذف برنامه در صورت عدم استفاده را لازم می‌داند. بنابراین اجرای آن بدون تأیید صریح مالک و پذیرش هزینه احتمالی انجام نمی‌شود. در این نوبت هیچ Liara app start/deploy، تغییر secret یا درخواست upstream از مسیر relay انجام نشد.

### ۱۸.۴ تصمیم فنی و گام بعد

این آزمون، کم‌خطرترین راه موجود برای تفکیک فرضیه‌هاست:

- اگر پنج درخواست از relay ایران با provenance معتبر HTTP 200 بگیرند، مشکل به مسیر egress محیط Worker/Cloudflare محدودتر می‌شود؛ سپس باید درباره اتصال Worker به relay خصوصی، احراز هویت server-to-server و هزینه دائمی تصمیم جداگانه گرفته شود.
- اگر relay ایران نیز timeout، access denial، rate limit یا پاسخ غیر JSON بگیرد، آن را دور نمی‌زنیم؛ مسیر relay متوقف می‌ماند و باید از TSETMC یا ارائه‌دهنده مجاز، دسترسی/راهکار رسمی درخواست شود.
- نتیجه relay فقط transport و payload را برای همان پنج endpoint ثابت نشان می‌دهد؛ قیمت زنده همچنان نیازمند هویت دقیق، زمان معامله معتبر، تاریخ جاری تهران و تطبیق مستقل تاریخچه است.

**وضعیت فعلی:** آماده‌سازی کد و آزمون موجود است؛ اجرای relay نیازمند تأیید صریح مالک برای استفاده موقت از Liara و پذیرش هزینه احتمالی است. تا آن زمان Worker، D1، Secretها، پرداخت و Checkout بدون تغییر می‌مانند و Module 11 همچنان BLOCKED / UNVERIFIED است.


## ۱۹. نتیجه موفق آزمون Relay ایران و بررسی محتوای واقعی پاسخ‌ها — ۲۲ دسامبر ۲۰۲۶

### ۱۹.۱ اجرای workflow و پاک‌سازی منابع

- Workflow run: \`51149065930\`
- لینک: \`https://github.com/Raminhashemi1/sahamban/actions/runs/51149065930\`
- ورودی تأییدشده در log: \`RUN_TEMPORARY_TSETMC_IRAN_EGRESS_TEST\`
- نتیجه نهایی GitHub Actions: \`success\`
- Artifact: \`17586710157\` — \`sahamban-tsetmc-iran-folad-evidence-v1\`
- پنج درخواست ثابت به API اصلی TSETMC از Relay ایران انجام شد؛ هیچ مرحله CODAL capture اجرا نشد (گام‌های اختصاصی CODAL در این mode به حالت skipped رفتند).
- مرحله توقف اجرا شد: \`App sahamban-codal-relay stopped.\`
- بررسی مستقل فهرست برنامه‌های Liara: \`PASS: Liara reports app scale=0; compute is stopped.\`

### ۱۹.۲ نتایج transport و صحت manifest

پنج endpoint ثابت همگی HTTP 200 و payload قابل‌خواندن JSON دادند:

| نقش | وضعیت | تعداد رکورد |
|---|---:|---:|
| جست‌وجوی نماد | 200 | 41 |
| قیمت پایانی / quote | 200 | 1 |
| تاریخچه روزانه | 200 | 4,710 |
| تعدیلات قیمت | 200 | 23 |
| تغییرات تعداد سهام | 200 | 12 |

تمام پنج فایل محلی با SHA-256 ثبت‌شده در \`capture.json\` تطبیق داده شدند و هر پنج hash معتبرند.

جست‌وجوی دقیق، شناسه \`46348559193224090\` را به نماد «فولاد» و نام «فولاد مبارکه اصفهان» متصل می‌کند. ردیف اول تاریخچه روزانه نیز همان InsCode را دارد.

### ۱۹.۳ مانع داده‌ای باقیمانده در quote

پاسخ \`GetClosingPriceInfo/46348559193224090\` در فایل \`quote.json\` چنین وضعی دارد:

- \`insCode = "0"\`
- \`instrument = null\`
- \`dEven = 20261222\`
- \`hEven = 71032\`
- \`pClosing = 5860\`
- \`pDrCotVal = 5950\`

در مقابل، اولین ردیف \`history.json\` دارای:
- \`insCode = "46348559193224090"\`
- همان تاریخ و زمان: \`20261222 / 71032\`
- همان دو مقدار: \`pClosing = 5860\` و \`pDrCotVal = 5950\`

این تطبیق عددی/زمانی قرینه مفیدی است، اما جایگزین شناسه صریح quote نیست. validator عمداً به دلیل \`QUOTE_IDENTITY_MISMATCH\`، پذیرش خودکار را متوقف کرده است. وضعیت نهایی capture:
- \`transportStatus = ALL_FIVE_OFFICIAL_PAYLOADS_CAPTURED\`
- \`quoteAcceptance = UNVERIFIED\`
- \`physicalDeviceAccepted = false\`
- \`priceAdjustmentAllowed = false\`
- \`totalReturnApproved = false\`

آزمون در ساعت \`19:28 UTC\` (حدود \`22:58\` تهران) انجام شده و timestamp آخرین داده quote برابر \`07:10:32 UTC\` است؛ بنابراین این نمونه به‌هیچ‌وجه شاهد quote زنده در همان لحظه نیست.

### ۱۹.۴ نتیجه معماری و گام بعد

فرضیه تفاوت مسیر egress تأیید عملی شد: Relay مستقر در منطقه ایران توانست پنج endpoint اصلی را بخواند، درحالی‌که Worker Cloudflare در مسیر قبلی به CDN اصلی Timeout می‌داد و mirror خطای 530 می‌داد.

اما این موفقیت فقط دسترسی transport را ثابت می‌کند، نه آمادگی live quote. گام بعدی باید یک آزمون محدود در زمان باز بودن بازار باشد که دو endpoint ثابت دیگر را با همان InsCode بخواند:
1. \`Instrument/GetInstrumentInfo/{InsCode}\` برای metadata و تأیید هویت مستقل.
2. \`ClosingPrice/GetClosingPriceDaily/{InsCode}/{TehranTradingDate}\` برای مقایسه رکورد روزانه با quote و تاریخچه.

در صورت نیاز، MarketWatch/Trade باید فقط با allowlist ثابت و در زمان بازار بررسی شود. تا قبل از این بررسی، validator نباید به‌خاطر تطبیق قیمت/زمان، شرط \`insCode\` را نادیده بگیرد یا \`quoteAcceptance\` را true کند.

هیچ کد production، Worker، D1، Secret، پرداخت یا Checkout در نتیجه این آزمون تغییر نکرد. برنامه موقت Liara در پایان scale=0 و متوقف تأیید شد. Module 11 برای transport موفق است، اما پذیرش live quote و Android همچنان BLOCKED / UNVERIFIED باقی است.


## ۲۰. آزمون زنده بعدی با تأیید کاربر — برنامه‌ریزی یک‌باره برای ۲۶ دسامبر ۲۰۲۶

کاربر اجرای آزمون زنده بعدی را تأیید کرد. بررسی تقویم نشان داد چهارشنبه ۲۳ دسامبر تعطیلی رسمی بازار است و پنجشنبه/جمعه نیز تعطیلی هفتگی‌اند؛ بنابراین جلسه معاملاتی بعدی شنبه ۲۶ دسامبر ۲۰۲۶ است. شروع آزمون برای ساعت ۱۰:۰۰ تهران (06:30 UTC) تنظیم شده است. این تاریخ قبل از اجرای ساعت معاملاتی جدید ۹ تا ۱۳ از ۲۹ دسامبر است؛ بنابراین guard فعلی ۹ تا ۱۲:۳۰ را اعمال می‌کند.

### ۲۰.۱ دامنه دقیق و ثابت

Workflow فقط در تاریخ \`20261226\` و فقط در ساعات رسمی جلسه تهران اجازه start/deploy می‌دهد. پنج GET ثابت و بدون ورودی caller اجرا می‌شوند:

1. \`Instrument/GetInstrumentInfo/{InsCode}\` — metadata و هویت نماد
2. \`ClosingPrice/GetClosingPriceDaily/{InsCode}/20261226\` — رکورد روزانه تاریخ‌دار
3. \`ClosingPrice/GetClosingPriceInfo/{InsCode}\` — پاسخ quote مورد اختلاف
4. \`ClosingPrice/GetMarketWatch\` با query ثابت — قیمت پایانی، آخرین قیمت و زمان بازار
5. \`Trade/GetTrade/{InsCode}\` — تطبیق آخرین قیمت/زمان با یک معامله شناسایی‌شده

پذیرش تشخیصی فقط وقتی برقرار است که شناسه دقیق و تاریخ در metadata و daily record معتبر باشند، quote هویت صریح فولاد را داشته باشد، قیمت پایانی بین quote/daily/MarketWatch برابر باشد، آخرین قیمت quote با MarketWatch برابر باشد و دقیقاً یک معامله غیرلغوشده با InsCode، تاریخ، زمان و قیمت منطبق وجود داشته باشد. داده باید در پنجره freshness پانزده‌دقیقه‌ای باشد.

### ۲۰.۲ ایمنی و رفتار fail-closed

- Cron: \`30 6 26 12 *\` (06:30 UTC / 10:00 Asia/Tehran)؛ guard سال/تاریخ و ساعت داخل workflow مانع اجرا در هر تاریخ دیگر می‌شود.
- همین approval phrase فقط در workflow_dispatch نیز قابل استفاده است، اما خارج از همان روز/جلسه هیچ GET یا deploy انجام نمی‌شود.
- تمام پنج پاسخ خام و manifest SHA-256 در Artifact با retention سی‌روزه ذخیره می‌شوند.
- اگر quote همچنان \`insCode="0"\` باشد، یا هر identity/date/price/trade check شکست بخورد، مرحله سخت‌گیرانه قرمز می‌شود؛ Artifact با \`always()\` حفظ و cleanup اجرا خواهد شد.
- حتی در صورت تطبیق کامل، \`quoteAcceptance=UNVERIFIED\` و \`liveAcceptance=false\` باقی می‌مانند؛ این آزمون به‌تنهایی پذیرش Production، دستگاه فیزیکی، تعدیلات قیمت یا بازده کل را صادر نمی‌کند.
- برنامه موقت Liara بعد از capture متوقف و \`scale=0\` دوباره از API تأیید می‌شود.
- هیچ CODAL capture، تغییر Worker/D1/Secrets، پرداخت، Checkout یا استقرار Production در این workflow انجام نمی‌شود.

### ۲۰.۳ تغییرات پیاده‌سازی

- Relay فقط یک نقش allowlist جدید برای تاریخ دقیق \`daily-20261226\` گرفته است.
- capture script یک mode جدید \`nextsession26\`، ارزیابی cross-endpoint و guard زمانی اضافه کرده است.
- تست‌ها برای تاریخ/ساعت، شناسه نامعتبر، تاریخ نامعتبر، اختلاف قیمت، trade لغوشده/تکراری و جلوگیری از درخواست خارج از جلسه اضافه شده‌اند.
- Workflow زمان‌بندی و artifact اختصاصی \`sahamban-tsetmc-iran-folad-live-20261226-v1\` دارد.

نتیجه آزمون هنوز اجرا نشده است؛ فقط برنامه‌ریزی و پیاده‌سازی ثبت شده‌اند. نتیجه واقعی باید پس از اجرای workflow در تاریخ مقرر از run و Artifact استخراج شود.


## ۲۱. تکمیل شش محور توسعه و سخت‌سازی Worker — ۲۲ دسامبر ۲۰۲۶

### ۲۱.۱ شاخه، بازبینی و ادغام
- شاخه: `fix/module11-tsetmc-relay-identity-20261222`
- Pull Request: `#311`
- لینک: `https://github.com/Raminhashemi1/sahamban/pull/311`
- PR با تأیید مالک در ۲۲ دسامبر ۲۰۲۶ در `main` ادغام شد.
- Merge commit: `3e8757b8498016fa917c245635ec121c60548afc`
- ادغام، تغییرات source/tests/docs را وارد `main` کرد؛ به‌معنی deploy کردن Worker یا فعال‌سازی Relay نبود.
### ۲۱.۲ کنترل هویت پاسخ
در \`server/worker-api.mjs\`:
- quote فقط در صورت وجود \`closingPriceInfo\` و برابری دقیق \`insCode\` رشته‌ای با شناسه درخواست پذیرفته می‌شود.
- \`insCode=0\`، فیلد مفقود، عدد JSON، مقدار خارج از قالب و شناسه متفاوت با \`UPSTREAM_INSTRUMENT_IDENTITY_UNVERIFIED\` رد می‌شوند.
- در daily history، تمام ردیف‌ها باید شناسه رشته‌ای دقیقاً برابر شناسه درخواست داشته باشند؛ نبود فیلد یا sentinel باعث رد کل پاسخ می‌شود.
- schema پاسخ search، quote، history و prepared-data نیز کنترل می‌شود.
در \`tests/tsetmc-worker-live-v1.cjs\`:
- JSON با parser هویت‌محور خوانده می‌شود تا عدد ۶۴بیتی \`insCode\` به‌علت تبدیل ناامن JavaScript دچار گردشدگی خاموش نشود.
- هویت quote و تمام ردیف‌های تاریخچه مستقل کنترل می‌شود.

### ۲۱.۳ Relay خصوصی اختیاری
مسیر opt-in در Worker فقط برای سه هدف ثابت فولاد نوشته شده است:
- \`instrument-search: فولاد\`
- \`closing-price: 46348559193224090\`
- \`daily-history: 46348559193224090\`

فعال‌سازی نیازمند هر دو binding خصوصی \`TSETMC_IRAN_RELAY_URL\` و \`TSETMC_IRAN_RELAY_TOKEN\` است. URL فقط HTTPS روی hostname allowlist‌شده Liara و بدون path/query/credentials پذیرفته می‌شود. Worker درخواست GET بدون Origin می‌فرستد و transport، source، upstream status، upstream URL دقیق، Content-Type، سقف 2 MiB و SHA-256 را قبل از parse بررسی می‌کند. Timeout سمت Worker چهارده ثانیه است. خطای Relay، 401/403/429، redirect، hash یا provenance نامعتبر هرگز به CDN مستقیم fallback نمی‌شود. سایر نمادها همچنان از مسیر مستقیم فعلی استفاده می‌کنند.

**این adapter فعال نشده است:** هیچ binding یا secret provision نشده، برنامه Liara متوقف است و هیچ deploy یا درخواست زنده جدیدی انجام نشده است. در نبود هر دو binding، رفتار مستقیم فعلی حفظ می‌شود؛ پیکربندی ناقص برای سه هدف فولاد fail-closed با 503 متوقف می‌شود.

### ۲۱.۴ Timeout و خطا
- مسیر مستقیم: timeout هفت‌ثانیه‌ای برای هر تلاش، حداکثر دو hostname ثابت، retry فقط برای خطای شبکه/timeout و HTTP 502/503/504.
- 401/403 صریحاً access-denied محسوب می‌شوند و به mirror دوم retry نمی‌شوند؛ 429 نیز بدون retry برگردانده می‌شود.
- Content-Length نامعتبر/بزرگ، JSON نامعتبر، schema نامعتبر و identity نامعتبر خطاهای جداگانه دارند.
- Relay timeout، auth failure، rate limit، network، provenance و hash mismatch نیز خطاهای مجزا دارند.

### ۲۱.۵ قرارداد API
Workflow discovery به صفحه عمومی \`https://api.tsetmc.com/docs/\` و فقط لینک‌های same-origin آن درخواست محدود GET فرستاد. نتیجه run \`51155753720 و آخرین run 51156260987\`:
- \`OFFICIAL_DOCS_NETWORK_ERROR\`
- \`CONNECT_TIMEOUT\`
- \`UND_ERR_CONNECT_TIMEOUT\`
- \`apiContract=null\`
- \`liveQuoteProbePerformed=false\`

دسترسی مستقیم ابزار وب نیز به همان صفحه موفق نشد. بنابراین OpenAPI رسمی قابل بازیابی نبود و این مورد نباید «تأیید قرارداد رسمی» گزارش شود. endpointهای \`cdn.tsetmc.com/api/...\` فعلی همچنان public/legacy و بدون تضمین SLA مستند می‌شوند؛ مسیرهای آن‌ها به‌عنوان قرارداد رسمی تأیید نشده‌اند.

### ۲۱.۶ آزمون‌ها و CI
Pull Request \`#311\`، workflow رگرسیون را برای pull_request فعال کرده است. run موفق \`51155753630\`:
- Relay security/schema: **37/37 PASS**
- TSETMC capture regression: **17/17 PASS**
- Worker API + identity probe + official discovery unit tests: **48/48 PASS**
- JavaScript syntax checks: PASS

همچنین run \`51155754500\` برای build آفلاین Worker موفق شد. smoke/browser در run 51156260894 و WebKit mobile در run 51156260918 نیز موفق شدند. تمام ۱۶ workflow اجراشده برای PR #311 در وضعیت completed/success قرار گرفتند و هیچ check ناموفقی باقی نماند. موفقیت CI به‌معنای موفقیت اتصال زنده TSETMC یا تأیید قرارداد رسمی نیست.

### ۲۱.۷ وضعیت انتشار و پذیرش پس از ادغام
- PR #311 در ۲۲ دسامبر با Merge commit `3e8757b8498016fa917c245635ec121c60548afc` در `main` ادغام شده است.
- رگرسیون Relay/TSETMC روی `main` در run `51159552080` موفق شد؛ این نتیجه فقط تست‌های محلی/ساختگی و قراردادهای قطعی را پوشش می‌دهد.
- ادغام PR به‌معنی deploy جدید Worker نیست. هیچ binding یا secret مربوط به Relay provision نشده است.
- هیچ D1 migration/write، فعال‌سازی پرداخت یا Checkout انجام نشده است.
- آخرین capture زنده ثبت‌شده همان run `51149065930` است؛ پنج payload با HTTP 200 و hash معتبر دریافت شدند، اما quote به‌علت `insCode=0` تأیید نشد.
- در پایان همان run، برنامه موقت Liara متوقف و `scale=0` از API تأیید شد.
- آزمون پنج‌درخواستی جلسه بعد برای ۲۶ دسامبر ۲۰۲۶، ساعت ۱۰:۰۰ تهران زمان‌بندی شده است؛ تا اجرای آن هیچ ادعای live quote یا Android acceptance مطرح نمی‌شود.
- وضعیت‌های `liveAcceptance`، `physicalDeviceAccepted`، `priceAdjustmentAllowed` و `totalReturnApproved` همچنان `false` یا `UNVERIFIED` باقی می‌مانند.

## ۲۲. سخت‌گیری تکمیلی در تطبیق زمان معامله — ۲۴ دسامبر ۲۰۲۶

### ۲۲.۱ شکاف شناسایی‌شده
در بازبینی مسیر `nextsession26` مشخص شد شرط قبلی، آخرین قیمت quote را با MarketWatch تطبیق می‌داد و MarketWatch را نیز با یک معامله غیرلغوشده هم‌زمان می‌کرد؛ اما زمان آخرین معامله داخل خود quote به‌صورت مستقل با زمان MarketWatch مقایسه نمی‌شد. در نتیجه، دو snapshot با قیمت یکسان ولی زمان معامله متفاوت می‌توانستند از این بخش از کنترل عبور کنند.

### ۲۲.۲ اصلاح
- شرط جدید `quoteLastTradeTimeMatchesMarketwatch` زمان `quote.lastHEven` را با `marketwatch.lastTradeTime` به‌صورت دقیق مقایسه می‌کند.
- `strictLiveEvidenceMatched` بدون تطبیق زمان quote/MarketWatch دیگر `true` نمی‌شود.
- زمان quote در manifest تشخیصی ثبت می‌شود تا اختلاف قابل ممیزی باشد.
- تست‌های رگرسیون برای زمان متفاوت و زمان مفقود quote اضافه شده‌اند.
- هیچ شرط هویت، تازگی یا تطبیق قیمت تضعیف نشده است؛ فقط یک شرط مستقل fail-closed به gate اضافه شده است.

### ۲۲.۳ محدوده و وضعیت
- تغییرات فقط در capture/test و همین گزارش فنی هستند؛ `server/worker-api.mjs`، Worker مستقر، D1، Secretها، پرداخت و Checkout دست‌نخورده‌اند.
- این اصلاح به پنج GET ثابت و زمان‌بندی ۲۶ دسامبر دست نمی‌زند.
- PR #312 در ۲۴ دسامبر ۲۰۲۶ با Merge commit `cbeffaa26f961204af51327b7a6d5f5ce3e4bc0c` در `main` ادغام شد. چون Workflow زمان‌بندی‌شده از شاخه پیش‌فرض `main` اجرا می‌شود، شرط تطبیق دقیق `quote.lastHEven` با `MarketWatch.lastHEven` در اجرای ۲۶ دسامبر فعال است.
- تأیید قرارداد رسمی REST، دریافت quote زنده معتبر و آزمون فیزیکی Android همچنان گیت‌های مستقل و باز هستند.
- رگرسیون پس از ادغام روی `main` در run `51619522954` با موفقیت پایان یافت: Relay security/schema برابر 37/37، capture regression برابر 17/17 و Worker API/identity/official-discovery برابر 48/48؛ Syntax checks نیز موفق شدند. لاگ همان اجرا صفر شکست را نشان می‌دهد. این‌ها تست‌های کنترل‌شده‌اند و اتصال زنده یا قرارداد رسمی را تأیید نمی‌کنند.
