# Module 8 — full fundamental-analysis coverage gap analysis (2026-12-26)

## Purpose and evidence baseline

This note translates the approved Module 8 scope in Issue #318 into a code-backed coverage inventory. It is an analysis artifact, not a claim that the module is complete.

- Repository: `Raminhashemi1/sahamban`
- Main baseline reviewed: `327ddd92da8fce213db8b56651ab7f01e11e7b7b` (26 Dec 2026; the three commits after `86b7909d...` modify only Module 11 scheduling/dedupe, not Module 8/9 code).
- Main includes the Module 8 evidence engine, decision gate, matched-period trend engine, and the local trend UI integrated by PR #338.
- PR #339 was closed as superseded (unmerged); its opening-assets/PPE-capex intake work was carried into the 35-metric PR #348 foundation, which is now consolidated into Draft PR #354. PRs #341–#347 were also closed as superseded; no component PR was merged.
- Consolidated PR #354 is the active review candidate. It combines the 35-metric evidence and local intake/audit-review work from PR #348 with the peer/candlestick code from PR #353. Exact head `7fb5792b3924b22cf04294932cc183b387094a25`, 183 commits ahead and zero behind current main, 37 changed files; exact PR-head checks All 18 PR-triggered workflow runs completed successfully; 0 failures and 0 pending. A separate push-triggered browser smoke workflow remains in progress.. All 18 PR-triggered workflow runs completed successfully; 0 failures and 0 pending. A separate push-triggered browser smoke workflow remains in progress.. PR #348 and #353 remain open only for traceability and must not be merged separately.
- This review used repository source and tests only. No live CODAL/TSETMC request, private financial document, Production deployment, Worker/D1 mutation, or user data was used.

## Owner decision update — parallel implementation approved (26 Dec 2026)

The owner approved coding Fundamental Analysis and Daily Candlestick in parallel with Phase A, rather than waiting for all 16-module determinations to close. Phase A remains active; this changes the development dependency only, not the source, acceptance or release gates.

- Consolidated Draft PR #354 (`integration/module8-peer-candlestick-20261226`, head `7fb5792b3924b22cf04294932cc183b387094a25`) reconciles the 35-metric Module 8/9 candidate from PR #348 with the peer/candlestick code from PR #353. It is 183 commits ahead and zero behind current main, with 37 changed files. It retains the full 35-metric evidence catalog, the shared Jalali/Gregorian market-date ordinal, independent quote/share `RAW` / `ADJUSTED` basis matching, the five-eligible-peer gate, and the disabled peer UI pending official time-aware industry-source approval.
- The candlestick engine on PR #354 is rule version `1.2.0` and exposes 14 deterministic pattern identifiers: Doji, Hammer, Hanging Man, Shooting Star, bullish/bearish Engulfing, bullish/bearish Harami, Piercing Line, Dark Cloud Cover, Morning Star, Evening Star, Three White Soldiers and Three Black Crows. The exact push Smoke run passed, including **19/19 candlestick engine/UI tests**; exact PR-head checks finished at All 18 PR-triggered workflow runs completed successfully; 0 failures and 0 pending. A separate push-triggered browser smoke workflow remains in progress.; all 18 PR-triggered workflow runs succeeded. This is CI acceptance only, not source/data or physical-device acceptance.
- The local Persian UI explains each pattern and displays qualitative context-strength, prior trend, prior-20-session support/resistance, relative-volume interpretation and next-candle confirmation alongside the audit JSON. Engine rule version `1.2.0`, UI asset version `1.3`, and static cache `sahamban-static-v150-121` are in the exact PR head. Context-strength is evidence completeness, not a probability or expected-return score.
- Fail-closed boundaries remain: peer UI disabled; P/E/P/B/P/S withheld absent independently attested quote basis; candlestick session finalization is user-declared, Tehran calendar is `NOT_CONNECTED`, and alerts/trading signals remain disabled. CODAL origin, official industry classification, OHLCV licensing and adjusted-price basis are not authenticated.
- PR #348 and PR #353 remain open only for traceability; do not merge either original branch separately. PR #352 remains the separate design-preparation Draft (head `0123e173159ead842ac74ffe30d5981da3ab224e`; 13 successful checks and one intentionally skipped Module 3 live gate). PR #354 is the only consolidated code candidate and remains Draft/unmerged.

### Integration constraint

PR #348 and PR #353 had diverged histories and shared changes in `fundamental-evidence.js`, `index.html`, `sw.js`, and their regression tests. Rather than merge/cherry-pick either branch directly, consolidated PR #354 now provides the reconciliation candidate (37 changed files; head `7fb5792b3924b22cf04294932cc183b387094a25`; 183 ahead / 0 behind main). Its tree retains the 35-metric CODAL evidence work, shared date ordinal, independent quote/share basis gate, peer UI disabled until official source approval, candlestick engine/UI and cache-busted assets (`sahamban-static-v150-121`). PR #348 and #353 remain open only for traceability. PR #354 is still Draft; All 18 PR-triggered workflow runs completed successfully; 0 failures and 0 pending. A separate push-triggered browser smoke workflow remains in progress.. No merge or PWA publication is authorized.

## Current normalized evidence coverage

The main-baseline `fundamental-evidence.js` allowlist contains 20 metrics:

| Statement area | Metrics currently accepted by the evidence engine |
|---|---|
| Income statement | `revenue`, `operating_profit`, `net_income`, `net_income_attributable_to_parent` |
| Balance sheet | `total_assets`, `total_liabilities`, `current_assets`, `current_liabilities`, `inventories`, `prepaid_expenses`, `cash_and_cash_equivalents`, `equity`, `equity_attributable_to_parent`, `beginning_total_assets` |
| Cash flow / investment | `operating_cash_flow`, `capital_expenditures_ppe` |
| Share / dividend data | `shares_outstanding`, `weighted_average_shares`, `cash_dividend_approved_total`, `dividend_eligible_shares` |

The main-branch Module 9 row-intake allowlist still exposes 18 of those 20 baseline metrics. Consolidated PR #354 expands both evidence and local intake/audit-review to 35 supported metrics, with matching source-date and provenance handling. Because PR #354 is not merged, the main-branch gap remains unchanged; do not describe the candidate's 35 metrics as current main functionality.

### Existing calculations and safeguards

Current `main` provides:

- EPS from parent-attributable net income and weighted-average shares, with an optional independently traceable capital-adjusted share basis.
- DPS only from AGM-approved cash dividend total, record-date eligible shares, and separately referenced approval/record-date evidence.
- Operating and net margins, sales per share, ROE, ROA, liabilities/assets, liabilities/equity, current ratio, quick ratio, and cash ratio when the required fields and denominators exist.
- Operating-cash-flow conversion, narrow free cash flow (operating cash flow less disclosed tangible-PPE purchases), FCF margin, FCF/net-income conversion, and a descriptive accrual-intensity proxy.
- Matched-duration year-over-year analysis for 2–12 periods, with same-symbol, statement-basis, unit, period-duration, audit-basis, and source-location checks.
- Conditional P/E, P/B, and P/S descriptive multiples only when the market-price evidence, market-date share basis, and complete twelve-month period requirements pass.
- The unmerged PR #354 candidate adds gross margin, cost-of-revenue percentage, operating-profit-to-finance-cost coverage, effective tax rate, cash-flow reconciliation, dated DSO/DPO proxies, average-balance ROA/ROE, and a stricter independent quote/share-basis gate for P/B and P/S. These are candidate capabilities only, not current main functionality.

Missing values are not silently treated as zero. Invalid or incomplete inputs withhold calculations. The current gate does not produce DCF, intrinsic value, fair-value targets, forecasts, or buy/sell recommendations.

## Coverage update after consolidated PR #354

Keep two baselines separate:

- **Current `main`** is SHA `327ddd92da8fce213db8b56651ab7f01e11e7b7b`; its evidence allowlist remains 20 metrics and the local Module 9 intake exposes 18. The three commits after `86b7909...` are Module 11 scheduling-only; nothing in PR #348 has been merged.
- **Consolidated PR #354 candidate** supports 35 metrics end-to-end across evidence, local row intake and audit review. Beyond the original 20-metric main baseline, it includes gross profit and cost of revenue with arithmetic reconciliation; finance costs, pre-tax profit and normalized tax expense/benefit; investing and financing cash flows with net-change/FX reconciliation; dated receivables/payables and DSO/DPO proxies; opening total assets and PPE capex; and signed, dated opening equity for average-balance ROA/ROE. The candidate remains unmerged; these are not current main capabilities.
- ROA uses total net income divided by average opening/closing total assets. Standalone ROE uses total net income divided by average opening/closing total equity. Consolidated ROE uses parent-attributable net income divided by average opening/closing parent equity. Opening-balance dates must match `period_start`; missing inputs and non-positive average denominators withhold the result. Period returns are not annualized.
- PR #354 is the consolidated candidate at head `7fb5792b3924b22cf04294932cc183b387094a25`, 183 commits ahead and zero behind current main. Exact PR-head checks finished at All 18 PR-triggered workflow runs completed successfully; 0 failures and 0 pending. A separate push-triggered browser smoke workflow remains in progress.; all 18 PR-triggered workflow runs succeeded. Push Smoke passed, including 19/19 candlestick engine/UI tests. The 35-metric candidate is not a main-branch capability or source-authentication claim.

The detailed gap lists below separate main-baseline gaps from candidate gaps: items covered by PR #354 are candidate-covered but remain absent from main; items identified as missing from both remain future work.

## Remaining software coverage gaps on main and consolidated PR #354

The distinction between current `main` and the unmerged candidate is material. Current `main` remains at the 20-metric evidence engine and 18-row local intake baseline. Draft PR #354 carries a 35-metric candidate but is not merged or production-accepted. The gaps below identify what the candidate now covers and what still remains outside it.

### 1. Income statement coverage

PR #354 adds `cost_of_revenue` and `gross_profit` with arithmetic reconciliation, `finance_costs`, `profit_before_tax` and normalized `income_tax_expense`. Its candidate calculations include gross margin, operating-profit-to-finance-cost coverage (an interest-coverage proxy) and effective tax rate.

Still missing from both main and the candidate are separately traceable other operating income/expenses, other non-operating income/expenses, selling/general/administrative expense, research and development expense, exceptional-item normalization and a full tax-note reconciliation. Do not infer missing rows from net profit or from a generic expense total.

### 2. Balance-sheet coverage

PR #354 retains total assets/liabilities/equity and current assets/liabilities, cash, inventories and prepaids; it adds dated trade receivables/payables with opening balances, beginning total assets, beginning equity and parent equity, and tangible PPE capex evidence.

Still missing are a fuller non-current asset breakdown (including PPE net and intangible assets), current/non-current borrowings by maturity, provisions, retained earnings and other equity movements, opening inventory, receivable/payable aging, lease liabilities and detailed related-party balances. Inventory turnover and inventory days must remain unavailable until opening inventory and an appropriate cost/purchases basis are evidenced.

### 3. Cash-flow coverage

PR #354 adds operating, investing and financing cash flow, net change in cash and exchange-rate effect, with an arithmetic reconciliation. Its free-cash-flow measure is intentionally narrow: operating cash flow less disclosed tangible PPE purchases.

It does not yet include separately evidenced intangible-asset purchases, acquisitions, lease principal, financial investments or dividends paid. The current FCF figure must not be presented as fully comprehensive FCFF/FCFE.

### 4. Ratios and working capital

The candidate includes operating/gross/net margins, cost-of-revenue percentage, operating-profit-to-finance-cost coverage, effective tax rate, liquidity ratios, liabilities-to-assets/equity, average-balance ROA/ROE, FCF margin, operating-cash-flow-to-net-income, FCF-to-net-income and accrual-intensity indicators. It also calculates DSO and DPO proxies from dated opening/closing receivables/payables.

DSO uses revenue as a proxy for credit sales; DPO uses cost of revenue as a proxy for credit purchases. Neither is a contractual payment-day measure. Inventory turnover, cash conversion cycle and more complete debt-service/maturity analysis remain unavailable until the missing balance-sheet and flow inputs are supported.

### 5. Earnings quality and risk interpretation

The candidate provides descriptive accrual intensity, cash conversion and FCF conversion, plus review flags for negative earnings/cash flow, reconciliation mismatches and leverage. These are non-scoring indicators. They do not establish manipulation, fraud, distress or a buy/sell recommendation; exceptional items, accounting-policy changes and industry comparability still require review.

### 6. Multi-period analysis

The existing same-period trend engine supports 2–12 periods and remains in the candidate. Full period-over-period comparison across every one of the 35 fields, restatement-aware history, seasonality normalization and peer-normalized growth analysis are not yet established. Missing periods must not be interpolated or silently treated as zero.

## Required schema contract before expanding the metric catalog

Each new metric must declare, in code and tests:

1. Statement family and normalized metric identifier.
2. Measurement type: period flow, point-in-time stock, share count, or event/approval datum.
3. Required period semantics: period start/end for flows; measurement date for stocks; opening and closing dates for averages.
4. Unit and scale contract, including share-count separation from monetary amounts.
5. Sign convention. Preserve the signed source amount whenever normalization changes its sign or magnitude.
6. Source provenance: exact PDF page or exact XLSX worksheet/index/name/label-cell/value-cell; never accept mixed or incomplete locators.
7. Identity binding to issuer symbol, CODAL tracing number, publication date, statement basis, audit/assurance metadata, and document hash.
8. Explicit missing-value behavior. Do not infer zero, annualize cumulative interim statements, or silently substitute a related metric.
9. Arithmetic cross-checks where a defensible identity exists, with tolerances documented and no claim that arithmetic agreement authenticates the source.
10. A local-only, unverified status until independent source and figure review are complete.

The row-intake, audit-review packet validator, structured finding-to-row links, evidence engine, trend engine, browser UI, and regression fixtures must be updated together. Extending only the UI selector is not sufficient.

## Peer comparison — blocked on source approval

Peer comparison remains disabled. The current TSE Database is a research lead, not an ingestion-approved classification registry. The reviewed public material does not yet establish a complete machine-readable issuer-to-industry mapping with stable issuer identifiers, historical effective dates, schema/version, reproducible export, and permitted automated reuse.

Before implementation, require an owner-approved official source and preserve issuer identity separately from security/ISIN/ticker identity. Classification must be time-aware; today's sector cannot be applied retroactively. Peer cohorts must also match issuer type, statement basis, currency, period duration, and compatible audit/assurance basis. Fewer than the proposed five eligible peers must return `INSUFFICIENT_PEER_SAMPLE`. Until then, no peer median, ranking, or peer valuation multiple is displayed.

## Valuation — methodology decision required

P/E, P/B, and P/S are conditional descriptive multiples, not a valuation model. No fair-value or intrinsic-value output should be implemented until the owner approves:

- the valuation methodology (for example, DCF, residual income, or a clearly specified comparable-company method);
- forecast horizon, terminal assumptions, discount rate/cost of capital, capital structure, and treatment of minority interests;
- treatment of cyclicality, one-off items, inflation/accounting restatements, and capital actions;
- source, date, and share-count basis for market capitalization and enterprise value;
- scenario/sensitivity ranges and explicit limitations.

No arbitrary growth, discount-rate, terminal-growth, or peer assumptions may be inserted to make a model produce a target.

## Recommended next implementation sequence

1. **Owner review of consolidated PR #354:** complete exact-head CI and review the 35-metric + peer + daily-candlestick integration. It remains Draft; obtain explicit owner approval before merge or PWA publication. PR #348/#353 remain traceability references and should not be merged separately. Neither CI nor published assets authenticate CODAL sources or figures.
2. **Continue Phase A and parallel Module 8/9 + candlestick development:** keep the 16-module matrix current while reviewing PR #354. The owner has explicitly approved parallel development; do not treat the Draft candidate as main functionality.
3. **Do not repeat the 35-metric intake already present in PR #354.** Any additional fields must be added as one coherent tranche across row intake, audit-review allowlist, structured links, evidence validation, trend handling, UI, versioned assets and adversarial tests. Keep all output unverified/manual-only.
4. **Add remaining calculations only after missing inputs exist:** inventory turnover and cash-conversion-cycle measures require opening inventory and defensible purchases/credit-sales inputs. Gross margin, operating-profit-to-finance-cost coverage and DSO/DPO proxies are already in the unmerged candidate; do not reimplement them.
5. **Peer comparison code is present in Draft PR #354**, but any authenticated industry comparison remains blocked until an official, time-aware industry classification source and comparable peer financial evidence are independently established.
6. **Keep fair-value output blocked** until methodology and assumptions are explicitly approved and tested.
7. **Only after software coverage and owner/source gates** classify Module 8 for acceptance; CI success alone is not financial-data acceptance.

## Acceptance criteria for Module 8

Module 8 must not be marked COMPLETE until all of the following are true:

- The agreed financial-statement metric catalog has a documented coverage map and every supported row has unit, sign, period, and source-location tests.
- Row intake and audit review preserve the exact same evidence metadata as the calculation engine.
- Every displayed ratio/trend has a documented formula, required inputs, period basis, denominator checks, and source references.
- Missing, conflicting, stale, or mismatched evidence fails closed.
- Peer comparison is either implemented from an approved time-aware official source or explicitly remains a documented restriction.
- Valuation is either implemented under an approved, tested methodology or explicitly remains a documented restriction.
- Original CODAL source identity and figures receive independent review; local hashes and user-entered rows are not represented as authentication.
- No calculation or descriptive result silently becomes a trading signal or recommendation.

## Status

This document remains a source-code-backed gap analysis against main SHA `327ddd92da8fce213db8b56651ab7f01e11e7b7b`. Main still has the 20-metric evidence engine and 18-metric local intake baseline; consolidated PR #354 at head `7fb5792b3924b22cf04294932cc183b387094a25` is Draft and unmerged, synchronized with current main (183 ahead, zero behind). Exact PR-head checks are All 18 PR-triggered workflow runs completed successfully; 0 failures and 0 pending. A separate push-triggered browser smoke workflow remains in progress.. PR #348 and #353 remain open for traceability; component PRs #339 and #341–#347 are closed as superseded, not merged.


### 2026-12-26 integration corrections after initial PR #354 candidate

The consolidated PR #354 head is now `7fb5792b3924b22cf04294932cc183b387094a25` (183 ahead / 0 behind main; 37 changed files). The candidate includes three follow-up safeguards:

- The fundamental review UI no longer promotes the latest three-mode TSETMC history close to `VERIFIED_MARKET_CLOSE` and no longer sets valuation `asOfDate` from that history. P/E/P/B/P/S remain withheld in this UI until independent quote-source and price-basis evidence is available. The focused regression is integrated from PR #355.
- Peer ROA/ROE methodology now explicitly matches the evidence engine's dated average opening/closing balances; the peer suite tests the arithmetic and period-start measurement-date gate.
- Candlestick source retrieval timestamps require ISO-8601 with an explicit timezone; timezone-free or invalid timestamps fail closed.

The PWA asset/cache versions are `decision-support-ui-v129.js?v=129.37` and `sahamban-static-v150-121`. All 18 PR-triggered workflow runs have now completed successfully with zero failures and zero pending. The separate push-triggered browser smoke run is still in progress. The smoke job's focused Node suites passed, including 19/19 candlestick engine/UI tests and 19/19 peer engine/UI tests; Chromium, WebKit and Android test-only debug build proxies also passed.


## Current status addendum — 27 Dec 2026


This addendum supersedes earlier snapshot values in this document where the 26-Dec candidate head, metric count, candlestick count, asset versions or Module 11 date differ.

### Repository and CI
- Current `main`: `8f7b4f8caae702d3c2def58be123db2b7425fdac` after PR #356.
- On that main SHA, 15 push-triggered workflow runs are recorded: 13 success and 2 failures. Both failures are the Module 11 workflow parser error and both ended before creating any Job; they are not market-probe failures.
- PR #357 contains the folded-scalar YAML fix plus a Ruby YAML parser regression in `smoke-tests.yml`. Exact head `869e27a6de6fad1a804882f4565fdcf310bd89da`: 13/13 workflow runs succeeded. All live CODAL/TSETMC/Worker probes were skipped by manual-only gates. PR #357 remains open and unmerged.
- PR #354 remains the only consolidated Module 8/9 + candlestick code candidate; PR #348 and #353 are traceability references and must not be merged separately. Current head: `08738dc5b1940868f90106d0a62f03053f062ef3`; 344 commits ahead / 1 behind current main; 49 changed files; Draft and unmerged. Exact-head CI currently has 19 PR workflows: 17 queued and 2 in progress at the time of this addendum; no failure has been recorded yet.

### Current evidence and asset counts
- Current `main` still has a 20-field financial evidence allowlist; CODAL row-intake and audit-review each have 18 fields. The two missing intake/audit fields are `capital_expenditures_ppe` and `beginning_total_assets`.
- PR #354 has 40 source-evidence fields (not 40 derived ratios). The evidence, intake and audit-review allowlists each contain 40 unique fields, with zero set differences.
- The PR #354 candlestick engine exposes 15 deterministic patterns, including `INVERTED_HAMMER`; rule version `1.5.0`, UI asset `1.7`, fundamental review UI `129.46`, and static cache `sahamban-static-v150-139`.
- Peer comparison remains disabled pending owner approval of an official, time-aware industry-classification source. P/E/P/B/P/S remain withheld in the fundamental UI until independent quote provenance and compatible price/share basis evidence are connected.
- Candlestick remains review-only: OHLCV source authenticity/licensing, RAW/ADJUSTED price basis, RAW_SHARES/ADJUSTED_SHARES volume basis, Tehran session finalization and corporate-action coverage are not independently verified. Alerts and trading signals remain disabled.
- Debt-document extraction only emits candidates for manual review; it does not promote extracted values into the financial evidence contract. Debt stress remains conditional on a complete maturity schedule and matched full-year evidence.

### Module 11 schedule
- The 27-Dec scheduled window was not delivered; no capture or live egress attempt was completed.
- The next one-shot schedule is 28-Dec-2026 at 10:00, 10:15, 10:30, 10:45 and 11:00 Tehran.
- The owner-only manual fallback is permitted only from `main`, by the repository owner, after 11:10 Tehran on 28-Dec, and only if no scheduled `egress-test` has started. No manual dispatch or retry is authorized ahead of that condition.
- PR #357 must be reviewed and merged by the owner before the scheduled window. No merge, live probe, Liara start/deploy, Worker/D1 mutation or Production operation has been performed in this review.

### Outstanding acceptance gates
- Modules 8 and 9 remain `INCOMPLETE`: no real issuer filing package for the requested `کهر` symbol was found in the candidate repository tree. Do not equate it with `کهرام`; exact issuer identity/InsCode and original official CODAL documents are still required before numeric analysis.
- Official CODAL origin, issuer identity, publication/version, statement basis, period, unit, assurance and source-row correctness require original-document review.
- Peer classification source/reuse terms and valuation methodology require owner approval.
- Candlestick OHLCV source/reuse rights, price/volume basis and authenticated Tehran calendar remain open.
- No financial data has been invented, and no live market/CODAL request or production action was performed.
