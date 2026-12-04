# وضعیت اجرایی انتشار اولیه سهمینو — ۴ دسامبر ۲۰۲۶

این سند ادامه مستقیم `RELEASE-PLAN-6-DAYS-2026-11-28.md` است و برای جلوگیری از دوباره‌کاری مرجع وضعیت فعلی محسوب می‌شود.

## اختیار مالک
مالک اختیار پیشبرد تصمیم‌های فنی و اجرایی داخل دامنه انتشار اولیه را تا انتشار اعطا کرده است. اطلاعات حقوقی/تماس، اظهارنامه فروشگاه، تأیید فیزیکی و پذیرش فروشگاه جعل یا حدس زده نمی‌شوند. هیچ Restore روی داده واقعی انجام نمی‌شود.

## وضعیت شش روز

| روز | خروجی | وضعیت |
|---|---|---|
| ۱ | SAF و backup Android | شواهد synthetic/native pilot ثبت شده؛ end-to-end در APK نهایی هنوز فیزیکی تأیید نشده |
| ۲ | تثبیت RC، هویت بسته و CI | PASS در سطح سورس و CI |
| ۳ | Release امضاشده | PASS: نسخه 1.0.4 / code 5، APK و AAB امضا و verify شده |
| ۴ | پذیرش و مدارک فروشگاه | صفحه حریم خصوصی عمومی و لینک درون‌برنامه‌ای مستقر و با HTTPS تأیید شد؛ پذیرش دستگاه/هویت ناشر/تصاویر فروشگاه باز |
| ۵ | ارسال مایکت و کافه‌بازار | NOT_SUBMITTED |
| ۶ | بررسی فروشگاه و انتشار | NOT_STARTED |

## بسته امضاشده معتبر

- Version: `1.0.4`, `versionCode=5`
- Package: `ir.sahmino.app`
- Workflow: https://github.com/Raminhashemi1/sahamban/actions/runs/47393245621
- APK SHA-256: `71cbb1ef2339e00f5e6daf2d14001147dc93d3067c8e1b84c92b4dfc9eed0a95`
- AAB SHA-256: `5cb1784fe2c78e63d249059e7772bae7799dd24739ff5ad2735ff45943bbf4ca`
- Certificate SHA-256: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`
- چهار signing secrets موجود در Environment `production-release` در اجرای واقعی استفاده شدند. Keystore تازه ساخته نشد.
- فایل‌های نشست کاری: `/mnt/data/sahmino-1.0.4-release.apk`, `/mnt/data/sahmino-1.0.4-release.aab`.

## کار مستقل جدید انجام‌شده

1. `privacy.html` دوزبانه فارسی/انگلیسی ساخته شد؛ local storage، فایل backup بدون رمزنگاری، درخواست‌های TSETMC/CODAL، فرم Google و میزبانی GitHub Pages را بر اساس اسناد فنی افشا می‌کند.
2. صفحه اصلی `index.html` به سیاست پیوند داده شد.
3. `sw.js` به cache generation `sahamban-static-v150-34` تغییر کرد و `privacy.html` به CORE اضافه شد.
4. آزمون public deployment برای لینک و محتوای سیاست گسترش یافت؛ workflow نیز با تغییر `privacy.html` trigger می‌شود.
5. پیش‌نویس فهرست فروشگاه فارسی/انگلیسی و اسناد روز چهارم/پنجم به‌روز شدند.
6. Artifactهای APK/AAB دانلود و hash فایل‌های اصلی مستقل با مقادیر CI تطبیق داده شد.

## وضعیت عمومی و CI

- اولین اجرای public deployment پس از افزودن سیاست، صفحه قدیمی را دید و به‌علت نبود لینک سیاست شکست خورد.
- public asset inventory نیز `privacy.html: HTTP 404` گزارش کرد؛ این نشان می‌دهد GitHub Pages در آن لحظه با main همگام نبود، نه اینکه منبع فایل غایب باشد.
- آخرین commitهای main:
  - `9a6decea744da4b8268fed3deeb8532a170e445d` — ثبت وضعیت روز پنجم
  - `298de23bee99ad4f9688559f6167d61a575a91b9` — گزارش روز چهارم
  - `408bda31ce990b4a0ea804d869235ea2c999820f` — trigger بررسی عمومی privacy page
- در آخرین بررسی، اجراهای تازه CI در صف/درحال‌اجرا بودند؛ تا تکمیل، نتیجه نهایی ادعا نشود.

## فقط موانع واقعی باقی‌مانده

1. تطبیق گواهی 1.0.4 با نسخه نصب‌شده 1.0.2 و پذیرش end-to-end همان APK روی گوشی، با داده ساختگی و بدون Restore واقعی.
2. سه اسکرین‌شات واقعی از همین APK امضاشده؛ تصاویر موجود در نشست از مرورگر/PWA یا بدون پیوند اثباتی به APK هستند و هنوز به‌عنوان تصاویر Release پذیرفته نشده‌اند.
3. ایمیل معتبر تماس و هویت ثبتی/حقوقی ناشر؛ در اسناد/تنظیمات قابل احراز نیست و نباید حدس زده شود.
4. ورود به پنل‌های مایکت و کافه‌بازار، بررسی شناسه/نوع بسته/رده‌بندی/اظهارنامه و ارسال واقعی.


## قواعد ضدتکرار
- keystore و چهار signing secrets دوباره درخواست/ساخت/تنظیم نشوند.
- 1.0.4/code5 دوباره build نشود مگر نقص مستند یا ردیه فروشگاه.
- آزمون‌های موفق synthetic SAF، cold/warm، offline، smoke و wrapper تکرار نشوند؛ فقط شکاف Release-specific آزموده شود.
- پرداخت/checkout و SKU در انتشار اولیه خاموش بمانند.
- فایل backup، رمز، keystore یا داده سبد واقعی وارد GitHub/چت نشود.

## گزارش‌های مرجع
- [برنامه شش‌روزه](RELEASE-PLAN-6-DAYS-2026-11-28.md)
- [روز اول](release-evidence/DAY-1-ANDROID-SAF-ACCEPTANCE.md)
- [روز دوم](release-evidence/DAY-2-RELEASE-CANDIDATE.md)
- [روز سوم](release-evidence/DAY-3-SIGNED-RELEASE.md)
- [روز چهارم](release-evidence/DAY-4-STORE-MATERIALS.md)
- [رسیدهای روز پنجم](release-evidence/DAY-5-SUBMISSION-RECEIPTS.md)
- [سیاست حریم خصوصی عمومی](privacy.html)
- [Issue دفتر ثبت تصمیم‌ها](https://github.com/Raminhashemi1/sahamban/issues/219)


## تأیید جدید — انتشار عمومی Privacy PASS (۴ دسامبر ۲۰۲۶)

پس از همگام‌شدن GitHub Pages:
- [public deployment smoke 47399838840](https://github.com/Raminhashemi1/sahamban/actions/runs/47399838840) — SUCCESS؛ homepage link و privacy content از HTTPS بررسی شد.
- [PWA asset inventory 47399764360](https://github.com/Raminhashemi1/sahamban/actions/runs/47399764360) — SUCCESS؛ ۸۶ فایل first-party از source و public HTTPS تأیید شدند.
- URL عمومی: https://raminhashemi1.github.io/sahamban/privacy.html

مانع انتشار عمومی سیاست رفع شد. این موفقیت، بازبینی حقوقی یا تأیید ناشر/فروشگاه یا پذیرش فیزیکی را جایگزین نمی‌کند.


## وضعیت تکمیلی در ادامه کار — ۴ دسامبر ۲۰۲۶

- [x] GitHub Pages build/deploy run `47399837977` تکمیل شد؛ هر سه job از جمله deploy نتیجه SUCCESS داشتند.
- [x] [Public deployment smoke 47399838840](https://github.com/Raminhashemi1/sahamban/actions/runs/47399838840) از HTTPS عمومی بررسی کرد که صفحه اصلی لینک سیاست را دارد و محتوای `privacy.html` منتشر شده است.
- [x] [PWA asset inventory 47399764360](https://github.com/Raminhashemi1/sahamban/actions/runs/47399764360) با ۸۶ فایل first-party موفق شد.
- [x] سیاست عمومی از گیت «منتشر نشده/404» خارج شد؛ این نتیجه تأیید حقوقی یا ناشر نیست.
- [ ] تصاویر واقعی از APK امضاشده: تلاش برای خودکارسازی capture با workflow انجام شد، اما workflow اولیه بدون ایجاد job خاتمه یافت؛ capture موفق یا artifact تصویر هنوز ثبت نشده است. job محافظت‌شده capture در `.github/workflows/android-pilot-debug.yml` نگهداری شده و اجرای معتبر آن هنوز لازم است.
- [ ] تصاویر موبایلی موجود در نشست، بعضی نمای مرورگر Chrome/PWA هستند و اتصال آن‌ها به APK 1.0.4 اثبات نشده؛ بنابراین برای گیت «سه تصویر واقعی همان APK» استفاده نمی‌شوند.
- [ ] پذیرش فیزیکی APK 1.0.4، تطبیق fingerprint با نصب 1.0.2، و آزمون end-to-end backup/export/preview روی دستگاه مالک باز است.
- [ ] ایمیل تماس معتبر و هویت ثبتی ناشر و بررسی پنل‌های دو فروشگاه باز هستند.

**وضعیت اصلاح‌شده:** Privacy public deployment = PASS؛ Signed APK/AAB = PASS؛ store screenshots = NOT YET CAPTURED; physical owner acceptance = BLOCKED; Myket/Bazaar = NOT_SUBMITTED.
