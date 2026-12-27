# ماتریس جاری ۱۶ ماژول سهمینو — بازبینی ۲۷ دسامبر ۲۰۲۶ پس از PR356 و ممیزی PR354

## تصمیم مالک — توسعه موازی ماژول‌های ۸ و کندل‌شناسی (۲۶ دسامبر ۲۰۲۶)

مالک شروع هم‌زمان کدنویسی تحلیل بنیادی و کندل‌شناسی را پیش از بسته‌شدن کامل Phase A تأیید کرده است. بنابراین Phase A همچنان ادامه دارد، اما شروع توسعه نرم‌افزاری Phase B و Phase C دیگر به بسته‌شدن Phase A وابسته نیست. PR #354 شاخه یکپارچه review-only برای ۴۰ فیلد شواهد بنیادی (نه ۴۰ نسبت مشتق‌شده)، peer comparison و موتور کندل‌شناسی ۱۵الگویی است؛ PR در حالت Draft و خارج از main/PWA باقی مانده است. گیت‌های منبع CODAL، مجوز OHLCV، مبنای قیمت، پذیرش دستگاهی و انتشار همچنان مستقل و اجباری‌اند.

## مبنا و قاعده تفسیر

- مخزن: Raminhashemi1/sahamban
- main baseline: `8f7b4f8caae702d3c2def58be123db2b7425fdac` (HEAD واقعی در ۲۷ دسامبر ۲۰۲۶ پس از PR356)
- سه commit بعد از baseline قبلی `86b7909d...` فقط زمان‌بندی، fallback و dedupe ماژول ۱۱ را تغییر داده‌اند؛ کد ماژول‌های بنیادی/کندل‌شناسی در main تغییر نکرده است.
- PR331، PR332، PR334، PR335، PR336، PR337 و PR338 در main هستند. PR339 و PR341 تا PR347 بدون merge به‌عنوان componentهای superseded بسته شدند؛ قابلیت‌هایشان ابتدا در PR348 جمع شدند. PR340 یک PR مستنداتی مستقل و Draft است. PR354 اکنون شاخه یکپارچه ۳۵ metric + peer comparison + کندل روزانه است؛ PR348 و PR353 برای traceability باز مانده‌اند و نباید جداگانه ادغام شوند. PR352 سند طراحی کندل همچنان Draft است. پذیرش کامل تحلیل بنیادی و احراز اصل سند CODAL همچنان باز است.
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

HEAD واقعی main برابر `8f7b4f8caae702d3c2def58be123db2b7425fdac` است. روی این commit، ۱۵ workflow run ثبت شده: ۱۳ موفق و ۲ شکست؛ هر دو شکست متعلق به Workflow ماژول ۱۱ هستند که به‌دلیل YAML نامعتبر پیش از ساخت Job متوقف شده‌اند (۰ Job). PR #357 اصلاح YAML را دارد و CI دقیق آن ۱۳/۱۳ موفق است؛ PR هنوز merge نشده است.

سه skipped عمدی عبارت‌اند از Cloudflare ephemeral CODAL probe، cleanup همان probe، و گیت زنده Module 3. این نتایج، اجرای capture زنده ماژول ۱۱ یا پذیرش قیمت بازار را اثبات نمی‌کنند؛ Issue #309 و artifact اجرای زمان‌بندی‌شده مرجع پذیرش زنده باقی می‌مانند.

- Smoke و تست سیاست اجرای زنده ماژول ۱۱ موفق‌اند؛ این فقط صحت guard را ثابت می‌کند.
- Build/deploy، inventory، browser، WebKit و آزمون‌های اصلی سبد/ریسک/اندیکاتور/حجم معامله موفق‌اند.
- CI سبز جای داده زنده بازار، اصالت سند CODAL یا پذیرش فیزیکی Android را نمی‌گیرد.
- PR336، PR337 و PR338 در main/PWA هستند؛ PR348 و PR353 فقط برای traceability باز مانده‌اند؛ candidate یکپارچه PR354 هنوز Draft است و assetهای آن روی PWA عمومی منتشر نشده‌اند.
- PR348 پس از sync با main روی head `ae5b66d6d617896afafbec7568b3ce46b129bcc6` برابر **۱۹ موفق، صفر شکست، صفر pending و ۳ skipped عمدی** دارد. compare اکنون ۱۶۴ جلو و صفر عقب است؛ این نتیجه فقط به همان head تعلق دارد و به main تعمیم داده نمی‌شود.
- در CI این head، گام‌های manual/live CODAL، Worker، mirror، browser-origin و Module 3 طبق guard عمداً skipped شدند؛ هیچ live probe اجرا نشد. PR348 همچنان Draft و نیازمند تصمیم مالک است.

## ماتریس ۱۶ ماژول

| # | ماژول | وضعیت جاری | آزمون‌ها و مسیرهای اصلی main | گیت/کار باقی‌مانده |
|---|---|---|---|---|
| ۱ | جست‌وجوی نمادهای جدید | COMPLETE_WITH_RESTRICTIONS | external-screener-v130.test.cjs، external-screener-browser-v130.cjs؛ smoke-tests.yml، webkit-mobile-v106.yml | جست‌وجوی exact/ambiguous و ورودی ۱/۲/۸ نماد پوشش دارد؛ صحت منبع زنده و تعمیم داده به همه نمادها تأیید نشده است. |
| ۲ | آموزش کامل سهمینو | COMPLETE_WITH_RESTRICTIONS | learning-v128.cjs، module-hub-v87.test.cjs؛ smoke-tests.yml | پذیرش مالک برای ۱۵ فصل و مسیرهای اصلی ثبت شده؛ TalkBack و accessibility بومی جداگانه تأیید نشده‌اند. |
| ۳ | دستیار تصمیم‌گیری خرید و فروش | COMPLETE_WITH_RESTRICTIONS | decision-support-v129.test.cjs، portfolio-v61-candidate-failclosed.cjs، prospective-signal-ledger.test.cjs، fixed-rule-evaluator.test.cjs، signal-audit-v132.test.cjs، candidate-ranking-v133.test.cjs، temporal-holdout-v134.test.cjs؛ smoke-tests.yml | طبق MODULE-3-FINAL-ACCEPTANCE-2026-12-24.md، SAFE-MODE پذیرفته شده؛ adjusted-price attestation و سیگنال قابل اقدام Production مجاز نیست. live job طبق guard skipped است. |
| ۴ | سبد من | COMPLETE_WITH_RESTRICTIONS | holdings-lifecycle-v121.cjs، holdings-lifecycle-v127.cjs، portfolio-editing-lifecycle-v149.cjs، holdings-ui-matrix-v117.cjs، local-backup-v148.test.cjs، home-portfolio-v61-entry.test.cjs؛ holdings-lifecycle-v121.yml، holdings-lifecycle-v127.yml، portfolio-editing-lifecycle-v149.yml، smoke-tests.yml، webkit-mobile-v106.yml | چرخه مصنوعی ۲۰/۱۰۰ دارایی، ویرایش، حذف/undo، backup و UI proxy موفق‌اند؛ main دارای SAF origin-restricted با exact-byte readback در MainActivity است. روی S23 FE برای backup محلی synthetic و risk-portfolio، ذخیره و exact-byte readback محدوداً PASS شده است؛ مسیر واقعی PWA→WebView→SAF، cancellation/offline/accessibility و پذیرش کامل همچنان در Issue #167 باز و UNVERIFIED هستند؛ PR178 فقط harness آزمایشی جداگانه است و main محسوب نمی‌شود. |
| ۵ | ورود دارایی‌ها | COMPLETE_WITH_RESTRICTIONS | broker-import-csv-parser-v147.test.cjs، broker-import-security-v145.test.cjs، broker-import-race-v146.test.cjs، broker-import-bulk-transfer.test.cjs، broker-amount-limits-v124.cjs؛ smoke-tests.yml، android-pilot-debug.yml، broker-amount-limits-v124.yml | parser و کنترل‌های security/race/bulk-transfer در main هستند؛ فایل واقعی همه کارگزاری‌ها جداگانه پذیرفته نشده است. |
| ۶ | ریسک سبد | COMPLETE_WITH_RESTRICTIONS | professional-risk-v49.test.cjs، portfolio-asset-allocation-v62.test.cjs، portfolio-fund-nav-v63.test.cjs، fund-nav-quality-v70.test.cjs، fund-nav-source-audit-v71.test.cjs، portfolio-liquidity-history-v65.test.cjs، portfolio-concentration-v68.test.cjs؛ professional-risk-v49.yml، quote-basis-v122.yml، smoke-tests.yml | محاسبات و fixtureها پوشش دارند؛ اعتبار خروجی واقعی به quote/NAV هم‌هویت، تازه و تأییدشده وابسته است. |
| ۷ | تحلیل تکنیکال | COMPLETE_WITH_RESTRICTIONS | technical-indicators-v50.test.cjs، technical-selector-bridge.test.cjs، pilot-v58-price-basis.test.cjs، market-history-v113.test.cjs، market-freshness-v111.test.cjs، tse-client-three-mode-adapter-v161.test.cjs؛ technical-indicators-v50.yml، quote-basis-v122.yml، smoke-tests.yml | اندیکاتورها و انتخاب history در fixture آزموده شده‌اند؛ verifier مستقل raw/adjusted basis هنوز گیت است. |
| ۸ | جست‌وجو و بررسی بنیادی CODAL | INCOMPLETE | fundamental-evidence.test.cjs، fundamental-trend-analysis-v151.test.cjs، fundamental-trend-ui-v151.test.cjs، fundamental-browser-runtime-v150.test.cjs، decision-support-ui-v129.test.cjs، capital-adjustments.test.cjs، fundamental-decision-gate-v150.test.cjs، fundamental-audit-findings-gate-v159.test.cjs؛ smoke-tests.yml | main همچنان baseline محدود ۲۰ فیلد شواهد را دارد؛ PR354 candidate یکپارچه ۴۰ فیلد شواهد با parity کامل intake/audit، gross-profit/cost reconciliation، finance/tax evidence، cash-flow reconciliation، ROA/ROE میانگین‌مانده و موتور peer را حفظ می‌کند؛ اما unmerged است. peer UI عمداً تا تأیید منبع رسمی صنعت غیرفعال است و valuation multiples در UI تا احراز مستقل quote basis withheld می‌مانند. پوشش کامل صورت‌ها و valuation روش‌مند هنوز تکمیل نشده‌اند. Module 8 روی main INCOMPLETE باقی می‌ماند. |
| ۹ | ردیف‌های مالی CODAL | INCOMPLETE | codal-source-rows-v139.test.cjs، codal-xlsx-preview-v141.test.cjs، codal-xlsx-match-v142.test.cjs، codal-audit-review-v159.test.cjs، audit-gheshdab-price-csv.test.cjs؛ codal-monitor-v136.yml، smoke-tests.yml | در main، evidence allowlist برابر ۲۰ فیلد و intake/audit-review برابر ۱۸ فیلد است؛ دو فیلد `capital_expenditures_ppe` و `beginning_total_assets` هنوز در intake/audit main نیستند. PR354 candidate این مسیر را به ۴۰ فیلد end-to-end با parity کامل گسترش می‌دهد، اما تا merge شدن آن Module 9 روی main INCOMPLETE می‌ماند؛ اصالت سند CODAL، منشأ ناشر و صحت ارقام همچنان نیازمند احراز مستقل و بررسی انسانی‌اند. |
| ۱۰ | اصل سند CODAL | OWNER/LIVE-EVIDENCE REQUIRED | codal-original-intake-v138.test.cjs، codal-official-document-v143.test.cjs، codal-report-link.test.cjs، codal-pdf-preview-v155.test.cjs، codal-pdf-ocr-v156.test.cjs، codal-audit-recheck-v140.test.cjs، codal-final-acceptance-v144.test.cjs؛ codal-monitor-v136.yml، codal-pdf-local-ocr-v165.yml، codal-worker-live-v149.yml، webkit-mobile-v106.yml | hash/OCR محلی منشأ رسمی را ثابت نمی‌کند. اصل سند، نسخه اصلاحی، attachment و ارقام نیازمند شواهد رسمی و بازبینی مالک‌اند؛ TSETMC mirror جای CODAL رسمی نیست. |
| ۱۱ | اطلاعات بورس | OWNER/LIVE-EVIDENCE REQUIRED | market-symbol-lines.test.cjs، market-validation.cjs، market-connectivity-page.test.cjs، market-freshness-v111.test.cjs، market-date-quality-v78.test.cjs، market-date-tehran-v127.test.cjs، live-market-connectivity.cjs، live-market-webgw-fallback.cjs، module11-live-probe-trigger-policy.test.cjs؛ live-market-after-close.yml، live-market-monitor-v135.yml، mobile-connectivity-diagnostic.yml، codal-iran-relay-pilot.yml | Issue #309 باز است. Workflow یک‌باره 456106540 روی main active است و capture برای ۲۷ دسامبر ساعت ۱۰:۰۰ تهران زمان‌بندی شده؛ هنوز capture run ثبت نشده. monitor جداگانه run 51961978705 با موفقیت guard شد و step واقعی Check live public quote را skipped کرد. چهار tick پشتیبان فقط اگر job اصلی هنوز شروع نشده باشد؛ پس از شروع واقعی egress-test هیچ retry مجاز نیست؛ پس از capture، توقف Liara و تأیید scale=0 الزامی است. پذیرش فیزیکی Android فقط پس از عبور گیت سرور انجام می‌شود. |
| ۱۲ | محاسبه حجم معامله | COMPLETE_WITH_RESTRICTIONS | position-size-safe-numbers-v280.test.cjs؛ position-size-safe-numbers-v280.yml، smoke-tests.yml | محاسبه exact BigInt/safe-integer و گیت‌های عددی در main هستند؛ پذیرش دستگاهی نهایی جداست. |
| ۱۳ | هشدار چندنمادی | COMPLETE_WITH_RESTRICTIONS | watchlist-partial-sync.test.cjs، watchlist-portfolio-sync-v152.test.cjs، field-alert-talkback-v126.cjs؛ android-pilot-debug.yml، smoke-tests.yml، webkit-mobile-v106.yml | runtime check-all و همگام‌سازی پوشش دارند؛ پذیرش روی گوشی مالک و منبع زنده جداست. |
| ۱۴ | هشدار قیمت | COMPLETE_WITH_RESTRICTIONS | field-alert-talkback-v126.cjs و Browser alert/voice tests؛ smoke-tests.yml، install-alert-voice.yml | quote/history/freshness و UI پوشش دارند؛ پذیرش دستگاهی و اعلان native ادعا نشده‌اند. install-alert-voice فقط نمونه نصب صوتی است. |
| ۱۵ | کنترل ریسک پیشرفته | COMPLETE_WITH_RESTRICTIONS | professional-risk-v49.test.cjs و زیرآزمون‌های NAV، نقدشوندگی، تمرکز، گردش و داشبورد؛ professional-risk-v49.yml، smoke-tests.yml | پوشش نرم‌افزاری موجود است؛ خروجی به کیفیت و مبنای داده ورودی محدود است. |
| ۱۶ | تاریخچه بازار | COMPLETE_WITH_RESTRICTIONS | market-history-analysis-v1.js، tests/module-16-history-analysis-v1.test.cjs، tests/module-16-history-analysis-v1.browser.cjs، market-history-v113.test.cjs؛ smoke-tests.yml | محدوده offline software طبق MODULE-16-SOFTWARE-ACCEPTANCE-CLOSURE-2026-12-22.md کامل است؛ تأیید حقوقی/منشأ مستقل raw/adjusted و پذیرش APK فیزیکی جداگانه باز است. |

## گیت زمان‌بندی‌شده ماژول ۱۱

- workflow: .github/workflows/codal-iran-relay-pilot.yml
- GitHub workflow state: active
- زمان اصلی: ۲۷ دسامبر ۲۰۲۶ ساعت ۱۰:۰۰ تهران؛ cron: `30 6 27 12 *` UTC.
- tickهای پشتیبان: `45 6 27 12 *`، `0 7 27 12 *`، `15 7 27 12 *` و `30 7 27 12 *` UTC (۱۰:۱۵ تا ۱۱:۰۰ تهران).
- پنجره زمان‌بندی‌شده ۲۷ دسامبر به‌صورت `BLOCKED — SCHEDULE NOT DELIVERED` تعیین‌تکلیف شد؛ capture زنده انجام نشد. پنجره بعدی برای ۲۸ دسامبر تنظیم شده است.
- حالت پنج-GET فقط از event زمان‌بندی‌شده فعال می‌شود؛ manual dispatch برای این capture مسدود است.
- dedupe فقط job دقیق `egress-test` را وقتی `.started_at != null` باشد attempt محسوب می‌کند؛ پس از شروع واقعی آن، retry دیگری مجاز نیست.
- معیار: هویت دقیق فولاد و ISIN/InsCode، تاریخ جاری تهران، زمان واقعی معامله نه midnight sentinel، سن حداکثر ۱۵ دقیقه، قیمت پایانی/آخرین معامله و تطبیق یکتای daily history.
- پس از capture، توقف Liara و تأیید scale=0 اجباری است. Relay transport قبلی به‌تنهایی quote را تأیید نمی‌کند.
- پذیرش Android فقط بعد از عبور گیت سرور و فقط یک بار روی گوشی واقعی انجام می‌شود.

## بازبینی PRهای مرتبط با فاز A

| PR | وضعیت در GitHub | اختلاف با main فعلی | تصمیم اجرایی |
|---|---|---|---|
| #319 | CLOSED / SUPERSEDED | unmerged؛ جایگزین‌شده با #326 | سند اولویت مالک برای تکمیل ۱۶ ماژول؛ PR #326 snapshot تازه‌تر را روی main ساخت و merge شد؛ PR319 نباید دوباره merge شود. |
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
| #339 | CLOSED / SUPERSEDED | unmerged | opening-assets/PPE-capex intake به PR348 منتقل شد؛ بدون merge بسته شد. |
| #340 | OPEN / DRAFT | docs-only؛ head `4b1adb323d7881ec605d65cdb1d1e68d191f8d56`؛ ۲۷ commit جلو و یک commit عقب از main؛ سه فایل مستنداتی | ماتریس و gap analysis در حال به‌روزرسانی با baseline جدید main هستند؛ هیچ کد محصول یا asset اجرایی تغییر نکرده است. |
| #341–#347 | CLOSED / SUPERSEDED | unmerged | cash-flow/gross-margin, finance/tax, cost-of-revenue و average-balance ROA/ROE به PR348 منتقل شدند؛ هیچ component PR جداگانه merge نشد. |
| #348 | OPEN / DRAFT | head `ae5b66d6d617896afafbec7568b3ce46b129bcc6`؛ compare با main: ۱۶۴ جلو و صفر عقب | candidate اصلی ۳۵ metric؛ در PR354 به‌عنوان مبنای کد حفظ شده است. برای traceability باز مانده؛ از ادغام مستقل آن خودداری شود. |
| #349 | MERGED | در main | انتقال capture ماژول ۱۱ به ۲۷ دسامبر؛ زمان‌بندی قدیمی تکرار نشود. |
| #350 | MERGED | در main | افزودن tickهای پشتیبان محدود و dedupe زمان‌بندی؛ retry پس از شروع job ممنوع است. |
| #351 | MERGED |
| #357 | OPEN | head `869e27a6de6fad1a804882f4565fdcf310bd89da`؛ ۱۳/۱۳ workflow موفق؛ mergeable=true | اصلاح YAML ماژول ۱۱ و افزودن regression parser به smoke-tests؛ نیازمند بازبینی و merge مالک پیش از پنجره ۲۸ دسامبر. | در main | dedupe فقط job واقعاً شروع‌شده را مصرف‌کننده attempt یگانه می‌شمارد. |
| #352 | OPEN / DRAFT | docs-only؛ head `0123e173159ead842ac74ffe30d5981da3ab224e`؛ ۱ commit جلو و صفر عقب از main | سند طراحی و ممیزی reuse کندل روزانه؛ CI همین head: ۱۳ موفق، صفر شکست، صفر pending، ۱ skipped عمدی. این PR طراحی است، نه موتور اجرایی. |
| #353 | OPEN / DRAFT | head `46f49bf1b4b5a7234824f0fec237bec91049eeb7`؛ ۱۱۶ commit جلو و صفر عقب از main؛ ۲۰ فایل | منبع موتور peer/کندل که در PR354 یکپارچه شده است؛ برای traceability باز مانده و نباید جداگانه merge شود. محدودیت‌های منبع رسمی صنعت، quote-basis مستقل و تقویم تهران در PR354 نیز حفظ شده‌اند. |
| #354 | OPEN / DRAFT | head `08738dc5b1940868f90106d0a62f03053f062ef3`؛ ۳۴۴ commit جلو و یک commit عقب از main؛ ۴۹ فایل | candidate یکپارچه PR348 و PR353؛ ۴۰ فیلد شواهد مالی با parity intake/audit، ۱۵ الگوی کندل، گیت مستقل quote/share basis و peer engine. روی head جدید ۱۹ workflow PR-triggered ثبت شده؛ ۱۷ queued و ۲ in progress در snapshot این سند، بدون شکست ثبت‌شده. GitHub mergeable=true؛ PR همچنان Draft و نیازمند بازبینی مالک؛ بدون merge/deploy. |
| #326 | MERGED | documentation-only | snapshot قبلی؛ وضعیت جاری با این سند supersede شده است. |
| #328 | MERGED | squash merge در main | انتخاب دستی دقیق بین TSE DB و TSETMC CORS؛ پیش‌فرض TSE DB؛ live probeها فقط با انتخاب صریح اجرا می‌شوند. |
| #329 | MERGED | در main | guard اجرای یکتای Module 11 فعال است. |
| #327 | CLOSED / SUPERSEDED | branch head `780cbc75...`؛ ۵۶ جلو، ۳۲ عقب؛ diverged | دامنه اصلی در main از طریق #331، #336، #337 و #338 با provenance/XLSX و UI جدیدتر پیاده شده است؛ merge/rebase شاخه قدیمی خطر regression داشت. با توضیح فنی بسته شد؛ هیچ کدی از این PR merge نشد. |
| #267 | CLOSED / SUPERSEDED | unmerged | diagnostic بومی اتصال مستقیم CODAL اکنون در `MainActivity.java` روی main موجود است؛ نسخه main دارای endpoint ثابت، bounded/no-redirect handling و feature-flag guard جدیدتر است؛ نیازی به retarget/merge نیست. |
| #264 | OPEN / DRAFT / HOLD | head `27e88297cdd8dd68fb26847d678f440396d2726d`؛ diverged از main: ۱۳۹ جلو / ۱٬۰۴۴ عقب؛ ۳۹ فایل؛ mergeable=false/dirty | exact-head CI: ۱۶ موفق، ۲ شکست (Smoke: stale CODAL script-order assertion؛ PDF mobile: Microsoft package-feed HTTP 403). workflow روی pull_request، direct CODAL/ReportList/Excel، deployed Worker و attachment probes را خودکار اجرا می‌کند؛ run تاریخی 48872493108 اجرای آن‌ها را تأیید می‌کند. طبق سیاست فعلی هیچ re-run یا merge مجاز نیست. اگر enhancement Worker لازم شد، فقط delta حداقلی روی main با live probes دستی/غیرفعال بازسازی شود. |
| #262 | CLOSED / SUPERSEDED | unmerged | API قدیمی `symbol/attachmentId` با رابط فعلی `tracingNo/rowOrder` سازگار نیست؛ نسخه قدیمی‌تر از #264 و browser fallback موجود در main است؛ بدون merge بسته شد. |
| #152 | OPEN / BLOCKED | branch قدیمی؛ mergeable=false؛ ۷ فایل | remote-byte corroboration در main نیست؛ مسیر review-only یکتا است اما باید روی main بازپایه‌گذاری و از نظر منبع زنده/امنیت مستقل بازبینی شود؛ بدون merge. |
| #166 | CLOSED / SUPERSEDED | unmerged | WIP قدیمی SAF/debug APK؛ main اکنون bridge محدود origin/main-frame و exact-byte readback دارد؛ PR178 harness جدیدتر است. Issue #167 و پذیرش فیزیکی همچنان بازند. |
| #177 | CLOSED / SUPERSEDED | unmerged | نسخه اولیه isolated SAF acceptance APK؛ توسط PR178 v3 superseded شد؛ بدون merge. |
| #178 | OPEN / DRAFT | branch قدیمی؛ mergeable=false؛ ۲۶ فایل | isolated synthetic-only APK که UI واقعی backup/restore PWA را از طریق SAF آزمایش می‌کند؛ CI تاریخی ۱۲ workflow موفق بود، اما پذیرش فیزیکی Samsung S23 FE هنوز pending است. فقط harness است، نه main یا release. |
| #8 | OPEN / DRAFT | branch قدیمی؛ mergeable=false؛ سه فایل | pure stop-loss risk calculator؛ main دارای `professional-risk-v49.js` با concentration/stress/drawdown/liquidity است، اما این PR قرارداد stop-loss مستقل دارد؛ فقط در صورت تأیید نیاز، با rebase و تست adversarial بررسی شود. |
| #243 | OPEN / DRAFT | دو فایل؛ mergeable=true؛ آخرین تغییر ۹ دسامبر | diagnostic فقط‌خواندنی برای آخرین جلسه واقعی Lakma؛ با capture پنج-GET فولاد امروز متفاوت است و نباید بی‌دلیل اجرا شود. |
| #305 | OPEN / DRAFT | یک فایل Markdown؛ mergeable=true | سند ضدتکرار Module 12؛ baseline داخل سند به commit قدیمی اشاره می‌کند. پیش از هر merge باید با main و ماتریس جاری تطبیق یابد؛ پذیرش دستگاهی همچنان جداست. |
| #316 | OPEN / DRAFT | پنج فایل مستنداتی؛ mergeable=true | release-preflight و privacy/store-listing draft؛ انتشار فروشگاهی طبق تصمیم مالک deferred است و گیت‌های حقوقی/هویت ناشر/مالک بازند؛ در Phase A ادغام نشود. |

**تعیین تکلیف PRهای قدیمی (۲۶ دسامبر):** PR #319 بسته و بدون merge superseded شد؛ PR #326 (docs-only) در ۲۵ دسامبر merge شد. PR #273 و #320 به PR #325 منتقل و بسته شدند؛ PR #325 در ۲۵ دسامبر merge شد. PR #251 به‌دلیل حضور assurance-classification در main بسته شد. PR #262، #266 و #267 نیز بدون merge superseded شدند. PR #264 تنها enhancement اختیاری Worker باقی‌مانده است؛ به‌دلیل واگرایی شدید، دو شکست CI و اجرای خودکار live probes روی pull_request در وضعیت HOLD می‌ماند.
**وضعیت ادغام #348 و #353:** این دو PR تاریخچه واگرا و فایل‌های مشترک داشتند؛ به‌جای merge/cherry-pick مستقیم، PR354 به‌عنوان شاخه یکپارچه ساخته شد. PR354 روی main فعلی ۱۸۳ commit جلو و صفر عقب است و ۳۷ فایل تغییرکرده دارد. این شاخه ۳۵ metric، date-ordinal مشترک Jalali/Gregorian، استقلال quote/share `RAW`/`ADJUSTED`، peer engine/UI و candlestick engine/UI را با asset/cache و تست‌های متناظر نگه می‌دارد. پنل peer همچنان disabled است؛ ۱۴ شناسه الگوی کندل در rule version `1.2.0` قرار دارند و context-strength کیفی/نمایش فارسی نیز اضافه شده است؛ این برچسب احتمال یا بازده را پیش‌بینی نمی‌کند. Exact-head checks اکنون هر ۱۸ workflow مربوط به PR موفق، صفر شکست و صفر pending؛ یک push-triggered browser smoke جداگانه هنوز در حال اجراست دارند؛ هر ۱۸ workflow مربوط به PR موفق و push Smoke با ۱۹/۱۹ تست موتور/UI کندل سبز است. تا بازبینی مالک، PR354 Draft و unmerged باقی می‌ماند و PR348/#353 فقط برای traceability باز می‌مانند.

این فهرست، PRهای مرتبط با ۱۶ ماژول و انتشار را پوشش می‌دهد؛ PRهای قدیمی billing/auth خارج از دامنه این ممیزی‌اند. هیچ‌یک از PRهای Draft یا شاخه‌های diverged به‌عنوان قابلیت main شمرده نشده‌اند.

## ترتیب ادامه کار

این موارد مربوط به **Phase A (تعیین‌تکلیف ۱۶ ماژول موجود)** هستند و هم‌زمان با توسعه نرم‌افزاری Phase B/C ادامه می‌یابند؛ گیت‌های زنده/دستگاهی را نمی‌توان با کد یا CI جایگزین کرد.

1. Module 11: اجرای یکتای زمان‌بندی‌شده پنج-GET در ۲۸ دسامبر ساعت ۱۰:۰۰، ۱۰:۱۵، ۱۰:۳۰، ۱۰:۴۵ و ۱۱:۰۰ تهران؛ dedupe فقط پس از شروع واقعی `egress-test`؛ fallback دستی فقط توسط مالک، از `main` و پس از ۱۱:۱۰ تهران در ۲۸ دسامبر، آن هم اگر هیچ scheduled egress-test شروع نشده باشد؛ توقف Liara و تأیید scale=0 الزامی است.
2. Module 8/9: تکمیل CI و بازبینی مالک PR354 به‌عنوان candidate یکپارچه؛ PR348/#353 جداگانه merge نشوند. تا تصمیم مالک، main همچنان baseline باقی می‌ماند و Module 8/9 روی main INCOMPLETE می‌مانند.
3. Module 10: جمع‌آوری/تأیید رسمی CODAL و نسخه اصلاحی؛ OCR/hash محلی جای منشأ رسمی را نمی‌گیرد.
4. Module 16: عدم تکرار آزمون‌های نرم‌افزاری پذیرفته‌شده؛ گپ حقوقی/منشأ مستقل و پذیرش دستگاهی جدا ثبت بمانند.
5. بازبینی باقیمانده ۱۶ ماژول و تعیین وضعیت نهایی هرکدام، بدون تکرار تست‌های معتبر قبلی.
6. توسعه Phase B (تحلیل بنیادی) و Phase C (کندل‌شناسی روزانه) طبق تصمیم مالک به‌صورت موازی با Phase A ادامه یابد؛ PR354 صرفاً candidate نرم‌افزاری review-only است و انتشار، فعال‌سازی هشدار و پذیرش نهایی فقط پس از عبور گیت‌های منبع/داده/دستگاه انجام شود.

## مرزهای ایمنی

- هیچ live probe خارج از پنجره زمان‌بندی‌شده ماژول ۱۱ اجرا نشود.
- هیچ Worker، D1، secret، پرداخت، checkout یا Production configuration بدون مجوز مستقل تغییر نکند.
- CI سبز، synthetic fixture، OCR، hash محلی، HTTP 200 یا browser proxy به معنی تأیید داده زنده، اصالت CODAL، پذیرش فیزیکی Android یا مجوز سیگنال معاملاتی نیست.
- انتشار فروشگاهی تا تصمیم جدید مالک deferred باقی می‌ماند.


### به‌روزرسانی یکپارچه‌سازی ۲۶ دسامبر، ۱۸:۰۴ UTC

Head جاری PR354: `7fb5792b3924b22cf04294932cc183b387094a25`؛ ۱۸۳ commit جلو و صفر عقب از main. اصلاح گیت مظنه مستقل از PR355، تست میانگین مانده ROA/ROE در Peer و کنترل timestamp دارای timezone در موتور کندل به این شاخه منتقل شده‌اند. نسخه UI بنیادی `129.37` و cache برابر `sahamban-static-v150-121` است. در snapshot فعلی ۱۵ از ۱۹ workflow موفق و ۴ در حال اجرا هستند؛ هیچ شکست ثبت نشده و CI نهایی هنوز اعلام نمی‌شود. تست‌های هدفمند Peer و Candlestick هرکدام ۱۹/۱۹ موفق‌اند. PR همچنان Draft و unmerged است.


### تأیید نهایی CI مربوط به PR354 — ۲۶ دسامبر ۲۰۲۶

روی head `7fb5792b3924b22cf04294932cc183b387094a25` هر ۱۸ workflow با رویداد `pull_request` موفق شده‌اند؛ صفر شکست و صفر pending. Smoke، Browser/Chromium، WebKit mobile proxy، Android test-only debug APK، CODAL local PDF OCR، XLSX provenance و PWA inventory موفق‌اند. ۱۹ تست موتور/UI کندل و ۱۹ تست موتور/UI peer نیز در Smoke موفق شدند. مراحل live CODAL/TSETMC/Module 3 طبق گیت manual-only همگی Skip شدند. یک اجرای جداگانه push-triggered browser smoke هنوز در حال اجراست. PR354 همچنان Draft و نیازمند تصمیم مالک است.
