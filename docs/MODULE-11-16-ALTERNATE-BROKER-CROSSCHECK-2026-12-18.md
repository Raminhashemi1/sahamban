# Modules 11/16 — alternate broker read-only cross-check
Date: 2026-12-18
PR head tested: `be721f6010ef074774243ff99bcc1af49f7b9526`
Workflow: `Sahamban smoke tests`, run `50323544585`
Artifact: `sahamban-alternate-market-data-v1.zip`, artifact ID `17239665976`
Artifact ZIP SHA-256: `62444f191d4e2d776d9a6bda6cc14ed6f8b9a5b408feb6f3baccd1fc063f07fa`
JSON SHA-256: `52f223e837373f3474668b244f853f70069747cd7f82c0d83bd3ee082f9b477c`

## 1. Read-only endpoint results

The CI diagnostic made two public GET requests to Agah Research and two to the TSE web gateway. It used no login, API key, account, proxy, order, or trading action.

| Source | Request | Result | Interpretation |
|---|---|---|---|
| TSE web gateway | MarketWatch | `UND_ERR_CONNECT_TIMEOUT` after 10.5s | Unverified network; no market-watch rows |
| TSE web gateway | MarketDate | `UND_ERR_CONNECT_TIMEOUT` after 10.5s | Unverified network |
| Agah Research | Stock base info | HTTP 200, JSON, 2,137 bytes | Response received |
| Agah Research | Trade history | HTTP 200, JSON, 102,512 bytes | Response received |

Agah returned exact instrument identity:
- Symbol: `فولاد`
- ISIN: `IRO1FOLD0001`

## 2. Quote/history reconciliation

Diagnostic timestamp: `2026-12-18T15:14:10.255Z` (UTC); timezone field in report: `Asia/Tehran`.

| Field | Value |
|---|---:|
| Last price | 5,880 rial |
| Closing price | 6,000 rial |
| Source last-trade date | 2026-12-16 |
| Source last-trade time | 00:00:00 (not verified) |
| History rows | 30 |
| First history date | 2026-11-07 |
| Last history date | 2026-12-16 |
| Invalid date rows | 0 |
| Duplicate date rows | 0 |
| Quote date matches latest history date | true |
| Quote close matches latest history close | true |

Latest history row:
- Date: 2026-12-16
- Last price: 5,880 rial
- Close: 6,000 rial
- Quantity: 1,645,145,764
- Traded count: 27,583

The response therefore reconciles its own quote and history numerically and identifies the instrument. The time component is `00:00:00`, so intraday freshness/last-trade time is not verified. Do not label this an independently verified real-time quote.

## 3. Historical 1405/09/24 numeric comparison — important limitation

The diagnostic also reports:
- Date: 2026-12-15 (1405/09/24)
- Agah closing price: 5,950 rial
- Expected TSEDB closing price in the diagnostic: 5,950 rial
- Numeric equality: true

**This is not a fresh read of the original workbook.** In `tests/live-broker-market-connectivity.cjs`, `expectedCloseRial=5950` is a hard-coded comparison constant. The workbook binary `TSDBtablereport.xlsx` is not present in the repository or current conversation file search. The result is a numeric corroboration against the previously recorded TSEDB baseline value, not a byte-level or row-level revalidation of the workbook. Preserve this distinction in Module 16.

## 4. Separate TSETMC/CODAL result

The same smoke run's three-mode TSETMC artifact (`17238017930`, ZIP SHA-256 `ccdc19ccbf33cdcd583cffc9ba75790b0dfba964b98607fa421ca3ae1f81358b`) reports:
- `INSUFFICIENT_EVIDENCE`
- TSETMC fetch failed (`TypeError`)
- CODAL search unavailable because both `cdn.tsetmc.com` and `cdn10.tsetmc.com` fetches failed
- No TSETMC events were available in target window 1401/05

Thus, the Agah response is a useful independent secondary-source path, but it does not repair the missing TSETMC event window, official CODAL source documents, or legal effective/ex-dates.

## 5. CI scope — avoid overclaiming live CODAL

For PR event `live-codal-worker-probe` (run `50323545273`), the job ran deterministic offline regression/security tests:
- Worker/API suite: 45 passed, 0 failed
- CODAL route/document proxy suite: 28 passed, 0 failed
- Network-probe Worker unit suite: 5 passed, 0 failed

The actual live CODAL origin transport probe, TSETMC mirror candidate probe, and original-document candidate probe in `.github/workflows/codal-worker-live-v149.yml` are gated behind explicit `workflow_dispatch` choices. They did **not** run in the ordinary pull-request CI event. The separate Iran-region Liara relay workflow also requires explicit approval and secrets and is not authorized by this PR run.

The local OCR job passed 24 tests; a Persian Tesseract.js sample returned confidence 89. Chromium/WebKit local preview checks used an unverified sample/mirror file and explicitly did not attest CODAL authenticity or financial contents.

## 6. Module disposition

- Module 11: `PARTIAL` — Agah quote/history internally reconciles for the exact ISIN; last-trade time is unverified and primary TSE/TSETMC sources remain unreachable in this run.
- Module 16: `UNVERIFIED` — one 5,950-rial numeric comparison matches the hard-coded previously recorded TSEDB baseline; original workbook bytes were not reread, source provenance is not independently attested, and corporate-action adjustments are not approved.
- Official CODAL original PDFs/attachments and correction chain: NOT CAPTURED.
- Legal effective dates/ex-dates: NOT VERIFIED.
- `adjustment_factor_authorized=false`.
- `total_return_approved=false`.
- Trading signal authorization: DISABLED.

## 7. Safety

This diagnostic was read-only. No application code, market price history, original workbook, main branch, Worker, Production, deployment, account, or paid cloud resource was changed. Do not use the Agah sample to infer smart money or definite retail/institutional flows; do not generate adjusted or total-return prices from it.
