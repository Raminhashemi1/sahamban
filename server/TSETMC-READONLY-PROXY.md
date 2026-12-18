
# واسط خواندنی TSETMC — پیش‌نویس

## هدف
صفحهٔ تشخیص بازار به‌جای درخواست مستقیم از مرورگر، داده‌های عمومی TSETMC را از Worker موجود سهمینو می‌گیرد. این تغییر فعلاً فقط صفحهٔ تشخیص مستقل را به واسط متصل می‌کند؛ مسیر قیمت‌گذاری اصلی اپ تا زمان پذیرش میدانی دست‌نخورده می‌ماند.

## مسیر عمومی
`GET /api/v1/public/tsetmc`

منابع مجاز:
- `resource=instrument-search&symbol=...` → جست‌وجوی نماد
- `resource=closing-price&instrumentId=...` → اطلاعات قیمت پایانی
- `resource=daily-history&instrumentId=...` → تاریخچه روزانه

مقصد بالادستی ثابت است: `https://cdn.tsetmc.com/api`. کلاینت اجازهٔ ارسال URL یا مسیر دلخواه ندارد. شناسه فقط ۸ تا ۲۵ رقم و نماد فقط از مجموعهٔ محدود نویسه‌های فارسی/لاتین/عدد پذیرفته می‌شود.

## محافظت‌ها
- Worker فقط با binding اجباری Cloudflare Rate Limiting پاسخ می‌دهد؛ سهمیهٔ اولیه ۱۲۰ درخواست در هر ۶۰ ثانیه برای هر IP و هر Cloudflare location است. اگر binding غایب یا خراب باشد، مسیر fail-closed با ۵۰۳ پاسخ می‌دهد.
- محدودیت داخلی Cloudflare تقریبی و محلی به هر location است، نه سقف سخت و جهانی؛ IP ممکن است بین کاربران شبکهٔ موبایل/سازمانی مشترک باشد. پیش از استفاده پرترافیک، پایش و تنظیم سهمیه لازم است.
- CORS فقط محدودیت مرورگر است، نه احراز هویت یا محافظت در برابر فراخوانی مستقیم؛ این endpoint عمومی و فقط‌خواندنی است. محدودسازی نرخ پایه در Worker فعال است؛ پیش از استفاده پرترافیک، پایش و بازبینی سهمیه لازم است.
- فقط GET؛ بدون نوشتن، سفارش، دسترسی به D1 یا اطلاعات سبد.
- CORS فقط برای مبدأ دقیق `https://raminhashemi1.github.io`.
- مسیرهای بالادستی allowlist شده؛ جلوگیری از SSRF و redirect.
- timeout هفت‌ثانیه‌ای برای هر تلاش و حداکثر یک تلاش مجدد فقط برای خطای شبکه/timeout.
- پاسخ فقط JSON؛ حداکثر ۲ MiB با خواندن جریانی محدود؛ بدون cache.
- خطاهای 429، HTTP، timeout، شبکه و JSON نامعتبر جداگانه گزارش می‌شوند.
- هیچ شناسه‌ای به‌صورت خودکار انتخاب یا در سبد ذخیره نمی‌شود.

## وضعیت انتشار
- کد Worker و binding محدودسازی نرخ در مخزن موجود است.
- اجرای workflow دستی `Sahamban approved free pilot deploy (no paid checkout)` با شناسه `49490050969` در `2026-12-15T07:40:15Z` و commit `dd05751e1b9b67c7a1c65fa7ff6463c6cf09f613` انجام شد. گام استقرار Worker و health check موفق بودند، اما آزمون read-only TSETMC از مسیر Worker با `HTTP 502 / UPSTREAM_NETWORK_ERROR` شکست خورد؛ بنابراین نتیجهٔ کل workflow `failure` بود.
- در نتیجه، عبارت «هنوز deploy نشده» دیگر دقیق نیست: Worker pilot deploy شده و health آن پاسخ داده، اما دسترسی upstream بازار تأیید نشده است. سلامت Worker به‌تنهایی سلامت endpoint داده بازار را ثابت نمی‌کند.
- صفحهٔ تشخیص مستقل از Worker استفاده می‌کند؛ مسیر اصلی `app.js` همچنان مستقیماً به CDN درخواست می‌فرستد. این PR مسیر production را به Worker تغییر نمی‌دهد.
- هر deploy بعدی باید با بازبینی و تأیید صریح مالک از workflow دستی انجام شود؛ در این کار deploy تازه‌ای انجام نشده است.
- این واسط تضمین پایداری یا مجوز رسمی استفاده از منبع TSETMC نیست. پاسخ قیمت فقط دادهٔ عمومی است و به‌تنهایی توصیه خرید/فروش یا قیمت زندهٔ تأییدشده محسوب نمی‌شود.


## ممیزی فقط‌خواندنی 502 — ۱۸ دسامبر ۲۰۲۶

گزارش تفصیلی: `docs/MODULE-11-TSETMC-WORKER-502-READONLY-AUDIT-2026-12-18.md`.

- آخرین probe موجود Worker در run `50282398935` و artifact `17221160106` در `2026-12-18T11:08:24Z`: مرحله `instrument-search`، HTTP 502، `UPSTREAM_NETWORK_ERROR`. quote و daily-history هنوز از Worker دریافت نشده‌اند.
- deploy قبلی `49490050969` در ۱۵ دسامبر: deploy و health check موفق؛ اولین read بالادستی TSETMC با همان 502 شکست خورد.
- پاسخ 502 از route پس از عبور از Origin و Rate Limiter می‌آید؛ خطای Origin برابر 403، نبود/خرابی limiter برابر 503 و رد سهمیه برابر 429 است. شواهد فعلی ایراد CORS/limiter/D1 را نشان نمی‌دهند.
- `proxyTsetmcRequest` دو hostname ثابت TSETMC را با timeout هفت‌ثانیه‌ای و fallback محدود امتحان می‌کند. علت دقیق TypeError هنوز معلوم نیست؛ DNS/TLS/connect/redirect از artifact فعلی قابل تفکیک نیست.
- شاخه فعلی diagnosticهای `codalNetworkDiagnostics` را به catch اضافه کرده است؛ این تغییر صرفاً observability است و Worker مستقر آن را ندارد. هیچ کد یا config تغییر نکرده و deploy جدید انجام نشده است.
- Module 11 همچنان BLOCKED/UNVERIFIED؛ گام بعدی فقط پس از merge و تأیید صریح مالک برای workflow دستی Cloudflare روی main و یک read-only probe محدود مجاز است.