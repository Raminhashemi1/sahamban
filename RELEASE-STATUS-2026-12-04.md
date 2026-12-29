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
- [ ] تصاویر واقعی از APK امضاشده: تلاش‌های خودکار capture در ۴ دسامبر بدون job/تصویر معتبر خاتمه یافتند و workflowهای آزمایشی capture حذف شدند؛ در main فعلی job capture فعالی وجود ندارد و هیچ artifact تصویری پذیرفته‌شده‌ای ثبت نشده است. تصاویر باید پس از نصب و بازبینی واقعی APK تهیه شوند.
- [ ] تصاویر موبایلی موجود در نشست، بعضی نمای مرورگر Chrome/PWA هستند و اتصال آن‌ها به APK 1.0.4 اثبات نشده؛ بنابراین برای گیت «سه تصویر واقعی همان APK» استفاده نمی‌شوند.
- [ ] پذیرش فیزیکی APK 1.0.4، تطبیق fingerprint با نصب 1.0.2، و آزمون end-to-end backup/export/preview روی دستگاه مالک باز است.
- [ ] ایمیل تماس معتبر و هویت ثبتی ناشر و بررسی پنل‌های دو فروشگاه باز هستند.

**وضعیت اصلاح‌شده:** Privacy public deployment = PASS؛ Signed APK/AAB = PASS؛ store screenshots = NOT YET CAPTURED; physical owner acceptance = BLOCKED; Myket/Bazaar = NOT_SUBMITTED.


## بازیابی APK نسخه 1.0.2 و نقطه تحویل — ۶ دسامبر ۲۰۲۶

- APK نسخه 1.0.2 از Actions artifact اصلی `sahmino-production-release-apk-v1.0.2-3`، شناسه `15616066063`، در run [46901305663](https://github.com/Raminhashemi1/sahamban/actions/runs/46901305663) بازیابی شد.
- Commit مبنای build: `c40ebf4617bb88ad53ba30e41dd27cd791c0c5ce`.
- اندازه فایل استخراج‌شده: 927,951 bytes؛ SHA-256 مستقل: `e90bbf04e7b58bc15674f047f4b76b6fa17fce77e1f84dd290252fc9d5e67f26`.
- گواهی ثبت‌شده در log ساخت 1.0.2 با گواهی 1.0.4/code5 در run `47393245621` یکسان است: SHA-256 `51:B4:DD:D7:B0:52:1D:CE:94:32:22:10:AA:E4:14:96:47:99:F9:AA:3F:EA:E7:9B:4A:1B:11:01:AA:18:FE:45`؛ SHA-1 `BC:D4:B5:11:3C:CD:14:48:02:E2:17:41:D9:42:E5:EE:89:64:F4:E8`؛ serial `ef1670f2db2f6101`.
- نتیجه فقط همسانی signing certificate است؛ نصب/به‌روزرسانی واقعی و حفظ داده روی دستگاه همچنان OPEN است.
- باینری APK به Git commit نشده؛ از Actions artifact قابل بازیابی است و SHA-256 مستقل آن بالا ثبت شده است.

**سند انتقال گفتگو و نقطه ادامه:** [CHAT-HANDOFF-2026-12-06-FA.md](CHAT-HANDOFF-2026-12-06-FA.md). این سند وضعیت مستند، گیت‌های باز، قواعد ضدتکرار و متن ثابت انتقال به گفتگوی جدید را نگه می‌دارد.


## اصلاح دامنه پذیرش اندروید — ۷ دسامبر ۲۰۲۶

بازخوانی `android-pilot/README.md` تأیید می‌کند مالک در ۳ دسامبر ۲۰۲۶ آزمون مستقل Synthetic SAF را روی Samsung Galaxy S23 FE با موفقیت انجام داده است: بازشدن picker، ذخیره و خواندن فایل دارای marker آزمایشی، و لغو درخواست دوم بدون ذخیره. این مسیر مستقل synthetic save/find/read/cancel، PASS است و نباید دوباره درخواست/تکرار شود.

آنچه همچنان باز است فقط پذیرش نسخه‌محور Release: نصب/به‌روزرسانی APK امضاشده 1.0.4 روی دستگاه و حفظ داده، آزمون واقعی export/preview در PWA تولیدی داخل WebView و مسیرهای موردنیاز بدون Restore روی داده واقعی. این‌ها با آزمون synthetic SAF یکسان نیستند.

طبق تصمیم مالک، آزمون اینترنت ضعیف از اولویت‌ها و دامنه توسعه خارج است و نباید در فهرست کارهای باز قرار گیرد.


## پذیرش اولیه APK نسخه 1.0.4 روی گوشی مالک — ۷ دسامبر ۲۰۲۶

گزارش مستقیم مالک پس از نصب artifact رسمی `sahmino-production-release-apk-v1.0.4-5` (run `47393245621`، artifact `15870687989`):
- نصب APK: موفق، طبق گزارش مالک.
- بازشدن برنامه: موفق، طبق گزارش مالک.
- نمایش ماژول‌ها و اطلاعات قبلی: صحیح، طبق گزارش مالک.
- عملکرد دکمه/فرم پشتیبانی: صحیح، طبق گزارش مالک.

این مورد به‌عنوان **Owner-reported initial device acceptance = PASS** ثبت می‌شود. این گزارش تأیید مستقل با log دستگاه یا تصویر نیست؛ بنابراین در اسناد فروشگاهی منبع شواهد «گزارش مالک» ذکر شود.

گیت‌های جداگانه همچنان باز هستند:
- آزمون Release-specific export/preview در WebView و مسیرهای Backup/SAF موردنیاز، با داده ساختگی و بدون Restore روی داده واقعی.
- سه screenshot واقعی و قابل انتساب به APK امضاشده.
- تکمیل هویت و اطلاعات تماس ناشر و بررسی پنل‌های مایکت و کافه‌بازار.
- ارسال فروشگاهی تا زمان وجود رسید، `NOT_SUBMITTED` باقی می‌ماند.

آزمون مستقل Synthetic SAF قبلی در ۳ دسامبر PASS شده و نباید تکرار شود. آزمون اینترنت ضعیف خارج از دامنه است.


## سخت‌سازی مسیر ذخیره پشتیبان SAF — ۷ دسامبر ۲۰۲۶

ممیزی `MainActivity.java` نشان داد callback ذخیره قبلاً پس از بسته‌شدن OutputStream موفقیت را گزارش می‌کرد، بدون اینکه سند مقصد را دوباره بخواند و تطبیق دقیق بایت‌ها را ثابت کند. برای جلوگیری از اعلام موفقیت کاذب، اصلاح زیر در main ثبت شد:
- commit کد: `aff1ce9fdbcb14cca3c5182269a6b4e1e62e837f` — بازخوانی فایل انتخاب‌شده از طریق ContentResolver، سقف 256 KiB و الزام برابری byte-for-byte پیش از گزارش `saved`.
- commit آزمون: `6335a51342b2ba1f4606404c079b6b7d6a10b9b7` — regression assertion برای readback و تطبیق.
- commit مستندات: `09338d8f2eb035d88b41adb6e641d833f26e38b8`.

CI Android debug روی commitهای کد، تست و HEAD اجرا شده است:
- `47868588301` (کد)، `47868595943` (تست)، `47868603751` (HEAD).
در زمان ثبت این یادداشت هر سه هنوز `in_progress` بودند؛ تا بررسی conclusion هیچ PASS تازه‌ای ادعا نمی‌شود.

این تغییر APK امضاشده 1.0.4 را تغییر نمی‌دهد و artifact قبلی را جایگزین نمی‌کند. برای ورود اصلاح به نسخه فروشگاهی بعدی باید نسخه جدید build و با همان کلید تولید امضا شود. پذیرش واقعی جریان PWA→WebView در APK 1.0.4، تصاویر واقعی و مدارک/پنل ناشر همچنان گیت‌های جدا هستند. آزمون Synthetic SAF قبلی تکرار نمی‌شود و Restore روی داده واقعی انجام نمی‌شود.


### نتیجه نهایی CI سخت‌سازی SAF — ۷ دسامبر ۲۰۲۶

سه اجرای workflow `Sahmino Android pilot debug APK` اکنون همگی با conclusion برابر `success` تکمیل شده‌اند:
- run `47868588301`، commit کد `aff1ce9fdbcb14cca3c5182269a6b4e1e62e837f` — Android identity/security tests، local-backup bridge tests، Java origin-policy checks، debug build، APK signature verification و artifact upload همگی SUCCESS.
- run `47868595943`، commit تست `6335a51342b2ba1f4606404c079b6b7d6a10b9b7` — regression tests شامل الزام SAF readback و exact byte comparison، build و signature verification همگی SUCCESS.
- run `47868603751`، commit مستندات/HEAD `09338d8f2eb035d88b41adb6e641d833f26e38b8` — کل workflow از ابتدا تا انتها SUCCESS.

Artifactهای تولیدشده فقط debug/test هستند؛ هیچ‌کدام Release امضاشده فروشگاهی نیستند و APK 1.0.4 موجود را جایگزین نمی‌کنند. این CI موفقیت compile/regression/build را ثابت می‌کند، نه پذیرش PWA واقعی داخل WebView روی دستگاه یا صحت عملیاتی نسخه فروشگاهی. اصلاح SAF باید در نسخه بعدی با افزایش نسخه و امضای همان کلید تولید اعمال شود.


## آزمون مستقل Java برای SAF readback — ۷ دسامبر ۲۰۲۶

برای اینکه شرط exact readback فقط درون Activity قابل آزمون نباشد، منطق محدود و مستقل به `BackupFileVerifier` منتقل شد. تست Java خالص چهار حالت را بررسی می‌کند: تطبیق دقیق بایت‌ها، محتوای متفاوت، فایل خالی و عبور از سقف حجم. workflow اندروید اکنون این تست را با `javac/java` پیش از build اجرا می‌کند و تست رگرسیون Node نیز اتصال Activity به verifier را بررسی می‌کند.

- verifier: `305ef8a70c9be760c4b1d752880b9688469dcfe1`
- unit test: `f23c5976594faa2e78661aa7e3e1acc1e442f489`
- استفاده در MainActivity: `79d0242441ac834787744a03f57f01e796bcfabc`
- regression integration test: `a0655300e1d08f4887e7e448f2affee32e203a49`
- CI workflow update: `bb5caa83f7281494c3b5d75a30e64956a8d2d325`

وضعیت آخرین مشاهده: run `47869792179` (integration test commit) و run `47869800487` (workflow update) هر دو در GitHub Actions با وضعیت `queued` بودند؛ هنوز هیچ نتیجه PASS/FAIL برای این تغییرات ثبت نشده است. منتظر نتیجه CI بمانید و تا آن زمان این آزمون‌ها را «اضافه شده، در انتظار اجرا» بنامید. APK Release 1.0.4 و داده‌های کاربر دست‌نخورده‌اند.


## تکمیل CI آزمون مستقل Java و ساخت APKهای debug — ۷ دسامبر ۲۰۲۶

دو اجرای جدید پس از افزودن `BackupFileVerifier` و unit test مستقل Java تکمیل شدند:
- [run 47869792179](https://github.com/Raminhashemi1/sahamban/actions/runs/47869792179)، commit `a0655300e1d08f4887e7e448f2affee32e203a49`: SUCCESS؛ Node regression، local backup bridge tests، Java navigation/origin policy، Java exact-readback test، build TEST-ONLY debug APK، signature verification و artifact upload.
- [run 47869800487](https://github.com/Raminhashemi1/sahamban/actions/runs/47869800487)، commit `bb5caa83f7281494c3b5d75a30e64956a8d2d325`: SUCCESS؛ همه آزمون‌ها و ساخت/بررسی امضای دو APK debug مستقل (SAF acceptance و homepage support).

Artifactهای run دوم:
- `16082236915`: `sahmino-android-pilot-debug-UNSIGNED-FOR-STORE` (debug/test only)
- `16080339726`: `sahmino-support-homepage-debug-NOT-FOR-STORE` (debug/test only)

این artifactها بسته Release امضاشده نیستند و برای فروشگاه مناسب نیستند. APK رسمی 1.0.4/code5 دست‌نخورده است. اصلاح readback هنوز فقط در سورس/CI debug تأیید شده؛ برای ورود به بسته تولیدی باید Release جدید با versionCode بالاتر و همان keystore تولید build و fingerprint آن با 1.0.4 مقایسه شود. ارسال فروشگاهی همچنان NOT_SUBMITTED است.


## نقطه بعدی برای Release تولیدی — پس از CI سبز، ۷ دسامبر ۲۰۲۶

کد SAF readback و تست مستقل آن اکنون در CI debug سبز هستند، اما هنوز در APK تولیدی امضاشده 1.0.4 وارد نشده‌اند. workflow تولیدی `.github/workflows/android-release.yml` فقط با `workflow_dispatch` اجرا می‌شود و ورودی‌های صریح می‌خواهد: `version_code`، `version_name` و `output_format`. این workflow به environment محافظت‌شده `production-release` متکی است و secrets را فقط در runner موقت مصرف می‌کند؛ هیچ secret نباید در repo/chat افشا شود.

پیشنهاد فنی برای نسخه اصلاح‌شده بعدی، با توجه به آخرین بسته رسمی 1.0.4/code5:
- `versionName = 1.0.5`
- `versionCode = 6`
- `output_format = both` (APK + AAB)

این مقادیر هنوز به‌عنوان پیشنهاد ثبت می‌شوند، نه Release ساخته‌شده یا ورودی dispatchشده. GitHub connector فعلی امکان اجرای `workflow_dispatch` را در دسترس نمی‌گذارد؛ بنابراین Release امضاشده جدید از این نشست قابل اجرا نیست. پس از تأیید مالک برای versionName/versionCode و اجرای workflow از رابط GitHub، باید:
1. APK/AAB هر دو verify شوند؛
2. applicationId برابر `ir.sahmino.app` و versionCode برابر 6 تأیید شود؛
3. certificate SHA-256 با 1.0.4 برابر `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45` مقایسه شود؛
4. APK جدید روی گوشی نصب و حفظ داده/ماژول‌ها/پشتیبانی بررسی شود؛
5. فقط سپس نسخه برای تصاویر و پنل فروشگاه آماده تلقی شود.

تا قبل از آن، Release 1.0.4/code5 نسخه سالم فعلی است و دست‌نخورده می‌ماند؛ debug artifacts run `47869792179` و `47869800487` جایگزین Release نیستند.


## تأیید مالک برای نسخه اصلاحی 1.0.5 — ۷ دسامبر ۲۰۲۶

مالک صریحاً با نسخه پیشنهادی بعدی موافقت کرد:
- `versionName = 1.0.5`
- `versionCode = 6`
- `output_format = both` (APK + AAB)
- شناسه بسته باید `ir.sahmino.app` باقی بماند.
- گواهی امضا باید با نسخه سالم 1.0.4 یکسان باشد؛ fingerprint مرجع SHA-256: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`.

این تأیید، اجازه استفاده از workflow موجود برای ساخت نسخه مذکور است؛ اما به‌معنای اجرای workflow، ساخت artifact یا تأیید امضای نسخه 1.0.5 نیست. ابزار GitHub متصل در این نشست endpoint/action لازم برای `workflow_dispatch` ندارد. بنابراین هیچ ادعای build یا upload انجام نشده است. اجرای دستی باید در GitHub Actions، workflow با نام `Sahmino signed production release` و شاخه `main` انجام شود؛ ورودی‌ها دقیقاً `6`, `1.0.5`, `both` هستند. Environment موجود `production-release` و secrets فعلی استفاده شوند؛ هیچ کلید یا رمزی در مخزن/چت قرار نگیرد.

پس از اجرا، فقط با شواهد run/artifact:
1. APK و AAB هر دو verify شوند.
2. package `ir.sahmino.app` و versionCode 6 کنترل شوند.
3. certificate SHA-256 با fingerprint نسخه 1.0.4 مقایسه شود.
4. hashهای APK/AAB ثبت شوند.
5. نصب به‌روزرسانی روی گوشی مالک و حفظ داده/ماژول‌ها/پشتیبانی با نتیجه واقعی ثبت شود.

تا قبل از این شواهد، Release 1.0.4/code5 نسخه سالم فعلی است و دست‌نخورده باقی می‌ماند؛ وضعیت 1.0.5 برابر APPROVED / NOT_DISPATCHED است.


## سخت‌سازی کنترل‌های انتشار 1.0.5 — ۷ دسامبر ۲۰۲۶

پس از تأیید مالک برای `versionName=1.0.5`, `versionCode=6`, `output_format=both`، workflow تولیدی بازبینی و سخت‌سازی شد:
- commit `da1dfc204863f4789aff7b298cc28837b2463e63`: افزودن کنترل شناسه بسته و نسخه APK با `aapt dump badging` و مقایسه fingerprint گواهی امضای APK/AAB با fingerprint مرجع نسخه 1.0.4.
- commit `6cfc51374004cd4ef60b04ab75640ef79e30c269`: اصلاح escaping دستورات shell در مرحله کنترل گواهی.

Fingerprint مرجع مورد انتظار: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`. هر اختلاف امضا باعث fail شدن workflow می‌شود؛ صرفاً چاپ fingerprint کافی نیست.

وضعیت فعلی: workflow فقط `workflow_dispatch` دارد و هنوز اجرا نشده است. ابزار GitHub متصل در این نشست قابلیت dispatch ندارد؛ بنابراین 1.0.5 هنوز ساخته نشده، artifact APK/AAB وجود ندارد و هیچ ارسال فروشگاهی انجام نشده است. اجرای دستی از Actions با ورودی‌های تأییدشده `6`, `1.0.5`, `both` لازم است. secrets فقط در environment محافظت‌شده `production-release` استفاده شوند؛ هیچ کلید یا رمزی در مخزن/چت قرار نگیرد.

پس از run موفق باید هر دو artifact، package، versionCode، fingerprint، SHA-256 و سپس نصب به‌روزرسانی روی گوشی مالک بررسی شوند. نسخه سالم 1.0.4/code5 دست‌نخورده باقی می‌ماند.


---

## دستور قطعی مالک — توقف توسعه و فقط تکمیل انتشار اولیه | ۱۰ دسامبر ۲۰۲۶

**این دستور، اولویت اجرایی فعلی پروژه است و هر roadmap توسعه‌ای را تا بعد از انتشار اولیه متوقف می‌کند.**

### هدف واحد
انتشار نسخه فعلی سهمینو برای Android در مایکت و کافه‌بازار؛ با checkout، پرداخت و SKU خاموش. هیچ قابلیت تازه، اتصال جدید داده، بازطراحی، مهاجرت یا توسعه تجاری در دامنه این مرحله نیست.

### نسخه انتشار
- نسخه بعدی مورد تأیید مالک: `versionName=1.0.5`، `versionCode=6`، خروجی `both` (APK + AAB).
- شناسه بسته: `ir.sahmino.app`.
- گواهی مرجع SHA-256: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`.
- نسخه 1.0.4/code5 همچنان آخرین بسته امضاشده و قابل بازیابی است؛ 1.0.5 هنوز dispatch/build نشده است.
- workflow موجود `.github/workflows/android-release.yml` باید از GitHub Actions با ورودی‌های تأییدشده `6`, `1.0.5`, `both` اجرا شود. این نشست ابزار dispatch ندارد؛ بنابراین اجرای workflow یا وجود artifact نسخه 1.0.5 ادعا نمی‌شود.

### کارهای انجام‌شده که تکرار نمی‌شوند
- ساخت و بررسی امضای APK/AAB نسخه 1.0.4 و تطبیق fingerprint با نسخه 1.0.2 از روی build logs.
- آزمون مستقل Synthetic SAF روی Galaxy S23 FE در ۳ دسامبر: ذخیره، یافتن، خواندن فایل ساختگی و لغو درخواست دوم.
- CIهای Android debug و آزمون مستقل SAF readback در ۷ دسامبر.
- نصب اولیه 1.0.4 و نمایش ماژول‌ها/اطلاعات قبلی و فرم پشتیبانی طبق گزارش مالک.
- انتشار عمومی صفحه حریم خصوصی و smoke عمومی HTTPS طبق شواهد ۴ دسامبر.
- آزمون شبکه ضعیف خارج از دامنه است و نباید دوباره مطرح شود.

### فقط گیت‌های واقعی باقی‌مانده
1. اجرای workflow تولیدی 1.0.5/code6 و ثبت artifactهای APK/AAB، SHA-256 و تأیید امضای همان گواهی.
2. پذیرش نسخه‌محور 1.0.5 روی گوشی مالک: نصب/به‌روزرسانی و حفظ داده؛ آزمون محدود export/preview داخل WebView با داده ساختگی و بدون Restore روی سبد واقعی.
3. تهیه سه screenshot واقعی از داخل همان APK امضاشده 1.0.5؛ تصویر PWA/Chrome یا Debug APK جایگزین نیست.
4. تکمیل و تأیید ایمیل تماس و هویت ناشر و بازبینی حقوقی نهایی متن‌ها؛ هیچ اطلاعاتی حدس زده نمی‌شود.
5. بررسی فیلدهای پنل مایکت و کافه‌بازار، بارگذاری بسته مناسب هر فروشگاه و ثبت رسید/شماره پیگیری واقعی.
6. پیگیری پاسخ فروشگاه‌ها تا `PUBLISHED` یا ثبت دقیق `IN_REVIEW` / `REJECTED`.

### قواعد توقف توسعه
- هیچ اتصال Fundai، scraping جدید TSETMC/CODAL، دریافت بنیادی جدید، قابلیت جدید یا تغییر UI وارد نسخه انتشار نمی‌شود.
- Issue #253 و PR #254 (مسیر Fundai) به بعد از انتشار اولیه موکول می‌شوند.
- PRهای باز غیرمرتبط با بسته انتشار، بدون تشخیص مستندِ stop-ship وارد Release Candidate نمی‌شوند.
- فقط اصلاحی مجاز است که فروشگاه یا آزمون Release-specific به‌طور مستند آن را برای انتشار لازم بداند.
- اطلاعات سبد، نمادها، هشدارها و تنظیمات کاربران دست‌نخورده می‌مانند.
- checkout، پرداخت و SKU خاموش می‌مانند.
- هیچ‌گاه APK Debug به‌عنوان Release معرفی نمی‌شود و هیچ فروشگاهی تا دریافت رسید واقعی `SUBMITTED` اعلام نمی‌شود.

**تعریف پایان:** artifact امضاشده 1.0.5 تأیید شود، پذیرش دستگاه و مدارک فروشگاه تکمیل گردد، بسته به هر دو فروشگاه ارسال شود و وضعیت واقعی بررسی/انتشار ثبت شود. موفقیت CI به‌تنهایی پایان کار نیست.


### وضعیت PRهای مرتبط با ایمنی در زمان توقف توسعه — ۱۰ دسامبر ۲۰۲۶

- PR #251 (تفکیک بررسی اجمالی از حسابرسی کامل) و PR #252 (fail-closed برای هویت مبهم نماد) باز و Draft هستند؛ CIهای مرتبط سبز بوده‌اند، اما هیچ‌کدام Merge نشده‌اند و در بسته 1.0.4 موجود نیستند.
- این دو PR به‌عنوان اصلاحات ایمنیِ از قبل آماده‌شده نگه داشته می‌شوند؛ توسعه جدید انجام نمی‌شود. پیش از ارسال باید روشن شود مسیرهای مربوطه در نسخه اولیه با این اصلاحات ایمن شده‌اند یا صریحاً خارج از استفاده/ادعای نسخه اولیه باقی می‌مانند.
- PR #248 (آزمون Debug/Emulator) و PR #254 (مستند معماری Fundai) بسته شدند، بدون Merge. Issue #253 به بعد از انتشار اولیه موکول شد.
- این تصمیم به معنی تأیید یا ادغام PRهای ایمنی نیست؛ وضعیت آن‌ها باید با شواهد واقعی Release Candidate تعیین تکلیف شود.


**Snapshot after release-only registration:** main HEAD is `57e7dd112510d7256de5613a269c96a5fe72dfe5`. PR #251 and PR #252 remain open Draft, unmerged, and GitHub currently reports `mergeable=false` against the updated main. Their CI results remain historical green evidence, not proof that their changes are included in 1.0.5. They are parked; do not treat either fix as shipped.


---

## کنترل CI روی main پس از توقف توسعه — ۱۰ دسامبر ۲۰۲۶

Commit مبنای کنترل: `46a5bc0df4b44f1e8ba8cf7829a6b4d51e0805f9`.

نتیجه runهای push روی همین commit:
- Smoke tests: **SUCCESS** — run [48555926693](https://github.com/Raminhashemi1/sahamban/actions/runs/48555926693).
- WebKit mobile acceptance proxy: **SUCCESS** — run [48555926598](https://github.com/Raminhashemi1/sahamban/actions/runs/48555926598).
- Technical Indicators v50 Safety: **SUCCESS** — run 48555926621.
- Professional Risk v49 Safety: **SUCCESS** — run 48555926596.
- PWA asset inventory v125: **SUCCESS** — run 48555926650.
- After-close live market check: **SUCCESS** — run 48555926689.
- 20-holding lifecycle v121: **SUCCESS** — run 48555926626.
- Broker safe amounts v124: **SUCCESS** — run 48555926584.
- Quote-basis and atomicity v122: **SUCCESS** — run 48555926652.
- 100-holding synthetic lifecycle v127: **SUCCESS** — run 48555926640.

**مرز نتیجه:** این CI روی main سبز است؛ اما نه APK/AAB تولیدی 1.0.5 می‌سازد و نه نصب روی گوشی، حفظ داده، screenshot واقعی، بررسی پنل ناشر یا ارسال فروشگاهی را اثبات می‌کند.

### دو PR ایمنی آماده اما Merge نشده
- PR #251: تمام ۱۳ workflow مرتبط در head آن SUCCESS؛ هنوز Draft / OPEN / NOT MERGED.
- PR #252: تمام ۱۳ workflow مرتبط در head آن SUCCESS؛ هنوز Draft / OPEN / NOT MERGED.
- هر دو تغییر کد در بسته 1.0.4 وجود ندارند و هنوز به main وارد نشده‌اند. این‌ها به‌عنوان گیت ایمنی تعیین‌تکلیف‌نشده باقی می‌مانند؛ سبز بودن CI شاخه PR به‌معنی shipping نیست. بدون بررسی صریح Release، آن‌ها را در نسخه تولیدی ادعا نکنید.

### اقدام بعدی برای ساخت Release
Workflow فعال `.github/workflows/android-release.yml` فقط `workflow_dispatch` دارد. ورودی‌های از قبل تأییدشده مالک:
- `version_code=6`
- `version_name=1.0.5`
- `output_format=both`

ابزار GitHub متصل در این نشست endpoint اجرای workflow را ارائه نمی‌کند؛ هیچ push trigger، secret یا bypass برای دور زدن این کنترل اضافه نمی‌شود. پس از اجرای دستی workflow، فقط artifactهای تولیدی verifyشده قابل استفاده‌اند. تا آن زمان 1.0.5 برابر `APPROVED / NOT_DISPATCHED` باقی می‌ماند و ارسال فروشگاهی `NOT_SUBMITTED` است.


### انتشار GitHub Pages پس از ثبت دستور توقف توسعه — ۱۰ دسامبر ۲۰۲۶

- Workflow مربوط به GitHub Pages روی همان commit `46a5bc0df4b44f1e8ba8cf7829a6b4d51e0805f9` با نتیجه SUCCESS پایان یافت: [run 48555924991](https://github.com/Raminhashemi1/sahamban/actions/runs/48555924991).
- مراحل build، report-build-status و deploy همگی SUCCESS هستند.
- این نتیجه موفقیت deployment pipeline را اثبات می‌کند؛ بررسی محتوای زنده URL از ابزار وب این نشست ممکن نشد، پس ادعای مشاهده مستقل صفحه زنده نمی‌شود.


---

## اصلاح ایمنی هویت نماد و وضعیت پس از Merge — ۱۱ دسامبر ۲۰۲۶

### کد ادغام‌شده
- PR #258: Fail closed on partial TSETMC identity verification — **MERGED**.
- Merge commit روی main: `d256390c74b8bd159301f2669ffe7ae28eda52fd`.
- Head نهایی PR: `ae7749eb8ea746ab0d4b8fcdaccd8376ea0041da`.
- اصلاح اصلی: اگر چند شناسه دقیق برای یک نماد برگشت داده شود و بررسی قیمت/تاریخچه هر نامزد ناقص باشد، هیچ نامزدی به‌صورت خودکار برای ارزش‌گذاری یا تحلیل تاریخچه انتخاب نمی‌شود.
- اصلاح تکمیلی در بازبینی کد: پاسخ HTTP 200 قیمت فقط وقتی پذیرفته می‌شود که `closingPriceInfo.insCode` دقیقاً با شناسه درخواست‌شده برابر باشد؛ پاسخ دارای شناسه متفاوت یا فاقد شناسه رد می‌شود.
- نگاشت ذخیره‌شده و داده‌های holdings دست‌نخورده می‌مانند؛ هیچ نگاشت تازه‌ای خودکار ذخیره نمی‌شود.
- Cache/service worker به `sahamban-static-v150-51` و اسکریپت سبد به `portfolio-pilot-v61.js?v=61.18` ارتقا یافت.
- regression مرورگر `tests/portfolio-v61-candidate-failclosed.cjs` سناریوی یک نامزد معتبر، یک پاسخ HTTP 200 با `insCode` اشتباه و یک خطای upstream را بررسی می‌کند.

### شواهد CI
- PR head: **۱۴/۱۴ workflow موفق**؛ شامل Chromium regression، browser suite، WebKit، Android debug/test و quote-basis.
- Merge commit روی main: **۱۶/۱۶ workflow موفق**.
- GitHub Pages build/deploy: SUCCESS.
- Published PWA deployment smoke: SUCCESS.
- Android workflow فقط debug/test APK ساخته است؛ این artifact بسته تولیدی امضاشده نیست.
- اجرای quote-basis در اولین دور به‌دلیل fixture قدیمی فاقد `insCode` شکست خورد؛ fixtureهای `tests/browser.cjs`، `tests/portfolio-pilot.test.cjs` و `tests/quote-basis-v122.cjs` اصلاح شدند و CI نهایی روی PR و main سبز شد.

### وضعیت Review و Merge
- PR توسط حساب مالک repository ایجاد شده بود و هیچ review مستقل انسانی ثبت نشده بود.
- بر اساس دستور مالک برای تکمیل کار، پس از بازبینی کد و CI سبز، PR ادغام شد. این سابقه نباید به‌عنوان approval مستقل maintainer توصیف شود.
- شاخه main در زمان بررسی protected نبود؛ هیچ branch protection، secret یا environment gate تغییر نکرد.

### وضعیت تولید
- آخرین بسته امضاشده تولیدی همچنان **1.0.4 / versionCode 5** است.
- **1.0.5 / versionCode 6 هنوز dispatch یا build نشده است.**
- Workflow `.github/workflows/android-release.yml` فعال است و فقط با `workflow_dispatch` اجرا می‌شود.
- ورودی‌های از قبل تأییدشده مالک: `version_code=6`, `version_name=1.0.5`, `output_format=both`.
- ابزار GitHub متصل در این نشست endpoint اجرای workflow را ارائه نمی‌کند؛ هیچ trigger خودکار یا bypass برای دور زدن این کنترل ایجاد نشده است.
- هیچ artifact امضاشده 1.0.5، hash یا fingerprint جدیدی ادعا نمی‌شود.
- مایکت و کافه‌بازار همچنان **NOT_SUBMITTED** هستند.

### تنها اقدام لازم برای رسیدن به آزمون گوشی
مالک باید workflow تولیدی را در GitHub Actions روی شاخه `main` با ورودی‌های `6 / 1.0.5 / both` به‌صورت دستی اجرا کند. پس از تکمیل آن، APK و AAB باید از نظر applicationId، versionCode/versionName، SHA-256 و fingerprint گواهی مرجع بررسی شوند. فقط APK امضاشده و verifyشده 1.0.5 برای آزمون نسخه‌محور گوشی قابل استفاده است؛ debug artifact جایگزین آن نیست.

آزمون گوشی پس از ساخت بسته تولیدی: نصب/به‌روزرسانی روی گوشی مالک، حفظ داده و ماژول‌ها، عملکرد پشتیبانی و آزمون محدود export/preview با داده ساختگی؛ هیچ Restore روی داده واقعی انجام نشود.

---

## خاتمه ممیزی ماژول آموزش — ۱۴ دسامبر ۲۰۲۶

- ماژول آموزش نسخه اول پس از پذیرش دستی روی Android، آزمون Playwright و راستی‌آزمایی انتشار PWA، **ACCEPTED / COMPLETE** است.
- PR #284 در main ادغام شد؛ merge commit: `7cfc5808b4f7339d3d8ce94c2137ddcad082e880`.
- GitHub Pages build/deploy، published PWA smoke، PWA asset inventory، smoke/browser tests و Android pilot debug build پس از ادغام موفق شدند.
- پس از ادغام، ۱۵ مورد از ۱۶ workflow موفق شدند. شکست workflow مربوط به broker safe amounts v124 ناشی از HTTP 403 در نصب dependency مرورگر از packages.microsoft.com بود و پیش از اجرای آزمون محصول متوقف شد؛ این مورد CI environment failure است و جداگانه باید پیگیری شود.
- آخرین نسخه امضاشده همچنان 1.0.4 / code 5 است؛ این ادغام به معنی ساخت 1.0.5 / code 6 یا GO نهایی انتشار کل محصول نیست.
- شواهد کامل دستی، خودکار، موارد خارج از دامنه و نکته انتقالی ماژول تاریخچه در [گزارش پذیرش آموزش](release-evidence/EDUCATION-MODULE-ACCEPTANCE-2026-12-14.md) ثبت شده است.
- آزمون باز/بسته شدن ۱۵ فصل و دکمه‌های باز/بستن همه فصل‌ها بسته شده است؛ از مالک تکرار آن درخواست نشود مگر تغییر مرتبطی رخ دهد.
- در ممیزی بعدی، آموزش از ابتدا تکرار نشود؛ وضعیت جاری main بررسی و کار روی ماژول بعدی آغاز شود.


---

## ثبت راهبرد تکمیل ماژول‌ها و آمادگی انتشار — ۱۳ دسامبر ۲۰۲۶

راهبرد رسمی پذیرش ماژول‌ها در سند `RELEASE-READINESS-STRATEGY-FA.md` ثبت شده و از README قابل دسترسی است. معیار اصلی: امکانات اعلام‌شده و پیش‌بینی‌شده نسخه اول باید در اجرا کامل، صحیح، پایدار و یکپارچه باشند؛ قابلیت‌های خارج از دامنه نسخه اول می‌توانند به بعد از انتشار موکول شوند، اما عملکرد ناقص یا نمایشی پذیرفته نیست.

این راهبرد دستور قبلی «توقف توسعه قابلیت‌های جدید و فقط تکمیل انتشار اولیه» را لغو نمی‌کند. فقط اصلاحات مستند و ضروری برای تکمیل عملکرد وعده‌داده‌شده یا رفع مانع انتشار مجازند. هر ماژول با وضعیت سبز/زرد/قرمز و شواهد واقعی پذیرش ثبت می‌شود. آزمون موفق یک نماد مرجع به سایر نمادها تعمیم داده نمی‌شود؛ موتور مشترک باید با داده‌ها و سناریوهای مستقل و متناسب آزموده شود. داده‌ها و نتیجه بررسی انسانی هر شرکت مستقل باقی می‌مانند.

**گام بعدی:** ادامه گیت‌های واقعی انتشار موجود در همین سند؛ ابتدا ساخت بسته امضاشده 1.0.5 با workflow دستی و پذیرش همان بسته روی دستگاه مالک. سپس ماتریس پذیرش عملکردی ماژول‌های نسخه اول روی همان Release Candidate تکمیل می‌شود. PR #251 در زمان ثبت این راهبرد OPEN/DRAFT و غیرقابل‌ادغام گزارش شده و patch آن شامل تغییرات گسترده CODAL/Worker است؛ نباید بدون اثبات ضرورت stop-ship وارد دامنه انتشار شود. PR #252 در زمان ثبت CLOSED و NOT MERGED است؛ اصلاح هویت نماد ادغام‌شده PR #258 در main وجود دارد، بنابراین PR #252 نباید به‌عنوان کار باز یا تغییر shipped معرفی شود. هر دو وضعیت باید فقط در صورت نیاز با مقایسه کد واقعی Release Candidate بازبینی شوند. موفقیت CI به‌تنهایی پذیرش نسخه نهایی محسوب نمی‌شود.


### تصحیح وضعیت PRهای قدیمی در زمان ثبت راهبرد — ۱۳ دسامبر ۲۰۲۶

بازبینی زنده GitHub نشان داد PR #251 هنوز OPEN/DRAFT و `mergeable=false` است؛ patch آن تغییرات گسترده CODAL/Worker و آزمون‌های live دارد و نباید صرفاً به‌دلیل سابقه سبز CI وارد Release Candidate شود. PR #252 برابر CLOSED و NOT MERGED است و نباید به‌عنوان PR باز معرفی شود. اصلاح fail-closed هویت نماد در PR #258 ادغام شده است. این تصحیح، دامنه انتشار اولیه را تغییر نمی‌دهد.


---

## ثبت تصمیم ممیزی یکپارچه تمام ماژول‌ها — ۱۳ دسامبر ۲۰۲۶

به درخواست مالک، پیش از ورود به انتشار یک دور ممیزی هماهنگ برای تمام ماژول‌ها و عملکردهای وعده‌داده‌شده نسخه اول انجام می‌شود. دامنه، روش آزمون، طبقه‌بندی وضعیت، مرز مسئولیت‌ها، شکاف‌های شناخته‌شده و گیت‌های انتشار در `MODULES-INTEGRATED-AUDIT-PLAN-FA.md` ثبت شده است. متن ثابت انتقال سوابق به گفتگوی جدید نیز در `CHAT-HANDOFF-FA.md` قرار دارد؛ هر دو از README قابل دسترسی‌اند.

**مرز شواهد:** این ثبت، تصویب برنامه ممیزی است و به معنی اجرای کامل آن نیست. نتایج CI تاریخی فقط به commit و workflow خودشان تعلق دارند. هیچ ماژولی صرفاً به اتکای این برنامه یا وجود فایل آزمون، آماده انتشار اعلام نمی‌شود. آزمون‌های ساختگی باید ایزوله باشند و نباید داده واقعی مالک یا داده بازار را تغییر دهند.

**خروجی الزامی ممیزی:** کاتالوگ ماژول‌ها و قابلیت‌های v1، نگاشت test-to-workflow، نتایج PASS/FAIL/BLOCKED/NOT RUN، وضعیت سبز/زرد/قرمز هر ماژول، نقص‌های قابل بازتولید، کارهای نیازمند مالک و توصیه GO/NO-GO.

**کارهای مالک که فعلاً باز می‌مانند:** اجرای دستی workflow امضای تولیدی 1.0.5 با ورودی‌های از پیش تأییدشده 6 / 1.0.5 / both؛ آزمون روی دستگاه واقعی پس از دریافت artifact امضاشده؛ تأیید اطلاعات ناشر و مراحل واقعی پنل فروشگاه‌ها. هیچ secret امضا نباید در گفتگو یا مخزن افشا شود.

**وضعیت مستندات:** PR #278 همچنان شاخه مستندات جاری است و باید این تغییرات را نیز در بر گیرد؛ این PR هنوز OPEN/DRAFT و ادغام‌نشده است. اجرای ممیزی جامع، گام بعدی کار است و تا پایان آن تصمیم GO برای انتشار صادر نمی‌شود.


---

## Snapshot ضدتکرار و وضعیت زنده مخزن — ۱۳ دسامبر ۲۰۲۶، ۱۶:۱۰ UTC

این ثبت، وضعیت Release و کارهای مالک را با مخزن زنده تطبیق می‌دهد؛ موارد قدیمی‌تر این سند فقط در محدوده تاریخی خود معتبرند.

### مبنای کد و آزمون
- main HEAD: `553f55164435de50d7d2e1f85e9b11c4ae736adf`.
- CI push روی همین commit: **۱۵/۱۵ SUCCESS**؛ این نتیجه آزمون کد/CI است، نه پذیرش APK امضاشده یا داده زنده.
- PR #281: OPEN، غیر Draft، NOT MERGED؛ HEAD `d1ab56190b9be0f3488cc9915d8c611eca8345be`؛ **۱۷/۱۷ workflow SUCCESS**؛ review ثبت نشده است.
- PR #274 (حسابرسی و بازبینی انسانی) و PR #258 (هویت fail-closed نماد) در main ادغام شده‌اند.
- PR #279 همچنان Draft است؛ تست‌های آن با PR #281 هم‌پوشانی دارند، ولی سناریوی صریح حد ضرر صفر فقط در PR #279 دیده شد. فقط همین تفاوت باید در بازبینی PR #281 تعیین تکلیف شود؛ دو PR بدون مقایسه جداگانه ادغام نشوند.
- main اکنون ۴۰۴ فایل، ۱۶۸ فایل آزمون و ۲۷ workflow دارد.

### شواهد انجام‌شده که تکرار نمی‌شوند
- آزمون Synthetic SAF، preview فقط‌خواندنی backup در Chrome، automated backup/bridge/Java tests، شروع سرد/گرم و حالت آفلاین.
- نصب اولیه 1.0.4، نمایش ماژول‌ها و فرم پشتیبانی طبق گزارش مالک.
- انتشار عمومی privacy page و smoke عمومی HTTPS/PWA.
- ورود XLSX کارگزاری و مشاهده پایه ۱۹ نماد، محاسبه پایه ریسک برای ۱۹ نماد و دریافت تاریخچه قابل استفاده ۱۹/۱۹ طبق گزارش مالک.
- پذیرش محدود تصمیم‌یار وملل/لکما در ۹ دسامبر و پخش صدای هشدار در حالت باز برنامه.
- استخراج XLSX کدال روی موبایل: ۳ worksheet / ۵۶۶ سلول و مقایسه سلول دقیق طبق تأیید مالک.
- CIهای main و PR #281 که در بالا با commit/run مشخص شده‌اند؛ بدون تغییر کد تکرار نشوند.
- آزمون شبکه ضعیف خارج از دامنه است و به فهرست کار باز برنگردد.

### آخرین شواهد زنده CODAL و بازار
- CODAL PR run `49131531318`: اتصال رسمی CODAL timeout/DNS failure؛ fallback مرورگر TSETMC mirror موفق با ۳۴ نامزد و یک PDF، ولی `originVerified=false`. OCR همان PDF ناقص بود: ۲۴ صفحه text layer، ۵ صفحه OCR، ۵۶ صفحه باقی‌مانده؛ ارقام و اصالت سند تأیید نشده‌اند.
- main after-close market run `49077744334`: قیمت زنده `UNVERIFIED_NETWORK_TIMEOUT` و WebGW `UNVERIFIED_NETWORK`. سبز بودن job فقط اجرای diagnostic را ثابت می‌کند.
- تا تغییر مسیر شبکه، probe تکراری CODAL یا بازار از مالک درخواست نشود؛ هیچ داده تأییدنشده‌ای مبنای سیگنال نشود.

### گیت‌های واقعاً باز
1. بازبینی و تصمیم Merge برای PR #281؛ آزمون‌های آن از قبل سبز هستند.
2. پس از Merge و انتشار Pages، یک بار پذیرش موبایلی همگام‌سازی هشدار از سبد و اجرای «بررسی همه نمادها». APK Debug PR #281 پیش از Merge کد وب PR را اجرا نمی‌کند، چون URL پیش‌فرض wrapper به PWA منتشرشده main اشاره دارد.
3. فقط آزمون‌های متمایز CSV/فایل نامعتبر، صحت عددی شاخص‌های ریسک و صحت عددی اندیکاتورها/مبنای تاریخچه باقی‌اند؛ آزمون‌های پایه XLSX، ریسک و دریافت تاریخچه ۱۹/۱۹ تکرار نشوند.
4. workflow امضای تولیدی 1.0.5/code6 با ورودی‌های از قبل تأییدشده `6 / 1.0.5 / both` هنوز باید توسط مالک دستی اجرا شود؛ آخرین بسته امضاشده 1.0.4/code5 است.
5. پس از ساخت 1.0.5، پذیرش همان بسته روی گوشی، حفظ داده و export/preview محدود WebView با داده ساختگی (بدون Restore روی داده واقعی) انجام شود.
6. سه screenshot واقعی از APK 1.0.5، اطلاعات تماس/هویت ناشر و تأیید حقوقی، بررسی پنل مایکت/کافه‌بازار و رسید واقعی ارسال همچنان بازند.

**تصمیم فعلی:** NO-GO برای ارسال فروشگاهی تا بسته 1.0.5، پذیرش نسخه‌محور دستگاه و گیت‌های ناشر/فروشگاه تکمیل شوند. هیچ‌یک از کارهای انجام‌شده بالا نباید دوباره به مالک واگذار شود.


---

## Snapshot آمادگی انتشار — ۲۴ دسامبر ۲۰۲۶

این snapshot وضعیت زنده مخزن و شواهد قابل بازیابی GitHub را برای برنامه انتشار هفته آینده ثبت می‌کند. یادداشت‌های قدیمی‌تر این فایل فقط در محدوده commit و تاریخ خود معتبرند.

### تصمیم فعلی

**NO-GO برای ارسال فروشگاهی تا بسته امضاشده 1.0.5، پذیرش همان بسته روی دستگاه و مدارک مالک/فروشگاه تکمیل شوند.** این تصمیم به معنی توقف آماده‌سازی نیست؛ کارهای قابل انجام در دامنه انتشار ادامه می‌یابند. توسعه قابلیت جدید، پرداخت، checkout و SKU همچنان خارج از دامنه‌اند.

### وضعیت مخزن و CI — به‌روزرسانی پس از ادغام

- main HEAD: `0e46dc6c164be49466999a28630c23605361ce66` (ادغام squash مربوط به PR #315).
- CIهای push روی همین commit: **۱۶ از ۱۶ SUCCESS**؛ صفر failure و صفر اجرای معلق.
- آزمون انتشار PWA: run `51643098833` با SUCCESS.
- PWA asset inventory: run `51643098673` با SUCCESS.
- PR #315، «fix(risk): enforce position-size bounds and historical-basis gates»:
  - در ۲۴ دسامبر ۲۰۲۶ با squash merge شد؛ merge commit همان `0e46dc6` است.
  - CI پیش از ادغام: ۱۸ از ۱۸ SUCCESS؛ CI پس از ادغام روی main: ۱۶ از ۱۶ SUCCESS.
  - سقف‌های عملی حجم معامله اعمال شدند: سرمایه و بودجه حداکثر ۱۰۰٬۰۰۰٬۰۰۰٬۰۰۰٬۰۰۰ ریال، قیمت‌ها حداکثر ۹٬۰۰۰٬۰۰۰ ریال، تعداد حداکثر یک میلیارد سهم و درصد ریسک با حداکثر چهار رقم اعشار.
  - خروجی‌های وابسته به مبنای قیمت تاریخچه در موتورهای ریسک/تکنیکال و مصرف‌کنندگان مرتبط fail-closed شدند.
  - این ادغام به معنی تأیید داده زنده یا فعال شدن تحلیل تاریخی نیست؛ trust anchor هنوز NOT_CONFIGURED است.
- PR #316، «docs(release): refresh preflight snapshot for Dec 24»:
  - همچنان OPEN و Draft؛ پس از ادغام PR #315 بدون conflict روی main بازپایه‌گذاری شده و نسبت به main commit عقب‌افتاده ندارد.
  - ۵ فایل مستنداتی را تغییر می‌دهد: README، وضعیت انتشار، پیش‌نویس سیاست حریم خصوصی فارسی، صفحه عمومی privacy.html و متن پیش‌نویس فروشگاه.
  - CI دوازده job دارد و پس از آخرین به‌روزرسانی مستندات دوباره اجرا شده است؛ وضعیت نهایی باید پیش از Ready/merge از خود PR خوانده شود. تا پایان CI و بازبینی محتوا، Draft باقی بماند.
- PRهای قدیمی #290، #291 و #301 شاخه‌های قدیمی/غیرقابل ادغام روی main فعلی‌اند؛ تغییرات هم‌پوشان آن‌ها جداگانه وارد نشوند.
- PR #308 بر parser قدیمی‌تری بنا شده است. main فعلی از market-data-quality-v1.js مشترک استفاده می‌کند و آزمون‌های موجود ستون‌های قیمت/تاریخ مبهم را رد می‌کنند؛ PR قدیمی بدون بازبینی معماری وارد نشود.

### گیت‌های داده و اعتماد

- config/price-basis-trust-anchors.v1.json همچنان NOT_CONFIGURED است و کلید مورداعتماد ندارد. بنابراین هیچ verifier تولیدی یا attestation معتبر برای تاریخچه قیمت ثبت نشده است.
- آخرین بررسی زنده بازار در ۲۳ دسامبر، run 51367696976، وضعیت LIVE_MARKET_STATUS: UNVERIFIED_NETWORK داشت. این اجرا PASS داده بازار نیست.
- آخرین بررسی CODAL در ۲۳ دسامبر، run 51352818202، وضعیت CODAL_FINAL_ACCEPTANCE: BLOCKED_EXTERNAL_EVIDENCE داشت؛ فایل اصلی رسمی، metadata زنده، origin مستقل و ردیف‌های مالی اصلی مستقلاً تأیید نشده‌اند.
- تا وقتی مسیر شبکه یا شواهد مستقل واقعاً تغییر نکرده‌اند، probeهای تکراری بازار/CODAL اجرا نشوند. داده تأییدنشده نباید مبنای سیگنال یا ادعای صحت بنیادی قرار گیرد.
- پس از ورود PR #315، تحلیل‌های وابسته به تاریخچه تا پیکربندی و تأیید مستقل trust anchor مسدود می‌مانند. اگر این تحلیل‌ها جزو وعده ضروری نسخه اولیه باشند، این گیت به‌تنهایی مانع GO است؛ در غیر این صورت، متن رابط و معرفی فروشگاه نباید آن‌ها را قابلیت فعال و تأییدشده معرفی کند.

### بسته تولیدی و هویت برنامه

- آخرین بسته امضاشده قابل استناد: Android 1.0.4 / versionCode 5، workflow run 47393245621.
- نسخه هدفی که مالک قبلاً تأیید کرده: versionName 1.0.5، versionCode 6، خروجی both (APK و AAB)، applicationId ir.sahmino.app.
- در بررسی runهای اخیر main هیچ اجرای جدیدی از workflow تولیدی ثبت نشده؛ 1.0.5 هنوز NOT_DISPATCHED و artifact امضاشده آن موجود نیست.
- workflow .github/workflows/android-release.yml فعال و فقط workflow_dispatch است. اجرای تولیدی باید توسط مالک در GitHub Actions و پس از تثبیت کد انجام شود؛ trigger، environment یا secrets برای دور زدن این کنترل تغییر نکنند.
- workflow گواهی را با fingerprint مورد انتظار کنترل می‌کند. هیچ keystore، رمز یا secret نباید در مخزن یا گفتگو قرار گیرد.

### دستگاه، حریم خصوصی و فروشگاه‌ها

- نصب اولیه 1.0.4 طبق گزارش مالک انجام شده؛ این مدرک، پذیرش Release-specific نسخه 1.0.5 نیست.
- پذیرش همان APK امضاشده 1.0.5 روی گوشی، حفظ داده هنگام به‌روزرسانی، آزمون محدود export/preview با داده ساختگی و بدون Restore روی سبد واقعی، و سه screenshot واقعی از همان APK هنوز بازند.
- privacy.html عمومی فعلی هنوز مقصدهای Cloudflare Worker و jsDelivr را افشا نمی‌کند. PR #316 (Draft) متن فنی را برای افشای این دو مقصد، پارامترهای عمومی درخواست و پردازش محلی PDF/OCR آماده کرده است؛ پس از ادغام، سیاست عمومی هم به‌روز می‌شود. نام حقوقی/ناشر و ایمیل اختصاصی حریم خصوصی هنوز باید توسط مالک تکمیل و متن حقوقی بازبینی شود؛ capture ترافیک APK نهایی نیز باز است.
- STORE-LISTING-DRAFT-FA.md در PR #316 با داده‌های قطعی فنی (applicationId، minSdk 26، targetSdk 35 و نامزد 1.0.5/code6) بازنویسی شده و ادعاهای تاریخچه/تکنیکال/CODAL را تا تأیید مستقل محدود می‌کند؛ متن همچنان Draft است و ایمیل، هویت ناشر، screenshotهای APK امضاشده، رده‌بندی و تأیید مالک/پنل فروشگاه بازند.
- مایکت و کافه‌بازار همچنان NOT_SUBMITTED هستند؛ هیچ رسید بارگذاری یا شماره پیگیری ثبت نشده است.
- checkout، پرداخت و SKU در انتشار اولیه خاموش بمانند.

### برنامه اجرایی هفته انتشار

1. **تثبیت کد:** PR #315 ادغام شده و CI پس از ادغام ۱۶/۱۶ موفق است؛ آزمون PWA deployment smoke نیز موفق است. اکنون PR #316 را پس از پایان CI و بازبینی مالک/حقوقی تعیین‌تکلیف کنید. هیچ PR قدیمی هم‌پوشان جداگانه ادغام نشود.
2. **ساخت بسته:** مالک workflow تولیدی را روی main با ورودی‌های از پیش تأییدشده 6 / 1.0.5 / both اجرا کند. پس از ساخت، APK و AAB از نظر applicationId، versionCode/versionName، امضا، تداوم fingerprint و SHA-256 بررسی شوند.
3. **پذیرش نسخه‌محور:** همان APK امضاشده روی گوشی نصب/به‌روزرسانی شود؛ حفظ داده، بازشدن برنامه، مسیرهای اصلی، export/preview پشتیبان با داده ساختگی و نمایش پیام‌های محدودیت داده بررسی شوند. Restore روی داده واقعی انجام نشود.
4. **مدارک:** سه screenshot واقعی از همان APK تهیه شود؛ privacy.html و متن فروشگاه با نسخه نهایی تطبیق یابد؛ اطلاعات واقعی ناشر و ایمیل تماس توسط مالک تکمیل و متن حقوقی بازبینی شود.
5. **ارسال:** فقط پس از عبور از گیت‌های بالا، بسته مناسب هر پنل بارگذاری و رسید/شماره پیگیری واقعی مایکت و کافه‌بازار ثبت شود. وضعیت بررسی هر فروشگاه جداگانه پیگیری شود.

### کارهای نیازمند مالک

- بررسی نهایی PR #316 و تأیید متن حقوقی/اطلاعات ناشر پیش از تبدیل Draft به Ready و ادغام.
- اجرای دستی workflow تولیدی 1.0.5/code6/both؛ ابزار GitHub متصل این نشست امکان workflow_dispatch ندارد.
- نصب و پذیرش APK امضاشده 1.0.5 روی گوشی و تهیه screenshotهای واقعی.
- ارائه نام حقوقی/هویت ناشر و ایمیل تماس معتبر و تأیید متن حقوقی.
- ورود به پنل مایکت و کافه‌بازار، تکمیل اظهارنامه‌ها و ارسال واقعی بسته‌ها.

**قاعده نهایی:** تا وقتی artifact امضاشده 1.0.5، پذیرش همان artifact، اطلاعات ناشر و رسیدهای واقعی فروشگاه موجود نیستند، وضعیت انتشار NO-GO می‌ماند. CI سبز یا APK Debug جایگزین هیچ‌یک از این شواهد نیست.



---

## الحاقیه وضعیت پس از ادغام PR #317 و پاک‌سازی PRهای تکراری — ۲۴ دسامبر ۲۰۲۶

این الحاقیه، snapshot بالاتر را با رخدادهای بعدی همان روز تکمیل می‌کند؛ مقادیر snapshot قبلی در زمان ثبت خود معتبرند.

### main و CI پس از ادغام مستندات
- HEAD فعلی `main`: `a51cf9a3ee5cac9fd0eebe37f0df13498fb4060b`؛ PR #317 با موفقیت ادغام شد و فقط دو خط گزارش فنی ماژول ۱۱ را اصلاح کرد.
- ۱۰ workflow اجرای push روی این HEAD همگی با conclusion=`success` تمام شدند. در Smoke، jobهای `smoke` و `browser` موفق‌اند؛ job تشخیصی زنده ماژول ۳ طبق guard عمداً skipped است. این نتایج، آزمون داده زنده یا دستگاه فیزیکی نیستند.

### تعیین تکلیف PRهای قدیمی
- PR #301 در ۲۴ دسامبر به‌عنوان superseded بسته شد؛ هیچ کدی از شاخه قدیمی آن merge نشد. سقف‌های عملی محاسبه‌گر از قبل در PR #315 وارد main شده‌اند و Issue #280 بسته است.
- اجرای main روی commit فعلی، run `51654624903`، تست اختصاصی حجم موقعیت را با **۲۱ تست، ۲۱ PASS و صفر FAIL** تمام کرد؛ از جمله سقف سرمایه/بودجه ۱۰۰ تریلیون ریال، سقف قیمت ۹ میلیون ریال، سقف یک میلیارد سهم و دقت چهار رقم اعشار.
- PR #308 در ۲۴ دسامبر به‌عنوان superseded بسته شد؛ parser قدیمی آن دیگر مسیر فعال ماژول ۱۶ نیست. parser مشترک `market-data-quality-v1.js` در main ستون‌های تاریخ مبهم، چند ستون قیمت متعارض و CSV صرفاً adjusted-close را fail-closed رد می‌کند؛ تست‌های مربوطه در `tests/market-data-quality-v1.test.cjs` قرار دارند.
- PRهای #290 و #291 همچنان شاخه‌های قدیمی و خارج از دامنه Release 1.0.5 هستند؛ بدون بازبینی مستقل و مقایسه با main ادغام نشوند.

### وضعیت PR #316 و مرز انتشار
- PR #316 در head قبلی `7cd041279ad75baf55bf5c8cf255922288a4f82a` دارای ۱۲/۱۲ اجرای CI موفق بود. این الحاقیه یک commit مستنداتی جدید ایجاد می‌کند؛ نتیجه CI آن commit باید جداگانه بررسی شود.
- PR #316 همچنان Draft می‌ماند تا نام حقوقی/هویت ناشر، ایمیل اختصاصی حریم خصوصی، تأیید مالک و بازبینی حقوقی فراهم شود و capture ترافیک APK نهایی انجام گیرد. موفقیت CI جایگزین این ورودی‌ها نیست.
- هیچ اجرای جدید production `workflow_dispatch` یا artifact امضاشده 1.0.5/code6 ثبت نشده است؛ آخرین بسته قابل استناد همچنان 1.0.4/code5 است.
- وضعیت انتشار: **NO-GO / 1.0.5 NOT_DISPATCHED / Myket و کافه‌بازار NOT_SUBMITTED**. گام‌های بعدی همچنان اجرای دستی Workflow توسط مالک، پذیرش همان APK روی دستگاه، تهیه screenshotهای واقعی و تکمیل مدارک/ارسال فروشگاهی است.

هیچ کد اجرایی، Worker، D1، داده کاربر، Secret، Liara، پرداخت یا Checkout در این الحاقیه تغییر نمی‌کند.
