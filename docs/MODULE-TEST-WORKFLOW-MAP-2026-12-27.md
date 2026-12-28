# ماتریس جاری ۱۶ ماژول سهمینو — بازبینی ۲۸ دسامبر ۲۰۲۶

## مبنا و روش بازبینی

- مخزن: `Raminhashemi1/sahamban`
- مبنای دقیق: `main` در SHA `99dc49dbe99e98d19ae3728a44f5b998ca828700`، پس از ادغام PRهای #356 و #357.
- ماتریس قبلی: `docs/MODULE-TEST-WORKFLOW-MAP-2026-12-25.md`؛ این سند snapshot نرم‌افزاری main در ۲۷ دسامبر و نتیجه آزمون‌ها و اصلاحیه‌های ۲۸ دسامبر را ثبت می‌کند.
- در snapshot جاری، هشت فایل نسبت به مبنای قبلی ماتریس تغییر کرده‌اند؛ این تغییرات به workflow، تست‌ها، helper و مستندات ماژول ۱۱ و به‌روزرسانی همین ماتریس محدودند؛ کد ماژول‌های دیگر در این بازه تغییر نکرده است.
- فایل تست موجود به‌تنهایی PASS نیست؛ فقط اجرای موفق همان فایل روی همان HEAD در Run مشخص، شاهد PASS محسوب می‌شود.
- `COMPLETE_WITH_RESTRICTIONS`: دامنه نرم‌افزاری پذیرفته شده، اما محدودیت داده/دستگاه/منشأ مشخص دارد.
- `INCOMPLETE`: شکاف نرم‌افزاری قابل توسعه در main باقی است.
- `OWNER/LIVE-EVIDENCE REQUIRED`: ادامه پذیرش به داده زنده، سند رسمی، دستگاه واقعی یا اقدام مالک وابسته است.

## خلاصه وضعیت

| وضعیت | تعداد |
|---|---:|
| COMPLETE | ۰ |
| COMPLETE_WITH_RESTRICTIONS | ۱۲ |
| INCOMPLETE | ۲ |
| OWNER/LIVE-EVIDENCE REQUIRED | ۲ |
| مجموع | ۱۶ |

## شواهد CI روی HEAD دقیق main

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

## ماتریس ۱۶ ماژول

| # | ماژول | وضعیت | شواهد نرم‌افزاری main | گیت/کار باقی‌مانده |
|---:|---|---|---|---|
| ۱ | جست‌وجوی نمادهای جدید | COMPLETE_WITH_RESTRICTIONS | `external-screener-v130`، آزمون‌های exact/ambiguous و Browser؛ smoke و WebKit. | صحت منبع زنده و تعمیم داده به تمام نمادها تأیید نشده است. |
| ۲ | آموزش کامل سهمینو | COMPLETE_WITH_RESTRICTIONS | `learning-v128` و `module-hub-v87`؛ پذیرش مالک برای ۱۵ فصل ثبت شده است. | TalkBack و دسترس‌پذیری native روی دستگاه‌های هدف جداگانه تأیید نشده‌اند. |
| ۳ | دستیار تصمیم‌گیری خرید و فروش | COMPLETE_WITH_RESTRICTIONS | `decision-support-v129`، prospective ledger، fixed-rule evaluator، ranking، signal audit و temporal holdout؛ پذیرش نهایی در `docs/MODULE-3-FINAL-ACCEPTANCE-2026-12-24.md`. | SAFE-MODE پذیرفته است؛ adjusted-price attestation، total-return و سیگنال قابل اقدام Production مجاز نیستند. |
| ۴ | سبد من | COMPLETE_WITH_RESTRICTIONS | lifecycleهای ۲۰/۱۰۰ دارایی، editing، undo، backup، holdings UI و Browser/WebKit proxy. | پذیرش روی گوشی مالک و هم‌ترازی داده واقعی باز است؛ fixture مصنوعی پذیرش سبد واقعی نیست. |
| ۵ | ورود دارایی‌ها | COMPLETE_WITH_RESTRICTIONS | CSV parser، security، race، bulk transfer و safe amount tests در main و smoke. | فایل واقعی همه کارگزاری‌ها جداگانه پذیرفته نشده است. |
| ۶ | ریسک سبد | COMPLETE_WITH_RESTRICTIONS | professional risk، allocation، NAV، نقدشوندگی، تمرکز و quote-basis tests. | خروجی واقعی به quote/NAV هم‌هویت، تازه و تأییدشده وابسته است. |
| ۷ | تحلیل تکنیکال | COMPLETE_WITH_RESTRICTIONS | technical indicators، selector bridge، market history و freshness tests. | verifier مستقل raw/adjusted basis هنوز گیت است؛ تاریخچه فاقد attestation نباید خروجی قابل اقدام بسازد. |
| ۸ | جست‌وجو و بررسی بنیادی CODAL | INCOMPLETE | `fundamental-evidence.js`، gate v150، trend v151، trend UI v151 و audit findings v159 در main؛ smoke روی HEAD فعلی موفق است. | تحلیل کامل صورت‌های مالی، پوشش کامل اقلام، valuation و peer comparison معتبر در main تکمیل نشده‌اند. PR #354 هنوز ادغام نشده؛ peer output باید غیرفعال بماند تا طبقه‌بندی رسمی و شرایط استفاده تأیید شود. |
| ۹ | ردیف‌های مالی CODAL | INCOMPLETE | source rows v139، XLSX preview v141، XLSX match v142 و audit review v159؛ provenance سلول/صفحه و پنج ردیف نقدینگی در main. | اصل سند رسمی، نسخه اصلاحی و صحت ارقام ناشر نیازمند احراز مستقل و بررسی انسانی‌اند. OCR/hash محلی جایگزین این گیت نیست. |
| ۱۰ | اصل سند CODAL | OWNER/LIVE-EVIDENCE REQUIRED | original intake v138، official document v143، PDF preview/OCR، audit recheck و final acceptance tests؛ privacy guard در CI. | اصل سند، attachment، نسخه اصلاحی و منشأ رسمی باید با شواهد رسمی تأیید شوند؛ TSETMC mirror منبع رسمی CODAL نیست. |
| ۱۱ | اطلاعات بورس | OWNER/LIVE-EVIDENCE REQUIRED | market symbol/validation/connectivity، freshness/date، capture helper، recheck و trigger-policy tests؛ workflow `codal-iran-relay-pilot.yml`. | تلاش یگانه ۲۸ دسامبر در گیت privacy متوقف شد؛ retry ممنوع. دریافت/تطبیق واقعی داده، مقصد خصوصی قابل استفاده، توقف و تأیید `scale=0` در اجرای آینده و پذیرش Android همچنان بازند. |
| ۱۲ | محاسبه حجم معامله | COMPLETE_WITH_RESTRICTIONS | `position-size-safe-numbers-v280` و smoke؛ محاسبات exact BigInt/safe integer. | پذیرش نهایی دستگاهی و حالت‌های واقعی کاربر جداگانه لازم است. |
| ۱۳ | هشدار چندنمادی | COMPLETE_WITH_RESTRICTIONS | watchlist sync، partial sync، check-all runtime و Browser/Android proxy tests. | پذیرش روی گوشی مالک و منبع زنده جداست. |
| ۱۴ | هشدار قیمت | COMPLETE_WITH_RESTRICTIONS | field-alert، quote/history/freshness و Browser alert/voice tests. | پذیرش دستگاهی جداست؛ اعلان پس‌زمینه/native در این ماتریس ادعا نشده است. |
| ۱۵ | کنترل ریسک پیشرفته | COMPLETE_WITH_RESTRICTIONS | professional risk v49 و آزمون‌های NAV، نقدشوندگی، تمرکز، گردش و داشبورد. | اعتبار خروجی به کیفیت، تازگی و مبنای داده ورودی محدود است. |
| ۱۶ | تاریخچه بازار | COMPLETE_WITH_RESTRICTIONS | `market-history-analysis-v1`، parser tests، Browser test و market-data-quality integration؛ پذیرش نرم‌افزار آفلاین در `docs/MODULE-16-SOFTWARE-ACCEPTANCE-CLOSURE-2026-12-22.md`. | گپ منشأ/حقوقی raw و adjusted و پذیرش APK فیزیکی، خارج از پذیرش نرم‌افزار آفلاین و همچنان باز هستند. |

## ماژول ۱۱ — پنجره یکتای ۲۸ دسامبر

- Workflow: `.github/workflows/codal-iran-relay-pilot.yml`؛ وضعیت GitHub: `active`.
- پنج tick زمان‌بندی‌شده تهران: ۱۰:۰۰، ۱۰:۱۵، ۱۰:۳۰، ۱۰:۴۵ و ۱۱:۰۰ در ۲۸ دسامبر ۲۰۲۶. این پنج tick برای تحمل تأخیر/حذف schedule هستند؛ گیت dedupe فقط یک شروع مجاز `egress-test` را می‌پذیرد.
- پنج GET ثابت capture: `instrument`، `daily-20261228`، `quote`، `marketwatch-session` و `trades-current`؛ helper در main با SHA `8075cc5231bfa091bfab5eadd1bc49c25fe2e876` ثبت شده است.
- guard تاریخ تهران را به `2026-12-28` محدود می‌کند؛ `nextSessionWindowOpen()` و معیارهای session باید برقرار باشند.
- dedupe فقط شروع واقعی job با نام `egress-test` را تلاش مصرف‌شده می‌شمارد؛ workflow queued یا job شروع‌نشده به‌تنهایی capture را مصرف نمی‌کند. پس از شروع یک job، tick بعدی نباید capture را تکرار کند.
- fallback دستی فقط پس از ۱۱:۱۰ تهران، در همان تاریخ، از `main`، توسط مالک `Raminhashemi1` و با عبارت دقیق `RUN_FOLAD_LIVE_NEXT_SESSION_20261228_MANUAL_FALLBACK` مجاز است؛ همان dedupe مشترک را رعایت می‌کند.
- هیچ‌یک از پنج tick ثبت نشد. مالک در ساعت ۱۱:۱۶:۲۳ تهران اجرای دستی `52250650193` را آغاز کرد. Job `egress-test` شماره `161580953841` در ۱۱:۱۶:۳۳ شروع شد و در گیت privacy با `UNCLASSIFIED_CODAL_MODE_FORBIDDEN` برای `foladnextsession28` متوقف شد. تأیید مالک و dedupe موفق بودند؛ Liara شروع نشد، هیچ GET بازار انجام نشد و هیچ artifact ثبت نشد. توقف/scale-zero در این اجرا skipped بود؛ وضعیت مستقل فعلی Liara تأیید نشده است. تلاش یگانه مصرف شده و retry یا dispatch مجدد برای ۲۸ دسامبر ممنوع است.
- معیار پذیرش: هویت دقیق فولاد/InsCode، رکورد روز ۲۸ دسامبر، quote تازه با زمان واقعی معامله، تطبیق قیمت/زمان با داده روز و معامله، ثبت artifact و payloadها و hashها؛ پس از هر تلاش توقف app و تأیید مستقل `scale=0` الزامی است.
- پذیرش فیزیکی Android فقط پس از عبور گیت سرور و فقط یک بار انجام شود. CI، workflow success یا نتیجه transport قبلی جایگزین این پذیرش نیست.

## وضعیت PRهای مرتبط با فاز A تا ۲۸ دسامبر

| PR | وضعیت فعلی | اختلاف/هم‌پوشانی با main | تصمیم |
|---|---|---|---|
| #356 | MERGED | merge commit `8f7b4f8caae702d3c2def58be123db2b7425fdac` | زمان‌بندی پنج‌تیکی، گارد تاریخ و fallback ماژول ۱۱ در main است. |
| #357 | MERGED | merge commit `99dc49dbe99e98d19ae3728a44f5b998ca828700` | اصلاح YAML description parser و smoke regression در main است. |
| #354 | OPEN / DRAFT | Head `36d8bf2caf77a4b4d685132612fc3586b2a3b408`؛ 447 commit جلو؛ 63 فایل. CI دقیق HEAD: **۲۴ موفق، ۴ skipped عمدی، صفر شکست و صفر pending**؛ smoke، browser، WebKit mobile، local PDF OCR، Android debug APK، PWA inventory و audit-review XLSX provenance موفق‌اند. | candidate یکپارچه ۸/۹ و candlestick؛ مسیر exact BigInt اکنون در گیت و صفحه بنیادی فقط به‌صورت preview review-only متصل است. هیچ پذیرش مستقل CODAL/OHLCV/دستگاه واقعی مالک یا merge انجام نشده است. |
| #359 | OPEN / DRAFT | Head `196f9d2b825ff598392b51a5a98edf6cef8d7397`؛ ۴ فایل؛ CI: ۱۴ موفق، ۳ skipped، صفر شکست/pending؛ suite امنیتی ۱۰/۱۰. | طبقه‌بندی ۲۳ mode و ذخیره raw بازار فقط در مخزن خصوصی؛ انتقال خصوصی هنوز پیاده‌سازی نشده است. |
| #360 | OPEN / DRAFT | Head `fcef7547035501806c7f94c663ad52c02628b41f`؛ یک فایل؛ CI: ۱۵ موفق، ۱ skipped، صفر شکست/pending. | retention سه APK خودکار TEST-ONLY از ۷ به ۳ روز؛ دستی ۷ روز. هیچ فایل موجود حذف نشده؛ سهمیه فعلی آزاد نشده است. |
| #340 | OPEN / DRAFT | ۳ فایل مستنداتی؛ ۳۴ commit جلو و ۲ عقب؛ base قبلی `327ddd92...`. | فقط gap analysis و مستندات؛ با snapshot جاری تطبیق داده شود و بدون بازبینی merge نشود. |
| #353 | OPEN / DRAFT | از ۲۰ فایل، ۱۹ فایل با #354 مشترک است. | تغییرات کد با candidate #354 هم‌پوشانی دارد؛ جداگانه merge نشود. یادداشت overlap ثبت شده است. |
| #355 | OPEN / DRAFT | هر ۶ فایل تغییرکرده در #354 نیز حضور دارند؛ اصلاح valuation quote gate در یادداشت #354 port شده است. | جداگانه merge نشود؛ یادداشت overlap ثبت شده است. |

در candidate PR #354 تعداد ۴۰ نام فیلد evidence (نه ۴۰ نسبت مشتق‌شده) و ۱۵ شناسه الگوی کندلی گزارش شده است؛ این‌ها قابلیت main محسوب نمی‌شوند. کنترل پوشش PDF نیازمند رکورد معتبر و یکتا برای همه صفحات است؛ OCR صفحه کم‌متن را هدف می‌گیرد و خروجی کوتاه/خالی را ناقص نگه می‌دارد. در هر صفحه حداکثر یک رکورد اصلی ثبت می‌شود و لایه متن قبلی جداگانه حفظ می‌شود. آستانه‌های ۶۰/۲۰ نویسه فقط heuristic پوشش‌اند. سقف ۴۰۰ نامزد، ۶۰۰٬۰۰۰ نویسه و پوشش صفحه‌ها حفظ شده است. XLSX بیش از ۲۰ کاربرگ با WORKSHEET_LIMIT_EXCEEDED رد می‌شود؛ سلول خالی به‌تنهایی truncation نیست و shared formula/self-closing/cached formula برای تطبیق مالی پذیرفته نمی‌شود. تطبیق عنوان و مبلغ در یک ردیف الزامی است. مبلغی که پس از تبدیل به ریال safe integer نباشد رد می‌شود. کنترل تاریخ برای ۱۵ قلم ترازنامه‌ای measurement_date برابر period_end و برای اقلام افتتاحیه برابر period_start را الزام می‌کند. نسخه‌های جاری در PR #354: source rows v139.24، XLSX preview v141.10، matcher v142.6، fundamental evidence v150.24، OCR v156.5، audit review v159.17، findings gate v159.4، disclosure v163.2، original intake v138.6، debt-document-intake v1.5، debt risk v1.4، debt stress v1.5، decision UI v129.51 و fundamental gate v150.8، PWA cache sahamban-static-v150-171. این تغییرات هنوز در main نیستند. مسیر exact preview فقط وقتی فعال می‌شود که تنها خطای evidence برابر UNSAFE_NORMALIZED_FINANCIAL_AMOUNT باشد؛ ورودی باید عدد صحیح امن در واحد گزارش‌شده باشد. خروجی BigInt به رشته و کسر دقیق JSON-safe تبدیل می‌شود. preview به audit-row gate، valuation یا debt stress وصل نیست و `financialRatios` legacy همچنان null و ورود/معامله مسدود می‌ماند؛ مبالغ اعشاری در این مسیر هنوز پشتیبانی نمی‌شوند. P/E، P/B و P/S تا quote مستقل و price-basis attestation withheld می‌مانند؛ peer output تا احراز طبقه‌بندی رسمی و شرایط reuse خاموش است؛ منبع/مجوز OHLCV، نهایی‌سازی تقویم تهران و هشدارها باز هستند.

## پذیرش واقعی ماژول‌های ۸ و ۹ — هدف منتخب مالک

مالک انتخاب نماد را واگذار کرد؛ فولاد مبارکه اصفهان (فولاد) برای پذیرش واقعی انتخاب شده است. اطلاعیه سالانه ۱۴۰۴/۱۲/۲۹ حسابرسی‌شده با شناسه رهگیری 1574326 و اطلاعیه شش‌ماهه ۱۴۰۵/۰۶/۳۱ شرکت اصلی، حسابرسی‌نشده، با شناسه 1612323 به‌عنوان نامزد بررسی شناسایی شدند؛ اطلاعات شناسایی و لینک‌ها در PR #354 ثبت شده‌اند. این دو دامنه نباید مخلوط شوند. گزارش‌های زیرمجموعه نباید بر اساس نماد به شرکت اصلی نسبت داده شوند.

فیلتر نام حقوقی در جست‌وجو در صورت ارائه نام موردانتظار، نام متفاوت/فاقد نام را رد می‌کند. فراداده نام اعلامی از انتخاب اطلاعیه در بسته‌های ردیف Excel، یافته PDF، بررسی حسابرس و ورودی دروازه بنیادی حفظ می‌شود؛ تطبیق نام و دامنه اعلامی فقط consistency check است، نه احراز مستقل محتوای سند. بسته‌های legacy فاقد نام در محدوده review-only باقی می‌مانند. اصل PDF/XLSX هنوز دریافت و مستقل هش/تطبیق نشده و ارقام منبع ثانویه به‌عنوان شاهد پذیرفته نشده‌اند. شواهد مستقل منشأ، هویت ناشر در محتوای اسناد، دوره/دامنه، سلول/صفحه و مبالغ، به‌علاوه دستگاه واقعی و گیت‌های بازار همچنان لازم‌اند. گزارش بانک ونوین در انتهای این سند فقط بررسی مقدماتی قبلی است و هدف پذیرفته‌شده فعلی نیست.

### محدودیت دامنه اعداد بزرگ در پذیرش فولاد

بازبینی مستقل HEAD 21ef156 نشان داد checkFinancialEvidence پس از تبدیل به IRR، سقف Number.MAX_SAFE_INTEGER (9,007,199,254,740,991 ریال، حدود 900.72 همت) را الزام می‌کند. این گارد درست fail-closed است، اما برای صورت‌های مالی گروه‌های بزرگ محدودیت پوشش ایجاد می‌کند. نمونه مصنوعی در واحد MILLION_IRR: 9007199254 پذیرفته شد؛ 9007199255 و 9580000000 با UNSAFE_NORMALIZED_FINANCIAL_AMOUNT رد شدند. سپس موتور preview مستقل BigInt پیاده‌سازی و در commit `17198dba` آزمون شد؛ در commit `36d8bf2` فقط وقتی خطای precision تنها خطای evidence باشد، از همان گیت بنیادی و صفحه UI قابل نمایش شد. آزمون‌های synthetic برای 958 همت، حفظ اختلاف یک‌واحدی، عدم نمایش preview در حضور خطای هویت سند، و مسدودماندن ورود/معامله موفق‌اند. مسیر فعلی فقط اعداد صحیح امن در واحد گزارش‌شده را می‌پذیرد؛ decimal، ارزش‌گذاری، debt stress و اتصال به audit-row gate هنوز پشتیبانی نمی‌شوند. منبع ثانویه گزارش تلفیقی 1404 فولاد، جمع دارایی‌ها را حدود 958 همت نمایش می‌دهد؛ این مبلغ دقیق یا منشأ آن مستقلاً احراز نشده است.

منبع ثانویه Fundai برای شش‌ماهه 1405 دو ردیف متفاوت EPS پایه 308 و سود خالص هر سهم 306 ریال نمایش می‌دهد؛ این دو را نباید یکی فرض کرد. با سود خالص 591629286 میلیون ریال و سرمایه پایان دوره 1935000000 میلیون ریال، فرض ارزش اسمی 1000 ریال و تعداد سهام پایان دوره، محاسبه تشخیصی 305.7516 ریال می‌دهد؛ این فرض جایگزین میانگین موزون سهام از سند اصلی نیست. منابع ثانویه صرفاً سرنخ: https://fundai.ir/company/foulad/report/income-statement و صفحه گزارش سالانه در boorsi.net (رهگیری 1574326). درخت مخزن روی HEAD دقیق فاقد فایل PDF/XLSX/XLS بود؛ شواهد تاریخی سرمایه/سود نقدی جایگزین دو اطلاعیه منتخب نیستند. پیش‌نمایش BigInt فقط امکان محاسبه دقیق روی ورودی‌های ساختگی/کاربر را می‌دهد و اصالت سند یا صحت رقم را ثابت نمی‌کند. اصل PDF/XLSX دو اطلاعیه منتخب فولاد هنوز در مخزن موجود نیست؛ شواهد تاریخی سرمایه/سود نقدی جایگزین آن‌ها نیستند.

## مانع ذخیره‌سازی خصوصی — ۲۸ دسامبر

مالک استفاده از مخزن خصوصی موجود را برای شواهد خام تأیید کرد. در شاخه مستقل آزمایشی، ساخت پنج fixture و کنترل SHA-256 و رد فایل ناقص/اضافی/دست‌کاری‌شده موفق بود، اما upload در Run `52254213955` با `Artifact storage quota has been hit` شکست خورد؛ دانلود اجرا نشد. هیچ داده بازار یا credential منتقل نشد. طبق تصویر Billing مالک، سهمیه storage مصرف شده و مبلغ قابل پرداخت در زمان بررسی صفر است. وضعیت سهمیه در شروع ژانویه باید دوباره تأیید شود؛ تاریخ بازنشانی به معنی تضمین ظرفیت نیست. حذف artifact، تغییر Billing یا انتشار raw در مخزن عمومی مجاز نیست.

## ترتیب ادامه کار

۱. ماژول ۱۱: تلاش ۲۸ دسامبر مصرف شده است؛ هیچ retry. ابتدا ظرفیت واقعی GitHub، round-trip ذخیره خصوصی با fixture، پیاده‌سازی و بازبینی مسیر خصوصی، مجوز استفاده از داده، تقویم و زمان جلسه، و مجوز تاریخ جدید مالک تأیید شود. تنها پس از این گیت‌ها یک تلاش زنده جدید با dedupe و تأیید توقف Liara طراحی شود.
۲. فاز A: تکمیل بازبینی ماژول‌های ۸، ۹ و ۱۰ بر اساس main و اصل اسناد؛ فقط نقص نرم‌افزاری اثبات‌شده اصلاح شود.
۳. PR #354 همچنان Draft و ادغام‌نشده است. Head دقیق `36d8bf2caf77a4b4d685132612fc3586b2a3b408`، 447 commit جلو و صفر عقب از main؛ CI دقیق HEAD: **۲۴ موفق، ۴ skipped عمدی، صفر شکست و صفر pending**. مسیر BigInt فقط preview است و ورود/معامله همچنان مسدود است؛ decimal، valuation/debt-stress، اصالت مستقل اسناد و پذیرش Android واقعی بازند. بسته‌های legacy فاقد snapshot ردیف‌های بررسی‌شده نیازمند بررسی مجددند. PR #340 پس از همگام‌سازی و CI دقیق بازبینی شود؛ PRهای #353 و #355 به‌عنوان تغییرات هم‌پوشان جداگانه merge نشوند.
۴. پس از تعیین‌تکلیف فاز A، فاز B تحلیل بنیادی کامل و سپس فاز C کندل‌شناسی روزانه با هشدار فقط درون‌برنامه‌ای اجرا شود.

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
