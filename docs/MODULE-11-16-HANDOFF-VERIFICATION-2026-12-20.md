# ممیزی انتقال و وضعیت دو قله — 2026-12-20

مبنای بررسی: PR #304، باز/Draft/ادغام‌نشده، 508 کامیت، HEAD `0489367f97c92acc58beca6ec04dc9d3f242984b`، main=`deaa09f305e074dd0a6e8c819d1d667772ac816f`. این یادداشت فقط نتیجه بازخوانی مستقیم GitHub Actions و سند انتقال است؛ پذیرش مستقل مالی یا دستگاه نیست.

## CI و رفع عقب‌ماندگی سند انتقال

- کامیت 481: [006f3cda](https://github.com/Raminhashemi1/sahamban/commit/006f3cda3660c8490b4b98f07da16d9f53c4cc45)، 19/19 workflow pull_request موفق؛ [Smoke 50515732038](https://github.com/Raminhashemi1/sahamban/actions/runs/50515732038/job/155869654797). در لاگ واقعی pre2020FinancialTables: capitalShareCountMatches=5، dividendMatches=3، mixedFunding=4، referenceResidualBelowOneRial=5، methodologyVerified=false. خطای واقعی در این آزمون مشاهده نشد.
- کامیت 508: [0489367f](https://github.com/Raminhashemi1/sahamban/commit/0489367f97c92acc58beca6ec04dc9d3f242984b)، 19/19 workflow pull_request موفق؛ [Smoke 50611759112](https://github.com/Raminhashemi1/sahamban/actions/runs/50611759112/job/156169471704)، step62 موفق. شمارش workflow مستقل از تعداد subtest است. CI این یادداشت باید جداگانه بررسی شود.

## ماژول 16

خروجی مستقیم Smoke 508: 23 adjustment، 5 capitalAmountCorroborated، 18 dividendAmountCorroborated (16 مستقیم، 2 گزارش واقعی ناشر)، 0 unattributed، 12 shareChangeRecordsWithRelatedDocuments، missingDates=[]؛ دو اصل مصوبه 20090623 و 20100707 هنوز موجود نیستند. پوشش مبلغ 23/23، پوشش مستقیم 21/23؛ نه تاریخ مؤثر یا پذیرش مالی. ماتریس موجود: [folad-event-coverage-v1.json](evidence/2026-12-19/folad-event-coverage-v1.json) و [تطبیق دو سود قدیمی](evidence/2026-12-19/folad-2009-2010-distribution-reconciliation.json). اصل خصوصی PDF در این نشست مجدداً بررسی نشد.

referenceDiagnostics: 27 پنجره، 35 مشاهده خام، 5 جفت سرمایه یک بار شمارش شده، 16 تطبیق دقیق و 24 اختلاف مطلق کمتر از یک ریال. سه استثنای مشاهده منهای مدل (ریال):
| پنجره | اختلاف دقیق |
| --- | ---: |
| 2020-08-03..2020-08-10 | 5 |
| 2021-05-18..2021-05-25 | -1050/293 |
| 2022-07-31..2022-08-09 | 249/53 |

قاعده گرد کردن یا تاریخ اثر از این اختلاف‌ها اثبات نمی‌شود؛ بازبینی مستقل روش/حق تقدم/جریان نقدی، تقدم اصلاحیه‌ها و تاریخ قانونی لازم است. registry طبق سند انتقال NOT_CONFIGURED و keys=[]؛ هیچ کلید یا تأییدیه ایجاد نشد. دریافت تکراری اسناد قبلی بدون شاهد تازه ممنوع. آرشیو خصوصی اصل مدارک نزد مالک و قبل از تاریخ انقضای هر artifact؛ هیچ داده شخصی به مخزن عمومی اضافه نشد.

## ماژول 11 و مانع عملیات 26

[Run 50611167226 / job 156167635194](https://github.com/Raminhashemi1/sahamban/actions/runs/50611167226/job/156167635194): step17 ساعت 10:05:47Z فایل فشرده 17.82KB؛ ساعت 10:07:57Z Upload failed / Deployment failed، exit 2. step23 skipped؛ فهرست artifact خالی؛ step40 و 41 موفق، 10:08:02Z PASS scale=0. هیچ درخواست جدید upstream، تطبیق هش نسخه یا نتیجه endpoint در Run26. علت HTTP/شبکه/سمت سرور مشخص نیست؛ تصویر مالک فقط آخرین خاموشی v34 را نشان می‌دهد و موفقیت deployment جدید نیست. گزارش عمومی جست‌وجوشده دلیل خاص این شکست را ثابت نکرد.

Workflow ثابت `.github/workflows/codal-iran-relay-pilot.yml` با CLI 9.7.0؛ حالت تاریخی `RUN_FOLAD_FOLLOWUP_20261220` هنوز اجرا نشده از نظر capture. فعلاً dispatch/rerun یا روشن کردن ممنوع تا بررسی رخداد آپلود/پاسخ پشتیبانی و مجوز هزینه جداگانه. برای پشتیبانی لیارا فقط نام برنامه، نسخه CLI، زمان دقیق UTC، اندازه و پیام خطا و شناسه اجرای عمومی؛ بدون توکن، secret یا URL امضاشده. پنل لیارا: https://console.liara.ir/ . در نشست بعدی واقعی بازار نیازمند هویت صریح، زمان واقعی معامله، تطبیق مستقل و دستگاه فیزیکی هستیم؛ نمونه 20 دسامبر قیمت زنده نشست بعدی نیست. مسیرهای parser دقیق در کامیت‌های پیشین اصلاح شده‌اند؛ هیچ گیت هویت تضعیف نشود.

## کنترل نهایی
```
physicalDeviceAccepted = false
priceAdjustmentAllowed = false
totalReturnApproved = false
legalEffectiveDatesVerified = false
independentAttestationIssued = false
```

این نشست فقط مستندات شاخه را تغییر می‌دهد؛ بدون تغییر کد/گیت، merge، production، Liara یا هزینه جدید. مانع بعدی ماژول 11 تشخیص upload و پذیرش واقعی؛ ماژول 16 تأیید مستقل روش و اسناد باقی‌مانده. هیچ ادعای فتح نهایی صادر نشده است.
