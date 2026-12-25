# ماتریس جاری ۱۶ ماژول سهمینو — بازبینی ۲۵ دسامبر ۲۰۲۶ پس از PR338

## مبنا و قاعده تفسیر

- مخزن: Raminhashemi1/sahamban
- main: 16e4ce8c803233f8e2c3b537a9d435e2b8688742
- PR331، PR332 و PR334 در main هستند؛ پس از snapshot اولیه نیز PR335 اصلاح مستندات ماتریس را merge کرد، PR336 پنج ردیف نقدینگی را به intake ماژول ۹ افزود، PR337 همان ردیف‌ها را در audit-review allowlist پذیرفت و PR338 رابط محلی روند چنددوره‌ای ماژول ۸ را به پنل متصل کرد. پذیرش کامل تحلیل بنیادی و احراز اصل سند CODAL همچنان باز است.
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

پس از ادغام PR338، main برابر SHA `16e4ce8c803233f8e2c3b537a9d435e2b8688742` است. در بررسی ۲۵ دسامبر، هر ۱۷ workflow رویداد push مربوط به همین commit تکمیل شده‌اند: **۱۷ موفق، صفر شکست، صفر pending**.

| Workflow / run | وضعیت |
|---|---|
| Smoke tests — 51821717389 | SUCCESS؛ تست `module11-live-probe-trigger-policy` موفق؛ job زنده Module 3 طبق guard عمداً skipped |
| PWA asset inventory — 51821717353 | SUCCESS |
| Published PWA deployment smoke — 51821717339 | SUCCESS؛ فایل‌های منتشرشده از HTTPS در دسترس‌اند |
| CODAL audit-review XLSX provenance — 51821717407 | SUCCESS |
| CODAL regressions / manual live probe — 51821717464 | SUCCESS؛ تمام گام‌های live دستی طبق gate، skipped |
| Android pilot debug APK — 51821717401 | SUCCESS؛ build فنی است و پذیرش گوشی واقعی نیست |
| WebKit mobile acceptance proxy — 51821717370 | SUCCESS؛ proxy مرورگر است، نه پذیرش فیزیکی |
| Quote-basis and atomicity — 51821717406 | SUCCESS |

### تفسیر محدودیت CI

- CI شاخه main روی commit جاری سبز است؛ این نتیجه جای داده زنده بازار، اصالت سند CODAL یا پذیرش فیزیکی Android را نمی‌گیرد.
- در workflow مربوط به CODAL، تست‌های آفلاین و privacy موفق شدند، اما probeهای DNS/HTTP/Worker/TSETMC و آزمون browser-origin طبق manual/live gate عمداً اجرا نشدند.
- تست سیاست ماژول ۱۱ در smoke موفق است؛ این فقط صحت guard را نشان می‌دهد، نه اجرای capture زمان‌بندی‌شده.
- PWA deployment smoke و asset inventory دسترسی فایل‌های عمومی را تأیید می‌کنند؛ TalkBack بومی، نصب/اجرای گوشی مالک و صحت داده بازار جداگانه باز هستند.
- PR336، PR337 و PR338 روی PWA منتشر شده‌اند؛ هیچ‌کدام Worker، D1، secret، پرداخت، Checkout یا تنظیم backend عملیاتی را تغییر ندادند.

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
| ۸ | جست‌وجو و بررسی بنیادی CODAL | INCOMPLETE | fundamental-evidence.test.cjs، fundamental-trend-analysis-v151.test.cjs، fundamental-trend-ui-v151.test.cjs، fundamental-browser-runtime-v150.test.cjs، decision-support-ui-v129.test.cjs، capital-adjustments.test.cjs، fundamental-decision-gate-v150.test.cjs، fundamental-audit-findings-gate-v159.test.cjs؛ smoke-tests.yml | main شامل نسبت‌های نقدینگی evidence-gated، روند هم‌مدت ۲–۱۲ دوره، FCF محدود و سنجه‌های توصیفی کیفیت سود است؛ PR338 رابط محلی روند را به پنل متصل کرده و CI/PWA آن موفق است. peer comparison عمداً غیرفعال است؛ پوشش کامل صورت‌ها و valuation هنوز تکمیل نشده‌اند. PR327 با ۵۶ commit جلو و ۳۲ عقب، به‌دلیل قدیمی بودن provenance و UI نسبت به main، به‌عنوان superseded بسته شد. |
| ۹ | ردیف‌های مالی CODAL | INCOMPLETE | codal-source-rows-v139.test.cjs، codal-xlsx-preview-v141.test.cjs، codal-xlsx-match-v142.test.cjs، codal-audit-review-v159.test.cjs، audit-gheshdab-price-csv.test.cjs؛ codal-monitor-v136.yml، smoke-tests.yml | PR336 پنج ردیف جاری (دارایی جاری، بدهی جاری، موجودی، پیش‌پرداخت و نقد) را به intake افزود؛ PR337 آن‌ها را در audit-review allowlist پذیرفت و provenance سلول/صفحه را حفظ کرد. CI اختصاصی و PWA smoke موفق‌اند؛ اصالت سند CODAL، منشأ ناشر و صحت ارقام هنوز نیازمند احراز مستقل و بررسی انسانی‌اند. |
| ۱۰ | اصل سند CODAL | OWNER/LIVE-EVIDENCE REQUIRED | codal-original-intake-v138.test.cjs، codal-official-document-v143.test.cjs، codal-report-link.test.cjs، codal-pdf-preview-v155.test.cjs، codal-pdf-ocr-v156.test.cjs، codal-audit-recheck-v140.test.cjs، codal-final-acceptance-v144.test.cjs؛ codal-monitor-v136.yml، codal-pdf-local-ocr-v165.yml، codal-worker-live-v149.yml، webkit-mobile-v106.yml | hash/OCR محلی منشأ رسمی را ثابت نمی‌کند. اصل سند، نسخه اصلاحی، attachment و ارقام نیازمند شواهد رسمی و بازبینی مالک‌اند؛ TSETMC mirror جای CODAL رسمی نیست. |
| ۱۱ | اطلاعات بورس | OWNER/LIVE-EVIDENCE REQUIRED | market-symbol-lines.test.cjs، market-validation.cjs، market-connectivity-page.test.cjs، market-freshness-v111.test.cjs، market-date-quality-v78.test.cjs، market-date-tehran-v127.test.cjs، live-market-connectivity.cjs، live-market-webgw-fallback.cjs، module11-live-probe-trigger-policy.test.cjs؛ live-market-after-close.yml، live-market-monitor-v135.yml، mobile-connectivity-diagnostic.yml، codal-iran-relay-pilot.yml | Issue #309 باز است. guard اجرای خارج از schedule در smoke run 51821717389 موفق شد. تنها capture مجاز، پنج GET ثابت در schedule روز ۲۶ دسامبر ۲۰۲۶ ساعت ۱۰:۰۰ تهران است؛ پس از آن Liara باید متوقف و scale=0 تأیید شود. سپس، فقط در صورت عبور گیت سرور، پذیرش یک‌باره روی گوشی فیزیکی انجام شود. |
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
| #335 | MERGED | merge commit `d95574b8...` در main | اصلاح مستندات ماتریس پس از PR333؛ snapshot به‌روزرسانی شد. |
| #336 | MERGED | merge commit `4bdc0d39...` در main | پنج ردیف نقدینگی به Module 9 intake و selector اضافه شد؛ CI ۱۸/۱۸ موفق؛ PWA publish با تأیید قبلی مالک. |
| #337 | MERGED | merge commit `262cfffe...` در main | audit-review allowlist برای پنج ردیف نقدینگی به‌روز شد؛ provenance و regression حفظ شدند؛ PWA smoke موفق. |
| #338 | MERGED | merge commit `16e4ce8c...` در main | رابط محلی trend review به پنل Module 8 وصل شد؛ CI ۱۸/۱۸ و تست‌های UI موفق؛ انتشار عمومی asset تأیید شد. |
| #326 | MERGED | documentation-only | snapshot قبلی؛ وضعیت جاری با این سند supersede شده است. |
| #328 | MERGED | squash merge در main | انتخاب دستی دقیق بین TSE DB و TSETMC CORS؛ پیش‌فرض TSE DB؛ live probeها فقط با انتخاب صریح اجرا می‌شوند. |
| #329 | MERGED | در main | guard اجرای یکتای Module 11 فعال است. |
| #327 | CLOSED / SUPERSEDED | branch head `780cbc75...`؛ ۵۶ جلو، ۳۲ عقب؛ diverged | دامنه اصلی در main از طریق #331، #336، #337 و #338 با provenance/XLSX و UI جدیدتر پیاده شده است؛ merge/rebase شاخه قدیمی خطر regression داشت. با توضیح فنی بسته شد؛ هیچ کدی از این PR merge نشد. |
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
