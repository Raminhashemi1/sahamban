# Modules 11/16 — CI and live-evidence verification
Date: 2026-12-18
Branch: `feat/modules-11-16-market-data-validation-v1`
Commit verified: `de2c0b3282c59567ee83e106b3eba45f652f40d2`

## 1. GitHub Actions result

The latest PR-triggered workflow query for the verified head returned **19 runs, 19 success, 0 failure, 0 queued**. This confirms the configured CI jobs completed successfully for this commit. It does not establish upstream market-data connectivity, official CODAL document authenticity, or financial attestation.

Run collection: GitHub Actions workflow runs associated with the commit above.

## 2. Focused test results

### CODAL / Worker security and route regression
Workflow: `Sahamban CODAL regressions and manual live probe v149`
- `worker-api.test.cjs`: 45 passed, 0 failed.
- `worker-api.test.cjs` (CODAL/TSETMC routes and official document proxy suite): 28 passed, 0 failed.
- `codal-network-probe-worker.test.cjs`: 5 passed, 0 failed.
- The tests cover fail-closed authorization, exact-origin/CORS, rate limiting, fixed upstream allowlists, bounded requests, official-source labelling, and PDF byte/SHA-256 verification logic.
- These are regression/security tests; they are not proof that the live upstream accepted a request.

### Local PDF/OCR
Workflow: `Sahamban CODAL local PDF OCR v165`
- PDF preview/OCR tests: 24 passed, 0 failed.
- A Persian Tesseract.js smoke sample in Chromium returned confidence 89 for a short sample phrase. No user CODAL document was uploaded and this does not attest any Folad filing.

### Browser intake
Workflow: `Sahamban smoke tests`
- Chromium and WebKit mobile-intake checks passed.
- Browser log explicitly says CODAL direct connection was not established; notice metadata came from the TSETMC mirror.
- One selected PDF was only 37 bytes; its SHA-256 was computed, but the log explicitly says this does not verify CODAL authenticity, document contents, or financial figures.
- Result remains unverified evidence; do not treat this sample as a Folad original.

## 3. Live market-data diagnostics — still blocked

Artifacts downloaded and inspected:
- `sahamban-module-3-live-three-mode-v163.zip` (artifact ID `17238390863`): status `INSUFFICIENT_EVIDENCE`; TSETMC fetch failed; CODAL search unavailable because both TSETMC CDN hosts failed; no events available in the 1401/05 target window.
- `sahamban-alternate-market-data-v1.zip` (artifact ID `17237546685`): TSE Gateway and Agah Research endpoints all returned `UND_ERR_CONNECT_TIMEOUT`; zero quote/history rows; module 11 and module 16 acceptance both `UNVERIFIED`.
- `sahamban-live-market-v111-outcome.zip` (artifact ID `17235779268`): TSETMC CDN request returned `UND_ERR_CONNECT_TIMEOUT`; status `UNVERIFIED_NETWORK`.

Thus, CI success must not be presented as live-data success. No verified current quote, fresh history, or official CODAL event search was obtained.

## 4. Disposition

- CI for this head: PASS (19/19).
- CODAL/Worker security regressions: PASS.
- Local OCR engine smoke test: PASS, sample only.
- Official CODAL original bytes and correction chain for Folad: NOT CAPTURED.
- Official effective dates/ex-dates: NOT VERIFIED.
- TSETMC live quote/history: BLOCKED / UNVERIFIED.
- Module 11 live acceptance: UNVERIFIED.
- Module 16 event/document attestation: UNVERIFIED.
- `adjustment_factor_authorized=false`.
- `total_return_approved=false`.
- `attestation_issued=false`.
- Trading signals remain disabled pending evidence and independent review.

## 5. Safety / scope

No application code, market price data, source workbook, main branch, Worker, Production, deployment, or paid cloud resource was changed by this verification. PR304 remains OPEN / DRAFT; PR301 remains OPEN / DRAFT. Their four shared paths remain a merge-conflict/review coordination risk; do not merge independently.


## ۶. آخرین بازبینی مستقل روی HEAD پیش از این الحاقیه — ۱۸ دسامبر ۲۰۲۶

HEAD پیش از commitهای مستندسازی این الحاقیه: `be721f6010ef074774243ff99bcc1af49f7b9526`.

در snapshot بررسی‌شده، ۱۷ از ۱۹ workflow موفق بودند و دو workflow مرورگر/Smoke هنوز در حال اجرا بودند. jobهای اصلی مرورگر و Smoke نتایج زیر را در log ثبت کرده‌اند:
- OCR محلی PDF: ۲۴ تست موفق، صفر شکست.
- Tesseract.js فارسی در Chromium: confidence برابر ۸۹ برای نمونه آزمایشی «گزارش بررسی اجمالی».
- پیش‌نمایش محلی CODAL در Chromium و WebKit با viewport موبایل: PASS، اما فایل نمونه/آینه‌ای تأیید اصالت نشده و هیچ فایلی آپلود نشده است.
- آزمون‌های market-data/portfolio و smoke subtests که در log تکمیل شده‌اند، بدون شکست بودند.

### ۶.۱. مسیر جایگزین بازار

Artifact `17239665976` از Agah Research دو درخواست HTTP 200 دریافت کرد و هویت `فولاد / IRO1FOLD0001` را تأیید ساختاری کرد. ۳۰ ردیف تاریخچه از ۲۰۲۶/۱۱/۰۷ تا ۲۰۲۶/۱۲/۱۶ با صفر تاریخ نامعتبر و صفر تاریخ تکراری دریافت شد. آخرین ردیف ۵٬۸۸۰ ریال آخرین قیمت و ۶٬۰۰۰ ریال قیمت پایانی دارد؛ تاریخ/قیمت پایانی quote با آخرین ردیف history منطبق است. زمان معامله `00:00:00` است و تأیید نشده.

این یک مسیر داده ثانویه مفید برای Module 11 است، نه منبع رسمی بورس و نه پذیرش کامل زنده.

### ۶.۲. محدودیت تطبیق TSEDB

گزارش همان artifact، قیمت پایانی ۵٬۹۵۰ ریالی ۱۴۰۵/۰۹/۲۴ را با مقدار مورد انتظار ۵٬۹۵۰ برابر نشان می‌دهد؛ اما مقدار `expectedCloseRial=5950` در اسکریپت تشخیصی hard-coded است. فایل باینری `TSDBtablereport.xlsx` در مخزن یا فایل‌های قابل جست‌وجوی این گفتگو موجود نیست. بنابراین این نتیجه، بازخوانی مستقل workbook یا تطبیق بایت/ردیف نیست؛ فقط برابری با baseline قبلاً ثبت‌شده است.

### ۶.۳. تفکیک CI از آزمون زنده CODAL

در اجرای PR، job موسوم به `live-codal-worker-probe` آزمون‌های regression/security آفلاین را اجرا کرد: ۴۵ + ۲۸ + ۵ تست، همگی موفق. طبق workflow `codal-worker-live-v149.yml`، درخواست‌های واقعی به CODAL، TSETMC mirror candidate probe و original-document probe فقط با `workflow_dispatch` و انتخاب approval مشخص اجرا می‌شوند. آن‌ها در رویداد عادی PR اجرا نشده‌اند. relay منطقه ایران Liara نیز نیازمند مجوز جداگانه، secrets و app از پیش ایجادشده است و اجرا نشده است.

### ۶.۴. نتیجه پذیرش

- Module 11: PARTIAL — Agah quote/history داخلی همگرا؛ زمان معامله نامعتبر/نامشخص و مسیر رسمی TSE/TSETMC در این اجرا در دسترس نبود.
- Module 16: UNVERIFIED — برابری عددی ۵٬۹۵۰ با baseline hard-coded؛ workbook خام مجدداً خوانده نشده و منشأ داده مستقل attested نیست.
- TSETMC three-mode: `INSUFFICIENT_EVIDENCE`; هر دو CDN ناموفق و هیچ event در پنجره ۱۴۰۱/۰۵ دریافت نشد.
- CODAL originals/correction chain/effective dates/ex-dates: NOT CAPTURED / NOT VERIFIED.
- تعدیل، total-return و سیگنال معاملاتی: همچنان غیرمجاز.


## Latest repeat verification — 2026-12-18 16:05 UTC

Tested code/workflow head: `47ad3dfc80af8bb9a70a47e3053c638ac80fd5d1`.

- GitHub Actions: 20/20 successful (19 pull-request runs + 1 push run), zero failures.
- CODAL relay offline security, pinned six-document capture logic, stream-size cap, Liara preflight, and worker/market validation suites passed. Manual live CODAL origin and Iran relay deployment steps remained skipped/gated.
- Latest read-only artifacts:
  - `17244030889`: TSETMC CDN `UND_ERR_CONNECT_TIMEOUT`.
  - `17243546149`: deployed Worker HTTP 502 `UPSTREAM_NETWORK_ERROR`, stage `instrument-search`.
  - `17244125328`: TSE Gateway MarketWatch/MarketDate and Agah base-info/trade-history all `UND_ERR_CONNECT_TIMEOUT`.
  - `17242972528`: browser `UNVERIFIED_BROWSER_TIMEOUT`, `corsConsoleEvidence=false`.
  - `17243201962`: official TSE DB landing page `UNVERIFIED_NETWORK_TIMEOUT`.
- No fresh quote, verified last-trade timestamp, same-day history reconciliation, or official CODAL original PDF was obtained. Module 11 remains PARTIAL/UNVERIFIED; Module 16 remains UNVERIFIED.
- PR304 remained OPEN/DRAFT (63 changed files), 296 commits ahead of main and 0 behind at the tested head. PR301 remained OPEN/DRAFT with four overlapping files; do not merge independently.
- This addendum is documentation-only. The 20/20 result applies to the tested code/workflow head above. No main/Worker/Production deployment, Liara workflow dispatch, paid resource, price adjustment, total-return or trading authorization.
