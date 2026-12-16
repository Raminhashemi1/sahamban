# راه‌اندازی آزمایشی رله CODAL در NSIN CLOUD

این بسته فقط برای آزمون کوتاه و read-only دسترسی به CODAL از یک Runtime در منطقه ایران است. ساخت اپ، پرداخت، استقرار و اتصال به Production توسط این مخزن یا GitHub Actions انجام نمی‌شود.

## ۱. ساخت بسته

پس از ثبت تغییرات در شاخه `fix/codal-original-candidate-tracing-mapping`، Workflow با نام **Sahamban CODAL relay NSIN Cloud package** اجرا می‌شود. در بخش Artifacts، فایل `sahamban-codal-relay-nsincloud` را دریافت کنید. این ZIP شامل Dockerfile مستقل، کد رله و فایل راهنماست. SHA-256 بسته نیز کنار آن قرار می‌گیرد.

اگر Workflow هنوز اجرا نشده است، در GitHub به Actions بروید، همین Workflow را انتخاب کنید، شاخه بالا را انتخاب کنید و **Run workflow** را بزنید. این Workflow فقط تست، Docker build و بسته‌بندی انجام می‌دهد؛ هیچ سرویس ابری ایجاد یا Deploy نمی‌کند.

## ۲. ساخت اپ در NSIN CLOUD

1. وارد [پنل رسمی NSIN CLOUD](https://nsincloud.ir/) شوید.
2. پیش از ساخت اپ، سقف هزینه حساب را تعیین کنید. هزینه بر اساس زمان روشن بودن، CPU، RAM، دیسک و ترافیک محاسبه می‌شود.
3. از **New app** مسیر آپلود ZIP یا Docker را انتخاب کنید و بسته `sahamban-codal-relay-nsincloud.zip` را بارگذاری کنید.
4. منطقه اجرا را صریحاً **ایران** انتخاب کنید؛ آلمان قابل قبول نیست.
5. پورت سرویس را `8080` قرار دهید.
6. برای این آزمون، پلن کوچک با حداقل ۵۱۲ مگابایت RAM انتخاب مناسب‌تری از پلن ۲۵۶ مگابایتی است. قیمت لحظه‌ای و سقف هزینه را در خود پنل کنترل کنید؛ قیمت و ترافیک ممکن است تغییر کند.
7. در تنظیمات Environment اپ، متغیر `CODAL_RELAY_TOKEN` را به‌صورت Secret تنظیم کنید. مقدار آن باید حداقل ۳۲ کاراکتر تصادفی باشد. این مقدار را در Git، Issue، PR یا گفتگو قرار ندهید.
8. فقط پس از کنترل منطقه، پورت، متغیر Secret و سقف هزینه، اپ را Deploy و روشن کنید.

برای تولید توکن در محیط محلی Node.js 22:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

## ۳. آماده‌سازی Workflow بررسی زنده

1. همان مقدار `CODAL_RELAY_TOKEN` را در GitHub Repository با مسیر **Settings → Secrets and variables → Actions → New repository secret** و نام دقیق `CODAL_RELAY_TOKEN` ذخیره کنید. مقدار Secret را در چت نفرستید.
2. آدرس HTTPS اپ را از پنل NSIN CLOUD کپی کنید. آدرس باید Origin ریشه باشد؛ نمونهٔ ساختاری: `https://APP_NAME.nsincloud.ir`، بدون مسیر، Query یا Fragment.
3. آدرس ریشه اپ را به‌عنوان Repository Variable با نام دقیق `CODAL_RELAY_URL` در **Settings → Secrets and variables → Actions → Variables** ذخیره کنید. URL محرمانه نیست؛ توکن فقط در Secret قرار می‌گیرد.
4. در شاخه `fix/codal-original-candidate-tracing-mapping` فایل `codal-iran-relay/NSINCLOUD-VERIFY-READY.txt` را از گزینه **Add file** در GitHub بسازید و فقط متن `ready` را در آن قرار دهید. Commit این فایل، Workflow بررسی زنده را اجرا می‌کند. این فایل عمداً از قبل در مخزن نیست تا قبل از آماده‌شدن اپ، جست‌وجوی زنده ناخواسته آغاز نشود.
5. پس از Commit فایل marker، اجرای Workflow در Actions با نام **Sahamban CODAL NSIN Cloud relay verification** ظاهر می‌شود. در این روش هیچ‌گاه لازم نیست توکن را در ورودی Workflow وارد کنید.

این Workflow:
- HTTPS و پسوند میزبان `.nsincloud.ir` را کنترل می‌کند تا Secret به میزبان دلخواه ارسال نشود.
- سلامت `/healthz` و آزمون‌های رله را بررسی می‌کند.
- سه فایل ثابت CODAL با شناسه‌های رهگیری 921899، 921904 و 922050 را دریافت و بایت، امضای PDF و SHA-256 را با مبنای آینه‌ای مقایسه می‌کند.
- جست‌وجوی مستقل هر ۱۴ پنجره تاریخی TSETMC را اجرا می‌کند و فایل‌های اصلی نامزد را با کنترل مبدأ، وضعیت HTTP، امضای فایل، اندازه و SHA-256 دریافت می‌کند.
- گزارش‌ها و فایل‌های دریافت‌شده را به‌صورت Artifact در همان اجرای GitHub Actions نگه می‌دارد.

خطای شبکه، Timeout، پاسخ 403 یا 429، صفحه ضدربات، Redirect، Schema نامعتبر یا OCR ناقص نباید به‌عنوان جست‌وجوی خالی یا سند تأییدشده تفسیر شود. Workflow در این شرایط گیت پذیرش را ناموفق نگه می‌دارد.

## ۴. توقف اپ و حدود پذیرش

پس از پایان Workflow، از پنل NSIN CLOUD اپ را **خاموش** کنید تا هزینه CPU و RAM ادامه پیدا نکند. Workflow فقط رله را بررسی می‌کند و به API مدیریت حساب NSIN CLOUD متصل نیست؛ بنابراین خاموش‌کردن اپ را خودکار انجام نمی‌دهد. وضعیت خاموشی را در پنل کنترل کنید.

حتی اگر هر ۱۴ فایل رسمی با موفقیت دریافت و هش آن‌ها تأیید شود، این فقط اصالت مسیر دریافت و تطبیق بایت‌ها را ثابت می‌کند. نگاشت حقوقی رویداد، تاریخ مؤثر، محتوای سند، بررسی OCR، تأیید مستقل و Attestation هنوز باید جداگانه انجام شوند. گیت فعلی عمداً `legalEventMappingComplete=false` و `priceAdjustmentAllowed=false` را حفظ می‌کند.

این آزمایش هیچ تغییری در Worker یا Production نمی‌دهد و هیچ ضریب تعدیلی را فعال نمی‌کند.

## مستندات رسمی ارائه‌دهنده

- [NSIN CLOUD](https://nsincloud.ir/)
- [کلیدهای API و سطوح دسترسی NSIN CLOUD](https://nsin.ir/docs/fa/nsincloud/api-keys/)
- [Deploy از مخزن و تنظیمات برنامه](https://nsin.ir/docs/fa/nsincloud/hamgit/)
