# گزارش ممیزی و آمادگی انتشار سهمینو — ۱۴ دسامبر ۲۰۲۶

> **تصمیم فعلی: NO-GO برای انتشار 1.0.5 / Version Code 6.**
>
> این گزارش بر اساس وضعیت زنده مخزن، شاخه‌ها و خروجی واقعی GitHub Actions تا اجرای ۱۴ دسامبر ۲۰۲۶ تهیه شده است. موفقیت آزمون‌های ساختگی یا CI به معنی تأیید داده زنده، پذیرش انسانی یا آمادگی انتشار فروشگاهی نیست.

## ۱. مبنای ممیزی

- مخزن: `Raminhashemi1/sahamban`
- شاخه اصلی: `main`
- main فعلی در snapshot: 6f00db3a6b8b37259fdb8c400b73a198df76100a؛ code baseline ممیزی: 1fd7ee8679af8efe40120e4df864bc9ebea49bbf.
- شاخه مستندات: `docs/release-readiness-strategy-v1`، PR #278
- پوشه آزمون در main: ۱۷۰ ورودی (۱۶۷ فایل آزمون/اسکریپت + ۳ fixture)؛ ۲۸ workflow در .github/workflows.
- اصلاحات ضروری در PRهای #281، #282، #285 و #287 به main ادغام شده‌اند؛ هیچ بسته امضاشده تولیدی یا workflow انتشار 1.0.5 اجرا نشده است.

## ۲. وضعیت PRها و CI

| PR | HEAD | وضعیت | نتیجه واقعی Actions |
|---|---|---|---|
| #281 — ایمنی حجم معامله و همگام‌سازی هشدار | 08d2bd1b | MERGED؛ commit 9b14b3eb | ۱۷ workflow / ۱۸ job، همگی SUCCESS؛ position-size: ۱۶/۱۶؛ watchlist runtime: ۱۹/۱۹ |
| #282 — parser سخت‌گیرانه CSV | b33dcdc0 | MERGED؛ commit 1adb665e | ۱۲ workflow / ۱۲ job، همگی SUCCESS؛ parser: ۸/۸ |
| #283 — پیام‌های جست‌وجوی نماد | 117415bf | MERGED؛ commit 1fd7ee86 | ۱۶ workflow / ۱۷ job، همگی SUCCESS؛ شش suite مرتبط ۷۰/۷۰؛ browser PASS |
| #284 — محتوای آموزش نسخه اول | f4de3056 | MERGED؛ پذیرش آموزشی ثبت شده | ۱۵ workflow / ۱۶ job موفق در اجرای PR؛ پذیرش مالک ثبت شده |
| #285 — ایمنی شواهد بنیادی CODAL | ed1e738d | MERGED؛ commit fd44fdf7 | ۱۱ workflow / ۱۲ job، همگی SUCCESS؛ UI هنوز DPS reconciliation کامل را تأمین نمی‌کند |
| #287 — گیت fail-closed مبنای قیمت تاریخچه | a2fd4012 | MERGED؛ commit 0c9cbb22 | ۱۶ workflow / ۱۶ workflow SUCCESS؛ شش suite مرتبط ۶۶/۶۶؛ verifier تولیدی هنوز تعیین نشده |
| #278 — مستندات آمادگی انتشار | 0b9aa72e | MERGED؛ commit 08192dd2 | اسناد مرجع release readiness، audit plan و handoff در main قرار دارند |
| #279 — آزمون قدیمی حجم معامله | 561b75c3 | CLOSED؛ superseded by PR #281 |
| #288 — آزمون پیش‌فرض homepage در Android APK | 037ff463 | MERGED؛ commit 6f00db3a | ۱۴/۱۴ workflow runs روی شاخه PR موفق؛ homepage default regression PASS؛ APK debug/test-only |
| #289 — نقشه ماژول/آزمون/Workflow | 94ac99a5 | OPEN؛ docs-only، rebase شده روی main 6f00db3 | ۱۳ workflow در HEAD قبلی مستندات؛ ۱۱ SUCCESS و ۲ در حال اجرا؛ آخرین commit فقط command inventory را تکمیل می‌کند |

### جزئیات آزمون‌های اصلی

- **PR #281:** پس از rebase روی main جاری، ۱۷ workflow / ۱۸ job موفق؛ position-size ۱۶/۱۶؛ watchlist runtime ۱۹/۱۹؛ Android debug build و WebKit proxy موفق. APKها debug/test-only هستند.
- **PR #282:** ۱۲ workflow / ۱۲ job موفق پیش از ادغام؛ parser CSV برابر ۸/۸، امنیت ورود کارگزاری ۶/۶ و race condition برابر ۱۱/۱۱.
- **PR #283:** پس از rebase روی main جاری، ۱۶ workflow / ۱۷ job موفق؛ شش suite مرتبط ۷۰/۷۰؛ مرورگر 1/2/8-symbol، mixed failures، HTTP/network، retry، price-basis fail-closed و عدم تغییر holdings PASS. سپس در main ادغام شد.
- **PR #284:** آزمون smoke برابر ۴۷۱/۴۷۱ در ۴۵ suite. مرورگر ۱۵ فصل آموزش، ۱۳ مسیر فصل، ۱۱ لینک بین‌ماژولی، باز و بسته‌شدن با صفحه‌کلید و چیدمان ۳۲۰/۳۹۰/۷۶۸ پیکسل را تأیید کرد؛ localStorage و سبد تغییر نکردند.
- suiteهای مستقل دیگر شامل ریسک حرفه‌ای ۱۵۱ آزمون، تصمیم‌یار ۶۰، اندیکاتورها ۱۸، پل انتخاب تاریخچه تکنیکال ۲۰، OCR محلی ۲۴، findings حسابرسی CODAL برابر ۳۲، تاریخچه بازار ۷ و تاریخ تهران ۳ آزمون موفق بوده‌اند.
- **PR #287:** پیش از ادغام ۱۶/۱۶ workflow موفق؛ شش suite مرتبط ۶۶/۶۶، server ledger و fixed evaluator، مرورگر تصمیم‌یار/غربالگر/نمونه بازار، PWA install، axe و Android low-end proxy PASS. این گیت اکنون در main فعال است.

**محدوده این نتایج:** تعدادهای بالا متعلق به commit و workflow مشخص‌اند؛ نباید با هم جمع شوند یا به شاخه main تعمیم داده شوند. سبز بودن jobهای diagnostic نیز لزوماً به معنی موفقیت اتصال زنده نیست.

## ۳. وضعیت ۱۶ ماژول نسخه اول

| # | ماژول | شواهد خودکار | وضعیت و محدودیت فعلی |
|---|---|---|---|
| ۱ | جست‌وجوی نمادهای جدید | PR #283 در main؛ ۱۶ workflow / ۱۷ job؛ شش suite مرتبط ۷۰/۷۰؛ browser batch/retry PASS | پذیرش واقعی مالک فقط برای فولاد در یک تاریخ ثبت شده است؛ به نمادهای دیگر تعمیم داده نشود. شبکه و داده زنده همچنان نیازمند بررسی جداگانه است. |
| ۲ | آموزش | PR #284: ۱۵ فصل، مسیرهای فصل و بین‌ماژولی، صفحه‌کلید و responsive | آزمون خودکار موفق؛ پذیرش فناوری‌های کمکی بومی روی دستگاه هنوز انجام نشده است. |
| ۳ | دستیار تصمیم‌گیری | PR #287 در main: ۶۶/۶۶ آزمون مرتبط و ۱۶/۱۶ workflow؛ server ledger و fixed evaluator نیز PASS | رفتار fail-closed در main فعال است. بدون verifier مستقل، هیچ score/candidate/stop/target یا بازده تاریخی تولید نمی‌شود. verifier تولیدی/مرجع معتبر هنوز وجود ندارد؛ ماژول برای تولید سیگنال NO-GO است. |
| ۴ | سبد من / پرتفوی | چرخه‌های ۲۰ و ۱۰۰ دارایی، ویرایش، حذف، undo، backup؛ PR #288: Android homepage regression PASS | آزمون مصنوعی موفق؛ پذیرش نهایی روی دستگاه مالک و هم‌ترازی داده زنده باقی است. |
| ۵ | ورود دارایی کارگزاری | PR #282 در main؛ parser CSV: ۸/۸، security: ۶/۶، race: ۱۱/۱۱ | اصلاح parser و آزمون‌های regression ادغام شده‌اند؛ پذیرش با فایل‌های واقعی کارگزاری، در صورت نیاز مالک، جداگانه انجام شود. |
| ۶ | ریسک سبد | آزمون‌های سناریویی، تمرکز، نقدشوندگی و داده مصنوعی در suiteهای ریسک | آزمون خودکار موفق؛ این نتیجه جای تأیید قیمت‌های زنده و داده واقعی را نمی‌گیرد. |
| ۷ | تحلیل تکنیکال | اندیکاتورها ۱۸/۱۸؛ پل انتخاب تاریخچه ۲۰/۲۰؛ فیلتر جلسات معامله‌شده | الگوریتم‌ها با fixture آزموده شده‌اند؛ مبنای خام/تعدیل‌شده تاریخچه مستقل تأیید نمی‌شود؛ خروجی تحلیلی نباید به سیگنال قابل اقدام تبدیل شود. |
| ۸ | بررسی بنیادی مستند | PR #285 در main؛ آزمون شواهد بنیادی، اقدامات سرمایه‌ای و دروازه تصمیم موفق | LetterSerial از TracingNo جدا شد؛ تکرار منبع رد می‌شود؛ DPS بدون reconciliation سهام روز ثبت fail-closed می‌ماند. UI هنوز شواهد reconciliation را تولید نمی‌کند؛ بازبینی انسانی حسابرس لازم است. |
| ۹ | ردیف‌های مالی CODAL | آزمون ردیف‌ها، provenance، تطبیق و پوشش صفحات | fixtureها موفق‌اند؛ داده واقعی ناشر در این اجرا از منبع رسمی تأیید نشد. |
| ۱۰ | اصل سند CODAL | fingerprint و hash فایل PDF/XLSX و کنترل پیوند منبع | تمامیت فایل با اصالت منبع یکی نیست؛ منبع رسمی فعلاً تأییدنشده است. |
| ۱۱ | اطلاعات بازار | آزمون‌های quote basis، freshness و کنترل تاریخ | وضعیت زنده: `UNVERIFIED_HISTORY_NOT_PUBLISHED`؛ قیمت جاری تاریخ 20261214 و آخرین تاریخچه 20261213 است. |
| ۱۲ | حجم معامله | PR #281 در main؛ position-size: ۱۶/۱۶؛ ۱۰۰ مورد مدل مرجع BigInt | محاسبه exact/safe-integer و کنترل ورودی‌ها ادغام شده است؛ پذیرش واقعی روی دستگاه جداست. |
| ۱۳ | هشدار چندنماد | PR #281 در main؛ watchlist portfolio-sync runtime: ۱۹/۱۹؛ helperهای همگام‌سازی ۷/۷ | حفظ حدهای موجود، جلوگیری از demo contamination، exact symbol/InsCode و fail-closed storage پوشش داده شده‌اند؛ پذیرش روی گوشی/سبد واقعی هنوز لازم است. |
| ۱۴ | هشدار دستی | آزمون مرورگر talkback و حفظ متن هنگام پخش صدا | داده صوتی مصنوعی آزموده شده؛ بلندگو/صدای واقعی و رفتار اعلان روی گوشی مالک تأیید نشده است. |
| ۱۵ | ریسک حرفه‌ای | ۱۵۱ آزمون خودکار | PASS روی داده‌های ایزوله؛ قیمت/تاریخچه زنده همچنان شرط مستقل است. |
| ۱۶ | تاریخچه بازار | ۷ آزمون تاریخچه و آزمون‌های freshness/تقویم تهران | آزمون ساختاری موفق؛ انتشار تاریخچه روز جاری از منبع زنده هنوز با quote جاری تطبیق نکرده است. |

## ۴. دو نقص واقعی بازتولیدشده

### ۴.۱ حجم معامله و اعداد خارج از محدوده امن

در `main`، محاسبه‌گر مقدار بزرگ‌تر از `Number.MAX_SAFE_INTEGER` مانند `9007199254740992` را می‌پذیرد و محاسبه ظاهراً معتبر نمایش می‌دهد. اجرای همان ورودی روی شاخه اصلاحی PR #281 آن را رد می‌کند.

- اصلاح محاسبات امن و guardها در PR #281 قرار دارد.
- آزمون ۱۶/۱۶ موفق است.
- سناریوی حد ضرر صفر که فقط در PR #279 بود، به PR #281 منتقل شد و در همان اجرای Actions موفق شد.
- تا ادغام PR #281، main همچنان این نقص را دارد.

### ۴.۲ parser ورود CSV

در parser قدیمی main، همه جداکننده‌های comma، semicolon و tab هم‌زمان delimiter تلقی می‌شوند. ورودی مصنوعی زیر:

`Symbol,Note,Qty\nفولاد,کارمزد; مالیات,10`

در parser قدیمی به چهار ستون شکسته می‌شود، درحالی‌که parser سخت‌گیرانه PR #282 سه ستون درست تولید می‌کند. parser قدیمی همچنین نقل‌قول نامعتبر یا داده اضافه بعد از نقل‌قول بسته‌شده را بی‌صدا می‌پذیرد.

- اصلاح delimiter detection و اعتبارسنجی quote در PR #282 است.
- ۸ آزمون parser و ۱۲ workflow موفق‌اند.
- تا ادغام PR #282، main همچنان parser قدیمی را دارد.

## ۵. داده زنده، CODAL و مرزهای ایمنی

### بازار و TSETMC
آخرین probe زنده وضعیت `UNVERIFIED_HISTORY_NOT_PUBLISHED` ثبت کرد: تاریخ quote برابر 20261214 و آخرین تاریخ تاریخچه برابر 20261213 بود. آزمون مرورگر نیز تأیید کرد که اختلاف quote و history هشدار بازار را مسدود می‌کند. این وضعیت نقصی نیست که با داده ساختگی رفع شود؛ تا تطبیق تاریخ‌ها هیچ سیگنالی بر پایه quote تأییدنشده صادر نشود.

### CODAL
آخرین probe:
- جست‌وجوی رسمی: `UNVERIFIED_NETWORK` با timeout شبکه.
- درخواست مستقیم مرورگر از origin منتشرشده: `DIRECT_CODAL_BROWSER_TIMEOUT`.
- fallback مرورگر به TSETMC: `UNVERIFIED_BROWSER_FALLBACK`.
- probe مربوط به Worker مستقرشده: SKIPPED (manual only).

موفقیت آزمون‌های parser، XML، لینک امن، OCR و fallback فقط رفتار کد را با fixture ثابت می‌کند؛ اتصال رسمی زنده را ثابت نمی‌کند.

### OCR در برابر حسابرس
آزمون‌ها جداسازی OCR از بازبینی انسانی را بررسی می‌کنند. دروازه بنیادی، اصل منبع، hash فایل‌ها، پوشش صفحات، یادداشت بازبین، زمان بازبینی و بررسی همه یافته‌ها را جداگانه می‌خواهد. در وضعیت فعلی منبع کاربرمحور `UNVERIFIED_USER_SUPPLIED` است و `entryEligible=false` و `tradingSignalsEnabled=false` باقی می‌ماند. هیچ OCR یا استخراج عددی به‌تنهایی تأیید حسابرس نیست.

## ۶. کارهای نیازمند مالک

1. **مرجع و سیاست مبنای قیمت:** تعیین raw/adjusted، مرجع مستقل و روش attestation کامل؛ تا آن زمان هیچ سیگنال مبتنی بر تاریخچه منتشر نشود.
2. **تطبیق بازار واقعی:** برای هر نماد quote و history جداگانه تطبیق شود؛ وضعیت فولاد به نماد دیگر تعمیم داده نشود. در آخرین probe، quote برابر 20261214 و history برابر 20261213 بود و gateway رسمی timeout داشت.
3. **CODAL:** اتصال مستقیم رسمی/Worker مستقرشده از browser origin تأیید نشده؛ اصل PDF و ارقام باید توسط مالک/حسابرس انسانی بررسی شوند.
4. **DPS و اقدامات سرمایه‌ای:** UI هنوز reconciliation سهام روز ثبت را فراهم نمی‌کند؛ بدون evidence کامل، DPS باید blocked بماند.
5. **پذیرش دستگاه:** همگام‌سازی هشدار، صدا، اعلان‌ها و دسترس‌پذیری بومی روی گوشی واقعی بررسی شود.
6. **نسخه تولیدی:** فقط پس از بسته‌شدن تمام گیت‌ها، مالک workflow دستی android-release.yml را با 1.0.5 / Version Code 6 / both اجرا کند؛ APK debug جایگزین نیست.

## ۷. وضعیت بسته انتشار

- آخرین بسته امضاشده: **1.0.4 / Version Code 5**؛ اجرای تولیدی ثبت‌شده: `47393245621`؛ artifactهای APK و AAB موجودند.
- نسخه هدف: **1.0.5 / Version Code 6**.
- workflow تولیدی `android-release.yml` دستی است.
- برای 1.0.5/code6 هیچ build یا dispatch انجام نشده است.
- اجرای debug APK در PR #281، جایگزین بسته امضاشده تولیدی نیست.

## ۸. تصمیم نهایی

# NO-GO

دلایل:
1. اصلاحات حجم معامله، CSV، CODAL و گیت fail-closed مبنای قیمت در main ادغام شده‌اند؛ پذیرش زنده و انسانی هنوز باز است.
2. موتور تصمیم‌یار main اکنون بدون verifier fail-closed است؛ اما verifier تولیدی و trust anchor هنوز تعیین نشده‌اند، بنابراین تحلیل سیگنال قابل اقدام مسدود می‌ماند.
3. اصلاحات نرم‌افزاری CODAL در PR #285 ادغام شده‌اند؛ UI هنوز reconciliation کامل DPS را ندارد و بررسی انسانی اصل سند انجام نشده است.
4. داده زنده بازار با تاریخچه هم‌تراز نیست.
5. اتصال رسمی CODAL و fallback مرورگر تأیید نشده و Worker مستقرشده دستی probe نشده است.
6. پذیرش انسانی اصل سند و پذیرش کامل دستگاه واقعی باقی است.
7. PWA عمومی و بسته امضاشده 1.0.5 هنوز پس از ادغام نهایی آزموده نشده‌اند.

تا بسته‌شدن موارد بالا، ساخت یا ارسال نسخه 1.0.5 به فروشگاه‌ها مجاز نیست.


## ۹. یافته ایمنی حیاتی: مبنای قیمت تاریخچه

در main پس از ادغام PR #287، تاریخچه TSETMC صریحاً UNKNOWN_NOT_ATTESTED است و موتور تصمیم‌یار، غربالگر، رتبه‌بندی، Signal Audit، Temporal Holdout و prospective ledger سمت سرور بدون verifier مستقل fail-closed هستند. این اصلاح جلوی سیگنال ناایمن را می‌گیرد، اما مبنای قیمت را تأیید نمی‌کند.

این نقص با یک اجرای مصنوعی مستقل بازتولید شد:
- ۱۰۰ ردیف تاریخچه مصنوعی با `historyPriceBasis=UNKNOWN_NOT_ATTESTED` و `historyPriceBasisEvidence=NOT_ESTABLISHED` به API فعلی main داده شد.
- نتیجه main: `ENTRY_CANDIDATE` با امتیاز ۱۰۰ و stop/target غیرتهی.
- همان داده روی شاخه آزمایشی PR #164: `DATA_BASIS_UNVERIFIED` و بدون action/stop/target.

بنابراین PR #164 از نظر هدف ایمنی مرتبط است، اما خود شاخه آماده ادغام نیست:
- شاخه فعلی PR #164 حدود ۷۰۴ commit جلو و ۵۷۹ commit عقب main است و تغییرات گسترده و نامرتبط دارد.
- برای HEAD فعلی آن اجرای Actions قابل استناد پیدا نشد؛ متن PR به اجرای commit قدیمی‌تری اشاره می‌کند.
- در فایل trust-boundary شاخه، `TRUSTED_REVIEWER_KEYS` خالی است؛ رشته `INDEPENDENTLY_ATTESTED` به‌تنهایی اثبات رمزنگاری‌شده محسوب نمی‌شود.

**اقدام لازم:** verifier تولیدی را بر پایه یک منبع/روش مستقل و کامل طراحی کنید؛ endpoint GetPriceAdjustList به‌تنهایی trust anchor نیست، زیرا شواهد عمومی درباره پوشش ناقص رویدادهای تعدیل وجود دارد. تا cross-check کامل رویدادهای تعدیل/افزایش سرمایه و تعریف صریح raw/adjusted، گیت fail-closed حفظ شود.

## ۱۰. تطبیق PRهای قدیمی با محدوده نسخه اول

- **PR #153 / #154 / #155:** اصلاح‌های واقعی در مسیر EPS/DPS و شواهد CODAL هستند؛ شاخه‌های قدیمی آن‌ها از main فعلی عقب‌اند. اصلاح‌های حداقلی در PR #285 تجمیع شده‌اند؛ تا تکمیل CI و بازبینی مالک ادغام نشوند.
- **PR #152:** corroboration بایت از راه دور؛ در وضعیت فعلی که منبع کاربرمحور صریحاً unverified می‌ماند، قابلیت اضافه محسوب می‌شود و برای رفع نقص‌های PR #285 لازم نیست.
- **PR #156:** دفترکل تعدیل قیمت تاریخی با وضعیت review-only و بدون اتصال به نمودار/سیگنال؛ فعلاً خارج از گیت انتشار نسخه اول.
- **PR #157 تا #162:** طبقه‌بندی مبنای قیمت و جمع‌آوری شواهد؛ در main زنجیره attestation کامل و مورد اعتماد وجود ندارد. وجود adapter سه‌حالته TSE در main به معنی تأیید مبنای قیمت تاریخچه نیست.
- **PR #251 / #263:** تمایز گزارش حسابرسی کامل از limited review و assurance conclusion در کد اصلی فعلی وجود دارد؛ این PRها را بدون یافتن اختلاف رفتاری تازه وارد نسخه اول نکنید.
- **PR #262 / #264 / #266:** مسیرهای توسعه‌یافته جست‌وجو/دریافت پیوست CODAL؛ هنوز جایگزین تأیید اتصال زنده یا اصالت سند نیستند. وضعیت زنده فعلی همچنان unverified است.
- **PR #267:** probe بومی Android برای CODAL، ابزار تشخیصی و نیازمند پذیرش مالک؛ اثبات اصالت سند نیست.
- **PR #273:** انتقال انتخابی سلول XLSX به پیش‌نویس مالی unverified؛ تا وقتی به‌عنوان قابلیت وعده‌داده‌شده نسخه اول تأیید نشده، وارد دامنه انتشار نشود.
- **PR #224:** جداسازی APK اصلی با URL پیش‌فرض صفحه اصلی از APK تست SAF در workflow شاخه PR #281 انجام شده است؛ PR #224 را جداگانه ادغام نکنید. APK همچنان به PWA منتشرشده اشاره می‌کند، نه کد وب ادغام‌نشده PR.
- **PR #221 / #222:** pilot انتقال ریسک و پیشنهادهای ATR(14) توسعه دامنه‌اند؛ در این انتشار وارد نشوند.
- **PR #137 / #139 / #243:** تشخیص شبکه، fallback همان‌روز و freshness نماد؛ گزارش تشخیصی‌اند. نتیجه یک نماد به نماد دیگر تعمیم داده نشود. گزارش #243 برای Lakma و Vemelal فقط شواهد همان نمادهاست.

## ۱۱. وضعیت PR #285 — ادغام‌شده

PR #285 با commit fd44fdf7e810af3edd45663015c9b91d638046f3 در main ادغام شده است:
1. تفکیک LetterSerial از TracingNo؛
2. رد تکرار منبع ردیف/صفحه در زنجیره اقدامات سرمایه‌ای؛
3. الزام تطبیق سهام روز ثبت پیش از DPS مصوب.

شواهد پیش از ادغام: ۱۱ workflow / ۱۲ job موفق؛ fundamental-evidence.test.cjs برابر ۲۷/۲۷، capital-adjustments.test.cjs برابر ۲۲/۲۲ و fundamental-decision-gate-v150.test.cjs برابر ۱۱/۱۱.

**محدودیت باز:** رابط فعلی هنوز dividendCapitalReconciliation شامل opening shares/date/source و coverage evidence را تولید نمی‌کند؛ بنابراین DPS مصوب در UI تا فراهم‌شدن این شواهد fail-closed می‌ماند. تأیید OCR جایگزین بررسی انسانی حسابرس نیست.

---

## Snapshot تازه پس از پذیرش آموزش — ۱۴ دسامبر ۲۰۲۶

### main و PRها
- HEAD فعلی main: `9026185c8cdfab6c3499ee6578570a4a4a97bc07`.
- PR #284 (آموزش) با merge commit `7cfc5808b4f7339d3d8ce94c2137ddcad082e880` ادغام شد.
- PR #286 (گزارش پذیرش آموزش و به‌روزرسانی وضعیت) با merge commit `9026185c8cdfab6c3499ee6578570a4a4a97bc07` ادغام شد.
- PR #281، #282، #283 و #285 در آخرین بررسی OPEN و mergeable=false بودند؛ وضعیت شاخه/تعارض آن‌ها باید در برابر main جدید بررسی و در صورت لزوم rebase شود. نتیجه CI قدیمی آن‌ها به HEAD جدید تعمیم داده نشود.

### پذیرش ماژول آموزش (#2)
- وضعیت عملکردی: **ACCEPTED / COMPLETE**؛ شواهد کامل در `release-evidence/EDUCATION-MODULE-ACCEPTANCE-2026-12-14.md` ثبت شده است.
- آزمون‌های دستی مالک: نصب و اجرای APK آزمایشی، مشاهده ۱۵ فصل، باز/بسته‌کردن تک‌تک فصل‌ها و دکمه‌های باز/بستن همه، ورود فصل دوم به اطلاعات بورس، بازگشت و ورود دوباره، بازشدن مقصد پیوند فصل ۱۵ و قابل مشاهده بودن محتوای انتهایی بالای navigation bar؛ همگی طبق گزارش/تصویر مالک PASS.
- آزمون Playwright آموزش در PR و پس از ادغام موفق شد: ۱۵ فصل، ۱۳ مسیر فصل، ۱۱ ارتباط بین‌ماژولی، responsive mobile/tablet، audit/OCR safeguards و no holdings mutation.
- پس از ادغام، GitHub Pages build/deploy، published PWA smoke، asset inventory، smoke/browser و Android pilot debug build موفق شدند.
- آزمون native TalkBack/صفحه‌خوان به‌صورت مستقل روی دستگاه در این پذیرش انجام نشده است؛ اگر الزام نسخه اول باشد، آن را به‌عنوان شکاف دسترس‌پذیری جداگانه ثبت کنید، نه شکست عملکرد اصلی آموزش.

### CI پس از ادغام
- روی merge commit کد PR #284، snapshot شامل ۱۶ workflow بود: ۱۵ SUCCESS و یک FAILURE.
- تنها شکست: broker safe amounts v124، run `49253196347`؛ مرحله نصب Chromium dependencies به‌علت HTTP 403 از `packages.microsoft.com` متوقف شد و آزمون محصول اجرا نشد. طبقه‌بندی: CI environment failure، نه نقص آموزش. نتیجه آن PASS نیست و برای پیگیری عمومی CI باز بماند.
- جزئیات runها در گزارش پذیرش آموزش پیوند داده شده‌اند.

### نقطه ادامه ممیزی
- ماژول #2 آموزش بسته شد؛ آزمون‌های موفق آن بی‌دلیل تکرار نشوند.
- ماژول بعدی طبق ترتیب فهرست: **#3 دستیار تصمیم‌گیری خرید و فروش**.
- یافته ایمنی قبلی باید روی main جاری بازبینی/راستی‌آزمایی شود: history price basis نامعلوم (`UNKNOWN_NOT_ATTESTED`) نباید `ENTRY_CANDIDATE`، stop یا target تولید کند. تا رفع/تأیید این گیت، وضعیت محصول NO-GO باقی می‌ماند.
- PR #164 را کورکورانه ادغام نکن؛ شاخه قدیمی و trust boundary آن نیازمند ارزیابی مستقل است. مرجع/سازوکار attestation مورد اعتماد برای مبنای قیمت به تصمیم مالک نیاز دارد؛ هیچ کلید خصوصی یا secret درخواست نشود.

### وضعیت انتشار
- آخرین نسخه امضاشده production همچنان **1.0.4 / versionCode 5** است.
- **1.0.5 / versionCode 6** در ادغام آموزش ساخته یا امضا نشده و workflow دستی تولیدی اجرا نشده است.
- APK Android pilot فقط TEST-ONLY/debug است و بسته Release نیست.
- تصمیم کل محصول همچنان **NO-GO**؛ پذیرش آموزش به‌تنهایی گیت‌های تصمیم‌یار، CSV، حجم معامله، CODAL، بازار زنده، دستگاه Release و فروشگاه‌ها را نمی‌بندد.

---

## ممیزی اولیه ماژول #3 — دستیار تصمیم‌گیری — ۱۴ دسامبر ۲۰۲۶

- وضعیت: **RED / NO-GO** تا رفع/بسته‌شدن گیت مبنای قیمت تاریخچه.
- کدهای بررسی‌شده در main فعلی: `decision-support-v129.js` SHA `7d5ed11c487a4be99d10a7a8a51bc8a2dbed9941`؛ `decision-support-ui-v129.js` SHA `d760d635fed349dc56212b346597e0ecc23f25da`؛ `portfolio-pilot-v61.js` SHA `4e9c7b50225890dfa32c85c2b55e6e887ad0b6d4`.
- آزمون اختصاصی `tests/decision-support-v129.test.cjs` SHA `9b14b7da0889c561e59b7ad0e234a7b143a21cac` دارای ۳۰ سناریو است؛ در run `49253196348`، job smoke، هر ۳۰ مورد اجرا و موفق شدند. سبز بودن این suite به معنی پوشش مبنای قیمت نیست.
- یافته: loader تاریخچه را با `pClosing`، تاریخ، `tradeActivity` و `insCode` منتشر می‌کند، اما raw/adjusted basis یا مدرک attestation ندارد. موتور `analyze` و `decisionPlan` این وضعیت را بررسی نمی‌کنند.
- شاهد مستقیم: تست موجود high-score/breakout، تاریخچه ساختگی بدون metadata مبنای قیمت را تحلیل می‌کند و برای RSI=60، `ENTRY_CANDIDATE` با score=100 را انتظار دارد؛ در CI run بالا با `ok 27` اجرا شد.
- این نقص می‌تواند داده فاقد مبنای قیمت تأییدشده را به candidate و سطوح stop/target تبدیل کند. تطبیق شناسه، تازگی و tradeActivity جایگزین attestation basis نیستند.
- PR #164 بدون بازبینی مستقل نباید cherry-pick/merge شود؛ وضعیت قبلی آن شاخه stale و trust-key registry خالی بود. مرجع/سازوکار attestation مورد اعتماد نیازمند تصمیم مالک است؛ هیچ کلید خصوصی یا secret درخواست نشود.
- تا تعیین و اعتبارسنجی trust anchor، خروجی مبتنی بر history با basis نامعلوم نباید score، candidate، stop، target یا برنامه ورود/خروج قابل اقدام تولید کند. مسیر امن fail-closed است.
- آزمون‌های بعدی باید فقط شکاف basis و انتقال metadata را هدف بگیرند؛ تست‌های موفق قبلی تصمیم‌یار تکرار نشوند.
- این یافته در ماژول #3 است و وضعیت NO-GO کل محصول را تقویت می‌کند؛ هیچ release dispatch انجام نشود.


## ۱۲. Snapshot پس از ادغام اصلاحات — ۱۴ دسامبر ۲۰۲۶

### وضعیت main
- HEAD: 1fd7ee8679af8efe40120e4df864bc9ebea49bbf.
- PR #281 (حجم معامله/همگام‌سازی)، #282 (CSV)، #283 (غربالگر)، #285 (CODAL safety) و #287 (fail-closed price basis) ادغام شده‌اند.
- PR #284 آموزش نیز قبلاً ادغام شده و پذیرش آن بسته است.
- PR #279 به‌عنوان آزمون قدیمی و superseded توسط PR #281 بسته شد.
- PR #278 مستندات روی همین HEAD rebase می‌شود.
- پس از ادغام PR #287، ۱۶/۱۶ workflow روی main موفق شدند؛ پس از ادغام PR #281 نیز ۱۶/۱۶ workflow موفق شدند.
- پس از ادغام PR #283، ۱۶ workflow / ۱۷ job در اجرای PR موفق شدند؛ اجرای push روی HEAD جدید در حال تکمیل است.

### شواهد ماژول‌های اصلاح‌شده
- ماژول ۱ غربالگر: ۱۶ workflow / ۱۷ job؛ ۷۰/۷۰ آزمون در شش suite مرتبط؛ browser PASS برای ۱/۲/۸ نماد، mixed failure، HTTP/network errors، retry، عدم تغییر holdings و حفظ fail-closed basis.
- ماژول ۳ تصمیم‌یار: گیت fail-closed در main فعال؛ ۶۶/۶۶ آزمون مرتبط در PR #287؛ server ledger و fixed evaluator نیز PASS. آزمون‌های مثبت فقط از verifier ساختگی در fixture استفاده می‌کنند.
- ماژول ۵ ورود CSV: PR #282 merged؛ parser ۸/۸، security ۶/۶، race ۱۱/۱۱.
- ماژول ۸ CODAL: PR #285 merged؛ LetterSerial/TracingNo تفکیک، duplicate-source block و DPS reconciliation gate. UI هنوز evidence کامل reconciliation را فراهم نمی‌کند.
- ماژول ۱۲ حجم معامله: PR #281 merged؛ ۱۶/۱۶ position-size tests، exact BigInt reference model.
- ماژول ۱۳ watchlist: PR #281 merged؛ ۱۹/۱۹ runtime suite، helperها ۷/۷؛ پذیرش دستگاه واقعی هنوز لازم است.

### وضعیت بازار و CODAL
- Market after-close run 49276422361: UNVERIFIED_HISTORY_NOT_PUBLISHED؛ quote روز 20261214 جدیدتر از آخرین history روز 20261213 است.
- Gateway رسمی TSE: UNVERIFIED_NETWORK با UND_ERR_CONNECT_TIMEOUT.
- CODAL direct browser-origin: DIRECT_CODAL_BROWSER_TIMEOUT.
- CODAL browser fallback به TSETMC: UNVERIFIED_BROWSER_FALLBACK؛ timeout/failed fetch.
- Worker/D1 offline dry-run و ۲۷ آزمون API موفق‌اند؛ این موفقیت‌ها اتصال زنده CODAL را اثبات نمی‌کنند.
- PWA public deployment smoke موفق شد؛ فایل‌های منتشرشده روی HTTPS قابل دسترسی‌اند، اما پذیرش دستگاه واقعی انجام نشده است.

### تصمیم درباره مرجع مبنای قیمت
- مستندات فنی عمومی TSETMC endpoint GetPriceAdjustList و فیلدهای pClosing و pClosingNotAdjusted را نشان می‌دهند.
- بررسی فنی مستقل، پوشش رویدادهای تعدیل این endpoint را کامل و certified نمی‌داند؛ بخشی از رویدادها ممکن است جا بیفتد.
- این endpoint به‌تنهایی trust anchor کافی نیست؛ باید با رویدادهای افزایش سرمایه، سود نقدی و داده رسمی ناشر cross-check شود.
- تصمیم محافظه‌کارانه: هیچ verifier تولیدی را حدس نمی‌زنیم؛ گیت fail-closed حفظ می‌شود.

### بسته انتشار
- آخرین نسخه امضاشده: 1.0.4 / Version Code 5.
- نسخه هدف: 1.0.5 / Version Code 6.
- هیچ build امضاشده 1.0.5 و هیچ workflow تولیدی دستی اجرا نشده است.
- APKهای Android در CI فقط debug/test-only هستند.

### کارهای باز مالک
1. تأیید و بررسی انسانی اسناد CODAL و ارقام مالی؛ OCR به‌تنهایی کافی نیست.
2. پذیرش واقعی روی گوشی: همگام‌سازی هشدار، صدای هشدار، اعلان‌ها، دسترس‌پذیری و حفظ داده.
3. تطبیق quote/history برای هر نماد واقعی، جداگانه.
4. ارائه/تأیید مرجع مبنای قیمت فقط در صورت شواهد کامل و مستقل؛ تا آن زمان موتور بسته می‌ماند.
5. پس از بسته‌شدن گیت‌ها، اجرای دستی workflow تولیدی برای 1.0.5 / Code 6.

**تصمیم فعلی انتشار: NO-GO.**


---

## ۱۳. Snapshot نهایی پس از PR #288 و ممیزی Workflowها — ۱۴ دسامبر ۲۰۲۶

این بخش مبنای جاری است و snapshotهای قبلی فقط سوابق تاریخی commitهای خودشان هستند.

### وضعیت جاری مخزن
- Repository: Raminhashemi1/sahamban
- Branch: main
- HEAD: 6f00db3a6b8b37259fdb8c400b73a198df76100a
- code baseline مورد ممیزی: 1fd7ee8679af8efe40120e4df864bc9ebea49bbf
- docs PR #278 با commit 08192dd224524b414afe55e4c70e6fce97efdeb5 ادغام شد.
- PR #288 با commit 6f00db3a6b8b37259fdb8c400b73a198df76100a ادغام شد؛ فقط regression test برای homepage پیش‌فرض Android اضافه کرد.
- PR #281، #282، #283، #285 و #287 نیز ادغام شده‌اند.
- PR #284 آموزش قبلاً ادغام و پذیرفته شده است.
- PR #289 نقشه جامع ماژول/آزمون/Workflow است؛ branch آن روی main جاری بازسازی می‌شود.
- PR #279 و PRهای تکراری/قدیمی مرتبط با اصلاحات ادغام‌شده بسته شده‌اند؛ commitها و history آن‌ها در GitHub حفظ است.

### موجودی و traceability
- ۱۶ ماژول نسخه اول در module hub.
- پوشه tests: ۱۷۰ ورودی شامل ۱۶۷ test/script و ۳ fixture.
- پوشه .github/workflows: ۲۸ workflow.
- سند MODULE-TEST-WORKFLOW-MAP-2026-12-14.md برای هر ۱۶ ماژول، testهای اصلی، workflowها، triggerها و commandهای واقعی ۲۸ YAML را ثبت می‌کند.
- command inventory همه workflowها را بررسی می‌کند؛ با این حال هر test file که در فرمان‌های workflow نام برده نشده، CI-executed تلقی نمی‌شود. حضور فایل در tests/ به‌تنهایی PASS نیست.

### CI commit-specific
- main code baseline 1fd7ee8: ۱۶/۱۶ workflow SUCCESS.
- docs merge 08192dd: ۱۱/۱۱ workflow SUCCESS.
- PR #283 rebased: ۱۶ workflow / ۱۷ job SUCCESS؛ شش suite مرتبط ۷۰/۷۰.
- PR #288 Android homepage test: ۱۴/۱۴ workflow runs SUCCESS.
- main push پس از PR #288 روی HEAD 6f00db3: ۱۲/۱۲ workflow SUCCESS.
- این شمارش‌ها مربوط به commitهای مختلف‌اند؛ با هم جمع نمی‌شوند.

### شواهد ماژول‌های اصلاح‌شده
- ماژول ۱ غربالگر: PR #283 merged؛ ۷۰/۷۰ suite مرتبط؛ browser batchهای ۱/۲/۸، mixed failure، HTTP/network، retry، عدم تغییر holdings و حفظ fail-closed basis PASS.
- ماژول ۲ آموزش: PR #284 merged و پذیرش ثبت‌شده؛ تکرار آزمون فصل‌ها ممنوع مگر تغییر کد/شرط.
- ماژول ۳ تصمیم‌یار: PR #287 merged؛ گیت fail-closed فعال؛ بدون verifier مستقل هیچ score/candidate/stop/target/ranking یا بازده تاریخی تولید نمی‌شود.
- ماژول ۴ سبد/Android: lifecycle و backup synthetic PASS؛ PR #288 homepage default regression PASS؛ نصب/پذیرش واقعی گوشی همچنان مالک.
- ماژول ۵ CSV: PR #282 merged؛ parser ۸/۸، security ۶/۶، race ۱۱/۱۱.
- ماژول ۸ CODAL: PR #285 merged؛ LetterSerial/TracingNo تفکیک، duplicate-source block و DPS gate؛ UI هنوز reconciliation کامل DPS را فراهم نمی‌کند.
- ماژول ۱۲ حجم معامله: PR #281 merged؛ ۱۶/۱۶ position-size؛ exact BigInt/safe integer.
- ماژول ۱۳ watchlist: PR #281 merged؛ ۱۹/۱۹ runtime suite؛ پذیرش دستگاه واقعی هنوز لازم است.

### آخرین شواهد زنده
- Market after-close run 49278749283: UNVERIFIED_HISTORY_NOT_PUBLISHED؛ quote=20261214، history=20261213؛ WebGW رسمی UNVERIFIED_NETWORK با UND_ERR_CONNECT_TIMEOUT.
- CODAL monitor run 49278749430: اتصال سند/transport با UNVERIFIED_NETWORK و DNS EAI_AGAIN؛ final acceptance BLOCKED_EXTERNAL_EVIDENCE.
- CODAL Worker run 49278749441: آزمون‌های API موفق؛ transport رسمی UNVERIFIED_NETWORK؛ direct browser DIRECT_CODAL_BROWSER_TIMEOUT و fallback UNVERIFIED_BROWSER_FALLBACK.
- PWA public deployment smoke موفق است؛ این موضوع پذیرش Android فیزیکی نیست.
- Android APKهای CI debug/test-only هستند؛ PR #288 فقط URL پیش‌فرض را regression-test می‌کند.

### پاک‌سازی شاخه‌های تکراری/خارج از scope
- PRهای #153/#154/#155، #156، #157، #158/#159/#160/#161/#162، #164، #263، #279، #137/#139 و #224 به‌عنوان superseded/diagnostic-only بسته شدند.
- PRهای #221/#222 به‌عنوان قابلیت‌های خارج از v1 بسته شدند.
- شاخه‌های CODAL fallback/attachment/native probe و XLSX draft برای بررسی بعدی حفظ شده‌اند، اما به release line ادغام نشده‌اند.

### بسته انتشار و تصمیم
- آخرین نسخه امضاشده: 1.0.4 / Version Code 5.
- نسخه هدف: 1.0.5 / Version Code 6.
- هیچ build امضاشده 1.0.5 و هیچ workflow تولیدی دستی اجرا نشده است.
- گیت مبنای قیمت تاریخچه، تأیید اصل CODAL، reconciliation سهام روز ثبت برای DPS، تطبیق quote/history و پذیرش دستگاه واقعی همچنان بازند.
- **NO-GO** پابرجاست؛ هیچ release dispatch یا ارسال فروشگاهی انجام نشود.


---

## ۱۴. Snapshot تکمیلی پس از بررسی مصرف‌کنندگان تاریخچه — ۱۴ دسامبر ۲۰۲۶

- `main` اکنون روی `6f00db3a6b8b37259fdb8c400b73a198df76100a` است؛ این commit فقط آزمون wrapper اندروید را اضافه کرده و منطق runtime را تغییر نداده است.
- در بازبینی عمیق‌تر ماژول‌های ۶، ۷ و ۱۵ مشخص شد که علاوه بر ماژول تصمیم‌یار، UI تحلیل تکنیکال و چند خروجی تاریخی موتور ریسک نیز تاریخچه `pClosing` را بدون فراخوانی گیت مستقل مبنای قیمت مصرف می‌کردند.
- PR #290 برای مسدودسازی fail-closed این مصرف‌کنندگان باز است؛ تا زمان سبزشدن آزمون‌ها و ادغام آن، این نقص را «رفع‌شده» محسوب نکنید.
- هیچ verifier یا trust anchor تولیدی تعریف نشده است. در نتیجه محاسبات SMA/RSI/MACD، بازده تاریخی، drawdown، correlation، scorecard، stress/Monte Carlo، وزن تخصیص و هشدارهای مبتنی بر بازده تاریخی باید تا تأیید مستقل مبنای قیمت مسدود بمانند.
- محاسبات مبتنی صرف بر `qTotCap` (ارزش معاملات) از مبنای raw/adjusted `pClosing` استفاده نمی‌کنند؛ آن‌ها جداگانه و با برچسب محدودیت داده باقی می‌مانند.
- **NO-GO** برای 1.0.5 / Version Code 6 پابرجاست.
