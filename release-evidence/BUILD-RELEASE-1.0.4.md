# اجرای ساخت نهایی نسخه 1.0.4 — یک‌بار

این درخواست فقط workflow دستی و محافظت‌شده `android-release.yml` را با GITHUB_TOKEN و ورودی‌های نسخه زیر dispatch می‌کند. هیچ کلید یا رمزی در مخزن قرار نمی‌گیرد.

- versionName: `1.0.4`
- versionCode: `5`
- output: `both` (APK + AAB)
- applicationId: `ir.sahmino.app`
- checkout / billing / SKU: خاموش
- امضا: فقط secrets موجود در environment `production-release`
- مبنای کد: Release Candidate ثبت‌شده در `DAY-2-RELEASE-CANDIDATE.md`
- هدف: بسته‌ای با آیکون native و label صحیح «سهمینو»، جایگزین بسته 1.0.3/code4 که پیش از اصلاح branding ساخته شد.

این ساخت به معنی ارسال به فروشگاه یا پذیرش فیزیکی نیست.
