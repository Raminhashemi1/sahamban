# ماتریس یکپارچه ماژول‌ها، آزمون‌ها و Workflowهای CI — ۱۴ دسامبر ۲۰۲۶

## ۱. دامنه و snapshot

این گزارش، مرحله فهرست‌برداری و نگاشت اولیه برنامه «ممیزی یکپارچه ماژول‌ها» است؛ **گزارش GO برای انتشار نیست** و جای پذیرش دستگاه واقعی، منبع زنده یا بررسی انسانی را نمی‌گیرد.

- مخزن: `Raminhashemi1/sahamban`
- مبنای کد: commit 1fd7ee8679af8efe40120e4df864bc9ebea49bbf؛ docs merge: 08192dd224524b414afe55e4c70e6fce97efdeb5؛ Android homepage regression merge: 6f00db3a6b8b37259fdb8c400b73a198df76100a؛ main فعلی در زمان snapshot: 6f00db3a6b8b37259fdb8c400b73a198df76100a.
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
| ۴ | سبد من | portfolio-pilot.test.cjs، holdings-lifecycle-v121.cjs، holdings-lifecycle-v127.cjs، portfolio-editing-lifecycle-v149.cjs، home-portfolio-v61-entry.test.cjs، pilot-v61-coverage.test.cjs، holdings-ui-matrix-v117.cjs، local-backup-v148.test.cjs، android-pilot-wrapper.test.cjs | portfolio-pilot.yml، holdings-lifecycle-v121.yml، holdings-lifecycle-v127.yml، portfolio-editing-lifecycle-v149.yml، android-pilot-debug.yml، smoke-tests.yml، webkit-mobile-v106.yml | چرخه‌های مصنوعی ۲۰/۱۰۰ دارایی، ویرایش، حذف/undo، backup و UI proxy موفق‌اند؛ PR #288 پیش‌فرض homepage APK را regression-test می‌کند؛ پذیرش نهایی روی دستگاه مالک و هم‌ترازی داده واقعی باز است. |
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


## ۹. فهرست دقیق اجرای Workflowها

این فهرست از متن واقعی ۲۸ فایل YAML در main استخراج شده است. «وجود فایل آزمون» به‌تنهایی به معنی اجراشدن آن نیست؛ فقط فرمان‌هایی که در ستون اجرا آمده‌اند، توسط همان Workflow فراخوانی می‌شوند.

| Workflow | Trigger واقعی | فرمان‌ها/اسکریپت‌های مرتبط | نوع اجرا و محدودیت |
|---|---|---|---|
| `android-pilot-debug.yml` | pull_request، push با paths filter، workflow_dispatch | node --test: broker-import-bulk-transfer، watchlist-partial-sync، android-pilot-wrapper، codal-disclosure-v137، local-backup-v148؛ سپس Gradle برای APK اصلی، SAF آزمایشی و Education آزمایشی | ساخت APKهای debug/test-only؛ نصب و پذیرش گوشی واقعی نیست. |
| `android-release.yml` | فقط workflow_dispatch | آزمون Node مستقیم در این workflow فهرست نشده؛ Gradle assembleRelease / bundleRelease / both و امضای owner-injected | تنها مسیر بسته production؛ اجرای دستی مالک و secrets امضا لازم است. در این snapshot برای 1.0.5 اجرا نشده. |
| `broker-amount-limits-v124.yml` | pull_request، push، workflow_dispatch | tests/broker-amount-limits-v124.cjs | regression محاسبات امن مبلغ؛ Playwright نصب می‌شود. |
| `cloudflare-pilot-deploy.yml` | فقط workflow_dispatch | node --test: generate-pilot-deploy-config، worker-api، pilot-orders-api، mint-pilot-token؛ سپس remote D1 migration و Wrangler deploy | این workflow صرفاً test نیست؛ استقرار واقعی Worker و migration از راه دور انجام می‌دهد. |
| `cloudflare-readonly-check.yml` | فقط workflow_dispatch | اتصال read-only به Cloudflare | diagnostic؛ نه آزمون ماژول محصول و نه deploy. |
| `codal-monitor-v136.yml` | workflow_dispatch، schedule، push با paths filter | node --test: codal-response-v137، codal-search-quality، codal-browser-quality، codal-report-link، fundamental-evidence، codal-disclosure-v137، codal-original-intake-v138، codal-source-rows-v139، codal-audit-recheck-v140، codal-xlsx-preview-v141، codal-xlsx-match-v142، codal-official-document-v143، codal-final-acceptance-v144؛ به‌علاوه connectivity، official-document و final-acceptance live scripts | ترکیبی از regression fixture و probe زنده؛ نتیجه live باید از artifact/status خوانده شود. |
| `codal-pdf-local-ocr-v165.yml` | pull_request با paths filter | node --test: codal-pdf-preview-v155 و codal-pdf-ocr-v156؛ سپس codal-tesseract-live-v156 و codal-mobile-intake-v153 با Chromium و WebKit | OCR/preview محلی؛ اصالت PDF یا صحت ارقام را تأیید نمی‌کند. |
| `codal-tsetmc-fallback-v151.yml` | push فقط روی branch codal-completion-20261210 و workflow_dispatch | node --check و node tests/codal-tsetmc-fallback-v151.cjs | روی push عادی main اجرا نمی‌شود؛ fallback diagnostic است. |
| `codal-worker-live-v149.yml` | pull_request، push با paths filter، workflow_dispatch | node --test: codal-transport-diagnostic، codal-official-document، codal-disclosure-v137، codal-browser-fallback-v162، worker-api؛ سپس connectivity، official-browser-live، browser-fallback-live و codal-worker-live | regression API + probeهای زنده؛ green بودن job به معنی تأیید منبع نیست. |
| `holdings-lifecycle-v121.yml` | pull_request، push، workflow_dispatch | tests/holdings-lifecycle-v121.cjs | چرخه مصنوعی ۲۰ دارایی؛ browser runtime. |
| `holdings-lifecycle-v127.yml` | pull_request، push، workflow_dispatch | tests/holdings-lifecycle-v127.cjs | چرخه مصنوعی ۱۰۰ دارایی؛ browser runtime. |
| `install-alert-voice.yml` | push با paths filter، workflow_dispatch | دریافت MP3 و نصب sample صوتی | نمونه نصب صوتی؛ آزمون پذیرش بلندگوی واقعی نیست. |
| `live-market-after-close.yml` | push روی main، workflow_dispatch | live-market-connectivity، live-market-webgw-fallback، node --test after-close-summary و اجرای after-close-summary | probe زنده بازار + خلاصه؛ UNVERIFIED_NETWORK نباید PASS بازار تعبیر شود. |
| `live-market-monitor-v135.yml` | workflow_dispatch، schedule، push با paths filter | node --check و اجرای live-market-connectivity و market-freshness-v111 | پایش زنده؛ status ثبت‌شده معیار است، نه صرفاً conclusion workflow. |
| `mobile-connectivity-diagnostic.yml` | push فقط روی branch diagnostic/mobile-tsetmc-probe، pull_request به main | node --test tests/market-connectivity-page.test.cjs | UI diagnostic؛ push عادی main ندارد. |
| `pilot-worker-build.yml` | push/pull_request با paths filter، workflow_dispatch | node --test: worker-api، pilot-orders-api، mint-pilot-token؛ worker-local-runtime در حالت‌های عادی/ORDERS/PREPAID؛ Wrangler dry-run و local D1 | build محلی/آزمایشی Worker؛ deploy تولیدی نیست. |
| `portfolio-editing-lifecycle-v149.yml` | pull_request، push با paths filter، workflow_dispatch | tests/portfolio-editing-lifecycle-v149.cjs | افزودن/ویرایش/حذف/undo روی fixture. |
| `portfolio-pilot.yml` | push فقط روی branch pilot/mobile-portfolio-v48، pull_request به main | tests/portfolio-pilot.test.cjs | push روی main ندارد؛ PR به main می‌تواند آن را اجرا کند. |
| `portfolio-stop-target-basis-v150.yml` | pull_request با paths filter، workflow_dispatch | node --test tests/portfolio-stop-target-basis-v150.test.cjs | بررسی stop/target basis؛ آزمون مستقل داده زنده نیست. |
| `position-size-safe-numbers-v280.yml` | pull_request، push روی main، workflow_dispatch | node --test tests/position-size-safe-numbers-v280.test.cjs | ۱۶ آزمون exact BigInt/safe-integer. |
| `professional-risk-v49.yml` | push روی main/feature، pull_request، workflow_dispatch | یک فرمان node --test شامل ۲۷ فایل: professional-risk، NAV، liquidity، turnover، concentration، stress، dashboards، market date quality و portfolio pilot coverage | suite مشترک چند ماژول؛ نتایج synthetic جای داده واقعی را نمی‌گیرند. |
| `public-deployment-v120.yml` | workflow_dispatch، schedule، push/pull_request با paths filter | node --check public-deployment-v120، node --test codal-mobile-origin-test-v161، سپس public-deployment-v120 | probe HTTPS عمومی PWA؛ انتشار APK امضاشده نیست. |
| `pwa-asset-integrity-v125.yml` | pull_request، push روی main، workflow_dispatch، schedule | node --test pwa-asset-retry-v125؛ سپس pwa-asset-integrity-v125 عادی و --public | integrity/cache inventory و probe عمومی. |
| `quote-basis-v122.yml` | pull_request، push روی main، workflow_dispatch | tests/quote-basis-v122.cjs با Chromium | quote basis و atomicity؛ نتیجه fixture از منبع زنده جداست. |
| `smoke-tests.yml` | push و pull_request روی main، workflow_dispatch | چندین فرمان node --test برای UI/UX، security، Worker، prospective ledger، fixed evaluator، decision/screener/market sample/audit/ranking/holdout، CODAL، market, broker import و watchlist؛ Python D1 integration؛ سپس browser.cjs، codal-mobile-intake-v153، field-alert-talkback-v126، learning-v128، external-screener-browser-v130، market-sample-browser-v131، holdings-ui-matrix-v117، portfolio candidate failclosed، axe، PWA install و Android low-end | بزرگ‌ترین suite cross-cutting؛ فرمان‌های مستقیم در همین YAML خطوط steps 19–110 ثبت‌اند. هر test file دیگری که در این فرمان‌ها نیست، صرفاً به‌دلیل حضور در tests/ اجراشده محسوب نمی‌شود. |
| `technical-indicators-v50.yml` | push روی main/feature، pull_request، workflow_dispatch | node --test technical-indicators-v50 و technical-selector-bridge | اندیکاتور و پل انتخاب تاریخچه با fixture. |
| `tsetmc-browser-cors-v149.yml` | pull_request، push با paths filter، workflow_dispatch | tests/tsetmc-browser-cors-v149.cjs با Chromium | diagnostic CORS؛ probe موفق به معنی attestation مبنای قیمت نیست. |
| `webkit-mobile-v106.yml` | pull_request، push روی main، workflow_dispatch | webkit-mobile-v106، codal-mobile-intake-v153، webkit-a11y-proxy-v109، holdings-ui-matrix-v117، portfolio-axe-v118، pwa-install-v119 با WebKit | browser proxy؛ TalkBack/صفحه‌خوان/گوشی فیزیکی را تأیید نمی‌کند. |

### ۹.۱. طبقه‌بندی Triggerها

- **push/pull_request روی main:** smoke، technical indicators، position-size، professional-risk، quote-basis، WebKit و چند workflow دیگر؛ بعضی از آن‌ها paths-filtered هستند و روی هر تغییر اجرا نمی‌شوند.
- **workflow_dispatch-only یا عمدتاً دستی:** android-release، cloudflare deploy، Cloudflare read-only diagnostic و برخی probeهای CODAL/TSETMC. این موارد را نباید در شمارش CI عادی main وارد کرد.
- **schedule:** CODAL monitor، live-market monitor و public deployment smoke؛ اجرای زمان‌بندی‌شده با پذیرش انسانی یا تأیید منبع یکی نیست.
- **push روی branch غیر-main:** codal-tsetmc-fallback، mobile-connectivity diagnostic و portfolio-pilot دارای branch-specific trigger هستند؛ push عادی main آن‌ها را اجرا نمی‌کند.

### ۹.۲. قاعده گزارش آزمون

1. نام فایل در tests/ فقط «موجود» را ثابت می‌کند؛ برای PASS باید فرمان واقعی و اجرای workflow مشخص باشد.
2. workflow conclusion=success برای diagnostic زنده کافی نیست؛ باید status داخلی مانند UNVERIFIED_NETWORK، UNVERIFIED_HISTORY_NOT_PUBLISHED یا DIRECT_CODAL_BROWSER_TIMEOUT خوانده شود.
3. APK debug، PWA public deployment، CODAL OCR و market fixture چهار نوع شواهد متفاوت‌اند و جای یکدیگر را نمی‌گیرند.
4. فایل‌های path-filtered، manual-only و branch-specific در CI عادی main اجرا نمی‌شوند مگر trigger مربوط رخ دهد.
5. این ماتریس مسیرهای فرمان را نشان می‌دهد؛ تعداد واقعی تست‌های PASS باید از log همان run و همان HEAD استخراج شود.


## ۱۰. افزوده پس از PR #288 و وضعیت snapshot جاری

- main فعلی در snapshot این سند: 6f00db3a6b8b37259fdb8c400b73a198df76100a؛ این commit فقط regression test صفحه پیش‌فرض APK را اضافه می‌کند و رفتار runtime را تغییر نمی‌دهد.
- PR #288: ۱۴/۱۴ workflow runs روی شاخه PR موفق شدند؛ آزمون جدید تأیید کرد Gradle default start URL همان صفحه اصلی عمومی Sahmino است، MainActivity همان START_URL را بارگذاری می‌کند و primary APK build step مسیر SAF/CODAL diagnostic را به‌عنوان homepage override نمی‌کند.
- ساخت APK در CI همچنان debug/test-only است؛ این نتیجه جای نصب و پذیرش واقعی روی گوشی مالک نیست.
- گزارش release status و matrix به‌عنوان اسناد مرجع در PR #278 ادغام شده‌اند؛ این PR #289 فقط نقشه traceability و command inventory را اضافه می‌کند.
- main push پس از PR #288 روی HEAD 6f00db3: ۱۲/۱۲ workflow SUCCESS؛ این نتیجه از اجرای commit-specific استخراج شده است.


### ۹.۳. فرمان‌های دقیق smoke-tests.yml

این‌ها فرمان‌های مستقیم مشاهده‌شده در فایل workflow هستند؛ موارد گروهی در یک فرمان node --test با هم اجرا می‌شوند.

- node tests/smoke.cjs
- node --test: compact-dashboard-v92، beginner-experience-v93، module-finder-v94، beginner-reading-v95، visual-consistency-v96، mobile-table-v97، holdings-view-v98، holdings-cards-v99، ux-milestone-v100، mobile-performance-v101، browser-perf-v102، update-notice-v103، cache-refresh-v103، card-search-v104، keyboard-access-v105.
- node --test module-hub-v87.test.cjs
- node --test mobile-guidance-v91.test.cjs
- node sw-offline.cjs
- node --test reliability-security-v149.test.cjs
- node --test portfolio-insights-scroll-v115.test.cjs
- node --test portfolio-stop-target-basis-v150.test.cjs
- node --test subscription-entitlements.test.cjs + subscription-orders.test.cjs
- node --test prepaid-plans.test.cjs
- node --test prepaid-access-gate.test.cjs
- node --test prepaid-orders-api.test.cjs
- node --test prepaid-account-overview.test.cjs
- node --test prepaid-settlement.test.cjs
- node --test pro-access-gate.test.cjs
- node --test worker-api.test.cjs
- node --test pilot-orders-api.test.cjs
- node --test mint-pilot-token.test.cjs
- node --test manual-bank-reconciliation.test.cjs
- node --test manual-subscription-settlement.test.cjs
- node --test manual-settlement-db.test.cjs
- node --test prospective-signal-ledger.test.cjs
- node --test fixed-rule-evaluator.test.cjs
- node --test android-pilot-wrapper.test.cjs
- node --test generate-pilot-deploy-config.test.cjs
- node --test d1-schema.test.cjs
- python d1-schema.integration.test.py
- python d1-prepaid-migration.test.py
- python d1-prepaid-settlement-sqlite.integration.test.py
- node --test: decision-support-v129، external-screener-v130، market-sample-v131، signal-audit-v132، candidate-ranking-v133، temporal-holdout-v134.
- node --test fundamental-evidence.test.cjs
- node --test capital-adjustments.test.cjs
- node --test tse-client-three-mode-adapter-v161.test.cjs
- node --test audit-gheshdab-price-csv.test.cjs
- node --test fundamental-decision-gate-v150.test.cjs
- node --test: codal-audit-review-v159 + fundamental-audit-findings-gate-v159.
- node --test fundamental-browser-runtime-v150.test.cjs
- node --test: codal-search-quality، codal-source-rows-v139، codal-original-intake-v138، codal-browser-quality.
- node --test codal-audit-recheck-v140.test.cjs
- node --test: codal-audit-findings-v157 + codal-pdf-ocr-v156.
- node --test portfolio-price-empty-v116.test.cjs
- node --test market-connectivity-page.test.cjs
- node --test market-symbol-lines.test.cjs
- node --test market-history-v113.test.cjs
- node market-validation.cjs
- node market-freshness-v111.test.cjs
- node --test market-date-tehran-v127.test.cjs
- node live-market-connectivity.cjs
- node --test broker-import-security-v145.test.cjs
- node --test broker-import-csv-parser-v147.test.cjs
- node --test broker-import-race-v146.test.cjs
- node --test watchlist-portfolio-sync-v152.test.cjs
- node --test local-backup-v148.test.cjs
- node --test: pilot-v61-coverage + home-portfolio-v61-entry.
- Browser/runtime scripts: browser.cjs، codal-mobile-intake-v153.cjs، field-alert-talkback-v126.cjs، learning-v128.cjs، external-screener-browser-v130.cjs، market-sample-browser-v131.cjs، holdings-ui-matrix-v117.cjs، portfolio-v61-candidate-failclosed.cjs، portfolio-axe-v118.cjs، pwa-install-v119.cjs، android-lowend-v110.cjs.

**مهم:** این inventory فرمان‌ها را از YAML ثبت می‌کند؛ برای هر فایل، PASS فقط وقتی معتبر است که همان فرمان در log یک run مشخص با همان HEAD واقعاً اجرا و موفق شده باشد. تست‌های داخل یک فرمان چندفایلی نیز باید از log همان فرمان شمارش شوند، نه از تعداد فایل‌ها.


---

## ۹. یافته تکمیلی پس از ممیزی اولیه — PR #290

بازبینی مصرف‌کنندگان تاریخچه نشان داد گیت مستقل مبنای قیمت در v129 هنوز در دو بخش دیگر اعمال نشده بود:

1. `technical-analysis-v50.js` می‌توانست SMA20، RSI14 و MACD را از تاریخچه `pClosing` با `UNKNOWN_NOT_ATTESTED` محاسبه و نمایش دهد.
2. `professional-risk-v49.js` می‌توانست correlation، maximum drawdown، scorecard، daily price return، stress/Monte Carlo، allocation weights و هشدارهای وابسته به بازده تاریخی را بدون attestation محاسبه کند.

PR #290 این مصرف‌کنندگان را به `SahambanDecisionV129.requireHistoryPriceBasis` متصل می‌کند. در production verifier وجود ندارد؛ بنابراین خروجی‌های قیمت‌محور تا تعیین trust anchor مستقل مسدود می‌شوند. آزمون‌های مثبت صرفاً از verifier ساختگی مخصوص fixture استفاده می‌کنند و به هیچ‌وجه verifier تولیدی ایجاد نمی‌کنند.

**وضعیت هنگام نگارش:** PR #290 باز است؛ تا سبزشدن همه suiteها و ادغام آن، رفع نقص را قطعی ندانید. محاسبات صرفاً مبتنی بر `qTotCap` به‌دلیل مستقل بودن از مبنای `pClosing` مسدود نمی‌شوند.
