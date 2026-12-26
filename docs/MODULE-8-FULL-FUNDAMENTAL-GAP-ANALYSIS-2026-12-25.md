# Module 8 — full fundamental-analysis coverage gap analysis (2026-12-26)

## Purpose and evidence baseline

This note translates the approved Module 8 scope in Issue #318 into a code-backed coverage inventory. It is an analysis artifact, not a claim that the module is complete.

- Repository: `Raminhashemi1/sahamban`
- Main baseline reviewed: `327ddd92da8fce213db8b56651ab7f01e11e7b7b` (26 Dec 2026; the three commits after `86b7909d...` modify only Module 11 scheduling/dedupe, not Module 8/9 code).
- Main includes the Module 8 evidence engine, decision gate, matched-period trend engine, and the local trend UI integrated by PR #338.
- PR #339 was closed as superseded (unmerged) after its opening-assets/PPE-capex intake work was carried into consolidated Draft PR #348. PRs #341–#347 were also closed as superseded; no component PR was merged.
- PR #348 is a single review candidate originally based on main SHA `86b7909d...`; current main has since advanced to `327ddd92...` through three Module 11-only commits. The candidate expands the evidence and local intake/audit-review catalog to 35 metrics, including gross-profit/cost-of-revenue checks, cash-flow reconciliation, working-capital rows, finance/tax evidence and dated opening equity. Its refreshed head `ae5b66d6d617896afafbec7568b3ce46b129bcc6` is synchronized with current main (164 commits ahead, zero behind) and has 19 successful checks, zero failures, zero pending and three intentionally skipped manual/live gates. The actual live DNS/HTTP, CODAL, mirror, browser-origin, Worker and Module 3 probes were skipped by guards. It also rejects malformed or reversed single-period start dates and preserves signed CODAL row details/measurement dates. It remains Draft and unmerged; owner approval and reconciliation with PR #353 are required before merge or PWA publication.
- This review used repository source and tests only. No live CODAL/TSETMC request, private financial document, Production deployment, Worker/D1 mutation, or user data was used.

## Owner decision update — parallel implementation approved (26 Dec 2026)

The owner approved coding Fundamental Analysis and Daily Candlestick in parallel with Phase A, rather than waiting for all 16-module determinations to close. Phase A remains active; this changes the development dependency only, not the source, acceptance or release gates.

- Consolidated Draft PR #354 (`integration/module8-peer-candlestick-20261226`, head `a03483efc12dbcb5cfb0e683fc61fd6a5922441e`) reconciles the 35-metric Module 8/9 candidate from PR #348 with the peer/candlestick code from PR #353. It is 170 commits ahead and zero behind current main, with 37 changed files. It retains the full 35-metric evidence catalog, the shared Jalali/Gregorian market-date ordinal, independent quote/share `RAW` / `ADJUSTED` basis matching, the five-eligible-peer gate, and the disabled peer UI pending official time-aware industry-source approval.
- The candlestick engine on PR #354 is rule version `1.2.0` and exposes 14 deterministic pattern identifiers: Doji, Hammer, Hanging Man, Shooting Star, bullish/bearish Engulfing, bullish/bearish Harami, Piercing Line, Dark Cloud Cover, Morning Star, Evening Star, Three White Soldiers and Three Black Crows. The exact push Smoke run passed, including **18/18 candlestick engine/UI tests**; exact PR-head checks finished at 21 success, 4 intentionally skipped, 0 failure and 0 pending; all 18 PR-triggered workflow runs succeeded. This is CI acceptance only, not source/data or physical-device acceptance.
- The local Persian UI explains each pattern and displays qualitative context-strength, prior trend, prior-20-session support/resistance, relative-volume interpretation and next-candle confirmation alongside the audit JSON. Engine rule version `1.2.0`, UI asset version `1.3`, and static cache `sahamban-static-v150-120` are in the exact PR head. Context-strength is evidence completeness, not a probability or expected-return score.
- Fail-closed boundaries remain: peer UI disabled; P/E/P/B/P/S withheld absent independently attested quote basis; candlestick session finalization is user-declared, Tehran calendar is `NOT_CONNECTED`, and alerts/trading signals remain disabled. CODAL origin, official industry classification, OHLCV licensing and adjusted-price basis are not authenticated.
- PR #348 and PR #353 remain open for traceability; neither is to be merged separately. PR #352 remains the separate design-preparation document; PR #354 is the consolidated code-review candidate. All remain Draft/unmerged and require owner review before merge or PWA publication.
- PR #348 remains a separate 35-metric Fundamental evidence/intake candidate; it is now synchronized with current main but remains unmerged and requires owner approval plus shared-file reconciliation with PR #353 before any merge decision.
- PR #352 remains a separate one-file design-preparation PR (head `0123e173159ead842ac74ffe30d5981da3ab224e`); its exact-head checks report 13 success and one intentionally skipped Module 3 live gate. PR #353 is the code implementation tranche and remains Draft/unmerged.

### Integration constraint

PR #348 and PR #353 had diverged histories and shared changes in `fundamental-evidence.js`, `index.html`, `sw.js`, and their regression tests. Rather than merge/cherry-pick either branch directly, consolidated PR #354 now provides the reconciliation candidate (37 changed files; head `a03483efc12dbcb5cfb0e683fc61fd6a5922441e`; 170 ahead / 0 behind main). Its merged tree retains the 35-metric CODAL evidence work, shared date ordinal, independent quote/share basis gate, peer UI disabled until official source approval, candlestick engine/UI and cache-busted assets (`sahamban-static-v150-120`). PR #348 and #353 remain open only for traceability. PR #354 is still Draft; all 18 PR-triggered workflow runs and exact-head checks are green apart from four intentional skips. No merge or PWA publication is authorized.

## Current normalized evidence coverage

The main-baseline `fundamental-evidence.js` allowlist contains 20 metrics:

| Statement area | Metrics currently accepted by the evidence engine |
|---|---|
| Income statement | `revenue`, `operating_profit`, `net_income`, `net_income_attributable_to_parent` |
| Balance sheet | `total_assets`, `total_liabilities`, `current_assets`, `current_liabilities`, `inventories`, `prepaid_expenses`, `cash_and_cash_equivalents`, `equity`, `equity_attributable_to_parent`, `beginning_total_assets` |
| Cash flow / investment | `operating_cash_flow`, `capital_expenditures_ppe` |
| Share / dividend data | `shares_outstanding`, `weighted_average_shares`, `cash_dividend_approved_total`, `dividend_eligible_shares` |

The main-branch Module 9 row-intake allowlist still exposes 18 of those 20 baseline metrics. The integrated PR #348 candidate expands both evidence and local intake/audit-review to 35 supported metrics, with matching source-date and provenance handling. Because PR #348 is not merged, the main-branch gap remains unchanged; do not describe the candidate's 35 metrics as current main functionality.

### Existing calculations and safeguards

The code currently provides:

- EPS from parent-attributable net income and weighted-average shares, with an optional independently traceable capital-adjusted share basis.
- DPS only from AGM-approved cash dividend total, record-date eligible shares, and separately referenced approval/record-date evidence.
- Operating and net margins, sales per share, ROE, ROA, liabilities/assets, liabilities/equity, current ratio, quick ratio, and cash ratio when the required fields and denominators exist.
- Operating-cash-flow conversion, narrow free cash flow (operating cash flow less disclosed tangible-PPE purchases), FCF margin, FCF/net-income conversion, and a descriptive accrual-intensity proxy.
- Matched-duration year-over-year analysis for 2–12 periods, with same-symbol, statement-basis, unit, period-duration, audit-basis, and source-location checks.
- Conditional P/E, P/B, and P/S descriptive multiples only when the market-price evidence, market-date share basis, and complete twelve-month period requirements pass.

Missing values are not silently treated as zero. Invalid or incomplete inputs withhold calculations. The current gate does not produce DCF, intrinsic value, fair-value targets, forecasts, or buy/sell recommendations.

## Coverage update after the integrated PR #348 candidate

Keep two baselines separate:

- **Current `main`** is SHA `327ddd92da8fce213db8b56651ab7f01e11e7b7b`; its evidence allowlist remains 20 metrics and the local Module 9 intake exposes 18. The three commits after `86b7909...` are Module 11 scheduling-only; nothing in PR #348 has been merged.
- **Consolidated PR #354 candidate** supports 35 metrics end-to-end across evidence, local row intake and audit review. Beyond the original 20-metric main baseline, it includes gross profit and cost of revenue with arithmetic reconciliation; finance costs, pre-tax profit and normalized tax expense/benefit; investing and financing cash flows with net-change/FX reconciliation; dated receivables/payables and DSO/DPO proxies; opening total assets and PPE capex; and signed, dated opening equity for average-balance ROA/ROE. The candidate remains unmerged; these are not current main capabilities.
- ROA uses total net income divided by average opening/closing total assets. Standalone ROE uses total net income divided by average opening/closing total equity. Consolidated ROE uses parent-attributable net income divided by average opening/closing parent equity. Opening-balance dates must match `period_start`; missing inputs and non-positive average denominators withhold the result. Period returns are not annualized.
- PR #354 is the consolidated candidate at head `a03483efc12dbcb5cfb0e683fc61fd6a5922441e`, 170 commits ahead and zero behind current main. Exact PR-head checks finished at 21 success, 4 intentionally skipped, 0 failure and 0 pending; all 18 PR-triggered workflow runs succeeded. Push Smoke passed, including 18/18 candlestick engine/UI tests. The 35-metric candidate is not a main-branch capability or source-authentication claim.

The detailed gap lists below should therefore be read as **main-baseline gaps**. For implementation planning after PR #348, only items not covered by the 35-metric candidate remain candidate additions.

## Remaining software coverage gaps

The following rows remain outside the main-baseline evidence-engine allowlist. Some of these are now covered by the unmerged PR #348 candidate, as noted below. The list is a candidate normalized catalog, not a claim that every issuer reports every line under the same title.

### 1. Income statement

Current coverage is limited to revenue, operating profit, and net income variants. Candidate additions for broader profitability and interest/tax analysis:

- `cost_of_revenue` and/or `gross_profit` (if both are present, reconcile them rather than double-counting).
- `finance_costs` / interest expense.
- `income_tax_expense`.
- `other_operating_income_expense` and `other_non_operating_income_expense`, only with an explicit sign/definition contract.
- `selling_general_admin_expense` and `research_development_expense`, where separately disclosed.

Without cost of revenue or gross profit, gross margin and cost structure cannot be calculated. Without finance costs, interest coverage cannot be calculated. These rows must not be inferred from free-text labels or substituted with another issuer's accounting presentation.

### 2. Balance sheet and working capital

Current coverage includes totals, current assets/liabilities, three current-asset components, equity, shares, and (pending PR #339) opening total assets. Candidate additions:

- `trade_receivables` and separately disclosed `other_receivables`.
- `trade_payables` and separately disclosed `other_payables`.
- `non_current_assets`, `property_plant_equipment_net`, and `intangible_assets_net`.
- `non_current_liabilities`, `current_borrowings`, and `non_current_borrowings`.
- `provisions` and `retained_earnings`, where relevant and separately disclosed.
- Opening balances for inventory, receivables, payables, and other stock metrics if turnover or average-balance ratios are later introduced.

Without these rows, receivables/payables/inventory turnover, days-sales-outstanding, days-payables-outstanding, debt maturity composition, and more complete asset-quality analysis remain unavailable. A point-in-time closing balance must not be used as an average balance without a matched opening balance.

### 3. Cash-flow statement and investment

Current coverage includes operating cash flow and tangible-PPE capex. Candidate additions:

- `investing_cash_flow` and `financing_cash_flow`.
- `purchases_of_intangible_assets`.
- Separately disclosed acquisition, lease-principal, and financial-investment cash flows, each with its own definition and sign contract.
- Dividends paid, if needed for cash-distribution and coverage analysis.

The existing FCF calculation is intentionally narrow. It must not be relabeled as total free cash flow when intangible purchases, acquisitions, leases, or financial investments are omitted.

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
3. **Implement one coherent intake-to-evidence tranche:** update row intake, audit-review allowlist, structured links, evidence validation, trend handling, UI, versioned assets, and adversarial tests in one draft PR. Keep all output unverified/manual-only.
4. **Add calculations only after data coverage:** gross margin, interest coverage, turnover/days metrics, and cash-flow composition require their full numerator/denominator and matched opening/closing balances. Missing inputs must withhold the result.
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

This document remains a source-code-backed gap analysis against main SHA `327ddd92da8fce213db8b56651ab7f01e11e7b7b`. Main still has the 20-metric evidence engine and 18-metric local intake baseline; consolidated PR #354 at head `a03483efc12dbcb5cfb0e683fc61fd6a5922441e` is Draft and unmerged, synchronized with current main (170 ahead, zero behind). Exact PR-head checks are 21 success, 4 intentionally skipped, 0 failure and 0 pending. PR #348 and #353 remain open for traceability; component PRs #339 and #341–#347 are closed as superseded, not merged.
