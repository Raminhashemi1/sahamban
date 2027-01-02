# ماتریس ۱۸ کارت سهمینو — وضعیت شاخه candidate در PR #354، بازبینی ۲ ژانویه ۲۰۲۷

## ترتیب نمایشی ۱۸ ماژول در رابط کاربری — تغییر در PR #354

شماره‌های زیر **شماره نمایشی جدید** هستند و بر اساس گردش کار کاربر مرتب شده‌اند. این شماره‌ها جایگزین شناسه‌های فنی یا شماره‌های تاریخی ماژول در گزارش‌ها، Commitها، تست‌ها و مستندات قدیمی نمی‌شوند. شناسه‌های HTML/JavaScript و مسیرهای داخلی بدون تغییر باقی می‌مانند؛ فقط ترتیب کارت‌های صفحه اصلی و نشان شماره روی کارت و داخل صفحه ماژول تغییر می‌کند.

| شماره نمایشی | ماژول | شناسه فنی ثابت |
|---:|---|---|
| ۰۱ | آموزش کامل سهمینو | `educationSectionV128` |
| ۰۲ | ورود دارایی‌ها | `brokerImportSection` |
| ۰۳ | سبد من | `livePortfolioSection` |
| ۰۴ | اطلاعات بورس | `marketSection` |
| ۰۵ | جست‌وجوی کدال | `codalEvidenceV137` |
| ۰۶ | اثر انگشت گزارش کدال | `codalOriginalV138` |
| ۰۷ | ردیف‌های مالی کدال | `codalRowsV139` |
| ۰۸ | تحلیل بنیادی | `fundamentalAnalysisModuleV1` |
| ۰۹ | تحلیل تکنیکال | `technicalAnalysisV50` |
| ۱۰ | کندل‌شناسی | `candlestickAnalysisV1` |
| ۱۱ | تاریخچه بازار | `historicalSectionV87` |
| ۱۲ | هشدار چند نماد | `watchlistSection` |
| ۱۳ | هشدار قیمت | `manualAlertsSectionV87` |
| ۱۴ | حجم معامله | `positionSizeSectionV87` |
| ۱۵ | ریسک سبد | `portfolioSection` |
| ۱۶ | کنترل ریسک پیشرفته | `professionalRiskV49` |
| ۱۷ | دستیار تصمیم‌گیری خرید و فروش | `decisionSupportV129` |
| ۱۸ | جست‌وجوی نمادهای جدید | `externalScreenerV130` |

- شماره نمایشی روی کارت اصلی و در ابتدای صفحه همان ماژول نمایش داده می‌شود؛ فهرست اصلی نیز با همین ترتیب مرتب است.
- ماژول آموزش (شماره ۰۱) شامل دو فصل مقدماتی، فصل ایمنی و آموزش اختصاصی ماژول‌های ۰۲ تا ۱۸ است. با افزودن سه درس کدال، تعداد فصل‌ها **۲۰** می‌شود؛ این عدد با ۱۸ کارت تناقض ندارد.
- ترتیب فیزیکی بخش‌ها در `index.html` و شناسه‌های فنی عمداً جابه‌جا یا تغییرنام داده نمی‌شوند تا deep linkها، تست‌ها، داده‌های محلی و سوابق قدیمی آسیب نبینند.
- شماره‌های تاریخی مانند «ماژول ۸» و «ماژول ۹» در گزارش‌های قدیمی به همان معنای زمان ثبت باقی می‌مانند؛ برای گفت‌وگوهای جدید، شماره نمایشی جدید و عنوان روی کارت ملاک است.


## snapshot جاری PR #354 و پذیرش — ۲ ژانویه ۲۰۲۷

این snapshot وضعیت candidate را ثبت می‌کند؛ نه وضعیت منتشرشده روی `main`. جدول ۱۸‌ردیفی پایین مرجع وضعیت ماژول‌هاست.

- **main:** SHA `a405b4b30695cbbdea8344a33355a567148013ef`؛ ۱۶ کارت و ۱۵ فصل آموزش. این شاخه و Production تغییر نکرده‌اند.
- **PR #354:** باز، Ready for Review، mergeable و ادغام‌نشده؛ HEAD جاری `c5af1984937d23c41a0323a54e1af1ef24aac708`، مقصد `main` روی `a405b4b30695cbbdea8344a33355a567148013ef`، ۹۲ فایل، ۱۲٬۳۸۰ افزودن و ۶۰۴ حذف. مبنای کد بازبینی‌شده `0a986ea86a6d272b51e723fe32f9802f9cc0a4c5` است؛ commitهای بعدی فقط مستنداتی‌اند. GitHub وضعیت mergeability را `clean` گزارش می‌کند.
- **CI دقیق HEAD فعلی #354 (`c5af1984937d23c41a0323a54e1af1ef24aac708`):** ۱۸/۱۸ Workflow موفق؛ ۲۲ Check Run شامل **۱۹ موفق، ۳ skipped عمدی، صفر شکست و صفر pending**. سه مورد skipped عبارت‌اند از `cloudflare-ephemeral-codal-probe`، `cloudflare-ephemeral-codal-cleanup` و `module-3-live-three-mode`. job مربوط به CODAL در این اجرای عمومی با `CODAL_MODE=skip` و `PUBLIC_SAFE_MODE` اجرا شد؛ بنابراین موفقیت آن آزمون‌های آفلاین/fixture است، نه دریافت زنده CODAL/TSETMC یا پذیرش سند واقعی.
- **بازبینی انسانی:** دو Review با وضعیت `COMMENTED` ثبت شده و هیچ Review رسمی `APPROVED` وجود ندارد. سبز بودن CI جایگزین تأیید مستقل مالک/بازبین نیست.
- **ماتریس candidate:** دقیقاً ۱۸ ردیف و ۲۰ فصل آموزشی؛ وضعیت‌ها: صفر `COMPLETE`، دوازده `COMPLETE_WITH_RESTRICTIONS`، پنج `BLOCKED_EVIDENCE` و یک `BLOCKED_OWNER_APPROVAL`. این وضعیت‌ها به candidate مربوط‌اند و قابلیت‌های منتشرشده روی main محسوب نمی‌شوند.
- **ماژول ۰۸ — تحلیل بنیادی:** ۴۰ قلم شواهد پشتیبانی‌شده؛ موتور شواهد ۸۳ آزمون، روند چنددوره‌ای ۲۶، گیت تصمیم ۱۵، ریسک بدهی ۳۰، تنش بدهی ۲۱ و مقایسه هم‌گروه ۱۷ آزمون دارند. این‌ها پوشش نرم‌افزاری‌اند، نه تأیید ارقام ناشر واقعی. اصل اسناد رسمی شرکت مادر و قیمت مستقل هنوز احراز نشده‌اند؛ `entryEligible=false` باقی می‌ماند.
- **ماژول ۰۹ — تحلیل تکنیکال:** تا اتصال verifier مستقل و attestation معتبر مبنای قیمت، fail-closed است؛ امتیاز، اندیکاتور و نامزد ورود نباید از داده تأییدنشده تولید شود.
- **ماژول ۱۰ — کندل‌شناسی:** ۱۵ الگوی پشتیبانی‌شده و ۲۳ آزمون؛ منبع OHLCV و مبنای قیمت/حجم همچنان `UNVERIFIED_USER_SUPPLIED`، تقویم معاملاتی تهران متصل‌نشده و `alertsEnabled=false` و `tradingSignalsEnabled=false` باقی می‌مانند.
- **شواهد فولاد:** اصل PDF/XLSX رهگیری `1612323` و پیوست `1618277` دریافت و SHA-256 آن‌ها ثبت نشده‌اند. رهگیری `1649400` متعلق به شرکت زیرمجموعه است؛ متن و ارقام ثانویه رهگیری `1652717` جایگزین اصل سند رسمی و احراز صورت مالی تلفیقی حسابرسی‌شده شرکت مادر نیستند.
- **PR #362:** باز و غیر Draft؛ HEAD `ae040d058f606b56028b290055b8c25895535434`، ۱۶ فایل (۱٬۴۵۵ افزودن، ۴۲ حذف)، ۸ فایل مشترک با #354. CI دقیق HEAD آن ۱۷ Workflow موفق و یک cancelled دارد؛ در ۲۲ Check Run، ۱۸ موفق، ۳ skipped و یک cancelled ثبت شده است. پس از تعیین تکلیف #354، خود PR #362 باید با main جدید refresh شود، کل diff و PWA asset inventory بازبینی و CI کامل آن دوباره اجرا شود؛ ادغام #362 پیش از #354 انجام نشود.
- **PR #365:** یک Draft موقت و stacked شامل فقط ۸ فایل غیرهم‌پوشان PR #362 است که بر مبنای کد #354 در commit `0a986ea86a6d272b51e723fe32f9802f9cc0a4c5` ساخته شده؛ CI برای آن اجرا نشده است. این PR جایگزین یا معادل reconcile کامل #362 نیست و تا پایان تعیین‌تکلیف #354 باید منجمد بماند؛ بعداً نیز نباید مستقل از بازبینی کامل #362 retarget یا merge شود.
- **ذخیره‌سازی خصوصی — آزمون synthetic round-trip در ۲ ژانویه ۲۰۲۷:** در مخزن خصوصی `Sahamban-Private-Backup-Imported`، اجرای مجدد Run `52254213955` (attempt 2) موفق شد. self-test و ساخت/اعتبارسنجی بسته پنج‌فایلی synthetic، آزمون رد دست‌کاری/فایل مفقود/اضافی/هش نادرست، upload و download همگی PASS شدند. Artifact خصوصی `18454728239` با حجم ۱٬۵۳۰ بایت و ماندگاری یک‌روزه؛ SHA-256 بسته در upload و download یکسان بود: `0f26938aeb9b39ff53c781ca0bdfec77518efb63c266022daf059a1b1dd00864`. این نتیجه فقط round-trip کوچک synthetic را ثابت می‌کند، نه ظرفیت کافی برای PDF/XLSX واقعی یا پذیرش اسناد؛ هیچ سند زنده/خام دریافت یا ذخیره نشد.
- **مرز تغییر:** هیچ merge یا deploy انجام نشده و `main`، Production، Worker، D1، Secrets، داده کاربران، Billing یا ذخیره‌سازی تغییر نکرده‌اند. هیچ capture زنده‌ای انجام نشده است. گیت بنیادی و مجوز معامله بسته می‌مانند تا اسناد رسمی، داده مستقل و بازبینی انسانی تکمیل شوند.

## snapshot تاریخی GitHub — ۲۹ دسامبر ۲۰۲۶

این بخش فقط snapshot تاریخی ۲۹ دسامبر ۲۰۲۶ است؛ برای وضعیت جاری PR #354، بخش «وضعیت جاری PR #354 و پذیرش» در بالاترین قسمت سند ملاک است.

- **HEAD جاری main:** `a405b4b30695cbbdea8344a33355a567148013ef`. CI دقیق همین SHA: **۱۵ موفق، ۱ skipped، صفر شکست و صفر pending**.
- **PR #358:** ادغام شده؛ ماتریس ۱۶ ماژول و نقشه آزمون در main قرار دارد. این سند، همان مرجع ماتریس است و گزارش موازی ساخته نمی‌شود.
- **PR #359:** ادغام شده؛ طبقه‌بندی امنیتی و حفاظت مسیرهای انتشار داده خام ماژول ۱۱ در main است. این اصلاح Artifactهای عمومی قدیمی را حذف یا به‌صورت عطف‌به‌ماسبق خصوصی نمی‌کند.
- **PR #360:** ادغام شده؛ نگهداری APKهای خودکار TEST-ONLY به ۳ روز و اجرای دستی به ۷ روز محدود شده است. هیچ Artifact قدیمی حذف نشده و آزادشدن سهمیه اثبات نشده است.
- **PR #354:** باز / Ready for Review؛ HEAD دقیق `9612127eb63d9d5013423bad1b68ae3ac620cfe2`، مبنا `main` (`a405b4b30695cbbdea8344a33355a567148013ef`)، ۵۲۰ commit جلو و صفر عقب، ۶۷ فایل. CI دقیق همین HEAD: **۲۲ check run؛ ۱۹ موفق، ۳ skipped عمدی، صفر شکست و صفر pending**. وضعیت PR mergeable است اما تأیید مستقل APPROVED و پذیرش مالی/دستگاهی هنوز لازم است؛ ماژول‌های ۸ و ۹ و دو کارت مستقل ۱۷/۱۸ تا ادغام در main منتشر نشده‌اند.
- **PR #362:** باز / Ready for Review؛ Head دقیق `1b4835602e152bbe4f8e6b427ae6883c2508d954`، مبنا همان main؛ CI دقیق Head: **۱۸/۱۸ workflow موفق؛ ۲۲ check run (۱۹ موفق، ۳ skipped عمدی)، صفر شکست و صفر pending**. تأیید مستقل ثبت نشده؛ هیچ dispatch زنده، پذیرش داده واقعی یا آزمون بازار انجام نشده است.
- **PR #362** در توضیحات خود وابستگی ادغام را ثبت کرده است: ابتدا PR #354، سپس به‌روزرسانی شاخه #362 و اجرای مجدد CI.
- **PR #361:** باز / Draft؛ توقف آپلود خودکار APK و تغییر retention هنوز ادغام نشده‌اند.
- **PRهای #340، #353 و #355:** باز / Draft و مبتنی بر main قدیمی `327ddd92...`؛ با PR #354 هم‌پوشانی دارند و نباید جداگانه ادغام شوند.
- **تعداد Artifactهای مخزن عمومی:** API GitHub در این بررسی **۲۳٬۳۴۷ Artifact** برگرداند. این عدد صرفاً شمارش Artifactهاست و معادل ظرفیت خالی یا سهمیه قابل استفاده نیست.

### سازگاری و ترتیب ادغام PRهای #354 و #362

هر دو شاخه PR #354 و PR #362 اکنون Parser نسخه `141.12` را دارند؛ شاخه #362 نیز `index.html` و `sw.js` را به `141.12` به‌روزرسانی کرده و cache محلی آن `sahamban-static-v150-103` است. cache شاخه #354 جدیدتر و برابر `sahamban-static-v150-179` است. پس از ادغام مجاز #354، شاخه #362 باید با main جدید reconcile شود؛ فهرست کامل دارایی‌های PWA حفظ و cache generation از 178 بالاتر برده شود. ترتیب امن همچنان **ابتدا PR #354** است؛ #362 پیش از #354 ادغام نشود.

### ماژول ۱۱ و ذخیره‌سازی خصوصی

- اجرای یگانه ۲۸ دسامبر با شناسه `52250650193` مصرف‌شده و غیرقابل تکرار است؛ اطلاعات زنده فولاد در آن اجرا دریافت نشد.
- مخزن `Raminhashemi1/Sahamban-Private-Backup-Imported` خصوصی است. شاخه `evidence/module11-private-preparation` و HEAD آن به‌طور مستقیم تأیید شد: `afa0036bb3ddf2304f507cb238057353b3ac8722`.
- Run `52254213955`: آزمون self-test، ساخت پنج فایل ساختگی، SHA-256 و تشخیص فایل ناقص/دست‌کاری‌شده موفق بود؛ مرحله upload با پیام دقیق `Artifact storage quota has been hit` شکست خورد. مرحله download و راستی‌آزمایی round-trip اجرا نشدند. هیچ داده خام واقعی یا credential بارگذاری نشده است.
- **هشدار عمومی:** گزارش امنیتی پیشین ۱۰ Artifact قدیمی حاوی بسته‌های PDF کدال را در مخزن عمومی شناسایی کرده بود؛ تاریخ انقضای ثبت‌شده ۱۸ یا ۲۰ ژانویه ۲۰۲۷ است. در این بررسی فایل‌ها دانلود یا بازنشر نشدند و هیچ Artifactی حذف نشد. اصلاح PR #359 این موارد قدیمی را خصوصی نمی‌کند.
- پاک‌سازی Artifactهای قدیمی فقط پس از آرشیو خصوصیِ تأییدشده، تطبیق byte count و SHA-256 و تأیید مالک مجاز است. حذف خودکار یا حذف پیش از راستی‌آزمایی ممنوع است.
- سهمیه Actions در آخرین آزمون خصوصی همچنان پر بود. سهمیه در **۱ ژانویه ۲۰۲۷** دوباره بررسی شود؛ reset به معنی تضمین ظرفیت نیست. حذف Artifact، تغییر Billing یا انتشار raw در مخزن عمومی مجاز نیست.
- آزمون زنده بعدی فقط پس از رفع مانع ذخیره‌سازی، مجوز دریافت داده، بازبودن بازار و تأیید جداگانه مالک قابل طراحی است؛ هدف پیشنهادی ۲ ژانویه تضمین نیست.

### وضعیت پس از موعد بازبینی ۱ ژانویه و پنجره ۲ ژانویه ۲۰۲۷

- مخزن خصوصی `Raminhashemi1/Sahamban-Private-Backup-Imported` در فهرست API فعلی صفر Artifact دارد؛ این شمارش به‌تنهایی ظرفیت قابل استفاده را ثابت نمی‌کند.
- آخرین Run خصوصی `52254213955` در ۲۸ دسامبر به علت `Artifact storage quota has been hit` در مرحله upload شکست خورد؛ download و round-trip اجرا نشدند. پس از ۱ ژانویه Run جدیدی برای شاخه ذخیره‌سازی ثبت نشده است.
- PR #364 با HEAD `5dd0a14346921ec7c6aee258cac033ca5e214586` هنوز Draft است؛ برای این HEAD هیچ Run از نوع `schedule` یا `workflow_dispatch` ثبت نشده است. capture زنده ۲ ژانویه اجرا نشده است.
- هیچ retry زنده، تغییر Liara، دریافت فایل خام یا حذف Artifact انجام نشده است. اقدام بعدی فقط پس از تأیید صریح مالک و اثبات ظرفیت ذخیره‌سازی خصوصی مجاز است.

### مرز پذیرش

CI روی Head فعلی PR #354 (۱۹ موفق، ۳ skipped) و Head فعلی PR #362 (۱۹ موفق، ۳ skipped) فقط آزمون نرم‌افزار، fixture و proxy مرورگر را تأیید می‌کند. سه گیت زنده در هر دو PR عمداً skipped مانده‌اند. گوشی فیزیکی Android، اصالت اصل PDF/XLSX کدال، تطبیق ارقام ناشر، دریافت داده واقعی بورس و پذیرش نهایی هنوز انجام نشده‌اند.

## مبنا و روش بازبینی

- مخزن: `Raminhashemi1/sahamban`
- مبنای تاریخی snapshot: `main` در SHA `99dc49dbe99e98d19ae3728a44f5b998ca828700`، پس از ادغام PRهای #356 و #357. وضعیت جاری main در بازبینی ۲۹ دسامبر، SHA `a405b4b30695cbbdea8344a33355a567148013ef` پس از ادغام PRهای #358، #359 و #360 است.
- ماتریس قبلی: `docs/MODULE-TEST-WORKFLOW-MAP-2026-12-25.md`؛ این سند snapshot نرم‌افزاری main در ۲۷ دسامبر و اصلاحیه‌های candidate در PR #354 و نتایج آزمون‌ها تا ۲۹ دسامبر را ثبت می‌کند.
- در snapshot مبنای main در ۲۷ دسامبر، هشت فایل نسبت به مبنای قبلی ماتریس تغییر کرده‌اند؛ این تغییرات به workflow، تست‌ها، helper و مستندات ماژول ۱۱ و به‌روزرسانی همین ماتریس محدودند؛ کد ماژول‌های دیگر در این بازه تغییر نکرده است.
- فایل تست موجود به‌تنهایی PASS نیست؛ فقط اجرای موفق همان فایل روی همان HEAD در Run مشخص، شاهد PASS محسوب می‌شود.
- `COMPLETE`: تکمیل‌شده و با شواهد پذیرش کامل تأییدشده.
- `COMPLETE_WITH_RESTRICTIONS`: عملکرد نرم‌افزاری آزموده‌شده با محدودیت مشخص و ثبت‌شده؛ این وضعیت به‌تنهایی مجوز معامله یا انتشار نیست.
- `BLOCKED_EVIDENCE`: مسدود به علت نبود سند، داده یا شواهد معتبر.
- `BLOCKED_OWNER_APPROVAL`: مسدود تا تأیید یا اقدام صریح مالک.
- وضعیت‌های قدیمی مانند `CANDIDATE_REVIEW_REQUIRED` و `OWNER/LIVE-EVIDENCE REQUIRED` در snapshotهای تاریخ‌دار پایین‌تر فقط برای ردیابی سابقه حفظ شده‌اند.

## خلاصه وضعیت ۱۸ ماژول در شاخه candidate PR #354 — ۲ ژانویه ۲۰۲۷

| وضعیت چهارگانه | تعداد |
|---|---:|
| COMPLETE — تکمیل‌شده | ۰ |
| COMPLETE_WITH_RESTRICTIONS — تکمیل‌شده با محدودیت مشخص | ۱۲ |
| BLOCKED_EVIDENCE — مسدود به علت نبود شواهد/اطلاعات معتبر | ۵ |
| BLOCKED_OWNER_APPROVAL — مسدود به علت نیاز به تأیید مالک | ۱ |
| **مجموع** | **۱۸** |

`COMPLETE_WITH_RESTRICTIONS` به معنی تکمیل نرم‌افزار در دامنه و محدودیت‌های نوشته‌شده است؛ نه پذیرش نهایی انتشار. هیچ ماژولی صرفاً به اتکای CI سبز، داده ساختگی یا هش اعلام‌شده تأیید نهایی نمی‌شود.

## شواهد CI روی HEAD تاریخی main (99dc49...)

در push مربوط به `99dc49dbe99e98d19ae3728a44f5b998ca828700`، API گیت‌هاب ۱۱ اجرای workflow را برگرداند: **۱۱ موفق، صفر شکست و صفر pending**.

| Workflow | Run | نتیجه و تفسیر |
|---|---:|---|
| Smoke tests | 52142942979 | SUCCESS؛ jobهای smoke و browser موفق؛ live three-mode ماژول ۳ عمداً SKIPPED. |
| WebKit mobile acceptance proxy | 52142942933 | SUCCESS؛ پذیرش proxy مرورگر است، نه گوشی فیزیکی یا TalkBack بومی. |
| CODAL regressions / manual live probe | 52142942885 | SUCCESS؛ تست‌های آفلاین، privacy و fixture موفق؛ probeهای واقعی CODAL/TSETMC/Worker و browser-origin صریحاً SKIPPED. |
| Quote-basis and atomicity | 52142942902 | SUCCESS؛ آزمون‌های ایزوله مبنای قیمت و atomicity. |
| PWA asset inventory | 52142942906 | SUCCESS؛ موجودی asset/cache، نه پذیرش فروشگاهی یا دستگاهی. |
| Position size safe-number regression | 52142942941 | SUCCESS. |
| Technical Indicators | 52142942813 | SUCCESS؛ آزمون‌های فنی/fixture. |
| Professional Risk | 52142943045 | SUCCESS؛ آزمون‌های محاسباتی/fixture. |
| 20-holding lifecycle | 52142942872 | SUCCESS؛ داده مصنوعی. |
| Broker safe amounts | 52142943044 | SUCCESS. |
| 100-holding synthetic lifecycle | 52142942861 | SUCCESS؛ داده مصنوعی. |

Smoke روی همین HEAD آزمون‌های `fundamental-evidence`، `fundamental-trend-analysis-v151`، `fundamental-trend-ui-v151`، `fundamental-browser-runtime-v150`، `fundamental-decision-gate-v150`، `codal-source-rows-v139`، `codal-audit-review-v159`، `fundamental-audit-findings-gate-v159`، `module11-live-probe-trigger-policy` و `module-16-history-analysis-v1` را نیز اجرا و موفق کرد.

**مرز شواهد:** CI سبز، صحت ارقام ناشر، اصالت اصل سند CODAL، مجوز استفاده از OHLCV، quote زنده معتبر یا پذیرش فیزیکی Android را اثبات نمی‌کند. در Run مربوط به CODAL، گام‌های شبکه‌ای واقعی skipped بودند؛ موفقیت job به معنی موفقیت اتصال زنده نیست.

## ماتریس ۱۸ ماژول — وضعیت چهارگانه candidate در PR #354

این جدول مطابق شماره‌گذاری نمایشی فعلی شاخه PR #354 است. وضعیت هر ماژول دقیقاً در یکی از چهار گروه مصوب قرار گرفته است؛ وضعیت‌های تاریخی در بخش‌های تاریخ‌دار پایین‌تر فقط برای ردیابی نگهداری می‌شوند.

| # | ماژول | وضعیت چهارگانه | شواهد نرم‌افزاری در candidate | گیت/کار باقی‌مانده |
|---:|---|---|---|---|
| ۰۱ | آموزش کامل سهمینو | COMPLETE_WITH_RESTRICTIONS | `learning-v128` و `module-hub-v87`؛ ۲۰ فصل آموزشی و راهنمای ۱۸ کارت؛ آزمون مرورگر برای محتوا، ناوبری و نمایش واکنش‌گرا. | TalkBack، صفحه‌خوان و دسترس‌پذیری native روی دستگاه Android هدف هنوز جداگانه پذیرفته نشده‌اند. |
| ۰۲ | ورود دارایی‌ها | COMPLETE_WITH_RESTRICTIONS | `broker-import.js`؛ CSV/XLSX parsing، کنترل واحد و اعداد امن، race و bulk-transfer regressions. | قالب خروجی همه کارگزاری‌ها و فایل واقعی کاربر جداگانه پذیرفته نشده‌اند؛ اطلاعات واقعی فقط پس از تطبیق دستی اعمال شوند. |
| ۰۳ | سبد من | COMPLETE_WITH_RESTRICTIONS | lifecycleهای مصنوعی ۲۰/۱۰۰ دارایی، ویرایش، undo، backup، holdings UI و Browser/WebKit proxy. | fixture مصنوعی جای آزمون سبد واقعی و پذیرش روی گوشی مالک را نمی‌گیرد؛ اعتبار ارزش روز به quote تازه و هم‌هویت وابسته است. |
| ۰۴ | اطلاعات بورس | BLOCKED_OWNER_APPROVAL | جست‌وجوی نماد، شناسه ابزار، connectivity/freshness و helperهای capture/recheck؛ آزمون‌های policy و fixture موفق‌اند. | capture بعدی محدود هنوز اجرا نشده؛ Run خصوصی قبلی به quota برخورد کرده و ظرفیت مقصد دوباره اثبات نشده است. اجرای زنده فقط پس از تأیید صریح مالک و تأیید ذخیره‌سازی خصوصی مجاز است. این شماره نمایشی، شماره تاریخی ۱۱ در اسناد قدیمی است. |
| ۰۵ | جست‌وجوی کدال | BLOCKED_EVIDENCE | جست‌وجوی دستی CODAL و فیلتر دقیق نام ناشر؛ metadata در مسیرهای JSON/XML/native/worker/browser mirror حفظ می‌شود و mismatch/missing با نام مورد انتظار fail-closed است. | metadata انتخاب اطلاعیه، اصالت سند یا محتوای آن نیست؛ دریافت زنده و تطبیق اطلاعیه رسمی شرکت مادر هنوز انجام نشده است. |
| ۰۶ | اثر انگشت گزارش کدال | COMPLETE_WITH_RESTRICTIONS | intake فایل اصلی، SHA-256 محلی، preview و OCR PDF؛ آزمون‌های محلی و fixture در CI موفق‌اند. | اصل PDF/XLSX فولاد هنوز دریافت و هش نشده؛ OCR و هش فقط پردازش/ردگیری فایل‌اند و منشأ رسمی، نسخه اصلاحی یا صحت ارقام را تأیید نمی‌کنند. |
| ۰۷ | ردیف‌های مالی کدال | COMPLETE_WITH_RESTRICTIONS | `codal-source-rows-v139`، XLSX preview/match و audit review؛ ارجاع صفحه/سلول و یکتایی provenance بین ردیف‌ها و دسته‌های بدهی آزموده شده است. | ثبت ردیف و ارجاع منبع، تأیید رقم نیست؛ ردیف‌های واقعی فولاد تا تطبیق با اصل PDF/XLSX رسمی و بررسی انسانی پذیرفته نمی‌شوند. |
| ۰۸ | تحلیل بنیادی | BLOCKED_EVIDENCE | `fundamental-evidence.js` با ۴۰ قلم مالی و ۸۳ آزمون؛ روند چنددوره‌ای ۲۶، گیت تصمیم ۱۵، ریسک بدهی ۳۰، تنش بدهی ۲۱ و peer comparison ۱۷ آزمون. exact-integer/BigInt و حفظ هویت ناشر و مبنای صورت مالی نیز پوشش داده شده‌اند. | اصل صورت مالی رسمی شرکت مادر، دامنه تلفیقی، ارقام واقعی و منشأ قیمت مستقل هنوز احراز نشده‌اند. گزارش حسابرسی‌نشده/غیرتلفیقی یا گزارش شرکت زیرمجموعه جایگزین صورت مالی تلفیقی حسابرسی‌شده شرکت مادر نیست؛ `entryEligible=false` باقی می‌ماند. |
| ۰۹ | تحلیل تکنیکال | BLOCKED_EVIDENCE | اندیکاتورهای فنی v50 و پل تاریخچه وجود دارند؛ آزمون‌های quote-basis و atomicity موفق‌اند. | runtime verifier مستقل `SahambanHistoryPriceBasisVerifier` در `index.html` موجود/بارگذاری‌شده نیست؛ `technical-analysis-v50.js` بدون آن با `DATA_BASIS_UNVERIFIED` متوقف می‌شود و SMA20/RSI14/MACD نمایش داده نمی‌شوند. |
| ۱۰ | کندل‌شناسی | COMPLETE_WITH_RESTRICTIONS | `candlestick-analysis-v1.js` و UI؛ schema روزانه OHLCV v2، کاتالوگ ۱۵ الگو و ۲۳ آزمون regression برای کندل، زمینه روند/حجم و داده ناقص. | منبع و مبنای قیمت/حجم `UNVERIFIED_USER_SUPPLIED` است؛ تقویم معاملاتی تهران و تأیید مستقل نهایی‌شدن جلسه متصل نیست؛ `alertsEnabled=false` و `tradingSignalsEnabled=false` باقی می‌مانند. خروجی فقط review-only است. |
| ۱۱ | تاریخچه بازار | COMPLETE_WITH_RESTRICTIONS | `market-history-analysis-v1`، parser tests، Browser test و market-data-quality integration؛ پذیرش نرم‌افزار آفلاین مستند شده است. | منشأ و حقوق داده خام/تعدیل‌شده و پذیرش APK روی دستگاه فیزیکی همچنان بازند. |
| ۱۲ | هشدار چند نماد | COMPLETE_WITH_RESTRICTIONS | watchlist sync، partial sync، check-all runtime و Browser/Android proxy tests. | پایش خودکار فقط تا وقتی برنامه باز و صفحه قابل مشاهده است ادامه دارد؛ پذیرش دستگاهی و quote زنده جداست. |
| ۱۳ | هشدار قیمت | COMPLETE_WITH_RESTRICTIONS | هشدار دستی با قیمت ورودی کاربر، حد ضرر/سود و آزمون‌های Browser/voice. | قیمت را کاربر وارد می‌کند؛ اعلان پس‌زمینه/native و دریافت خودکار قیمت در این ماژول ادعا نشده‌اند. |
| ۱۴ | حجم معامله | COMPLETE_WITH_RESTRICTIONS | `position-size-safe-numbers-v280`، safe-integer/BigInt و آزمون مرز مبلغ کارگزاری. | کارمزد، مالیات، لغزش و نقدشوندگی به‌طور کامل در تعداد نظری لحاظ نشده‌اند؛ پذیرش دستگاهی جداست. |
| ۱۵ | ریسک سبد | COMPLETE_WITH_RESTRICTIONS | سناریوهای ریسک، تمرکز و افت فرضی با ورودی مستقل؛ آزمون‌های محاسباتی و رابط. | اطلاعات این صفحه خودکار از فایل ورود دارایی پر نمی‌شود؛ خروجی به کیفیت ورودی و فرض فروش در قیمت حد ضرر محدود است. |
| ۱۶ | کنترل ریسک پیشرفته | COMPLETE_WITH_RESTRICTIONS | `professional-risk-v49` و آزمون‌های NAV، نقدشوندگی، تمرکز، گردش و داشبورد. | اعتبار خروجی به quote/NAV تازه، هم‌هویت و داده کامل وابسته است؛ نبود داده به معنی نبود ریسک نیست. |
| ۱۷ | دستیار تصمیم‌گیری خرید و فروش | BLOCKED_EVIDENCE | `decision-support-v129`، prospective ledger، fixed-rule evaluator، ranking، signal audit و temporal holdout؛ آزمون‌ها از verifier مصنوعی test-only استفاده می‌کنند. | UI همان verifier runtime بارگذاری‌نشده را ارسال می‌کند؛ بدون attestation مستقل، `DATA_BASIS_UNVERIFIED` رخ می‌دهد و امتیاز، نامزد ورود، حد ضرر و هدف قابل تولید نیستند. |
| ۱۸ | جست‌وجوی نمادهای جدید | BLOCKED_EVIDENCE | `external-screener-v130`؛ تشخیص هویت دقیق نماد و تاریخچه واقعی؛ exact/ambiguous handling و Browser/WebKit tests. | تاریخچه با `UNKNOWN_NOT_ATTESTED` برچسب می‌خورد و غربالگر همان verifier runtime را نیاز دارد؛ بدون آن امتیاز/نامزد ورود تولید نمی‌شود. دامنه بررسی نیز فقط ۱ تا ۸ نماد انتخابی است، نه کل بازار. |

## سابقه تاریخی ماژول اطلاعات بورس (شماره قدیمی ۱۱؛ شماره نمایشی فعلی ۰۴) — پنجره یکتای ۲۸ دسامبر ۲۰۲۶

- Workflow: `.github/workflows/codal-iran-relay-pilot.yml`؛ وضعیت GitHub: `active`.
- پنج tick زمان‌بندی‌شده تهران: ۱۰:۰۰، ۱۰:۱۵، ۱۰:۳۰، ۱۰:۴۵ و ۱۱:۰۰ در ۲۸ دسامبر ۲۰۲۶. این پنج tick برای تحمل تأخیر/حذف schedule هستند؛ گیت dedupe فقط یک شروع مجاز `egress-test` را می‌پذیرد.
- پنج GET ثابت capture: `instrument`، `daily-20261228`، `quote`، `marketwatch-session` و `trades-current`؛ helper در main با SHA `8075cc5231bfa091bfab5eadd1bc49c25fe2e876` ثبت شده است.
- guard تاریخ تهران را به `2026-12-28` محدود می‌کند؛ `nextSessionWindowOpen()` و معیارهای session باید برقرار باشند.
- dedupe فقط شروع واقعی job با نام `egress-test` را تلاش مصرف‌شده می‌شمارد؛ workflow queued یا job شروع‌نشده به‌تنهایی capture را مصرف نمی‌کند. پس از شروع یک job، tick بعدی نباید capture را تکرار کند.
- fallback دستی فقط پس از ۱۱:۱۰ تهران، در همان تاریخ، از `main`، توسط مالک `Raminhashemi1` و با عبارت دقیق `RUN_FOLAD_LIVE_NEXT_SESSION_20261228_MANUAL_FALLBACK` مجاز است؛ همان dedupe مشترک را رعایت می‌کند.
- هیچ‌یک از پنج tick ثبت نشد. مالک در ساعت ۱۱:۱۶:۲۳ تهران اجرای دستی `52250650193` را آغاز کرد. Job `egress-test` شماره `161580953841` در ۱۱:۱۶:۳۳ شروع شد و در گیت privacy با `UNCLASSIFIED_CODAL_MODE_FORBIDDEN` برای `foladnextsession28` متوقف شد. تأیید مالک و dedupe موفق بودند؛ Liara شروع نشد، هیچ GET بازار انجام نشد و هیچ artifact ثبت نشد. توقف/scale-zero در این اجرا skipped بود؛ وضعیت مستقل فعلی Liara تأیید نشده است. تلاش یگانه مصرف شده و retry یا dispatch مجدد برای ۲۸ دسامبر ممنوع است.
- معیار پذیرش: هویت دقیق فولاد/InsCode، رکورد روز ۲۸ دسامبر، quote تازه با زمان واقعی معامله، تطبیق قیمت/زمان با داده روز و معامله، ثبت artifact و payloadها و hashها؛ پس از هر تلاش توقف app و تأیید مستقل `scale=0` الزامی است.
- پذیرش فیزیکی Android فقط پس از عبور گیت سرور و فقط یک بار انجام شود. CI، workflow success یا نتیجه transport قبلی جایگزین این پذیرش نیست.

## snapshot تاریخی PRهای مرتبط با فاز A — ۲۹ دسامبر ۲۰۲۶

| PR | وضعیت فعلی | Head / شواهد | تصمیم |
|---|---|---|---|
| #356 | MERGED | گارد زمان‌بندی ماژول ۱۱ در main است. | تغییر در main باقی می‌ماند. |
| #357 | MERGED | اصلاح parser توضیحات workflow در main است. | تغییر در main باقی می‌ماند. |
| #358 | MERGED | ماتریس ۱۶ ماژول و نقشه آزمون در main است. | همین سند مرجع وضعیت است؛ گزارش موازی ایجاد نشود. |
| #359 | MERGED | طبقه‌بندی امنیتی ۲۳ حالت عملیاتی در main است. | داده زنده و مسیر ذخیره خصوصی هنوز پذیرش نشده‌اند. |
| #360 | MERGED | retention خودکار APK به ۳ روز؛ دستی ۷ روز. | هیچ Artifact قدیمی حذف نشده و سهمیه همچنان باید دوباره بررسی شود. |
| #361 | OPEN / DRAFT | Head `80a0b695bf76b2240ed91a6e245325a66b06ff36`؛ مبنا main جاری. | توقف آپلود خودکار و retention اضافه هنوز ادغام نشده است. |
| #362 | OPEN / READY FOR REVIEW | Head `1b4835602e152bbe4f8e6b427ae6883c2508d954`; CI: ۱۸/۱۸ workflow موفق، ۲۲ check run (۱۹ موفق، ۳ skipped)، صفر شکست/pending؛ بدون تأیید مستقل. | وابسته به #354؛ Parser v141.12 همگام، اما پس از #354 باید PWA cache و asset list reconcile شود. |
| #354 | OPEN / READY FOR REVIEW | Head `9612127eb63d9d5013423bad1b68ae3ac620cfe2`؛ ۵۲۰ جلو / صفر عقب؛ CI: ۲۲ check run (۱۹ موفق، ۳ skipped)، صفر شکست/pending؛ review مستقل APPROVED ندارد. | candidate یکپارچه ماژول‌های ۸/۹، کندل و دو کارت مستقل ۱۷/۱۸؛ هنوز در main نیست و پذیرش مالی/دستگاهی نهایی نشده است. |
| #340 | OPEN / DRAFT | Base قدیمی `327ddd92...`. | مستندات باید با main جاری همگام شوند؛ بدون بازبینی merge نشود. |
| #353 | OPEN / DRAFT | Base قدیمی `327ddd92...`؛ ۱۹ فایل از ۲۰ فایل با #354 مشترک است. | تغییرات هم‌پوشان؛ جداگانه merge نشود. |
| #355 | OPEN / DRAFT | Base قدیمی `327ddd92...`؛ هر ۶ فایل تغییرکرده در #354 نیز حضور دارند. | جداگانه merge نشود. |

در PRهای #354 و #362، CI سبز صرفاً آزمون‌های خودکار همان Head است؛ هیچ‌کدام به‌تنهایی اصالت اسناد، اطلاعات واقعی ناشر یا پذیرش مالک را ثابت نمی‌کنند.

## پذیرش واقعی ماژول‌های ۸ و ۹ — هدف منتخب مالک

مالک انتخاب نماد را واگذار کرد؛ فولاد مبارکه اصفهان (فولاد) برای پذیرش واقعی انتخاب شده است. اطلاعیه سالانه ۱۴۰۴/۱۲/۲۹ حسابرسی‌شده با شناسه رهگیری 1574326 و اطلاعیه شش‌ماهه ۱۴۰۵/۰۶/۳۱ شرکت اصلی، حسابرسی‌نشده، با شناسه 1612323 به‌عنوان نامزد بررسی شناسایی شدند؛ اطلاعات شناسایی و لینک‌ها در PR #354 ثبت شده‌اند. این دو دامنه نباید مخلوط شوند. گزارش‌های زیرمجموعه نباید بر اساس نماد به شرکت اصلی نسبت داده شوند.

فیلتر نام حقوقی در جست‌وجو در صورت ارائه نام موردانتظار، نام متفاوت/فاقد نام را رد می‌کند. فراداده نام اعلامی از انتخاب اطلاعیه در بسته‌های ردیف Excel، یافته PDF، بررسی حسابرس و ورودی دروازه بنیادی حفظ می‌شود؛ تطبیق نام و دامنه اعلامی فقط consistency check است، نه احراز مستقل محتوای سند. بسته‌های legacy فاقد نام در محدوده review-only باقی می‌مانند. اصل PDF/XLSX هنوز دریافت و مستقل هش/تطبیق نشده است. یک cross-check مقدماتی از snapshot HTML/JSON ثالث برای اطلاعیه‌های 1612323 و 1618277 انجام شده؛ ارقام و مختصات آن فقط در گزارش شواهد مقدماتی ثبت شده و به‌عنوان شاهد VERIFIED پذیرفته نشده‌اند. شواهد مستقل منشأ، هویت ناشر در محتوای اسناد، دوره/دامنه، سلول/صفحه و مبالغ، به‌علاوه دستگاه واقعی و گیت‌های بازار همچنان لازم‌اند. گزارش بانک ونوین در انتهای این سند فقط بررسی مقدماتی قبلی است و هدف پذیرفته‌شده فعلی نیست.

### محدودیت دامنه اعداد بزرگ در پذیرش فولاد

بازبینی مستقل HEAD `21ef156` نشان داد گیت legacy پس از تبدیل مبلغ به ریال، سقف `Number.MAX_SAFE_INTEGER` را الزام می‌کند. این گارد fail-closed حفظ شده است؛ مسیر exact preview فقط برای خطای یگانه `UNSAFE_NORMALIZED_FINANCIAL_AMOUNT` فعال می‌شود و محاسبات legacy را دور نمی‌زند.

موتور preview با BigInt مبالغ ده‌دهیِ واحد گزارش‌شده را مستقیماً از نمایش canonical به ریال صحیح تبدیل می‌کند. مبلغ اعشاری فقط وقتی پذیرفته می‌شود که تبدیل دقیقاً به تعداد صحیح ریال برسد؛ مبلغی که کسری از ریال تولید کند رد می‌شود. تعداد سهام همچنان باید عدد صحیح امن باشد. خروجی به رشته‌های عددی و کسرهای دقیق JSON-safe تبدیل می‌شود. این preview در گیت بنیادی و UI فقط برای review نمایش داده می‌شود؛ `financialRatios` legacy null می‌ماند و `entryEligible=false` است.

در ۲۹ دسامبر، Commit `7364c1af` پشتیبانی اعشاری را افزود و Commit `b0b37b19` متن UI/محدودیت‌ها را با رفتار واقعی هماهنگ کرد. آزمون ساختگی مسیر گیت با دارایی `9,580,000,000.5` میلیون ریال، مقدار دقیق `9,580,000,000,500,000` ریال را تولید کرد؛ تطبیق ترازنامه موفق بود، اما گیت ورود مسدود ماند. هیچ‌یک از این ارقام داده واقعی فولاد نیستند و اصالت سند را اثبات نمی‌کنند.

Cross-check مقدماتی ۲۹ دسامبر از snapshotهای Codal در مخزن ثالث `sepehr071/codal-mcp`، commit `ace3e81db645b3ca003cfa4aa7838d579e6ec065`، مشخصات `1612323` را به‌عنوان گزارش شش‌ماهه حسابرسی‌نشده و غیرتلفیقی تأیید می‌کند؛ واحد میلیون ریال است. ارقام HTML شامل درآمد عملیاتی B4 برابر 2509422184، سود خالص B21 برابر 591629286، EPS پایه B27 برابر 308 و EPS خالص B28 برابر 306 ریال است. ترازنامه HTML نیز در جمع دارایی/بدهی+حقوق مالکانه تراز می‌شود. اطلاعیه توضیحی `1618277` کد ن-۲۶ و پیوست با شرح «تغییر بیش از 30 درصد سود عملیاتی» دارد، اما خود پیوست خوانده نشده است. جزئیات سلول‌ها، محاسبات مقدماتی و محدودیت منشأ در `[گزارش snapshot فولاد](evidence/FOLAD-1405-06-CODAL-HTML-SNAPSHOT-REVIEW-2026-12-29.md)` ثبت شده است. این fixtureها اصل PDF/XLSX نیستند و دروازه با `original_document_read=false` همچنان `FUNDAMENTAL_REVIEW_BLOCKED` و `entryEligible=false` می‌ماند. برای سالانه `1574326` فقط فراداده و خلاصه ثانویه در دست است: سود خالص شرکت اصلی 1003001014 و سود خالص تلفیقی 1419690154 میلیون ریال، EPS 518 ریال؛ این ارقام نیز تا تطبیق با اصل سند پذیرفته نیستند. هیچ‌یک از این ارقام وارد main یا evidence VERIFIED نشده‌اند.

## مانع ذخیره‌سازی خصوصی — وضعیت تأییدشده ۲۹ دسامبر

مالک استفاده از مخزن خصوصی موجود را برای شواهد خام تأیید کرده است. مخزن `Sahamban-Private-Backup-Imported` خصوصی است و شاخه مستقل `evidence/module11-private-preparation` با HEAD مستقیم `afa0036bb3ddf2304f507cb238057353b3ac8722` تأیید شده است. workflow فقط پنج فایل ساختگی را می‌سازد و آزمون SHA-256 و تشخیص فایل ناقص/دست‌کاری‌شده موفق است. Run `52254213955` در مرحله upload با `Artifact storage quota has been hit` شکست خورد؛ بنابراین round-trip ذخیره Artifact تأیید نشده و هیچ داده واقعی/credential بارگذاری نشده است. دانلود و راستی‌آزمایی بعد از upload نیز skipped ماندند.

طبق تصویر Billing مالک، سهمیه Actions مصرف شده و مبلغ قابل پرداخت در زمان بررسی صفر بوده است. API مخزن عمومی در این بررسی **۲۳٬۳۴۷ Artifact** نشان داد؛ این شمارش به‌تنهایی ظرفیت خالی یا آزادشدن سهمیه را اثبات نمی‌کند. سهمیه در ۱ ژانویه دوباره بررسی شود؛ reset به معنی تضمین ظرفیت نیست. حذف Artifact، تغییر Billing یا انتشار raw در مخزن عمومی مجاز نیست.

## ترتیب ادامه کار

۱. **۱ ژانویه ۲۰۲۷:** سهمیه واقعی GitHub Actions و امکان بارگذاری Artifact در مخزن خصوصی بررسی شود؛ هیچ Artifact قدیمی حذف نشود.
۲. **ماژول‌های ۸ و ۹:** ادامه بازبینی در همان شاخه PR #354؛ Head فعلی `deeb9f3589f16e41cc98d92e4216d4cb8cd91962` با CI برابر ۱۹ موفق، ۳ skipped و صفر شکست/pending است. PR برای بازبینی کد آماده است؛ کنترل FCF هم‌دوره، محاسبات بدهی، دقت BigInt، اعتبارسنجی، امنیت و مستندات رسمی در بازبینی انسانی بررسی شوند. PR هنوز ادغام نشده و پذیرش مالی/دستگاهی جداگانه باقی است.
۳. **PR #362:** Head جاری `8b0dc03c33302e564ce4de7b86005b2392289e46` با ۱۵ موفق، ۳ skipped، صفر شکست و صفر pending است. بازبینی انسانی مسیر audit فولاد و پالایش اطلاعات حساس هنوز لازم است؛ هیچ dispatch زنده یا دریافت اطلاعات واقعی در این مرحله انجام نشود.
۴. **ترتیب ادغام:** پس از تأیید مالک، ابتدا PR #354 بررسی/ادغام شود؛ سپس PR #362 با main جدید refresh، diff و PWA asset inventory بازبینی و CI کامل آن دوباره اجرا شود. ادغام #362 پیش از #354 انجام نشود.
۵. **ذخیره‌سازی خصوصی:** پس از رفع مانع quota، round-trip با fixture ساختگی و کنترل hash دوباره انجام شود؛ سپس مسیر واقعی فقط با مجوز مستقل مالک و بدون انتشار raw در مخزن عمومی طراحی شود.
۶. **آزمون زنده ماژول ۱۱:** هدف زمانی پیشنهادی ۲ ژانویه ۲۰۲۷ است، مشروط به بازبودن بازار، ظرفیت ذخیره‌سازی، مجوز دریافت داده، آماده‌بودن Worker و تأیید جداگانه مالک. این تاریخ تضمین نیست و اجرای یگانه ۲۸ دسامبر قابل تکرار نیست.
۷. **پذیرش نهایی:** تطبیق اصل اسناد کدال، داده واقعی بورس، کنترل توقف/scale-zero، و آزمون روی دستگاه واقعی Android باید با شواهد مستقل موفق شوند؛ سپس وضعیت ماژول‌ها در همین سند به‌روزرسانی شود.

## مرزهای تغییر

- هیچ Worker عملیاتی، D1، داده کاربران، Secret، پرداخت، Checkout یا Production configuration بدون ضرورت و مجوز مستقل تغییر نکند.
- هیچ live probe خارج از پنجره مجاز Module 11 اجرا نشود.
- انتشار فروشگاهی تا تصمیم تازه مالک deferred است.
- CI سبز، fixture مصنوعی، OCR/hash محلی یا HTTP 200 به‌تنهایی به معنی اصالت CODAL، مجوز استفاده از داده بازار، تأیید قیمت تعدیل‌شده، پذیرش دستگاه واقعی یا مجوز سیگنال معاملاتی نیست.


## بازبینی مقدماتی گزارش واقعی بانک اقتصاد نوین (ونوین) — صفحات ۳ تا ۶

منبع موجود در مخزن، متن OCR مرجع از صفحات ۳ تا ۶ گزارش میان‌دوره‌ای بانک اقتصاد نوین است؛ در متن، تاریخ صورت‌های مالی ۳۱ شهریور ۱۴۰۵ و دوره شش‌ماهه ذکر شده است. آزمون مرجع، گزارش را «بررسی اجمالی با نتیجه‌گیری مشروط» طبقه‌بندی می‌کند، نه حسابرسی کامل با اظهارنظر حسابرسی. خود متن نیز تصریح می‌کند دامنه بررسی اجمالی به‌مراتب محدودتر از حسابرسی است و اظهارنظر ارائه نمی‌کند.

پنج بند مبنای نتیجه‌گیری مشروط در متن OCR به این صورت قابل ردیابی‌اند:

| بند | موضوع کیفی | داده‌هایی که باید از اصل صورت‌ها/یادداشت‌ها تطبیق داده شوند |
|---|---|---|
| ۳، صفحات ۳–۴ | اختلافات مالیاتی و احتمال ناکافی‌بودن بدهی/ذخیره مالیاتی شناسایی‌شده | مالیات پرداختنی، هزینه و ذخیره مالیات، دعاوی مالیاتی، مالیات سنواتی و پرداخت‌ها |
| ۴، صفحه ۴ | عدم رعایت چند الزام ارائه و افشای صورت‌های مالی تلفیقی و جداگانه | سرمایه‌گذاری در شرکت‌های فرعی/وابسته، ارزش منصفانه، repo، تسهیلات برحسب وثیقه، تلفیق شرکت‌ها، دارایی‌های تملیکی، ریسک و کفایت سرمایه |
| ۵، صفحه ۵ | سرمایه‌گذاری در بانک تعاون اسلامی عراق؛ محدودیت شواهد و نبود صورت‌های مالی حسابرسی‌شده برخی وابستگان | مبلغ دفتری سرمایه‌گذاری، مبنای کنترل/تلفیق یا ارزش ویژه، صورت‌های مالی سرمایه‌پذیرها، کاهش ارزش و تعدیلات احتمالی |
| ۶، صفحه ۵ | نبود صورت‌تطبیق و تأییدیه حقوقی برای سپرده‌ها/تسهیلات صندوق توسعه ملی و بدهی به بانک‌ها و مؤسسات اعتباری | مانده سپرده و تسهیلات ارزی/ریالی، بدهی بانکی، تأییدیه طرف مقابل، پرونده حقوقی و سررسید قراردادی |
| ۷، صفحات ۵–۶ | نبود ریز اقلام، قراردادها، علت عدم تسویه و تطبیق مانده‌های کارگزاران خارجی | سایر دریافتنی‌ها، مانده نقد ارزی نزد/از کارگزاران، ذخیره مطالبات مشکوک‌الوصول، سپرده ارزی و درآمد/هزینه کارمزد |

**محدودیت قطعی:** فایل موجود فقط OCR مرجع چهار صفحه از گزارش ۱۹۲ صفحه‌ای است؛ خود PDF کامل در این snapshot موجود نیست. میانگین confidence مرجع Tesseract در این صفحات حدود ۸۰٫۷ تا ۸۳٫۵ در ۲۴۰dpi است و این عدد، confidence موتور Tesseract.js برنامه نیست. متن OCR آشکارا در بعضی ارقام و جداکننده‌ها خطا دارد؛ بنابراین هیچ مبلغ، واحد، ذخیره، exposure، نسبت یا ورودی stress از این OCR پذیرفته نمی‌شود. پوشش متن همچنان PARTIAL_OR_UNCONFIRMED است، تمام یافته‌ها TEXT_MATCHED_UNVERIFIED هستند و entry gate به دلیل limited review مسدود می‌ماند.

این خروجی صرفاً نقشهٔ جمع‌آوری ردیف‌های منبع است. پیش از هر محاسبه باید اصل PDF کامل و یادداشت‌های مربوط، ارقام، واحد و مقیاس، تاریخ و سلول/صفحه هر ردیف به‌صورت انسانی تطبیق داده شوند؛ materiality، وضعیت رفع بندها و اثر مالی هنوز تعیین نشده‌اند.

## 2026-12-29 verified status addendum

This addendum updates the module map in place; it does not replace the original test plan.

### Repository and pull-request state

- Verified `main` remains at `a405b4b30695cbbdea8344a33355a567148013ef`.
- PR358 (module/test map), PR359 (Module 11 security classification), and PR360 (APK artifact retention) are merged.
- PR354 remains open and mergeable, not merged. At the time of this addendum, head `fc4351b2a0f9fcb847e3e82e338c10588fcbb3da` had 18/18 workflow runs successful and zero failures.
- PR362 remains open and mergeable, not merged. Its current head is `939b063f511b4b1756032962305100e618095603`; 12/14 workflow runs had completed successfully, with two still running and zero failures at the time checked.
- GitHub currently reports both PR354 and PR362 as non-Draft. This differs from earlier transfer notes.
- The only submitted PR reviews are COMMENTED notes by the repository owner; neither PR has an independent approval. Resolved inline threads do not constitute approval.

### Modules 8 and 9 — current engineering status

PR354 continues to carry the integrated fundamental, financial, debt, trend, peer-comparison and candlestick work. The 2026-12-29 review identified and corrected these fail-closed gaps:

- Unsafe Number-derived free-cash-flow and gross-debt totals.
- Unsafe cash-flow reconciliation aggregation.
- Fractional-Rial values accepted by debt and stress evidence.
- Partial reuse of an XLSX amount cell across distinct maturity rows.
- Workbook-level XLSX truncation not reflected in debt-intake status.

Regression coverage was added to the existing test suites. The branch-local financial and CODAL regression step passed, and the complete PR354 workflow set was green at the head recorded above.

These results establish software regression success only. They do not establish independent authenticity of CODAL source documents, verified issuer figures, valuation approval, or owner acceptance. Modules 8 and 9 remain in progress.

### Module 11 — live market data and private evidence

- PR359 is merged, but the one-time run `52250650193` failed with `UNCLASSIFIED_CODAL_MODE_FORBIDDEN`. The classification correction is merged; the consumed one-time run must not be repeated.
- No live Folad market data has been retrieved and independently verified.
- The private repository `Sahamban-Private-Backup-Imported` and branch `evidence/module11-private-preparation` exist.
- Synthetic storage rehearsal `52254213955` passed fixture creation, SHA-256 verification and tamper detection. Artifact upload failed because the Actions storage quota was exhausted; the round-trip artifact test is therefore incomplete.
- No real market evidence has been stored. The production capture-to-private-storage path remains unimplemented and unverified.

### GitHub storage and Android acceptance

- PR360 is merged: automatic CI APK retention is three days; manually dispatched APK retention remains seven days. Existing artifacts were not deleted.
- Storage capacity must be rechecked on 2027-01-01; capacity release must not be assumed.
- The Android debug APK build and WebKit acceptance proxy are CI evidence, not a physical-device acceptance test. Real Android-device testing remains pending.

### Remaining gates

1. Complete independent human review of PR354 and retain owner approval as a separate gate.
2. Reconcile PR362 with PR354 after PR354 is merged; its shared XLSX/parser and smoke-test files must not regress.
3. Complete the private-storage round trip after quota availability is verified.
4. Prepare a new live-data test only after market availability, storage capacity, source permissions and owner authorization are all confirmed.
5. Keep the proposed 2027-01-02 live-test date conditional, not guaranteed.
6. Do not mark final acceptance until real CODAL/market evidence, Android-device testing and all required acceptance controls are documented.

The current state is analogous to a vehicle whose engine and test-track checks pass; road testing and customer handover have not yet been completed.


## بازبینی مجدد وضعیت GitHub و اصلاح منشأ مالی — ۲۹ دسامبر ۲۰۲۶

> این بخش snapshot تاریخی HEAD `4339b6265116d96591c6f71738ed5e49f16eee17` است؛ وضعیت جاری PR #354 در بخش «به‌روزرسانی مستقیم GitHub» بالای سند ثبت می‌شود.

- آخرین `main` تأییدشده: `a405b4b30695cbbdea8344a33355a567148013ef`. نسبت به snapshot قدیمی `99dc49d` سه Commit در main ادغام شده‌اند: PR #358 (ماتریس/نقشه آزمون)، PR #359 (حفاظت حریم خصوصی داده خام ماژول ۱۱) و PR #360 (retention فایل APK). این تغییرات پیش از این پیگیری در main وجود داشتند.
- PR #354: Head دقیق `4339b6265116d96591c6f71738ed5e49f16eee17`، ۵۱۰ commit جلو و صفر عقب از main؛ ۶۴ فایل، ۷٬۷۸۰ افزودن و ۵۰۸ حذف. CI دقیق: ۱۸/۱۸ workflow موفق؛ ۲۲ check run شامل ۱۹ موفق و ۳ skipped عمدی؛ صفر شکست و صفر pending. Review ثبت‌شده فقط COMMENTED از مالک است؛ تأیید مستقل وجود ندارد.
- PR #362: Head دقیق `1b4835602e152bbe4f8e6b427ae6883c2508d954`، ۱۱۶ commit جلو و صفر عقب از main؛ CI دقیق: ۱۸/۱۸ workflow موفق؛ ۲۲ check run شامل ۱۹ موفق و ۳ skipped عمدی؛ صفر شکست و صفر pending. تأیید مستقل ثبت نشده است.
- در Commit `4339b6265116d96591c6f71738ed5e49f16eee17` کنترل یکتایی منشأ بدهی با منابع همه اقلام مالی پایه یکپارچه شد. استفاده مجدد از همان ردیف PDF یا سلول‌های برچسب/مبلغ XLSX برای مثال در finance_costs و EBITDA رد می‌شود. آزمون رگرسیون PDF و XLSX افزوده شد؛ `tests/debt-risk-analysis-v1.test.cjs` برابر **۳۰/۳۰** موفق شد.
- Parser در هر دو PR نسخه **141.12** است. PR #362 اکنون `index.html` و `sw.js` را نیز به **141.12** به‌روزرسانی کرده، اما cache شاخه آن **v150-103** است؛ PR #354 در **v150-176** قرار دارد. پس از ادغام #354 باید cache و asset inventory در #362 از روی main جدید reconcile و دوباره آزمون شوند.
- سه check عمداً skipped باقی مانده‌اند: Cloudflare CODAL probe، cleanup و Module 3 live three-mode. هیچ دریافت زنده بازار یا capture زنده Folad انجام نشده است.
- این به‌روزرسانی فقط مستندات شاخه PR #354 را اصلاح می‌کند؛ main، Production، Worker، D1، Secrets و داده کاربران تغییر نکرده‌اند. ادغام هر PR همچنان به تأیید مستقل و مجوز صریح مالک وابسته است.


## همگام‌سازی آخرین وضعیت PR362 — ۲۹ دسامبر ۲۰۲۶، ۲۱:۰۰ تهران
- Head جاری PR #362: `1b4835602e152bbe4f8e6b427ae6883c2508d954`؛ ۱۱۶ commit جلو و صفر عقب از main.
- CI دقیق: ۱۸/۱۸ workflow موفق؛ ۲۲ check run شامل ۱۹ موفق و ۳ skipped عمدی؛ صفر شکست و صفر pending. آزمون smoke شامل ۸۳/۸۳ تست موفق است.
- Parser v141.12 در هر دو PR همسان است؛ PR #362 آزمون آدرس سلول‌های نامعتبر را نیز port کرده است. شاخه #362 cache v150-103 دارد، درحالی‌که PR #354 cache v150-176 دارد؛ هنگام reconcile، cache و فهرست دارایی‌ها باید از روی main جدید حفظ و cache generation مجدداً افزایش یابد.
- PR #362 همچنان باز و بدون تأیید مستقل است. سه check عمدی skipped شامل Cloudflare CODAL probe، cleanup و Module 3 live three-mode است. هیچ capture زنده یا dispatch داده واقعی انجام نشده است.

## دو کارت مستقل ۱۷ و ۱۸ در شاخه توسعه‌ای PR #354

دو کارت مستقل تحلیل بنیادی و کندل‌شناسی در شاخه candidate پیاده‌سازی شده‌اند؛ **ماتریس و نسخه منتشرشده main تا زمان ادغام PR #354 همچنان ۱۶ ماژول دارد.** شماره‌های ۰۱ تا ۱۸ در جدول بالا صرفاً شماره‌های نمایشی candidate هستند.

| شماره کارت | عنوان | اتصال رابط کاربری | وضعیت پذیرش |
|---:|---|---|---|
| ۱۷ | تحلیل بنیادی | بخش مستقل `fundamentalAnalysisModuleV1`؛ پنل شواهد بنیادی، روند چنددوره‌ای، استخراج نامزدهای یادداشت بدهی و آزمون تنش | review-only؛ صحت ارقام و اصالت اصل گزارش CODAL همچنان به تطبیق انسانی و سند رسمی وابسته است. مقایسه هم‌گروه عمداً غیرفعال است. |
| ۱۸ | کندل‌شناسی | بخش مستقل `candlestickAnalysisV1`؛ تحلیل فایل روزانه JSON با schema مشخص OHLCV | review-only؛ منبع OHLCV، مبنای قیمت/حجم و تقویم جلسه باید مستقل تأیید شوند؛ هشدار، سیگنال و سفارش خودکار غیرفعال‌اند. |

- `module-hub-v87.js` در شاخه candidate دقیقاً ۱۸ کارت می‌سازد و برای هر دو کارت راهنمای شروع و پیوند مستقیم دارد.
- پنل بنیادی از داخل دستیار تصمیم‌گیری جدا شده و به یک بخش سطح‌بالای مستقل منتقل شده است؛ شناسه‌های داخلی پنل برای اتصال موتورهای موجود حفظ شده‌اند.
- آزمون `tests/module-hub-v87.test.cjs` شمار کارت‌ها، وجود شناسه‌های HTML، ناوبری مستقل هر دو کارت و پیوندهای PWA را کنترل می‌کند.
- برای جلوگیری از نمایش نسخه cache‌شده قدیمی، ارجاع ماژول‌هب به `v130.6` و نسل cache سرویس‌ورکر به `sahamban-static-v150-179` ارتقا یافته و فایل آموزش به `learning-v128.js?v=130.5` به‌روزرسانی شده است.
- محتوای ماژول آموزش در این تغییر از ۱۷ به ۲۰ فصل افزایش می‌یابد: سه درس مستقل برای جست‌وجوی کدال، اثر انگشت اصل گزارش و ثبت ردیف‌های مالی اضافه شده و فصل‌ها بر اساس ترتیب نمایشی جدید ۱۸ ماژول بازچینش شده‌اند. آزمون مرورگر تعداد ۲۰ فصل، محتوای درس‌های کدال، ۱۷ مسیر مستقیم به ماژول‌ها، ترتیب کارت‌ها و شماره‌های ۰۱ تا ۱۸ را کنترل می‌کند.
- این تغییرات تا اجرای موفق CI روی HEAD نهایی، بازبینی انسانی و ادغام مجاز PR #354، در `main` یا نسخه کاربران فعال محسوب نمی‌شوند.

## Historical status sync — 30 Dec 2026 (superseded by the 2 Jan 2027 snapshot at the start of this file)

### Module totals — unchanged

| وضعیت | تعداد |
|---|---:|
| COMPLETE | ۰ |
| COMPLETE_WITH_RESTRICTIONS | ۱۲ |
| INCOMPLETE | ۲ |
| OWNER/LIVE-EVIDENCE REQUIRED | ۲ |
| مجموع | ۱۶ |

Modules 8 and 9 remain **INCOMPLETE on main** until PR #354 is independently reviewed and merged. Modules 10 and 11 remain evidence/owner gated. The 18 top-level navigation cards are not the 16-module acceptance matrix; these are different counts and must not be conflated.

### Repository and PR state at 30 Dec 2026

- Current `main`: `a405b4b30695cbbdea8344a33355a567148013ef`; branch protection and required-review enforcement are disabled at this observation.
- PR #354: **OPEN / READY FOR REVIEW / mergeable / unmerged**; current head `ed45de72b793897aa8074e8e559ad219937e18bc`; base `main`; **579 ahead / 0 behind**, 81 changed files. Exact-head CI: **18/18 workflow runs successful; 22 check runs: 19 success, 3 intentionally skipped, 0 failure, 0 pending**. The three skipped checks are the opt-in Cloudflare CODAL probe, its cleanup, and Module 3 live three-mode. No `APPROVED` review is recorded; existing reviews are `COMMENTED`.
- PR #358: MERGED; the current matrix itself is already on main.
- PR #359: MERGED; Module 11 security classification/private-only artifact controls are on main. This did not implement a private live-capture route.
- PR #360: MERGED; automatic TEST-ONLY APK retention is reduced from 7 to 3 days; manual retention remains 7 days. This does not prove quota recovery.
- PR #361: OPEN / DRAFT; proposes stopping automatic APK uploads and shortening synthetic artifact retention. It has not been merged.
- PR #362: OPEN / READY FOR REVIEW; sanitized Folad financial-statement audit path. It must be refreshed against main after #354 is accepted; do not merge it ahead of #354.
- PRs #340, #353 and #355 remain OPEN / DRAFT on the older base `327ddd92da8fce213db8b56651ab7f01e11e7b7b`; do not merge them independently without refreshed diff review. PRs #356 and #357 are MERGED.

### Module 8/9 exact-head regression update

The #354 branch now rejects out-of-range Excel worksheet references in both the CODAL manual row-intake validator and the fundamental evidence validator. Excel bounds are columns A:XFD and rows 1–1,048,576. Regression tests accept `XFD1048576` and reject `XFE`, `ZZZ`, and row numbers above 1,048,576.

Exact-head focused tests: audit review **27/27**, CODAL row intake **34/34**, fundamental evidence **81/81**, trend analysis **26/26**, fundamental browser runtime **6/6**. The first run exposed stale asset-version assertions; those were corrected before the successful exact-head run. The PWA static cache is now `sahamban-static-v150-183`.

### Industry-classification source assessment

The official Tehran Securities Exchange channel's 15 Jan 2019 post points to `new.tse.ir/listing.html`. Community-maintained endpoint notes describe `webgw.tse.ir/InstrumentProvider/api/v1/MarketWatch/MarketWatchCash/fa` as a TSE-domain gateway and show parent/sub-industry fields, but the API contract is not officially published. The community documentation reports no SLA and server-side access restricted to Iranian IPs; sample counts differ (533 vs 582) across independent captures. Sahamban did not perform a live request. An offline, fail-closed normalizer with nine regression tests is in `tse-industry-classification-v1.js`; a local-only capture audit CLI with twelve tests is in `tools/audit-tse-industry-capture-v1.cjs`. The CLI computes SHA-256 from the exact local response bytes, requires an explicit timezone-aware capture time, rejects malformed/oversized/symlink inputs, and emits a review report without network access or modifying/copying the raw file. Its successful result does not authenticate transport, issuer identity, ordinary-share eligibility, or historical effective dates. Every row remains not peer-eligible. Peer comparison remains disabled and `USER_SUPPLIED_UNVERIFIED`.

The local capture audit CLI `tools/audit-tse-industry-capture-v1.cjs` has 12/12 regression tests passing. The new manual issuer reconciliation validator `tse-issuer-reconciliation-v1.js` has 20/20 tests passing. It cross-checks snapshot ISIN/symbol/feed issuer/industry codes against a manually prepared record, requires four distinct evidence classes on exact official-host allowlists and one or two timezone-aware review attestations. It does not fetch evidence, authenticate reviewer IDs, prove legal issuer identity or ordinary-share status, verify effective dates, or grant peer eligibility. All eligibility and trading-signal flags remain false. Its suite and syntax check are wired into the smoke workflow; exact-head smoke is successful. The private batch CLI `tools/audit-tse-issuer-reconciliation-batch-v1.cjs` adds 15/15 tests and a syntax check; it re-audits the exact raw capture bytes, matches manual records by ISIN, counts unreconciled rows, and emits review-only results without writing or echoing either input.

### Module 11 private-storage status

The approved private repository and isolated branch `evidence/module11-private-preparation` remain available at `afa0036bb3ddf2304f507cb238057353b3ac8722`. Synthetic self-tests passed, but the one-day Actions artifact upload failed because GitHub reported that the artifact storage quota had been hit. The run has **zero artifacts**. No real market evidence was written and no retry is authorized before the planned 1 Jan 2027 quota recheck.

### Acceptance boundary

Green software CI and synthetic/archive tests are the engine-start and test-track stages. No live CODAL/TSETMC capture, independently verified issuer financial packet, official industry-classification acceptance, physical Android-device acceptance or final release acceptance is claimed. Keep valuation/peer output and candlestick alerts/signals gated as already specified. No main, Production, Worker, D1, Secrets, payment or user-data mutation was made by this branch update.


### Offline TSE industry adapter and exact-head CI — 30 Dec 2026

- Added `tse-industry-classification-v1.js` as a pure offline normalizer for a caller-supplied `MarketWatchCash` JSON payload. It makes no network calls and is not included in `index.html` or the PWA asset inventory.
- Added `tests/tse-industry-classification-v1.test.cjs` with nine deterministic regressions and wired the test plus syntax check into `.github/workflows/smoke-tests.yml`.
- Exact-head CI for `2e3efd516cf2692783e29ac1b751d4b5cb3e6145`: **18/18 workflow runs successful; 22 check runs: 19 success, 3 intentionally skipped, 0 failure, 0 pending**. The smoke and browser jobs passed; the new adapter test is included in the successful smoke job.
- The adapter only normalizes records for review. Every record has `peerEligible=false`; snapshot-level `peerUniverseEligible=false`. It does not emit a classification `asOfDate`, prove legal issuer identity, establish common-share eligibility, verify the supplied SHA-256 digest, or reconstruct historical effective dates.
- No live endpoint request, market capture, Worker/D1/Secrets change, production deployment, PWA registration, user-data mutation, or peer-UI activation occurred. The three live/ephemeral checks remain intentionally skipped. PR #354 is still open and unmerged, and the recorded reviews remain `COMMENTED`, not `APPROVED`.


### Local TSE capture audit CLI — exact-head regression update

- Added `tools/audit-tse-industry-capture-v1.cjs` and `tests/tse-industry-capture-audit-v1.test.cjs`.
- The CLI accepts only a local regular non-symlink JSON file up to 16 MiB, computes SHA-256 over exact input bytes, requires explicit timezone-aware retrieval time, optionally accepts a source update timestamp, and emits a normalized JSON review report to stdout.
- It does not fetch the TSE endpoint, write/copy/delete the raw file, echo the raw response envelope, or authenticate HTTP/TLS origin. Raw capture and report must remain in an approved private evidence location; neither belongs in public CI artifacts or the repository.
- Exact-head CLI regressions: **12/12 passed**. The existing offline industry adapter regressions remain **9/9 passed**. Both test files and both syntax checks run in the smoke workflow; smoke completed successfully.
- Exact-head CI for `d63d531928875bb630dc5febf4e02062006af60e`: **18/18 workflow runs successful; 22 check runs: 19 success, 3 intentionally skipped, 0 failure, 0 pending**.
- A zero exit code means `NORMALIZED_REVIEW_ONLY` only. Source authentication, legal issuer/CODAL identity, ordinary-share allowlisting, historical effective dates, peer eligibility and trading signals remain false. No live capture was performed and peer UI remains disabled.


### Issuer reconciliation exact-head verification

- Added `tse-issuer-reconciliation-v1.js`, `tests/tse-issuer-reconciliation-v1.test.cjs` and `docs/TSE-ISSUER-RECONCILIATION-V1.md`.
- The 20/20 reconciliation tests passed on exact head `7cf693a236fd06b596d907498744c326bed04fb0`; syntax check passed in the same smoke job.
- The validator only creates review workflow states (`READY_FOR_SECOND_REVIEW` and `MANUAL_ATTESTATION_COMPLETE_PENDING_ALLOWLIST`). It never turns `peerUniverseEligible`, issuer verification, ordinary-share verification, effective-date verification, or trading signals on. Two distinct reviewer IDs are caller-supplied and are not authenticated as two real people.
- No live issuer lookup or private evidence document was accessed; no real issuer was reconciled. A private raw TSE capture and official source documents are still required.


### Private batch issuer reconciliation — exact-head verification

- Added `tools/audit-tse-issuer-reconciliation-batch-v1.cjs` and `tests/tse-issuer-reconciliation-batch-v1.test.cjs`; usage and input envelope are documented in `docs/TSE-ISSUER-RECONCILIATION-V1.md`.
- The CLI re-reads the raw MarketWatchCash response from a private local file, recomputes SHA-256 from exact bytes, normalizes it offline, and checks each submitted manual reconciliation against the normalized snapshot by ISIN. It rejects partial captures, duplicate reconciliation ISINs, missing instruments, invalid evidence, and unresolved reviews. Non-ordinary securities are counted as explicit exclusions.
- It does not write/copy/delete either input file, fetch network resources, echo raw JSON, authenticate evidence or reviewers, or enable peer/trading flags. All remaining unsubmitted snapshot rows are counted as unreconciled. It opens each final input path with `O_NOFOLLOW`, validates the opened file descriptor with `fstat`, bounds file size, and verifies file identity and size remain stable across the read.
- Exact-head tests: industry adapter **9/9**, capture audit CLI **12/12**, issuer reconciliation validator **20/20**, batch reconciliation CLI **16/16**. Smoke, browser, WebKit and all other required checks passed: **18/18 workflow runs successful; 22 check runs: 19 success, 3 intentionally skipped**.
- No real issuer reconciliation or live TSE capture was performed. Raw captures and source evidence remain private-only; PR #354 is still awaiting `APPROVED` human review.


### Private batch input hardening — exact-head verification

- The batch CLI now opens private inputs through a non-following file descriptor (`O_NOFOLLOW`), validates the descriptor as a regular file, enforces size bounds before reading, and checks file identity/size after reading.
- Added regression coverage for empty and oversized files. Batch CLI suite: **16/16 passed**; exact-head smoke and syntax checks passed.
- This is local-file handling hardening only. It does not authenticate source evidence or make a private capture available to the project.


### Official TSE industry-listing source discovery — 30 Dec 2026

- Public research identified the TSE-branded Telegram channel `@tse_co_ir`; its profile lists `www.tse.ir` and TSE contact details. A post dated 15 Jan 2019 directs users to `https://new.tse.ir/listing.html` for company information grouped by industry and symbol.
- The current listing page and TSE root did not return page content through the available web inspection path over HTTP or HTTPS. This is not proof of outage or of inaccessibility from an Iranian network. No direct TSE/CODAL request or production fetch was made.
- Current DOM/schema, fields, pagination, market coverage, instrument coverage, update cadence, effective dates and history remain unverified. Source status is `OFFICIAL_REFERENCE_DISCOVERED_BUT_NOT_OPERATIONALLY_VERIFIED`; no automated ingestion is enabled.
- A community GitHub note describes `webgw.tse.ir` as a gateway/fallback with industry fields, but it is not an official TSE API contract and is not promoted to an authoritative source.
- Historical master must be append-only and separate `observedAt` from official `effectiveFrom`/`effectiveTo`. ISIN is the identity key; symbol is not. No effective date may be inferred from capture time. Full evidence and acceptance steps are in `docs/TSE-INDUSTRY-SOURCE-RESEARCH-2026-12-30.md`.


### Append-only historical industry observations — 30 Dec 2026

- Added `tse-industry-history-v1.js`, `tests/tse-industry-history-v1.test.cjs`, and `docs/TSE-INDUSTRY-HISTORY-V1.md`.
- The pure history engine accepts only complete normalized snapshots, appends observations by ISIN, keeps a monotonic append sequence, makes duplicate captures idempotent, and rejects conflicting content under the same `(ISIN, observedAt, capture SHA-256)` identity.
- Observed industry/sub-industry changes are recorded as `OBSERVED_CLASSIFICATION_CHANGE_NOT_EFFECTIVE_DATE`. `observedAt` is never copied into `effectiveFrom` or `effectiveTo`; fabricated effective dates, partial captures, malformed records and enabled peer/trading flags are rejected.
- The pure engine returns a new ledger without mutating its inputs and performs no network or persistent-storage writes. The capture hash remains `FORMAT_ONLY_NOT_RECOMPUTED`; source, issuer identity, security type and legal effective dates remain unverified. Optional private local versioned persistence is provided by `tools/append-tse-industry-history-v1.cjs`; source activation remains disabled.
- Exact-head focused history regression suite: **14/14 passed**. Smoke and browser jobs passed; full exact-head CI: **18/18 workflow runs successful; 22 check runs: 19 success, 3 intentionally skipped, 0 failure, 0 pending**.


### Versioned local industry-history persistence — 30 Dec 2026

- Added `tools/append-tse-industry-history-v1.cjs` and `tests/append-tse-industry-history-v1.test.cjs`.
- The CLI accepts a normalized snapshot, optional prior ledger, and a new output path. It reads local inputs only with `O_NOFOLLOW`, regular-file checks, size bounds and stable descriptor checks. It publishes a new mode-restricted version via a same-directory temporary file and exclusive hard-link creation; existing output files are never overwritten, and prior input/ledger files remain unchanged.
- Invalid/partial snapshots, malformed ledgers, symlinks, empty/oversized files, invalid UTF-8/JSON, and path aliases are rejected before publishing. The CLI does not make network requests or echo raw input.
- Exact-head CLI regression suite: **11/11 passed**. Pure history engine: **14/14 passed**. Full exact-head CI: **18/18 workflow runs successful; 22 check runs: 19 success, 3 intentionally skipped, 0 failure, 0 pending**.


### Controlled official TSE listing probe — 30 Dec 2026

- Added `tools/probe-tse-industry-listing-v1.cjs` and `tests/tse-industry-official-listing-probe-v1.test.cjs`.
- The probe makes one explicit read-only GET to `https://new.tse.ir/listing.html`, follows at most three HTTPS redirects restricted to `tse.ir`, applies a 15-second timeout and 2 MiB response cap, and sends no cookies or credentials.
- It emits sanitized HTML metadata and a SHA-256 over fetch-decoded response-body bytes only; it does not print or persist raw HTML, fetch script/API links, parse company rows, or append history. All source/peer/trading acceptance flags remain false.
- The probe has not been run against the live TSE page. CI uses mocked HTTP responses only; a local run from a network with TSE access is still required before schema discovery or parser implementation.
- Exact-head focused regression suite: **16/16 passed** (including redirect allowlisting, HTTPS-only policy, response-size limits, timeouts, content-type validation, raw-body non-disclosure and no-write behavior). The probe syntax check also passed.
- Full exact-head CI before this documentation-only result sync: **18/18 workflow runs successful; 22 check runs: 19 success, 3 intentionally skipped, 0 failure, 0 pending**.
