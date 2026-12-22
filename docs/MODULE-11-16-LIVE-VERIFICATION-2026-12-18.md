# گزارش وضعیت آزمون و شواهد زنده ماژول‌های ۱۱ و ۱۶ — ۱۸ دسامبر ۲۰۲۶

## دامنه و شناسه اجرا

- مخزن: `Raminhashemi1/sahamban`
- شاخه: `feat/modules-11-16-market-data-validation-v1`
- درخواست تغییر: #304 (Draft؛ باز)
- commit بررسی‌شده: `fcb342deef6ac9e3fe766d5ef2fb079c4dcb0337`
- CI مربوط به این commit: ۱۹ از ۱۹ workflow موفق؛ هیچ workflow ناموفق نیست.
- اجرای جامع `Sahamban smoke tests`: هر سه job یعنی `smoke`، `browser` و `module-3-live-three-mode` موفق‌اند.
- تست‌های رله CODAL ایران و preflight لیارا در job اصلی smoke اجرا شدند: ۱۷ تست، ۱۷ موفق، صفر ناموفق.

**تفسیر:** سبز بودن CI، صحت تست‌های قطعی و شبیه‌سازی‌شده را نشان می‌دهد؛ به‌تنهایی دسترسی زنده به TSETMC یا CODAL را اثبات نمی‌کند.

## ۱. ماژول ۱۶ — تاریخچه فولاد

### موارد تأییدشده آفلاین

ممیزی آفلاین فایل `TSDBtablereport.xlsx` نتیجه‌های زیر را ثبت کرده است:

- SHA-256: `dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5`
- ۴٬۰۴۰ ردیف داده با ۴٬۰۴۰ تاریخ یکتا و مرتب؛ بدون تاریخ تکراری.
- ۳٬۹۳۶ ردیف معاملاتی و ۱۰۴ ردیف بدون معامله.
- کنترل‌های عددی High/Low، Open/Last و VWAP برای ردیف‌های معاملاتی انجام شده‌اند.
- محاسبات SMA، RSI و MACD در ممیزی آفلاین بازتولید شده‌اند.
- ۱۴ فایل PDF آینه‌ای مرتبط با رویدادهای ۲۰۲۰ تا ۲۰۲۶، در مجموع ۳۶ صفحه OCRشده دارند؛ تطبیق hash/size فقط تمامیت نسخه‌های آینه‌ای را نشان می‌دهد.

### موارد تأییدنشده و مسدود

- اصل رسمی CODAL و منشأ رسمی هیچ‌یک از ۱۴ سند آینه‌ای تأیید نشده است.
- correction chain و تعیین سند حاکم برای موارد هم‌پوشان/اصلاحیه، از جمله 749046/751160 و 921904/922050، باز است.
- پنج سرنخ افزایش سرمایه پیش از ۲۰۲۰ هنوز اصل سند رسمی و شماره رهگیری تأییدشده ندارند.
- inventory کامل سود نقدی و تاریخ‌های ex-dividend پیش از ۲۰۲۰ موجود نیست.
- ضریب تعدیل، سری capital-adjusted قابل انتشار و سری total-return تأیید نشده‌اند؛ attestation مستقل صادر نشده و سیگنال معاملاتی غیرفعال می‌ماند.

## ۲. ماژول ۱۱ — اتصال زنده بازار

### Worker مستقر TSETMC

آزمون فقط‌خواندنی از مسیر Worker مستقر، با Origin دقیق PWA و نماد فولاد، به نتیجه زیر رسید:

- status: `UNVERIFIED_WORKER_UPSTREAM_NETWORK`
- مرحله شکست: `instrument-search`
- پاسخ Worker: HTTP 502 / `UPSTREAM_NETWORK_ERROR`
- `upstreamStatus` و علت شبکه در نسخه مستقر ثبت نشده‌اند؛ artifact مقدار `workerDiagnostics=UNAVAILABLE_OR_LEGACY` دارد.
- چون جست‌وجوی نماد شکست خورد، endpoint قیمت پایانی و تاریخچه روزانه در این اجرا آزمایش نشدند.

Artifact: run `50306194717`، artifact `17231775241`.

### مسیرهای جایگزین و تشخیص مرورگر

- GitHub runner به مسیر مستقیم بازار: `UNVERIFIED_NETWORK` با `UND_ERR_CONNECT_TIMEOUT`.
- درگاه رسمی TSE و دو endpoint عمومی Agah Research: هر چهار درخواست با `UND_ERR_CONNECT_TIMEOUT` خاتمه یافتند؛ داده‌ای دریافت نشد.
- صفحه عمومی TSEDB: `UNVERIFIED_NETWORK_TIMEOUT`.
- آزمون مرورگر برای CDN TSETMC: `UNVERIFIED_BROWSER_TIMEOUT`؛ شاهدی که CORS را به‌عنوان علت مستقل ثابت کند ثبت نشد.
- آزمون سه‌حالته Module 3 برای فولاد: `INSUFFICIENT_EVIDENCE`؛ دریافت TSETMC ناموفق و جست‌وجوی CODAL در نتیجه آن در دسترس نبود.

این نتایج «داده صفر» یا «نماد پیدا نشد» نیستند؛ همگی وضعیت عدم امکان راستی‌آزمایی به‌علت شبکه‌اند. همچنین از آن‌ها نمی‌توان HTTP 403، محدودیت جغرافیایی، CAPTCHA یا TLS failure را نتیجه گرفت.

## ۳. CODAL و رله ایران

- تست‌های واحد، schema و مرزهای امنیتی رله محلی موفق‌اند.
- workflow زنده Liara اجرا نشده است؛ runtime ایران provision نشده و Worker هنوز به relay وصل نیست.
- probeهای زنده مستقیم CODAL، دریافت اصل سند و بعضی probeهای دستی در workflow مربوطه عمداً به‌دلیل manual-only gate اجرا نشده‌اند.
- بنابراین اصل CODAL، جست‌وجوی زنده رسمی و انتقال از منطقه ایران همچنان تأییدنشده‌اند.

برای اجرای آزمون موقت، مالک باید ابتدا اپ Docker اختصاصی در پلن منطقه ایران ایجاد کند، secretهای `LIARA_API_TOKEN` و `CODAL_RELAY_TOKEN` و متغیر `LIARA_APP_NAME` را در GitHub تنظیم کند و سپس workflow دستی را با عبارت تأیید دقیق اجرا کند. هیچ‌یک از این مراحل به‌صورت خودکار یا از این commit انجام نشده است.

## ۴. وضعیت پذیرش

| بخش | وضعیت |
|---|---|
| Module 11 — تست‌های قطعی، schema و fail-closed | PASS |
| Module 11 — دسترسی زنده به TSETMC از Worker | BLOCKED / UNVERIFIED |
| Module 11 — quote و daily history زنده | NOT REACHED |
| Module 16 — تمامیت workbook و تحلیل آفلاین | PASS |
| Module 16 — تمامیت فایل‌های PDF آینه‌ای و OCR | PASS برای نسخه آینه‌ای؛ نه اصالت رسمی |
| Module 16 — منشأ رسمی CODAL و correction chain | BLOCKED / UNVERIFIED |
| Module 16 — رویدادهای پیش از ۲۰۲۰ و inventory سود نقدی | BLOCKED |
| Module 16 — تعدیل مستقل و total-return | NOT APPROVED |
| انتشار سیگنال معاملاتی | DISABLED |

## ۵. تغییرات و گام بعدی

- در این commit فقط اجرای `npm --prefix codal-iran-relay test` به smoke workflow افزوده شده است؛ این گام اکنون در CI موفق است.
- `main`، Worker مستقر، Production، secrets، bindingها و منابع ابری تغییر نکرده‌اند.
- هیچ منبع پولی یا اپ Liara ایجاد/شروع نشده است.
- گام بعدی Module 11: پس از بررسی و مجوز صریح مالک، workflow دستی Cloudflare روی `main` برای deploy تشخیصی و ثبت cause شبکه اجرا شود؛ این کار بخشی از CI عادی نیست.
- گام بعدی CODAL: فقط با دسترسی رسمی قابل‌دسترس، آزمون محدود relay در منطقه ایران و سپس دریافت اصل سندها و correction chain.
- گام بعدی Module 16: تکمیل اسناد رسمی و تاریخ مؤثر هر رویداد، inventory سود نقدی قبل از ۲۰۲۰ و attestation مستقل؛ تا آن زمان هیچ ضریب یا سری تعدیل‌شده‌ای منتشر نشود.

**نتیجه نهایی:** کیفیت و آزمون‌های آفلاین/قطعی هر دو ماژول سبز است؛ پذیرش زنده ماژول ۱۱ و تأیید منشأ/تعدیل ماژول ۱۶ هنوز مسدود است. این دو وضعیت نباید با یکدیگر یا با سبز بودن CI اشتباه گرفته شوند.


## Addendum — 2026-12-22: current Module 11 live-market evidence and next gate

All timestamps below are UTC; the reports also record `Asia/Tehran`.

### Latest read-only runs (no repeated manual dispatch)

- **After-close check, run 51108764652**, artifact `17567447577`, checked at `2026-12-22T16:24:26Z`:
  - TSETMC CDN: `UNVERIFIED_NETWORK`, `UND_ERR_CONNECT_TIMEOUT`.
  - Official TSE web gateway: `UNVERIFIED_NETWORK`, `UND_ERR_CONNECT_TIMEOUT`.
  - Summary: `NOT_VERIFIED`. This says nothing about connectivity from the owner's phone.
- **Deployed Worker probe, run 51107648642**, artifact `17568890348`, checked at `2026-12-22T16:19:48Z`:
  - Exact public PWA-origin GET reached the existing Worker route.
  - Worker returned HTTP 502, `UPSTREAM_NETWORK_ERROR`, stage `instrument-search`.
  - `workerDiagnostics=UNAVAILABLE_OR_LEGACY`; network category and upstream cause are absent. This is not evidence of CORS failure and does not distinguish DNS/TLS/connectivity/redirect.
- **Alternate broker read-only check, same smoke run**, artifact `17568581878`, checked at `2026-12-22T16:19:50Z`:
  - Agah base-info and trade-history returned HTTP 200; exact identity matched `فولاد / IRO1FOLD0001`.
  - Quote and latest daily-history row agree on date `2026-12-21`; last price 5,950 Rial and close 5,860 Rial. Thirty history rows were returned with zero invalid dates and zero duplicate dates.
  - The published `lastTradeDateTime` is `2026-12-21T00:00:00`; both it and `serverNow=00:00:00` are midnight sentinels. Therefore `lastTradeTimeVerified=false`. The last intraday candle is labelled 12:30, but that is a candle timestamp, **not an independently verified last execution timestamp**.
  - The diagnostic occurred after close on 2026-12-22 while the newest broker row was 2026-12-21. It is not a current-session quote. The 2026-12-15 TSEDB comparison in this artifact uses a hard-coded previously recorded value, not a fresh workbook read or an independent current reference.
  - TSE Gateway MarketWatch and MarketDate both timed out with `UND_ERR_CONNECT_TIMEOUT`.

### Current decision

```
module11SoftwareValidation = PASS
module11AgahIdentityAndDailyHistoryReconciliation = PARTIAL
module11CurrentSessionQuote = UNVERIFIED
module11LastTradeTimestamp = UNVERIFIED_MIDNIGHT_SENTINEL
module11TSETMCWorkerUpstream = BLOCKED_502_NETWORK
module11PhysicalDeviceAcceptance = NOT_ACCEPTED
```

The recent runs confirm that the deterministic validators and diagnostic harness execute. They do **not** close live quote acceptance. Do not treat 12:30 candle time as last trade time, do not treat a green workflow as market-data PASS, and do not infer that the user device is offline from a GitHub-runner timeout.

### Single focused continuation — no duplicate probes

1. **Worker observability:** the current `main` source already contains bounded, sanitized upstream-cause diagnostics in `server/worker-api.mjs`, but the deployed Worker response still reports `UNAVAILABLE_OR_LEGACY`. The next diagnostic must first establish the deployed script version and either inspect existing Cloudflare logs or deploy that already-reviewed diagnostic source through the owner's authorized process. No deployment, credential access, paid resource, or repeated Liara run is authorized by this record.
2. **One live acceptance run only after network cause/route is understood:** during a regular Tehran trading session, require exact symbol plus ISIN/instrument identity, a non-sentinel actual execution timestamp within 15 minutes, current Tehran market date, and one unique matching daily-history row from an accepted source.
3. **Physical device:** after the server-side route is known to work, execute the existing read-only diagnostic on the owner's physical Android device and record model, Android/Chrome versions, Tehran timestamp, exact identity, quote time, and same-day history match. A previous page-load test with a 502 is not acceptance.

Existing TSETMC/Agah probes and artifacts above are the baseline. Do not repeat them unless a material diagnostic change or a new authorized network vantage point exists.


### Clarification — smoke-test TSETMC relay records are fixtures, not a new live capture

The `TSETMC_IRAN_CAPTURE` JSON lines printed during smoke run `51108764601` are emitted by the offline regression tests in `tests/tsetmc-iran-relay-recheck-v1.test.cjs` and related suites. Those tests inject mocked `fetchImpl` responses to verify parsing, SHA-256/provenance checks, exact identity and fail-closed acceptance. They do **not** call the live Iran relay or prove a fresh TSETMC quote. No new live relay capture was performed by the smoke workflow.

The actual live outcomes for this run remain the separate Worker/CDN/gateway/Agah artifacts listed above: Worker 502, CDN and gateway timeouts, Agah quote/history match with a midnight last-trade sentinel. The fixture logs must not be counted as live market-data evidence.


### Addendum — 2026-12-22 16:37 UTC: first approved Cloudflare pilot deployment

Workflow run: [51111934508](https://github.com/Raminhashemi1/sahamban/actions/runs/51111934508), branch `main`, commit `70e6a2659176c1a186202425d2631c62ddf44f0a`.

**Deployment itself succeeded.** The run verified the Cloudflare API token as active, completed Wrangler dry-run, confirmed the pre-provisioned signing secret, inspected the existing remote D1 schema, deployed Worker version `6b04cbea-8a44-480b-98a3-ff5116c6e1e0`, and verified the health endpoint reports `paymentsEnabled=false` and `checkoutEnabled=false`. Both D1 schema installation steps were skipped because the remote schema was already present.

**The workflow is red only because the post-deploy live TSETMC read failed:** step `Verify live TSETMC data through the proxy (one public read)` received HTTP 502, `UPSTREAM_NETWORK_ERROR`, for the fixed `instrument-search` request for فولاد. This is a real live-upstream acceptance failure, not a failed Cloudflare deployment, bad approval phrase, inactive API token, D1 migration failure, or health-check failure. Subsequent CODAL and Module 3 live checks were skipped by fail-fast job behavior.

The deployed `server/worker-api.mjs` source includes bounded sanitized diagnostics (`networkCategory`, `errorName`, `errorCode`, `causeName`, `causeCode`), but the current deployment workflow only prints the generic `body.error` field. Therefore the exact DNS/TLS/connect/reset cause is **not yet known** from run 51111934508. Do not claim it is a CORS issue or a TSETMC outage without the diagnostic fields.

```
cloudflarePilotDeployment = SUCCESS
pilotHealthCheck = PASS
paymentsEnabled = false
checkoutEnabled = false
tsetmcLiveProxyCheck = FAIL_HTTP_502_UPSTREAM_NETWORK_ERROR
module11LiveQuoteAcceptance = BLOCKED
```

**Next action:** collect the sanitized diagnostic fields from the already-deployed Worker using one read-only probe. Do not rerun the deployment workflow merely to clear the red badge, do not rotate secrets, and do not modify D1. No further owner action is required until that diagnostic probe is prepared.


### Addendum — 2026-12-22 16:43 UTC: one-shot deployed Worker diagnostic

Read-only diagnostic workflow [51113180558](https://github.com/Raminhashemi1/sahamban/actions/runs/51113180558), branch `main`, commit `71b09db841c0d642592ada875136037d87e9b3fb`, completed successfully and preserved artifact `17569567724`.

- Public Worker response: HTTP 502 / `UPSTREAM_NETWORK_ERROR`.
- `networkCategory=UNKNOWN`, `errorName=TypeError`, `errorCode=null`, `causeName=null`, `causeCode=null`.
- Two fixed upstream attempts were made.
- The diagnostic job itself succeeded; market-data acceptance did not.
- This result does not distinguish DNS, TLS, routing, or another fetch-layer failure.

The deployed catch path currently returns sanitized class/code fields but does not log the bounded error-message hints needed to identify an otherwise unclassified `TypeError`. The next focused change is private, redacted Worker-side error logging plus a short `wrangler tail` capture around the same single read-only probe. That change requires a further owner-authorized manual pilot deployment. No D1 migration, payment activation, or checkout activation is needed. Until then, Module 11 remains BLOCKED / UNVERIFIED.


### Addendum — 2026-12-22 16:50 UTC: private diagnostic instrumentation prepared on main (not deployed)

Commit `580da766620332861801ac84e526a13308bf9698` adds:
- bounded, redacted error-message hints to the private Worker `console.error` log only; the public TSETMC response contract remains unchanged;
- a short `wrangler tail` capture around the one existing post-deploy read-only TSETMC probe;
- filtered, sanitized tail evidence as a workflow artifact.

The regression test verifies that URLs, IP addresses, and token-like values are removed from the log hint. Targeted `tests/worker-api.test.cjs` and `tests/generate-pilot-deploy-config.test.cjs` passed in GitHub Actions run [51114810825](https://github.com/Raminhashemi1/sahamban/actions/runs/51114810825).

**Deployment status:** this code is committed to `main` but has not been deployed. The currently active Worker remains version `6b04cbea-8a44-480b-98a3-ff5116c6e1e0` and therefore does not yet emit the new private message hints. A further manual run of `Sahamban approved free pilot deploy (no paid checkout)` with the exact approval input `DEPLOY_PILOT_NO_PAYMENTS` is required to deploy the diagnostic-only change and collect the tail artifact. The workflow still leaves orders and checkout disabled and does not run D1 migrations when the schema is already installed.
