> **وضعیت فعلی در ۱۰ دسامبر ۲۰۲۶:** نامزد ارسال جدید `1.0.5 / versionCode 6` با خروجی `both` است؛ مالک این ورودی‌ها را تأیید کرده، اما workflow هنوز dispatch نشده و هیچ APK/AAB نسخه 1.0.5 یا SHA-256 آن وجود ندارد. اطلاعات 1.0.4 در ادامه فقط سابقه تاریخی است و نباید به‌عنوان بسته فعلی بارگذاری شود. تا verify شدن artifactهای جدید، وضعیت هر دو فروشگاه `NOT_SUBMITTED` باقی می‌ماند. checkout و پرداخت خاموش بمانند؛ هیچ secret یا اطلاعات ورود در این فایل ثبت نشود.

---

# روز پنجم — ثبت رسید ارسال به مایکت و کافه‌بازار

وضعیت فعلی: NOT_SUBMITTED — این فایل فقط قالب ثبت رسید است. هیچ ارسال یا ورود به پنل از این سند استنباط نمی‌شود.

## قاعده قبل از ارسال
- نسخه باید همان APK/AAB تولیدی امضاشده و تأییدشده باشد.
- checkout/پرداخت در نسخه اولیه خاموش بماند.
- هیچ SKU یا پرداخت واقعی فعال نشود.
- شناسه بسته باید دقیقاً `ir.sahmino.app` باشد و با پنل فروشگاه تطبیق داده شود.
- نسخه، versionCode و SHA-256 باید از artifact واقعی استخراج و ثبت شوند.
- کلید امضا، رمز، توکن، کد یک‌بارمصرف و اطلاعات ورود در این مخزن ثبت نشوند.

## مایکت
- وضعیت: NOT_SUBMITTED
- تاریخ/ساعت ارسال:
- نام فایل آماده: `app-release.apk` (Artifact: `sahmino-production-release-apk-v1.0.4-5`)
- versionName / versionCode: `1.0.4 / 5`
- SHA-256 APK: `71cbb1ef2339e00f5e6daf2d14001147dc93d3067c8e1b84c92b4dfc9eed0a95`
- Certificate SHA-256: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`
- شناسه بسته در سورس: `ir.sahmino.app`؛ تأیید/رزرو پنل: نامشخص
- شماره پیگیری:
- وضعیت پنل: SUBMITTED / IN_REVIEW / REJECTED / PUBLISHED
- متن دقیق پیام یا ایراد پنل:
- اقدام بعدی و مسئول:

## کافه‌بازار
- وضعیت: NOT_SUBMITTED
- تاریخ/ساعت ارسال:
- نام فایل آماده: `app-release.apk` (Artifact: `sahmino-production-release-apk-v1.0.4-5`؛ فرمت لازم باید در پنل تأیید شود)
- نسخه جایگزین موجود: `app-release.aab` (Artifact: `sahmino-production-release-aab-v1.0.4-5`)
- versionName / versionCode: `1.0.4 / 5`
- SHA-256 APK: `71cbb1ef2339e00f5e6daf2d14001147dc93d3067c8e1b84c92b4dfc9eed0a95`
- SHA-256 AAB: `5cb1784fe2c78e63d249059e7772bae7799dd24739ff5ad2735ff45943bbf4ca`
- Certificate SHA-256: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`
- شناسه بسته در سورس: `ir.sahmino.app`؛ تأیید پنل: نامشخص
- شماره پیگیری:
- وضعیت پنل: SUBMITTED / IN_REVIEW / REJECTED / PUBLISHED
- متن دقیق پیام یا ایراد پنل:
- اقدام بعدی و مسئول:

## معیار بستن روز پنجم
برای هر دو فروشگاه رسید واقعی بارگذاری و شماره پیگیری لازم است. اگر فقط یکی ارسال شد، دیگری BLOCKED باقی می‌ماند. تا مشاهده مدرک واقعی، وضعیت هر دو NOT_SUBMITTED است.


## بسته امضاشده آماده برای بررسی (۴ دسامبر ۲۰۲۶)

وضعیت ارسال همچنان **NOT_SUBMITTED** است؛ اطلاعات زیر از artifact واقعی استخراج شده و برای ثبت رسید پس از عبور از پذیرش/مدارک آماده است:

- نام برنامه: سهمینو
- applicationId: `ir.sahmino.app`
- versionName / versionCode: `1.0.4 / 5`
- APK SHA-256: `71cbb1ef2339e00f5e6daf2d14001147dc93d3067c8e1b84c92b4dfc9eed0a95`
- AAB SHA-256: `5cb1784fe2c78e63d249059e7772bae7799dd24739ff5ad2735ff45943bbf4ca`
- گواهی SHA-256: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`
- [Artifact APK](https://github.com/Raminhashemi1/sahamban/actions/runs/47393245621/artifacts/15870687989)
- [Artifact AAB](https://github.com/Raminhashemi1/sahamban/actions/runs/47393245621/artifacts/15870962548)
- [گزارش امضا و build](DAY-3-SIGNED-RELEASE.md)

**هشدار:** artifact نسخه 1.0.3/code4 برای ارسال استفاده نشود؛ آیکون و label آن پیش از build نهایی اصلاح شدند. فقط 1.0.4/code5 نامزد فعلی است. پیش از بارگذاری، تطبیق fingerprint با نسخه 1.0.2 و پذیرش فیزیکی نسخه نهایی هنوز باز است.


## وضعیت آماده‌سازی مدارک — ۴ دسامبر ۲۰۲۶

- سیاست حریم خصوصی عمومی دوزبانه ایجاد شد: `https://raminhashemi1.github.io/sahamban/privacy.html`.
- صفحه اصلی سهمینو به آن پیوند داده شده و سرویس‌ورکر آن را precache می‌کند.
- تا زمان آخرین بررسی، URL عمومی هنوز نسخه قبلی را ارائه می‌کرد (HTTP 404 برای `privacy.html` و نبود پیوند در صفحه اصلی). وضعیت عمومی باید پس از انتشار Pages دوباره verify شود.
- ایمیل معتبر و هویت ثبتی ناشر در مخزن/تنظیمات قابل مشاهده نیست؛ نباید حدس زده شود.
- سه اسکرین‌شات واقعی از APK 1.0.4 و تأیید فیزیکی همان APK هنوز موجود نیست.
- هیچ‌یک از دو فروشگاه هنوز بسته دریافت نکرده‌اند. وضعیت هر دو `NOT_SUBMITTED` باقی می‌ماند.
