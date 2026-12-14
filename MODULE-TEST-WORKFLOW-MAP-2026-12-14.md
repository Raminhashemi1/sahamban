# ماتریس یکپارچه ماژول‌ها، آزمون‌ها و Workflowهای CI — ۱۴ دسامبر ۲۰۲۶

## ۱. دامنه و snapshot

این گزارش، مرحله فهرست‌برداری و نگاشت اولیه برنامه «ممیزی یکپارچه ماژول‌ها» است؛ **گزارش GO برای انتشار نیست** و جای پذیرش دستگاه واقعی، منبع زنده یا بررسی انسانی را نمی‌گیرد.

- مخزن: `Raminhashemi1/sahamban`
- مبنای کد و مستندات: `main` در زمان ممیزی، commit `08192dd224524b414afe55e4c70e6fce97efdeb5`.
- آخرین commit کد قبل از ادغام مستندات: `1fd7ee8679af8efe40120e4df864bc9ebea49bbf`.
- درخت مخزن: ۴۱۲ فایل؛ پوشه `tests/` شامل ۱۷۰ ورودی (۱۶۷ فایل آزمون/اسکریپت و ۳ fixture)؛ پوشه `.github/workflows/` شامل ۲۸ workflow.
- فهرست UI در `module-hub-v87.js` دقیقاً ۱۶ ماژول دارد. اجرای Browser روی commit کد، لینک‌های هر ۱۶ ماژول را در گزارش `CODAL_HUB_STATE` ثبت کرده است.
- این شمارش‌ها موجودی فایل‌ها را نشان می‌دهند، نه تعداد تست‌های اجراشده. بعضی workflowها انتشار، ساخت APK، تشخیص شبکه یا اجرای دستی هستند و همه ۲۸ مورد «suite آزمون محصول» محسوب نمی‌شوند.

## ۲. شواهد CI جاری

### commit کد `1fd7ee8`
اجرای push پس از ادغام PR #283 شامل ۱۶ workflow بود و **۱۶/۱۶ SUCCESS** ثبت شد. این اجرا شامل Smoke، Browser، WebKit، Android Debug، CODAL، PWA deployment، market diagnostics، portfolio lifecycle، technical indicators، professional risk و position-size بود.

### commit مستندات `08192dd`
پس از ادغام PR #278، به‌دلیل تغییرات مستنداتی، ۱۱ workflow واجد trigger شدند؛ **۱۱/۱۱ SUCCESS**. این عدد را نباید با ۲۸ workflow موجود در مخزن یا با ۱۶ workflow commit کد جمع کرد.

### شواهد Browser و WebKit
- Browser/Chromium: گردش سبد، backup، هشدار مبتنی بر quote معتبر، عدم تغییر holdings، ۱/۲/۸ نماد غربالگر، fail-closed بودن نمونه بازار، ماژول CODAL و آزمون‌های accessibility proxy موفق شدند.
- WebKit: آزمون رابط CODAL، نمایش hub، preview محلی PDF/XLSX و ماتریس UI سبد موفق شد.
- در هر دو مرورگر، آزمون OCR/فایل از fixture ساختگی استفاده می‌کند؛ پیام نتیجه صریحاً اصالت سند یا ارقام مالی را تأیید نمی‌کند.
- این‌ها پذیرش مرورگر خودکارند؛ TalkBack، صفحه‌خوان بومی، صدای واقعی بلندگو، اعلان بومی و عملکرد گوشی فیزیکی را ثابت نمی‌کنند.

## ۳. ماتریس ۱۶ ماژول

> «Workflow» به فایل workflow دارای ارجاع مستقیم یا اجرای پوشش اصلی اشاره دارد. آزمون‌های مشترک در چند ماژول تکرار شده‌اند؛ این هم‌پوشانی عمدی است، نه شمارش مستقل قابلیت.

| # | ماژول UI | آزمون‌های اصلی در مخزن | Workflowهای اصلی | وضعیت بر مبنای شواهد |
|---|---|---|---|---|
| ۱ | جست‌وجوی نمادهای جدید | `external-screener-v130.test.cjs`، `external-screener-browser-v130.cjs` | `smoke-tests.yml`، `webkit-mobile-v106.yml` | پذیرش عملکردی مالک برای ورودی ۱/۲/۸ نماد و خطاها ثبت شده؛ PR #283 ادغام شده؛ داده واقعی فقط برای فولاد/یک روز تطبیق شده و به نماد دیگر تعمیم‌پذیر نیست. |
| ۲ | آموزش کامل سهمینو | `learning-v128.cjs`، `module-hub-v87.test.cjs` | `smoke-tests.yml`، Browser | پذیرش عملکردی مالک برای ۱۵ فصل و مسیرهای اصلی COMPLETE؛ دسترس‌پذیری native/TalkBack هنوز جداگانه تأیید نشده است. |
| ۳ | دستیار تصمیم‌گیری خرید و فروش | `decision-support-v129.test.cjs`، `portfolio-v61-candidate-failclosed.cjs`، `prospective-signal-ledger.test.cjs`، `fixed-rule-evaluator.test.cjs`، `signal-audit-v132.test.cjs`، `candidate-ranking-v133.test.cjs`، `temporal-holdout-v134.test.cjs` | `smoke-tests.yml`، Browser | گیت fail-closed در main فعال است؛ آزمون مرورگر روی main نشان داد history فاقد attestation، candidate/score/stop/target تولید نمی‌کند. **RED برای سیگنال production** تا تعیین verifier و trust anchor مستقل. |
| ۴ | سبد من | `portfolio-pilot.test.cjs`، `holdings-lifecycle-v121.cjs`، `holdings-lifecycle-v127.cjs`، `portfolio-editing-lifecycle-v149.cjs`، `home-portfolio-v61-entry.test.cjs`، `pilot-v61-coverage.test.cjs`، `holdings-ui-matrix-v117.cjs`، `local-backup-v148.test.cjs` | `portfolio-pilot.yml`، `holdings-lifecycle-v121.yml`، `holdings-lifecycle-v127.yml`، `portfolio-editing-lifecycle-v149.yml`، `android-pilot-debug.yml`، `smoke-tests.yml`، `webkit-mobile-v106.yml` | چرخه‌های مصنوعی ۲۰/۱۰۰ دارایی، ویرایش، حذف/undo، backup و UI proxy موفق‌اند؛ پذیرش نهایی روی دستگاه مالک و هم‌ترازی داده واقعی باز است. |
| ۵ | ورود دارایی‌ها | `broker-import-csv-parser-v147.test.cjs`، `broker-import-security-v145.test.cjs`، `broker-import-race-v146.test.cjs`، `broker-import-bulk-transfer.test.cjs`، `broker-amount-limits-v124.cjs` | `smoke-tests.yml`، `android-pilot-debug.yml`، `broker-amount-limits-v124.yml` | parser CSV سخت‌گیرانه و کنترل‌های امنیت/race در main هستند؛ parser ۸/۸، security ۶/۶ و race ۱۱/۱۱ در شواهد PR #282. فایل‌های واقعی سایر کارگزاری‌ها هنوز پذیرش جداگانه ندارند. |
| ۶ | ریسک سبد | `professional-risk-v49.test.cjs`، `portfolio-asset-allocation-v62.test.cjs`، `portfolio-fund-nav-v63.test.cjs`، `fund-nav-quality-v70.test.cjs`، `fund-nav-source-audit-v71.test.cjs`، `portfolio-liquidity-history-v65.test.cjs`، `portfolio-trading-trend-v66.test.cjs`، `portfolio-relative-turnover-v67.test.cjs`، `portfolio-concentration-v68.test.cjs`، `portfolio-top-three-stress-v69.test.cjs`، `portfolio-status-dashboard-v73.test.cjs`، `portfolio-quick-overview-v82.test.cjs`، `portfolio-daily-summary-v83.test.cjs` | `professional-risk-v49.yml`، `smoke-tests.yml`، `quote-basis-v122.yml` | آزمون‌های ایزوله ریسک/تمرکز/NAV موفق‌اند؛ صحت خروجی واقعی به quote/history معتبر و هم‌تراز وابسته است. |
| ۷ | تحلیل تکنیکال | `technical-indicators-v50.test.cjs`، `technical-selector-bridge.test.cjs`، `pilot-v58-price-basis.test.cjs`، `market-history-v113.test.cjs`، `market-freshness-v111.test.cjs`، `tse-client-three-mode-adapter-v161.test.cjs` | `technical-indicators-v50.yml`، `quote-basis-v122.yml`، `live-market-after-close.yml`، `live-market-monitor-v135.yml`، `smoke-tests.yml` | اندیکاتورها و پل انتخاب تاریخچه در fixture موفق‌اند؛ raw/adjusted basis هنوز independently attested نیست. تحلیل مبتنی بر history نامعلوم نباید به سیگنال قابل اقدام تبدیل شود. |
| ۸ | جست‌وجو و بررسی بنیادی CODAL | `fundamental-evidence.test.cjs`، `capital-adjustments.test.cjs`، `fundamental-decision-gate-v150.test.cjs`، `fundamental-audit-findings-gate-v159.test.cjs`، `fundamental-browser-runtime-v150.test.cjs`، `codal-audit-review-v159.test.cjs` | `codal-monitor-v136.yml`، `codal-worker-live-v149.yml`، `codal-pdf-local-ocr-v165.yml`، `smoke-tests.yml` | گیت‌های کد و شواهد بنیادی آزموده شده‌اند؛ اتصال رسمی زنده unverified است. UI هنوز evidence کامل reconciliation سهام روز ثبت را برای DPS تولید نمی‌کند؛ DPS باید blocked بماند. |
| ۹ | ردیف‌های مالی CODAL | `codal-source-rows-v139.test.cjs`، `codal-xlsx-preview-v141.test.cjs`، `codal-xlsx-match-v142.test.cjs`، `audit-gheshdab-price-csv.test.cjs` | `codal-monitor-v136.yml`، `smoke-tests.yml` | استخراج/ارجاع/تطبیق سلول با fixture آزموده شده؛ ردیف و رقم واقعی ناشر بدون اصل سند و بررسی انسانی تأییدشده نیست. |
| ۱۰ | اصل سند CODAL | `codal-original-intake-v138.test.cjs`، `codal-official-document-v143.test.cjs`، `codal-report-link.test.cjs`، `codal-pdf-preview-v155.test.cjs`، `codal-pdf-ocr-v156.test.cjs`، `codal-audit-recheck-v140.test.cjs`، `codal-final-acceptance-v144.test.cjs` | `codal-monitor-v136.yml`، `codal-pdf-local-ocr-v165.yml`، `codal-worker-live-v149.yml`، `webkit-mobile-v106.yml` | hash/preview/OCR محلی کارکرد فنی را می‌آزمایند، نه اصالت منشأ. آخرین probe رسمی CODAL و browser-origin موفق نبود؛ اصالت فایل و ارقام همچنان unverified است. |
| ۱۱ | اطلاعات بورس | `market-symbol-lines.test.cjs`، `market-validation.cjs`، `market-connectivity-page.test.cjs`، `market-freshness-v111.test.cjs`، `market-date-quality-v78.test.cjs`، `market-date-tehran-v127.test.cjs`، `live-market-connectivity.cjs`، `live-market-webgw-fallback.cjs` | `live-market-after-close.yml`، `live-market-monitor-v135.yml`، `mobile-connectivity-diagnostic.yml`، `smoke-tests.yml` | آخرین probe: `UNVERIFIED_HISTORY_NOT_PUBLISHED`؛ quote برابر 20261214 و history برابر 20261213؛ gateway رسمی `UNVERIFIED_NETWORK` با connect timeout. |
| ۱۲ | حجم معامله | `position-size-safe-numbers-v280.test.cjs` | `position-size-safe-numbers-v280.yml`، `smoke-tests.yml` | PR #281 ادغام شده؛ آزمون اختصاصی ۱۶/۱۶ و محاسبه exact BigInt/safe-integer موفق است. پذیرش واقعی روی دستگاه جداست. |
| ۱۳ | هشدار چند نماد | `watchlist-partial-sync.test.cjs`، `watchlist-portfolio-sync-v152.test.cjs`، `field-alert-talkback-v126.cjs` | `android-pilot-debug.yml`، `smoke-tests.yml`، `webkit-mobile-v106.yml` | helperهای همگام‌سازی ۷/۷، partial-sync برابر ۱۵/۱۵ و runtime watchlist برابر ۱۹/۱۹ در شواهد PR #281؛ همگام‌سازی و «بررسی همه نمادها» روی گوشی واقعی هنوز نیازمند پذیرش مالک است. |
| ۱۴ | هشدار قیمت | `field-alert-talkback-v126.cjs` و آزمون‌های Browser هشدار/صدا | `smoke-tests.yml`، Browser؛ `install-alert-voice.yml` صرفاً نمونه نصب صوتی است | آزمون رابط و حفظ متن هشدار موفق؛ پخش صدا در حالت باز برنامه طبق سابقه مالک انجام شده؛ اعلان پس‌زمینه/native notification در UI فعلی وعده داده نشده و پذیرش دستگاهی آن ادعا نشده است. |
| ۱۵ | کنترل ریسک پیشرفته | `professional-risk-v49.test.cjs` و زیرمجموعه آزمون‌های NAV، نقدشوندگی، تمرکز، گردش و داشبورد | `professional-risk-v49.yml`، `smoke-tests.yml` | ۱۵۱ آزمون ایزوله در سابقه CI موفق؛ داده زنده و مبنای تاریخچه همچنان شرط مستقل هستند. |
| ۱۶ | تاریخچه بازار | `market-history-v113.test.cjs`، `market-freshness-v111.test.cjs`، `market-date-quality-v78.test.cjs`، `market-date-tehran-v127.test.cjs`، `pilot-v58-price-basis.test.cjs`، `quote-basis-v122.cjs`، `portfolio-stop-target-basis-v150.test.cjs` | `quote-basis-v122.yml`، `live-market-after-close.yml`، `live-market-monitor-v135.yml`، `technical-indicators-v50.yml`، `smoke-tests.yml` | ساختار و freshness با fixture آزموده شده؛ تاریخچه زنده یک روز عقب‌تر از quote بوده و basis تاریخچه `UNKNOWN_NOT_ATTESTED` است. این ماژول برای خروجی سیگنال‌محور NO-GO می‌ماند. |

## ۴. Workflowهای cross-cutting مهم

| Workflow | دامنه واقعی | نکته تفسیر |
|---|---|---|
| `smoke-tests.yml` | تست‌های Node، integration، Browser/Chromium و بخش بزرگی از ماژول‌ها | یک workflow است، اما چندین فایل و batch آزمون را اجرا می‌کند. |
| `webkit-mobile-v106.yml` | WebKit، intake موبایل CODAL، accessibility proxy، holdings UI، axe و PWA install | proxy مرورگر است، نه دستگاه فیزیکی یا صفحه‌خوان بومی. |
| `android-pilot-debug.yml` | wrapper، bulk transfer، watchlist partial sync، CODAL disclosure، backup و APK debug | APKهای این workflow TEST-ONLY/debug هستند؛ Release امضاشده نیستند. |
| `professional-risk-v49.yml` | ریسک پیشرفته و زیرماژول‌های NAV، نقدشوندگی، تمرکز، گردش و داشبورد | تست مشترک بین ماژول‌های ۶ و ۱۵. |
| `codal-monitor-v136.yml` | جست‌وجو، ردیف‌ها، intake، سند رسمی، OCR، بازبینی و پذیرش CODAL | PASS آزمون‌های fixture با تأیید اتصال/اصالت CODAL یکی نیست. |
| `codal-pdf-local-ocr-v165.yml` | PDF preview، OCR محلی و intake در Chromium/WebKit | خروجی OCR به‌تنهایی نتیجه حسابرس نیست. |
| `codal-worker-live-v149.yml` | API regression و probeهای رسمی/مرورگر/Worker | green job می‌تواند فقط به معنی اجرای موفق diagnostic باشد؛ وضعیت live را از artifact بخوانید. |
| `live-market-after-close.yml` و `live-market-monitor-v135.yml` | freshness، quote/history و دسترسی gateway | وضعیت داده زنده را از status ثبت‌شده بخوانید؛ success بودن workflow گواه pass بازار نیست. |
| `holdings-lifecycle-v121.yml` و `holdings-lifecycle-v127.yml` | چرخه مصنوعی سبد ۲۰ و ۱۰۰ دارایی | fixture synthetic؛ پذیرش سبد واقعی نیست. |
| `portfolio-editing-lifecycle-v149.yml` | افزودن/ویرایش/حذف/undo و حفظ داده | داده synthetic؛ پذیرش دستگاهی مستقل است. |
| `technical-indicators-v50.yml` و `quote-basis-v122.yml` | اندیکاتور و سازگاری quote/history | basis مستقل تولیدی هنوز تعیین نشده است. |
| `position-size-safe-numbers-v280.yml` | محاسبه exact و safe integer | ۱۶/۱۶ در شواهد PR #281. |
| `public-deployment-v120.yml` و `pwa-asset-integrity-v125.yml` | انتشار عمومی PWA و موجودی asset/cache | انتشار PWA با انتشار APK امضاشده یکی نیست. |
| `android-release.yml` | ساخت APK/AAB امضاشده | فقط `workflow_dispatch`؛ در این snapshot برای 1.0.5 اجرا نشده است. |

## ۵. وضعیت زنده آخرین probeها

### بازار
- Run `49278749283`: `LIVE_MARKET_STATUS=UNVERIFIED_HISTORY_NOT_PUBLISHED`.
- Quote روز 20261214 و آخرین history روز 20261213 بود.
- WebGW رسمی: `UNVERIFIED_NETWORK`، `UND_ERR_CONNECT_TIMEOUT`.
- ۵ آزمون تشخیصی موفق شدند، از جمله آزمونی که تصریح می‌کند timeout شبکه هرگز PASS داده بازار نیست.
- نتیجه: تا هم‌ترازی تاریخ quote/history و تأیید منبع، خروجی مبتنی بر این داده قابل اقدام نیست.

### CODAL
- Run `49278749430`: آزمون‌های monitor موفق؛ probe سند و transport با `UNVERIFIED_NETWORK` و DNS `EAI_AGAIN` ثبت شد.
- Final acceptance: `BLOCKED_EXTERNAL_EVIDENCE`؛ اصل فایل رسمی/جست‌وجوی زنده/منشأ مستقل/ردیف‌های مالی مستقل تأیید نشده‌اند.
- Run `49278749441`: آزمون API/Worker موفق؛ CODAL direct transport همچنان `UNVERIFIED_NETWORK` با `UND_ERR_CONNECT_TIMEOUT`، direct browser `DIRECT_CODAL_BROWSER_TIMEOUT` و browser fallback `UNVERIFIED_BROWSER_FALLBACK`.
- نتیجه: green workflow یا hash محلی، اصالت سند و صحت رقم مالی را اثبات نمی‌کند.

## ۶. مواردی که اکنون نباید دوباره اجرا یا از مالک درخواست شوند

- آزمون‌های ماژول سوم که در PR #287 با ۶۶/۶۶ موفق شدند؛ گیت fail-closed اکنون در main است و Browser روی main نیز رفتار آن را تأیید کرده است.
- آزمون‌های اصلی ماژول جست‌وجوی نمادهای جدید و پذیرش یک/دو/هشت نماد؛ PR #283 merged و پذیرش مالک ثبت شده است.
- پذیرش ۱۵ فصل آموزش؛ PR #284 و گزارش پذیرش مالک بسته‌اند.
- آزمون‌های position-size، parser CSV، source identity/CODAL gate و watchlist که PRهای #281/#282/#285 آن‌ها را ادغام کرده‌اند.
- دریافت تاریخچه ۱۹/۱۹ نماد، ورود XLSX پایه ۱۹ نماد، پخش صدای هشدار در حالت باز برنامه و استخراج/پیش‌نمایش XLSX کدال که قبلاً از مالک گزارش شده‌اند.
- live CODAL/TSETMC probe تا وقتی مسیر شبکه تغییر نکرده است؛ نتیجه آخر UNVERIFIED است و تکرار بدون تغییر شبکه ارزش تشخیصی تازه‌ای ندارد.

## ۷. گیت‌های باز و کارهای مالک

### کارهای قابل انجام خودکار در مخزن/CI
1. تکمیل نگاشت دقیق هر فایل آزمون به command واقعی workflow؛ فایل‌های صرفاً موجود در `tests/` نباید خودکار «اجراشده» تلقی شوند.
2. بازبینی test scripts تشخیصی که فقط با `workflow_dispatch` یا دستی اجرا می‌شوند و جداسازی آن‌ها از suiteهای CI عادی.
3. تکمیل آزمون‌های عددی مستقل شاخص‌های ریسک/اندیکاتور فقط در نقاطی که هنوز oracle معلوم و coverage صریح ندارند؛ دریافت دوباره تاریخچه ۱۹/۱۹ تکرار نشود.
4. طراحی فرم/مدل reconciliation سهام روز ثبت برای DPS، بدون بازکردن گیت فعلی تا زمانی که evidence کامل و مستقل تولید شود.
5. تکمیل گزارش traceability برای تمام فایل‌های آزمون و workflowهای دارای path filter.

### مواردی که واقعاً به مالک وابسته‌اند
1. تعیین مرجع/سیاست trust anchor برای raw/adjusted history و attestation مستقل؛ هیچ کلید خصوصی یا secret لازم نیست یا نباید ارسال شود.
2. بررسی انسانی اصل PDF و ارقام CODAL و تأیید یا رد یافته‌های حسابرس؛ OCR جای آن را نمی‌گیرد.
3. پذیرش روی گوشی واقعی: همگام‌سازی watchlist از سبد، بررسی همه نمادها، صدای هشدار، اعلان‌ها و accessibility native.
4. تطبیق quote/history برای هر نماد واقعی جداگانه؛ نتیجه فولاد به نماد دیگر تعمیم داده نشود.
5. اجرای دستی workflow تولیدی 1.0.5 / Version Code 6 فقط پس از بسته‌شدن تمام گیت‌ها و تأیید صریح مالک.
6. بررسی هویت/اطلاعات تماس ناشر، متن حقوقی، پنل و رسید واقعی ارسال فروشگاه‌ها.

## ۸. تصمیم

**NO-GO برای انتشار 1.0.5 / Version Code 6.**

علل اصلی: نبود trust anchor مستقل برای history، داده زنده بازار با تاریخ ناهماهنگ و gateway timeout، CODAL با منشأ و اصل سند تأییدنشده، نبود reconciliation کامل DPS در UI و پذیرش نهایی دستگاه/Release هنوز انجام‌نشده.

این گزارش، موجودی و نگاشت اولیه را ثبت می‌کند؛ تا تکمیل traceability فایل‌به-workflow و گیت‌های انسانی، هیچ ماژولی صرفاً به‌خاطر داشتن فایل تست یا CI سبز «آماده انتشار» محسوب نمی‌شود.
