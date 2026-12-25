# ماتریس جاری ۱۶ ماژول سهمینو — به‌روزرسانی ۲۵ دسامبر ۲۰۲۶

## مبنا و قاعده تفسیر

- مخزن: Raminhashemi1/sahamban
- main: 073f186f5d8e393ae8c06d9a765403a511d7b2b1
- PR331، PR332 و PR334 با روش merge و PR333 به‌صورت مستندات-only در main ادغام شده‌اند؛ تحلیل روند، نسبت‌های نقدینگی، حفظ provenance سلول‌های XLSX، اصلاح assertion نسخه asset در Smoke و snapshot ماتریس ۱۶ ماژول اکنون ثبت شده‌اند. پذیرش کامل ماژول تحلیل بنیادی و احراز اصل سند CODAL همچنان باز است.
- این سند وضعیت فعلی main را ثبت می‌کند و snapshot قدیمی MODULE-TEST-WORKFLOW-MAP-2026-12-14.md را برای تصمیم‌های جاری supersede می‌کند.
- وضعیت هر ماژول بر اساس کد و آزمون‌های قابل ردیابی، اسناد پذیرش، CI همان commit و گیت‌های بیرونی تعیین شده است.
- وجود فایل آزمون به معنی اجرای آن نیست؛ اجرای path-filtered/manual-only باید از run مشخص اثبات شود.
- COMPLETE_WITH_RESTRICTIONS یعنی دامنه نرم‌افزاری مصوب پذیرفته شده اما محدودیت مشخص دارد. INCOMPLETE یعنی شکاف نرم‌افزاری قابل توسعه باقی است. OWNER/LIVE-EVIDENCE REQUIRED یعنی ادامه پذیرش به داده زنده، سند رسمی یا اقدام مالک وابسته است.

## خلاصه وضعیت

| وضعیت | تعداد |
|---|---:|
| COMPLETE | ۰ |
| COMPLETE_WITH_RESTRICTIONS | ۱۲ |
| INCOMPLETE | ۲ |
| OWNER/LIVE-EVIDENCE REQUIRED | ۲ |
| مجموع | ۱۶ |

## شواهد CI روی main

پس از ادغام PR334، روی main با SHA `3c68aceb41eff39170d3601aa319e90bcb64655a` تعداد ۱۰ workflow رویداد push ثبت شد: **۹ موفق، صفر شکست، ۱ در حال اجرا**. آخرین مشاهده: ۲۵ دسامبر ۲۰۲۶.

| Workflow / run | وضعیت |
|---|---|
| Smoke tests — 51811810927 | SUCCESS؛ assertion قدیمی asset version اکنون اصلاح شده است |
| PWA asset inventory v125 — 51811810914 | SUCCESS |
| Professional Risk v49 Safety — 51811810908 | SUCCESS |
| Technical Indicators v50 Safety — 51811810885 | SUCCESS |
| 100-holding synthetic lifecycle v127 — 51811810881 | SUCCESS |
| Broker safe amounts v124 — 51811810843 | SUCCESS |
| 20-holding lifecycle v121 — 51811810830 | SUCCESS |
| Position size safe-number regression v280 — 51811810818 | SUCCESS |
| WebKit mobile acceptance proxy — 51811810823 | SUCCESS |
| Quote-basis and atomicity v122 — 51811810838 | IN_PROGRESS؛ هنوز نتیجه نهایی ثبت نشده است |

PR334 فقط یک assertion در `tests/codal-audit-findings-v157.test.cjs` را از asset `v159.0` به `v159.1` تغییر داد؛ هیچ runtime asset، `index.html`، `sw.js` یا تنظیم انتشار تغییر نکرد. CI خود PR پیش از merge برابر **۱۲/۱۲ موفق، صفر شکست، صفر pending** بود.

### تفسیر محدودیت CI

- Smoke عمومی پس از PR334 موفق شده و شکست stale assertion برطرف شده است.
- Quote-basis workflow هنوز در حال نصب Chromium برای آزمون mocked browser است؛ تا پایان آن PASS نهایی اعلام نمی‌شود.
- Android Debug APK و WebKit proxy پذیرش گوشی فیزیکی مالک یا TalkBack بومی را اثبات نمی‌کنند.
- هیچ‌یک از این workflowها quote زنده، اصالت سند CODAL یا صحت ارقام ناشر را تأیید نمی‌کند.
- ادغام PR334 فقط تغییر test-only داشت و deployment جدیدی را درخواست نکرد.
## ماتریس ۱۶ ماژول

| # | ماژول | وضعیت جاری | آزمون‌ها و مسیرهای اصلی main | گیت/کار باقی‌مانده |
|---|---|---|---|---|
| ۱ | جست‌وجوی نمادهای جدید | COMPLETE_WITH_RESTRICTIONS | external-screener-v130.test.cjs، external-screener-browser-v130.cjs؛ smoke-tests.yml، webkit-mobile-v106.yml | جست‌وجوی exact/ambiguous و ورودی ۱/۲/۸ نماد پوشش دارد؛ صحت منبع زنده و تعمیم داده به همه نمادها تأیید نشده است. |
| ۲ | آموزش کامل سهمینو | COMPLETE_WITH_RESTRICTIONS | learning-v128.cjs، module-hub-v87.test.cjs؛ smoke-tests.yml | پذیرش مالک برای ۱۵ فصل و مسیرهای اصلی ثبت شده؛ TalkBack و accessibility بومی جداگانه تأیید نشده‌اند. |
| ۳ | دستیار تصمیم‌گیری خرید و فروش | COMPLETE_WITH_RESTRICTIONS | decision-support-v129.test.cjs، portfolio-v61-candidate-failclosed.cjs، prospective-signal-ledger.test.cjs، fixed-rule-evaluator.test.cjs، signal-audit-v132.test.cjs، candidate-ranking-v133.test.cjs، temporal-holdout-v134.test.cjs؛ smoke-tests.yml | طبق MODULE-3-FINAL-ACCEPTANCE-2026-12-24.md، SAFE-MODE پذیرفته شده؛ adjusted-price attestation و سیگنال قابل اقدام Production مجاز نیست. live job طبق guard skipped است. |
| ۴ | سبد من | COMPLETE_WITH_RESTRICTIONS | holdings-lifecycle-v121.cjs، holdings-lifecycle-v127.cjs، portfolio-editing-lifecycle-v149.cjs، holdings-ui-matrix-v117.cjs، local-backup-v148.test.cjs، home-portfolio-v61-entry.test.cjs؛ holdings-lifecycle-v121.yml، holdings-lifecycle-v127.yml، portfolio-editing-lifecycle-v149.yml، smoke-tests.yml، webkit-mobile-v106.yml | چرخه مصنوعی ۲۰/۱۰۰ دارایی، ویرایش، حذف/undo، backup و UI proxy موفق‌اند؛ پذیرش دستگاه مالک و هم‌ترازی داده واقعی باز است. |
| ۵ | ورود دارایی‌ها | COMPLETE_WITH_RESTRICTIONS | broker-import-csv-parser-v147.test.cjs، broker-import-security-v145.test.cjs، broker-import-race-v146.test.cjs، broker-import-bulk-transfer.test.cjs، broker-amount-limits-v124.cjs؛ smoke-tests.yml، android-pilot-debug.yml، broker-amount-limits-v124.yml | parser و کنترل‌های security/race/bulk-transfer در main هستند؛ فایل واقعی همه کارگزاری‌ها جداگانه پذیرفته نشده است. |
| ۶ | ریسک سبد | COMPLETE_WITH_RESTRICTIONS | professional-risk-v49.test.cjs، portfolio-asset-allocation-v62.test.cjs، portfolio-fund-nav-v63.test.cjs، fund-nav-quality-v70.test.cjs، fund-nav-source-audit-v71.test.cjs، portfolio-liquidity-history-v65.test.cjs، portfolio-concentration-v68.test.cjs؛ professional-risk-v49.yml، quote-basis-v122.yml، smoke-tests.yml | محاسبات و fixtureها پوشش دارند؛ اعتبار خروجی واقعی به quote/NAV هم‌هویت، تازه و تأییدشده وابسته است. |
| ۷ | تحلیل تکنیکال | COMPLETE_WITH_RESTRICTIONS | technical-indicators-v50.test.cjs، technical-selector-bridge.test.cjs، pilot-v58-price-basis.test.cjs، market-history-v113.test.cjs، market-freshness-v111.test.cjs، tse-client-three-mode-adapter-v161.test.cjs؛ technical-indicators-v50.yml، quote-basis-v122.yml، smoke-tests.yml | اندیکاتورها و انتخاب history در fixture آزموده شده‌اند؛ verifier مستقل raw/adjusted basis هنوز گیت است. |
| ۸ | جست‌وجو و بررسی بنیادی CODAL | INCOMPLETE | fundamental-evidence.test.cjs، fundamental-trend-analysis-v151.test.cjs، capital-adjustments.test.cjs، fundamental-decision-gate-v150.test.cjs، fundamental-audit-findings-gate-v159.test.cjs، fundamental-browser-runtime-v150.test.cjs، codal-audit-review-v159.test.cjs؛ codal-monitor-v136.yml، codal-worker-live-v149.yml، codal-pdf-local-ocr-v165.yml، smoke-tests.yml | main اکنون نسبت‌های نقدینگی evidence-gated، مقایسه دوره‌های هم‌مدت و سنجه‌های کیفیت سود review-only را دارد؛ peer comparison معتبر، پوشش کامل صورت‌ها و valuation هنوز تکمیل نشده‌اند. PR327 خارج از main و diverged است. |
| ۹ | ردیف‌های مالی CODAL | INCOMPLETE | codal-source-rows-v139.test.cjs، codal-xlsx-preview-v141.test.cjs، codal-xlsx-match-v142.test.cjs، codal-audit-review-v159.test.cjs، audit-gheshdab-price-csv.test.cjs؛ codal-monitor-v136.yml، smoke-tests.yml | PR325 intake و locatorهای XLSX و PR332 اتصال audit-review به sheet/cell را در main دارند؛ CI اختصاصی PR332 و بررسی public deployment موفق است. اصل سند رسمی، اصالت ناشر و صحت ارقام همچنان نیازمند احراز مستقل و بررسی انسانی‌اند. |
| ۱۰ | اصل سند CODAL | OWNER/LIVE-EVIDENCE REQUIRED | codal-original-intake-v138.test.cjs، codal-official-document-v143.test.cjs، codal-report-link.test.cjs، codal-pdf-preview-v155.test.cjs، codal-pdf-ocr-v156.test.cjs، codal-audit-recheck-v140.test.cjs، codal-final-acceptance-v144.test.cjs؛ codal-monitor-v136.yml، codal-pdf-local-ocr-v165.yml، codal-worker-live-v149.yml، webkit-mobile-v106.yml | hash/OCR محلی منشأ رسمی را ثابت نمی‌کند. اصل سند، نسخه اصلاحی، attachment و ارقام نیازمند شواهد رسمی و بازبینی مالک‌اند؛ TSETMC mirror جای CODAL رسمی نیست. |
| ۱۱ | اطلاعات بورس | OWNER/LIVE-EVIDENCE REQUIRED | market-symbol-lines.test.cjs، market-validation.cjs، market-connectivity-page.test.cjs، market-freshness-v111.test.cjs، market-date-quality-v78.test.cjs، market-date-tehran-v127.test.cjs، live-market-connectivity.cjs، live-market-webgw-fallback.cjs؛ live-market-after-close.yml، live-market-monitor-v135.yml، mobile-connectivity-diagnostic.yml، codal-iran-relay-pilot.yml | Issue #309 باز است. تنها capture مجاز، پنج GET ثابت در schedule روز ۲۶ دسامبر ۲۰۲۶ ساعت ۱۰:۰۰ تهران است؛ پس از آن Liara باید متوقف و scale=0 تأیید شود. سپس، فقط در صورت عبور گیت سرور، پذیرش یک‌باره روی گوشی فیزیکی انجام شود. |
| ۱۲ | محاسبه حجم معامله | COMPLETE_WITH_RESTRICTIONS | position-size-safe-numbers-v280.test.cjs؛ position-size-safe-numbers-v280.yml، smoke-tests.yml | محاسبه exact BigInt/safe-integer و گیت‌های عددی در main هستند؛ پذیرش دستگاهی نهایی جداست. |
| ۱۳ | هشدار چندنمادی | COMPLETE_WITH_RESTRICTIONS | watchlist-partial-sync.test.cjs، watchlist-portfolio-sync-v152.test.cjs، field-alert-talkback-v126.cjs؛ android-pilot-debug.yml، smoke-tests.yml، webkit-mobile-v106.yml | runtime check-all و همگام‌سازی پوشش دارند؛ پذیرش روی گوشی مالک و منبع زنده جداست. |
| ۱۴ | هشدار قیمت | COMPLETE_WITH_RESTRICTIONS | field-alert-talkback-v126.cjs و Browser alert/voice tests؛ smoke-tests.yml، install-alert-voice.yml | quote/history/freshness و UI پوشش دارند؛ پذیرش دستگاهی و اعلان native ادعا نشده‌اند. install-alert-voice فقط نمونه نصب صوتی است. |
| ۱۵ | کنترل ریسک پیشرفته | COMPLETE_WITH_RESTRICTIONS | professional-risk-v49.test.cjs و زیرآزمون‌های NAV، نقدشوندگی، تمرکز، گردش و داشبورد؛ professional-risk-v49.yml، smoke-tests.yml | پوشش نرم‌افزاری موجود است؛ خروجی به کیفیت و مبنای داده ورودی محدود است. |
| ۱۶ | تاریخچه بازار | COMPLETE_WITH_RESTRICTIONS | market-history-analysis-v1.js، tests/module-16-history-analysis-v1.test.cjs، tests/module-16-history-analysis-v1.browser.cjs، market-history-v113.test.cjs؛ smoke-tests.yml | محدوده offline software طبق MODULE-16-SOFTWARE-ACCEPTANCE-CLOSURE-2026-12-22.md کامل است؛ تأیید حقوقی/منشأ مستقل raw/adjusted و پذیرش APK فیزیکی جداگانه باز است. |

## گیت زمان‌بندی‌شده ماژول ۱۱

- workflow: .github/workflows/codal-iran-relay-pilot.yml
- GitHub workflow state: active
- cron: 30 6 26 12 * = ساعت ۱۰:۰۰ تهران در ۲۶ دسامبر ۲۰۲۶
- در زمان این snapshot هیچ scheduled run ثبت نشده است.
- حالت پنج-GET فقط از event زمان‌بندی‌شده فعال می‌شود؛ manual dispatch برای این حالت مسدود است.
- معیار: هویت دقیق فولاد و ISIN/InsCode، تاریخ جاری تهران، زمان واقعی معامله نه midnight sentinel، سن حداکثر ۱۵ دقیقه، قیمت پایانی/آخرین معامله و تطبیق یکتای daily history.
- پس از capture، توقف Liara و تأیید scale=0 اجباری است. Relay transport قبلی به‌تنهایی quote را تأیید نمی‌کند.
- پذیرش Android فقط بعد از عبور گیت سرور و فقط یک بار روی گوشی واقعی انجام می‌شود.

## بازبینی PRهای مرتبط با فاز A

| PR | وضعیت در GitHub | اختلاف با main فعلی | تصمیم اجرایی |
|---|---|---|---|
| #325 | MERGED | در main | intake و انتقال XLSX/provenance وارد main شده؛ Module 9 همچنان INCOMPLETE است. |
| #330 | MERGED | documentation-only | ماتریس قبلی و snapshotهای پروژه؛ اکنون با این snapshot جدیدتر جایگزین می‌شود. |
| #331 | MERGED | merge commit `8c36e80c...` در main | تحلیل روند هم‌مدت و نسبت‌های review-only؛ CI پس از merge موفق بود؛ هیچ live probe انجام نشد. |
| #332 | MERGED | merge commit `b336e610...` در main | audit-review با XLSX worksheet/cell provenance؛ focused CI، public deployment smoke و PWA inventory موفق شدند. |
| #333 | MERGED | merge commit `073f186f...` در main | همین snapshot ماتریس ۱۶ ماژول؛ ادغام شد و در main موجود است. |
| #334 | MERGED | merge commit `3c68aceb...` در main | اصلاح test-only assertion نسخه asset؛ CI پیش از merge برابر ۱۲/۱۲ موفق و Smoke پس از merge موفق شد. |
| #326 | MERGED | documentation-only | snapshot قبلی؛ وضعیت جاری با این سند supersede شده است. |
| #328 | MERGED | squash merge در main | انتخاب دستی دقیق بین TSE DB و TSETMC CORS؛ پیش‌فرض TSE DB؛ live probeها فقط با انتخاب صریح اجرا می‌شوند. |
| #329 | MERGED | در main | guard اجرای یکتای Module 11 فعال است. |
| #327 | OPEN / DRAFT | ۵۶ commit جلو، ۲۸ عقب؛ diverged و mergeable=false | توسعه Module 8 (نسبت‌های نقدینگی، روند چنددوره‌ای، کیفیت سود) هنوز خارج از main است؛ قابلیت‌های هم‌پوشان با main دوباره‌کاری نشوند و PR تا بازبینی شکاف واقعی ادغام نشود. |
| #267 | OPEN / DRAFT | ۲۸ جلو، ۱۰۰۲ عقب؛ branch بسیار قدیمی | ابزار تشخیصی Android/CODAL با تغییرات Worker؛ پذیرش محصول نیست و نباید مستقیم ادغام شود. |
| #264 | OPEN / DRAFT | ۱۳۹ جلو، ۱۰۱۲ عقب؛ diverged و mergeable=false | attachment API شاخه در main موجود نیست؛ کد قدیمی را بدون rebase و بازبینی امنیت/منشأ رسمی ادغام نکن. |
| #262 | OPEN / DRAFT | ۷۲ جلو، ۱۰۱۴ عقب؛ diverged و mergeable=false | مسیر TSETMC mirror/fallback؛ منبع رسمی CODAL نیست و مدرک اصالت سند محسوب نمی‌شود. |
| #152 | OPEN / READY | ۴۴ جلو، ۱۵۷۶ عقب؛ diverged و mergeable=false | remote-byte corroboration در main نیست؛ قبل از هر تصمیم نیازمند بازبینی و بازپایه‌گذاری روی main است. |
| #243 | OPEN / DRAFT | ۱ جلو، ۱۰۳۶ عقب | diagnostic مختص Lakma و snapshot قدیمی؛ جایگزین capture جاری Folad نیست. |
| #305 | OPEN / DRAFT | ۱ جلو، ۸۴۰ عقب؛ مستندات ماژول ۱۲ | فقط سند اختتام توسعه؛ تا rebase و تعیین نیاز واقعی، ادغام نشود. |
| #316 | OPEN / DRAFT | ۷ جلو، ۸ عقب؛ diverged | release-preflight و privacy/legal draft؛ انتشار فروشگاهی deferred است و گیت‌های مالک بازند. |

این فهرست، PRهای مرتبط با ۱۶ ماژول و انتشار را پوشش می‌دهد؛ PRهای قدیمی billing/auth خارج از دامنه این ممیزی‌اند. هیچ‌یک از PRهای Draft یا شاخه‌های diverged به‌عنوان قابلیت main شمرده نشده‌اند.

## ترتیب ادامه کار

1. Module 11: اجرای یکتای زمان‌بندی‌شده پنج-GET؛ توقف Liara و تأیید scale=0؛ سپس پذیرش فیزیکی Android فقط در صورت عبور سرور.
2. Module 8: تکمیل gap analysis در برابر دامنه مصوب تحلیل بنیادی؛ PR327 فقط منبع بررسی است، نه قابلیت main و نه مجوز merge.
3. Module 9: PR332 در main ادغام شده و public PWA asset checks موفق‌اند؛ ارقام همچنان review-only می‌مانند تا اصل سند احراز و بررسی انسانی انجام شود.
4. Module 10: جمع‌آوری/تأیید رسمی CODAL و نسخه اصلاحی؛ OCR/hash محلی جای منشأ رسمی را نمی‌گیرد.
5. Module 16: عدم تکرار آزمون‌های نرم‌افزاری پذیرفته‌شده؛ گپ حقوقی/منشأ مستقل و پذیرش دستگاهی جدا ثبت بمانند.
6. پس از تعیین‌تکلیف فاز A، فاز B تحلیل بنیادی کامل و سپس فاز C کندل‌شناسی روزانه با هشدار درون‌برنامه‌ای آغاز شود.

## مرزهای ایمنی

- هیچ live probe خارج از پنجره زمان‌بندی‌شده ماژول ۱۱ اجرا نشود.
- هیچ Worker، D1، secret، پرداخت، checkout یا Production configuration بدون مجوز مستقل تغییر نکند.
- CI سبز، synthetic fixture، OCR، hash محلی، HTTP 200 یا browser proxy به معنی تأیید داده زنده، اصالت CODAL، پذیرش فیزیکی Android یا مجوز سیگنال معاملاتی نیست.
- انتشار فروشگاهی تا تصمیم جدید مالک deferred باقی می‌ماند.
