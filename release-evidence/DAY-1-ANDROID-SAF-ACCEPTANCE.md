# روز اول — پذیرش SAF و پشتیبان محلی Android
تاریخ ثبت: ۲۰۲۶-۱۲-۰۴
وضعیت: **SAF_SYNTHETIC_PASS / REAL_PWA_RELEASE_INTEGRATION_PENDING**

## شواهد موجود که دوباره اجرا نشدند

1. **خروجی پشتیبان از خود اپ، ۲۹ نوامبر:** مالک تأیید کرده فایل `sahamban-local-backup-v1-20261129T064505Z.json` از همان دکمه پشتیبان اپ ساخته شده است. تصاویر سربرگ `sahamban-local-backup` و `schema=1` و دو دارایی ساختگی را نشان می‌دهند؛ کلید holdings نیز در فایل دیده شده است. این شاهد تاریخی موفقیت مسیر خروجی اپ است، اما با build فعلی تطبیق نسخه‌ای ندارد.
   - [تأیید منشأ فایل توسط مالک](https://github.com/Raminhashemi1/sahamban/issues/219#issuecomment-7285977430)
2. **لغو انتخاب‌گر، ۳۰ نوامبر:** مالک با Back از پنجره ذخیره برگشته و گزارش کرده هیچ فایلی ذخیره نشده است. این مسیر برای جلوگیری از ذخیره ناخواسته PASS است؛ پیام لغو در آن build نمایش داده نمی‌شد.
   - [ثبت نتیجه لغو](https://github.com/Raminhashemi1/sahamban/issues/219#issuecomment-7285836812)
3. **پایلوت native SAF ساختگی، ۳ دسامبر:** روی Samsung Galaxy S23 FE، Android 16 / One UI 8.5، بسته جداگانه `ir.sahmino.app.pilot` صفحه تست مستقل SAF باز شده؛ فایل با نشانگر `SAHMINO-SAF-TEST-20261202-ONLY-SYNTHETIC` ذخیره، در دستگاه پیدا و خوانده شده و درخواست دوم با Back لغو شده است. نتیجه برای پل native SAF مستقل **PASS** است.
   - گزارش دستگاه: `release-evidence/DAY-4-STORE-MATERIALS.md` بخش ۱۳.
   - Artifact تستی: `sahmino-android-pilot-debug-UNSIGNED-FOR-STORE`، شناسه `15639991186`؛ این APK فقط آزمایشی و جدا از شناسه Release است.
4. **پوشش خودکار فعلی:** `tests/local-backup-v148.test.cjs` و `tests/android-pilot-wrapper.test.cjs` مسیر allowlist، ساخت snapshot، schema، لغو/خطا، bridge و محدودیت origin را پوشش می‌دهند. در Smoke run `47392466181` بخش smoke موفق شده است.

## مرز شواهد و وضعیت روز

- در `main`، ماژول `local-backup-v148.js` به صفحه اصلی و Service Worker متصل است و `MainActivity.java` پل native محدود به origin دقیق HTTPS را پیاده می‌کند.
- با این حال، آزمون فیزیکی ۳ دسامبر روی صفحه harness مستقل انجام شده، نه روی جریان کامل دکمه پشتیبان PWA در APK امضاشده Release Candidate.
- preview فایل واقعی در Chrome قبلاً انجام شده و Restore عمداً اجرا نشده است؛ آن را با preview در WebView یکی تلقی نمی‌کنیم.
- Issue #167 هنوز باز است و شکاف نسخه‌محور PWA ↔ Android WebMessage را ثبت می‌کند. هیچ‌یک از این موارد مجوز Restore روی داده واقعی نیست.

## تصمیم ضدتکرار

- خروجی ساختگی و لغو SAF که قبلاً موفق بوده‌اند دوباره درخواست/اجرا نمی‌شوند.
- cold/warm start و آفلاین قبلاً تأیید شده‌اند و تکرار نمی‌شوند.
- آزمون شبکه ضعیف طبق تصمیم مالک از دامنه پذیرش حذف شده است.
- فقط یک گیت باقیمانده برای روز اول وجود دارد: پس از آماده‌شدن بسته نهایی امضاشده، یک پذیرش یکپارچه و غیرمخرب از مسیر واقعی PWA در WebView با داده ساختگی و preview فایل انتخاب‌شده؛ بدون Restore روی سبد واقعی.

**نتیجه:** پل native SAF ساختگی قبول شده است؛ روز اول در سطح bridge PASS محدود دارد، اما تا اثبات اتصال end-to-end نسخه Release، وضعیت کامل آن `PARTIAL` باقی می‌ماند.
