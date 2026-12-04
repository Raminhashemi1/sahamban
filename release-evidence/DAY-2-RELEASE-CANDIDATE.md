# روز دوم — تثبیت Release Candidate وب و Android
تاریخ ثبت: ۲۰۲۶-۱۲-۰۴
وضعیت: **PASS_SOURCE_RELEASE_CANDIDATE / PHYSICAL_ACCEPTANCE_SEPARATE**

## نامزد نسخه و شناسه

- نام محصول و label نسخه تولیدی: **سهمینو**
- `applicationId`: `ir.sahmino.app`
- `minSdk`: 26
- `targetSdk`: 35
- نام نسخه بعدی پس از بسته 1.0.3/code 4 که صرفاً build آزمایشی امضا بود: **1.0.4**
- `versionCode` نامزد بعدی: **5**
- commit مبنای تثبیت کد و آزمون: `cbba1643e0de84501f5b82e7dc720ad9f0e3f4c8`
- commitهای بعدیِ مستندات روز اول/دوم، کد برنامه را تغییر نمی‌دهند.

## اصلاحات نهایی هویت Android در RC

بازبینی بسته‌بندی نشان داد Manifest قبلاً آیکون launcher صریح نداشت و label مشترک به‌اشتباه «سهمینو (آزمایشی)» بود. پیش از تثبیت RC این نقص اصلاح شد:
- آیکون native VectorDrawable از طرح موجود `icon.svg` ساخته و به `android:icon` و `android:roundIcon` متصل شد.
- label نسخه تولیدی به «سهمینو» تغییر کرد.
- label نسخه Debug به‌صورت جداگانه «سهمینو (آزمایشی)» باقی ماند.
- آزمون رگرسیون برای وجود آیکون و تفکیک label تولیدی/آزمایشی افزوده شد.
- شناسه بسته، حداقل/هدف SDK، فقط مجوز INTERNET، غیرفعال بودن Android auto-backup و cleartext HTTP همچنان حفظ شدند.

## CI روی commit مبنای RC

| بررسی | Run | نتیجه |
|---|---:|---|
| Smoke + Browser | [47392466181](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466181) | SUCCESS / SUCCESS |
| WebKit mobile proxy | [47392466392](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466392) | SUCCESS |
| Android pilot debug build و تست‌های wrapper/backup | [47392466388](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466388) | SUCCESS |
| PWA asset inventory | [47392466214](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466214) | SUCCESS |
| Synthetic 20-holding lifecycle | [47392466270](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466270) | SUCCESS |
| Synthetic 100-holding lifecycle | [47392466413](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466413) | SUCCESS |
| Broker amount boundaries | [47392466411](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466411) | SUCCESS |
| Quote-basis and atomicity | [47392466313](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466313) | SUCCESS |
| Professional risk safety | [47392466295](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466295) | SUCCESS |
| Technical indicators safety | [47392466390](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466390) | SUCCESS |
| After-close market check | [47392466401](https://github.com/Raminhashemi1/sahamban/actions/runs/47392466401) | SUCCESS |

تمام jobهای Smoke و Browser و WebKit و Android debug روی همین مبنا بدون شکست تکمیل شدند. Android debug فقط برای آزمون است و با بسته Release اشتباه گرفته نمی‌شود.

## مسائل باز که عمداً به روزهای پذیرش/انتشار منتقل می‌شوند

- Issue #167: پذیرش end-to-end خروجی واقعی PWA در WebView و preview/import ساختگی روی بسته Release هنوز شواهد فیزیکی نسخه‌محور ندارد.
- Issue #106: ماتریس گسترده پذیرش میدانی و داده بازار باز است؛ موارد خارج از دامنه انتشار اولیه/مواردی که مالک قبلاً حذف کرده‌اند دوباره درخواست نمی‌شوند.
- Issue #165: اختلاف ضریب تعدیل بازار همچنان `UNVERIFIED` است؛ هیچ قیمت تاریخی یا محاسبه مالی در این RC بازنویسی نشده است.
- Issue #135 و مسیر Billing/Pro خارج از انتشار اولیه‌اند؛ checkout، پرداخت و SKU خاموش می‌مانند.

جست‌وجوی Issueهای باز با برچسب `critical` نتیجه‌ای نداشت؛ این موضوع جایگزین پذیرش فیزیکی و بررسی‌های باقی‌مانده نیست.

## نتیجه

**روز دوم در سطح تثبیت کد، هویت بسته و CI منبع PASS است.** commit `cbba1643` نامزد منبع Release Candidate است. بسته امضاشده 1.0.3/code 4 پیش از اصلاح آیکون و label ساخته شده بود و برای ارسال استفاده نمی‌شود؛ بسته نهایی بعدی باید از این RC با versionCode جدید ساخته شود. پذیرش فیزیکی و مدارک فروشگاه در روزهای ۱/۴ و ارسال فروشگاه در روز ۵ مستقل باقی می‌مانند.
