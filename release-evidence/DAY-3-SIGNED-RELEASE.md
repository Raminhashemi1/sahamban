# روز سوم — بسته Release امضاشده سهمینو
تاریخ ثبت: ۲۰۲۶-۱۲-۰۴
وضعیت: **SIGNED_APK_AAB_BUILD_PASS / STORE_AND_DEVICE_ACCEPTANCE_PENDING**

## بسته نهایی ساخته‌شده

- نسخه: **1.0.4**
- `versionCode`: **5**
- `applicationId`: `ir.sahmino.app`
- فرمت‌ها: APK و AAB
- workflow: [Sahmino signed production release — run 47393245621](https://github.com/Raminhashemi1/sahamban/actions/runs/47393245621)
- نتیجه job: **SUCCESS**
- ابزار ساخت: Java 17، Gradle 8.11.1، Android SDK 35 / Build Tools 35.0.0.
- signing secrets موجود از Environment `production-release` استفاده شدند؛ keystore فقط در مسیر موقت runner decode شد و در گام `always()` حذف شد.
- هیچ کلید یا رمزی در مخزن/لاگ نوشته نشد؛ هیچ کلید جدیدی ساخته نشد.

## Artifactها

| بسته | Artifact ID | حجم | انقضای GitHub Artifact |
|---|---:|---:|---|
| APK | `15870687989` | 900,509 bytes | 2026-12-18 18:02 UTC |
| AAB | `15870962548` | 908,474 bytes | 2026-12-18 18:02 UTC |

- [دانلود APK از GitHub Actions](https://github.com/Raminhashemi1/sahamban/actions/runs/47393245621/artifacts/15870687989)
- [دانلود AAB از GitHub Actions](https://github.com/Raminhashemi1/sahamban/actions/runs/47393245621/artifacts/15870962548)

## SHA-256 فایل‌های واقعی

- APK: `71cbb1ef2339e00f5e6daf2d14001147dc93d3067c8e1b84c92b4dfc9eed0a95`
- AAB: `5cb1784fe2c78e63d249059e7772bae7799dd24739ff5ad2735ff45943bbf4ca`

هش ZIPهای artifact (این‌ها هش خود APK/AAB نیستند):
- ZIP مربوط به APK: `e6360b1b654acf9b596be6da1f56cbd521ff32e42baba4f951c9860d977c14ee`
- ZIP مربوط به AAB: `d9ffe5a526e02f668c354b1f533784f9b0199122823f8bb02c733aa12befb41b`

## گواهی امضا

- Subject: `CN=Ramin hajihashemi, OU=sahmino, O=development, L=Tehran, ST=ostaneh tehran, C=IR`
- الگوریتم: RSA 2048 / SHA256withRSA
- Certificate SHA-256: `51b4ddd7b0521dce94322210aae414964799f9aa3feae79b4a1b1101aa18fe45`
- تاریخ اعتبار گزارش‌شده: 2026-12-01 تا 2054-04-18
- `apksigner verify`: موفق؛ APK با v2 signature scheme معتبر است.
- `jarsigner -verify` برای AAB موفق بود؛ گواهی self-signed است و ابزار هشدار زنجیره اعتماد self-signed/no timestamp را چاپ می‌کند. این هشدار در گزارش نگه داشته شده و به‌عنوان گواهی CA عمومی معرفی نمی‌شود.
- fingerprint همین گواهی در build 1.0.3/code4 و build 1.0.4/code5 یکسان است؛ هیچ‌یک از این دو build جایگزین مقایسه با گواهی نسخه 1.0.2 نمی‌شود.

## اصلاحات قبل از بسته نهایی

نسخه 1.0.3/code4 فقط یک build امضاشده اولیه بود و پس از ممیزی Manifest به دلیل نبود آیکون launcher صریح و label آزمایشی، برای ارسال کنار گذاشته شد. این موارد در RC اصلاح شدند:
- آیکون native با همان طرح `icon.svg` به Manifest وصل شد.
- label تولیدی «سهمینو» و label Debug «سهمینو (آزمایشی)» است.
- تست‌های wrapper/backup و Android Debug روی commit مبنای RC موفق‌اند.

## مواردی که ساخت موفق به‌تنهایی اثبات نمی‌کند

1. **تطبیق گواهی با نسخه 1.0.2 نصب‌شده:** APK/AAB نسخه قبلی یا fingerprint آن در مخزن/Artifacts در دسترس نبود. fingerprint نسخه جدید ثبت شده، اما continuity با نسخه نصب‌شده را بدون مدرک قبلی ادعا نمی‌کنیم. نصب به‌صورت update روی همان برنامه فقط پس از تطبیق/آزمون امن مجاز است؛ برنامه قبلی یا داده آن حذف نشود.
2. **پذیرش فیزیکی همین بسته:** نصب/به‌روزرسانی، شروع سرد/گرم و مسیر واقعی backup در APK نهایی روی Galaxy S23 FE هنوز شواهد نسخه‌محور ندارد.
3. **ارسال فروشگاه:** هیچ artifact به مایکت یا کافه‌بازار ارسال نشده است.
4. **مدارک فروشگاه و حقوقی:** سیاست حریم خصوصی نهایی، هویت و تماس ناشر، URL عمومی، اسکرین‌شات واقعی و بررسی پنل هنوز کامل نیست.

## ترتیب انتشار حفظ شد

این نسخه برای انتشار اولیه با checkout/پرداخت خاموش و بدون SKU ساخته شده است. ایجاد و نگاشت پنج SKU مصوب ۳۰/۶۰/۹۰/۱۸۰/۳۶۵ روزه فقط پس از انتشار اولیه و بررسی پنل هر فروشگاه انجام می‌شود. هیچ پرداختی در این workflow فعال یا آزمایش واقعی نشده است.

**نتیجه روز سوم:** بسته 1.0.4/code5 در هر دو قالب ساخته، امضا، verify و در GitHub Actions نگهداری شده است. روز سوم در سطح build/signature PASS است؛ دروازه continuity امضا، پذیرش دستگاه و مدارک/ارسال فروشگاه جداگانه باز می‌مانند.


## بررسی مستقل artifactهای دریافت‌شده — ۴ دسامبر ۲۰۲۶

پس از دریافت ZIP هر دو Artifact از GitHub Actions، فایل اصلی داخل هر ZIP جداگانه بررسی شد. اندازه ZIP با اندازه فایل داخل آن متفاوت است؛ این دو مقدار نباید با هم اشتباه شوند.

| مورد | APK | AAB |
|---|---:|---:|
| Artifact ID | `15870687989` | `15870962548` |
| اندازه ZIP ثبت‌شده در GitHub | 900,509 bytes | 908,474 bytes |
| اندازه فایل داخل ZIP | 928,755 bytes | 920,950 bytes |
| SHA-256 فایل اصلی | `71cbb1ef2339e00f5e6daf2d14001147dc93d3067c8e1b84c92b4dfc9eed0a95` | `5cb1784fe2c78e63d249059e7772bae7799dd24739ff5ad2735ff45943bbf4ca` |

نتایج:
- [x] SHA-256 مستقل فایل APK با مقدار گزارش workflow یکسان است.
- [x] SHA-256 مستقل فایل AAB با مقدار گزارش workflow یکسان است.
- [x] AAB با `jarsigner -verify` در محیط بررسی مستقل `jar verified` گزارش داد.
- [x] گواهی AAB با `keytool -printcert -jarfile` استخراج شد و fingerprint آن دقیقاً با fingerprint workflow برابر است.
- [x] هشدار خودامضابودن گواهی و نبود زنجیره CA معتبر همچنان ثبت می‌شود؛ این گواهی self-signed است، نه گواهی صادرشده از CA عمومی.
- [x] AndroidManifest باینری APK به‌صورت ایستا decode شد: package=`ir.sahmino.app`، versionName=`1.0.4`، versionCode=`5`، compile/target SDK=`35`، فقط مجوز `android.permission.INTERNET`، `allowBackup=false` و `usesCleartextTraffic=false`.
- [x] در AAB منبع `base/res/drawable/ic_launcher.xml` موجود است و Manifest تولیدی نیز resourceهای icon و roundIcon را ارجاع می‌دهد.
- [ ] این بررسی ایستا جایگزین نصب روی گوشی، بررسی بصری آیکون، تست به‌روزرسانی با نسخه قبلی یا end-to-end backup در WebView نیست.
- [ ] `jarsigner` ابزار بررسی امضای APK v2 نیست؛ نتیجه APK v2 از اجرای رسمی `apksigner verify` در workflow ثبت شده است.

**نتیجه:** فایل‌های دریافت‌شده با Artifactهای run اصلی از نظر hash و ساختار اصلی سازگارند. هیچ بسته‌ای rebuild یا re-sign نشد.
