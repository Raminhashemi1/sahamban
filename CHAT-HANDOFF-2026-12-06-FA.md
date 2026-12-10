> **دستور قطعی مالک — ۱۰ دسامبر ۲۰۲۶: فقط انتشار اولیه سهمینو؛ توسعه قابلیت جدید متوقف است.** مرجع اجرایی فعلی Issue #219 است: https://github.com/Raminhashemi1/sahamban/issues/219 . آخرین وضعیت و گیت‌ها در بخش «دستور قطعی مالک — توقف توسعه و فقط تکمیل انتشار اولیه» از RELEASE-STATUS-2026-12-04.md ثبت شده است. هدف فقط انتشار Android در مایکت و کافه‌بازار با checkout/payment خاموش است. نسخه بعدی مورد تأیید 1.0.5 / code 6 / APK+AAB است؛ workflow هنوز dispatch نشده. برنامه‌ها و اقدامات قدیمی پایین این سند که به 1.0.4 یا توسعه بیشتر اشاره می‌کنند، فقط سابقه تاریخی‌اند و باید با Issue #219 و آخرین بخش RELEASE-STATUS جایگزین شوند. هیچ کار توسعه Fundai یا قابلیت جدید تا بعد از انتشار انجام نشود.

---

# نقطه تحویل و ادامه کار سهمینو — ۶ دسامبر ۲۰۲۶

این سند نقطه مرجع انتقال بین گفتگوهاست. برای ادامه کار، ابتدا این سند و سپس Issue #219 و اسناد مرجع پیوندشده را بخوانید. از مالک اطلاعات یا کارهایی را که قبلاً ثبت شده دوباره نخواهید.

## مخزن و مرجع عملیاتی

- Repository: https://github.com/Raminhashemi1/sahamban
- Branch فعال: `main`
- دفتر تصمیم‌ها و تاریخچه اجرا: https://github.com/Raminhashemi1/sahamban/issues/219
- برنامه فعال: [RELEASE-PLAN-6-DAYS-2026-11-28.md](../RELEASE-PLAN-6-DAYS-2026-11-28.md)
- وضعیت اجرایی قبلی: [RELEASE-STATUS-2026-12-04.md](../RELEASE-STATUS-2026-12-04.md)
- ممیزی عمیق انتشار: [RELEASE-DEEP-AUDIT-2026-12-04.md](../RELEASE-DEEP-AUDIT-2026-12-04.md)
- حافظه/تاریخچه پروژه: [PROJECT-MEMORY.md](../PROJECT-MEMORY.md)

## آخرین اقدام ثبت‌شده: بازیابی APK نسخه 1.0.2

فایل اصلی از GitHub Actions artifact بازیابی و در محیط کار استخراج شد؛ از مالک فایل مجدد درخواست نشود.

- Artifact: `sahmino-production-release-apk-v1.0.2-3`
- Artifact ID: `15616066063`
- Artifact archive: `sahmino-1.0.2-release-apk.zip`
- Workflow run: https://github.com/Raminhashemi1/sahamban/actions/runs/46901305663
- Run conclusion: `success`; workflow عنوان `Sahmino signed production release`
- Commit مبنای ساخت: `c40ebf4617bb88ad53ba30e41dd27cd791c0c5ce`
- فایل استخراج‌شده: `app-release.apk`، اندازه دقیق 927,951 bytes
- SHA-256 مستقل فایل APK: `e90bbf04e7b58bc15674f047f4b76b6fa17fce77e1f84dd290252fc9d5e67f26`
- Artifact از Actions قابل بازیابی است؛ فایل باینری APK عمداً به Git repository commit نشده است. برای دریافت مجدد، از artifact ID بالا استفاده شود. Artifactهای Actions زمان انقضا دارند؛ قبل از انقضا در صورت نیاز archive را نگهداری کنید.

### شواهد همسانی گواهی امضا با نسخه 1.0.4

Logهای verify مربوط به run نسخه 1.0.2 و run نسخه 1.0.4 مقایسه شدند:

- 1.0.2: run `46901305663`
- 1.0.4 / versionCode 5: run `47393245621`
- Certificate SHA-256 در هر دو: `51:B4:DD:D7:B0:52:1D:CE:94:32:22:10:AA:E4:14:96:47:99:F9:AA:3F:EA:E7:9B:4A:1B:11:01:AA:18:FE:45`
- Certificate SHA-1 در هر دو: `BC:D4:B5:11:3C:CD:14:48:02:E2:17:41:D9:42:E5:EE:89:64:F4:E8`
- Serial number در هر دو: `ef1670f2db2f6101`
- Subject در هر دو: `CN=Ramin hajihashemi, OU=sahmino, O=development, L=Tehran, ST=ostaneh tehran, C=IR`

نتیجه مجاز: شواهد log ساخت نشان می‌دهند گواهی امضای APKهای 1.0.2 و 1.0.4 یکسان است و از نظر certificate signing identity امکان به‌روزرسانی مستقیم پشتیبانی می‌شود. این به‌تنهایی نصب/به‌روزرسانی موفق روی دستگاه را ثابت نمی‌کند؛ نصب واقعی، حفظ داده و رفتار برنامه باید روی گوشی تأیید شود. تا آن زمان Device acceptance را PASS نکنید.

نکته ممیزی: خروجی `jarsigner` در log هشدار self-signed/PKIX trust chain دارد؛ این با یکسان‌بودن fingerprint تناقض ندارد، اما نباید ادعای زنجیره CA معتبر مطرح شود. fingerprint معیار مقایسه هویت امضاست.

## وضعیت انتشار که باید حفظ شود

بر مبنای آخرین وضعیت مستند در RELEASE-STATUS و کامنت‌های Issue #219:

- Signed production APK/AAB نسخه 1.0.4، versionCode 5، applicationId `ir.sahmino.app`: PASS.
- APK و AAB نسخه 1.0.4 در run `47393245621` ساخته و verify شده‌اند؛ SHA-256ها در RELEASE-STATUS ثبت‌اند.
- انتشار عمومی privacy page و بررسی HTTPS آن: PASS؛ URL: https://raminhashemi1.github.io/sahamban/privacy.html
- Public deployment smoke `47399838840` و PWA asset inventory `47399764360`: SUCCESS.
- Screenshotهای واقعی از همان APK امضاشده: هنوز NOT_CAPTURED؛ تلاش‌های workflow capture ناموفق بودند و workflow آزمایشی حذف شده است.
- پذیرش فیزیکی APK، نصب/به‌روزرسانی 1.0.2 به 1.0.4، حفظ داده و آزمون end-to-end در دستگاه: OPEN.
- هویت/ایمیل معتبر ناشر و بررسی پنل مایکت و کافه‌بازار: OPEN.
- ارسال فروشگاهی: NOT_SUBMITTED. ادعای ارسال یا انتشار نکنید.
- پرداخت/checkout در انتشار اولیه خاموش بماند.

## کارهای بعدی با اولویت

1. در صورت دسترسی به گوشی مالک، APK بازیابی‌شده 1.0.2 را با 1.0.4 امضاشده مقایسه و به‌روزرسانی روی همان نصب را با حفظ داده بررسی کنید؛ پیش از هر آزمایش از داده واقعی محافظت شود و هیچ Restore آزمایشی روی داده واقعی انجام نشود.
2. پذیرش واقعی backup/export/preview/لغو SAF در WebView همان APK انجام شود؛ از داده ساختگی استفاده شود. آزمون موفق قبلی را بی‌دلیل تکرار نکنید.
3. سه screenshot واقعی و قابل انتساب به APK امضاشده تولید و ثبت شوند؛ تصاویر PWA/Chrome را به‌عنوان screenshot APK جا نزنید.
4. فقط پس از تکمیل موارد دستگاه و اطلاعات حقوقی/تماس مالک، پنل مایکت و بازار بررسی و وضعیت ارسال هرکدام جداگانه ثبت شود.

## قواعد ضدتکرار و ایمنی

- از مالک دوباره APK 1.0.2 درخواست نکنید؛ artifact و hash بالا مشخص است.
- keystore یا signing secrets را درخواست، بازسازی، چاپ یا commit نکنید.
- APK/AAB نسخه 1.0.4 را بدون نقص مستند دوباره build نکنید.
- هیچ backup، داده واقعی کاربر، کلید، رمز یا keystore در Git/چت commit نشود.
- CI سبز، artifact یا fingerprint به‌تنهایی جایگزین پذیرش فیزیکی دستگاه نیست.
- برنامه شش‌روزه و Issue #219 مرجع فعال‌اند؛ وضعیت قدیمی را بدون شواهد جدید تغییر ندهید.


## اصلاح مهم برای جلوگیری از تکرار آزمون SAF — ۷ دسامبر ۲۰۲۶

با بازخوانی کامل `android-pilot/README.md` مشخص شد مالک در ۳ دسامبر ۲۰۲۶ آزمون مستقل Synthetic SAF را روی Samsung Galaxy S23 FE انجام داده است:
- بازشدن Android file picker؛
- ذخیره فایل JSON با نام timestamped مورد انتظار؛
- خواندن marker برابر `SAHMINO-SAF-TEST-20261202-ONLY-SYNTHETIC` و یک رکورد TEST-ONLY؛
- لغو درخواست دوم و تأیید عدم ذخیره فایل.

این آزمون برای مسیر مستقل synthetic SAF save/find/read/cancel، PASS ثبت شده است و نباید دوباره از مالک خواسته یا بی‌دلیل تکرار شود. این نتیجه، آزمون مسیر واقعی export/preview در PWA تولیدی داخل WebView نسخه امضاشده 1.0.4، import/restore یا پذیرش کامل Release را ثابت نمی‌کند. هیچ Restore روی داده واقعی انجام نشود.

تصمیم صریح مالک: آزمون اینترنت ضعیف از اولویت‌ها و دامنه توسعه خارج است؛ آن را به‌عنوان کار باز یا مانع انتشار مطرح نکنید.


## پذیرش اولیه APK 1.0.4 روی گوشی مالک — ۷ دسامبر ۲۰۲۶

مالک گزارش کرد APK رسمی `sahmino-production-release-apk-v1.0.4-5` از run `47393245621` و artifact `15870687989` نصب شده و برنامه بدون مشکل باز می‌شود؛ ماژول‌ها و اطلاعات قبلی درست نمایش داده می‌شوند و فرم پشتیبانی نیز کار می‌کند. این مورد **Owner-reported initial device acceptance = PASS** است؛ نه log فنی مستقل یا screenshot. ادعای دقیق‌تر درباره سناریوی update از 1.0.2 فقط در صورت تأیید صریح مالک ثبت شود.

گیت‌های باقی‌مانده: آزمون Release-specific export/preview در WebView و Backup/SAF موردنیاز با داده ساختگی، سه screenshot واقعی از APK، تکمیل هویت/اطلاعات ناشر، بررسی پنل مایکت و کافه‌بازار و ارسال با رسید. ارسال همچنان NOT_SUBMITTED است. آزمون Synthetic SAF قبلی PASS شده و نباید تکرار شود؛ اینترنت ضعیف خارج از دامنه است.

## متن ثابت برای انتقال گفتگو

متن داخل کادر زیر را بدون تغییر در ابتدای گفتگوی جدید قرار دهید:

> ادامه پروژه سهمینو (Sahmino) از گفتگوی قبلی است. مخزن اصلی: https://github.com/Raminhashemi1/sahamban — شاخه main.
>
> قبل از هر اقدامی، این سند را کامل بخوان: [CHAT-HANDOFF-2026-12-06-FA.md](https://github.com/Raminhashemi1/sahamban/blob/main/CHAT-HANDOFF-2026-12-06-FA.md). سپس Issue #219 (دفتر تصمیم‌ها و تاریخچه) و اسناد RELEASE-PLAN-6-DAYS-2026-11-28.md، RELEASE-STATUS-2026-12-04.md، RELEASE-DEEP-AUDIT-2026-12-04.md و PROJECT-MEMORY.md را از خود مخزن بررسی کن.
>
> آخرین کار انجام‌شده بازیابی APK نسخه 1.0.2 از Artifact ID 15616066063 در workflow run 46901305663 است. فایل APK با اندازه 927,951 bytes و SHA-256 برابر e90bbf04e7b58bc15674f047f4b76b6fa17fce77e1f84dd290252fc9d5e67f26 بازیابی شده است. fingerprint گواهی نسخه 1.0.2 با نسخه 1.0.4/code5 یکسان است: 51:B4:DD:D7:B0:52:1D:CE:94:32:22:10:AA:E4:14:96:47:99:F9:AA:3F:EA:E7:9B:4A:1B:11:01:AA:18:FE:45. این فقط همسانی هویت گواهی را ثابت می‌کند؛ پذیرش نصب و به‌روزرسانی واقعی روی گوشی هنوز باز است.
>
> وضعیت فعلی را از GitHub و آخرین کامنت Issue #219 دوباره بررسی کن؛ به حافظه یا حدس اکتفا نکن. کارهای موفق قبلی را تکرار نکن و از مالک فایل 1.0.2، کلید امضا یا اطلاعاتی را که در مخزن ثبت شده دوباره نخواه. هیچ داده واقعی restore نشود و هیچ secret در مخزن/چت قرار نگیرد.
>
> گیت‌های باز: پذیرش فیزیکی/به‌روزرسانی 1.0.2 به 1.0.4 با حفظ داده، آزمون end-to-end مسیر backup/SAF در APK، سه screenshot واقعی از APK امضاشده، تکمیل هویت و اطلاعات تماس ناشر، بررسی پنل و ارسال مایکت و کافه‌بازار. ارسال فروشگاهی هنوز NOT_SUBMITTED است و پرداخت/checkout در انتشار اولیه خاموش می‌ماند.
>
> از وضعیت واقعی main شروع کن، شواهد جدید را ثبت کن، هر تغییر را commit کن و Issue #219 و این سند handoff را به‌روز نگه دار. تا وقتی مدرک فیزیکی یا رسید فروشگاه وجود ندارد، PASS یا SUBMITTED اعلام نکن.

---
*آخرین به‌روزرسانی: ۶ دسامبر ۲۰۲۶. این سند وضعیت مستند تا همین نقطه را ثبت می‌کند؛ هر پیشرفت بعدی باید با commit، run، artifact یا مدرک دستگاه/پنل افزوده شود.*


## نتیجه CI سخت‌سازی SAF — ۷ دسامبر ۲۰۲۶

هر سه اجرای Android debug پس از اصلاح readback با موفقیت کامل شدند:
- run `47868588301`، commit کد `aff1ce9fdbcb14cca3c5182269a6b4e1e62e837f` — تست‌های امنیت/هویت، backup bridge، Java origin policy، ساخت و بررسی امضا SUCCESS.
- run `47868595943`، commit آزمون `6335a51342b2ba1f4606404c079b6b7d6a10b9b7` — regression testهای exact readback و کل workflow SUCCESS.
- run `47868603751`، HEAD `09338d8f2eb035d88b41adb6e641d833f26e38b8` — کل workflow SUCCESS.

این‌ها APKهای debug/test هستند، نه بسته Release فروشگاهی؛ APK امضاشده 1.0.4 دست‌نخورده است. اصلاح readback برای نسخه بعدی نیازمند build نسخه جدید و امضای همان کلید تولید است. CI، پذیرش end-to-end PWA داخل WebView روی دستگاه را ثابت نمی‌کند. آزمون Synthetic SAF قبلی تکرار نشود و هیچ Restore روی داده واقعی انجام نشود.


## آزمون مستقل Java برای SAF readback — ۷ دسامبر ۲۰۲۶

برای اینکه شرط exact readback فقط درون Activity قابل آزمون نباشد، منطق محدود و مستقل به `BackupFileVerifier` منتقل شد. تست Java خالص چهار حالت را بررسی می‌کند: تطبیق دقیق بایت‌ها، محتوای متفاوت، فایل خالی و عبور از سقف حجم. workflow اندروید اکنون این تست را با `javac/java` پیش از build اجرا می‌کند و تست رگرسیون Node نیز اتصال Activity به verifier را بررسی می‌کند.

- verifier: `305ef8a70c9be760c4b1d752880b9688469dcfe1`
- unit test: `f23c5976594faa2e78661aa7e3e1acc1e442f489`
- استفاده در MainActivity: `79d0242441ac834787744a03f57f01e796bcfabc`
- regression integration test: `a0655300e1d08f4887e7e448f2affee32e203a49`
- CI workflow update: `bb5caa83f7281494c3b5d75a30e64956a8d2d325`

نتیجه نهایی CI برای این تغییرات:
- [run 47869792179](https://github.com/Raminhashemi1/sahamban/actions/runs/47869792179)، commit `a0655300e1d08f4887e7e448f2affee32e203a49`: SUCCESS؛ Node regression، local-backup bridge، Java origin-policy، Java exact-readback tests، build TEST-ONLY APK، signature verification و artifact upload همگی موفق.
- [run 47869800487](https://github.com/Raminhashemi1/sahamban/actions/runs/47869800487)، commit `bb5caa83f7281494c3b5d75a30e64956a8d2d325`: SUCCESS؛ تمام مراحل بالا و ساخت/بررسی امضای APK جداگانه صفحه اصلی پشتیبانی نیز موفق.

Artifactهای run دوم: `16082236915` با نام `sahmino-android-pilot-debug-UNSIGNED-FOR-STORE` و `16080339726` با نام `sahmino-support-homepage-debug-NOT-FOR-STORE`. هر دو debug/test-only هستند و برای فروشگاه یا جایگزینی Release 1.0.4 نیستند. APK Release 1.0.4 و داده‌های کاربر دست‌نخورده‌اند.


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
