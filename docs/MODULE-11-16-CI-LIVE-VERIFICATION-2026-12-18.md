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
