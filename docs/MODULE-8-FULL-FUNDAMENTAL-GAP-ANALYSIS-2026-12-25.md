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

- PR #353 (Draft, not main; head `46f49bf1b4b5a7234824f0fec237bec91049eeb7`) adds a review-only local peer-comparison engine and a daily OHLCV candlestick engine with nine pattern families. Exact-head checks report 21 success, zero failure, zero pending and four intentionally skipped gates. The two earlier review findings are fixed: peer medians require at least five eligible issuers and quote price basis is no longer inferred from share-count basis; their outdated review threads have been resolved. The peer UI remains disabled pending owner approval of an official, time-aware industry-classification source, so no peer medians/rankings are displayed. P/E/P/B/P/S remain withheld until independent quote-basis evidence is connected. The current candlestick review thread explicitly records the prototype boundary: session finalization remains user-declared (`FINALIZED_AS_DECLARED_BY_INPUT`), the Tehran trading calendar is `NOT_CONNECTED`, and alerts/trading signals remain disabled. No CODAL origin, industry classification, OHLCV licensing or adjusted-price basis is authenticated.
- PR #348 remains a separate 35-metric Fundamental evidence/intake candidate; it is now synchronized with current main but remains unmerged and requires owner approval plus shared-file reconciliation with PR #353 before any merge decision.
- PR #352 remains a separate one-file design-preparation PR (head `0123e173159ead842ac74ffe30d5981da3ab224e`); its exact-head checks report 13 success and one intentionally skipped Module 3 live gate. PR #353 is the code implementation tranche and remains Draft/unmerged.

### Integration constraint

PR #348 and PR #353 have diverged histories. Comparing PR #348 as base with PR #353 as head reports 116 commits ahead on PR #353 and 164 commits behind (unique to PR #348). The exact intersection of changed files is `fundamental-evidence.js`, `index.html`, `sw.js`, `tests/codal-xlsx-match-v142.test.cjs`, `tests/fundamental-browser-runtime-v150.test.cjs`, `tests/fundamental-decision-gate-v150.test.cjs`, `tests/fundamental-evidence.test.cjs`, and `tests/smoke.cjs`. `fundamental-decision-gate-v150.js` and `fundamental-trend-analysis-v151.js` are changed only by PR #348; peer and candlestick engines/UIs are introduced only by PR #353. Do not merge either feature branch blindly. Reconcile the 35-metric CODAL evidence catalog with the quote-basis fail-closed behavior, keep peer output disabled until official industry-source approval, merge the PWA asset lists deliberately, and issue a new monotonic service-worker cache version before any release decision.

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
- **PR #348 candidate** supports 35 metrics end-to-end across evidence, local row intake and audit review. Beyond the original 20-metric main baseline, it includes gross profit and cost of revenue with arithmetic reconciliation; finance costs, pre-tax profit and normalized tax expense/benefit; investing and financing cash flows with net-change/FX reconciliation; dated receivables/payables and DSO/DPO proxies; opening total assets and PPE capex; and signed, dated opening equity for average-balance ROA/ROE.
- ROA uses total net income divided by average opening/closing total assets. Standalone ROE uses total net income divided by average opening/closing total equity. Consolidated ROE uses parent-attributable net income divided by average opening/closing parent equity. Opening-balance dates must match `period_start`; missing inputs and non-positive average denominators withhold the result. Period returns are not annualized.
- PR #348 remains Draft at head `ae5b66d6d617896afafbec7568b3ce46b129bcc6`. Its CI on this exact head is 19 successful, zero failed, zero pending and three intentionally skipped manual/live gates. It is now 164 commits ahead and zero behind current main; the Module 11 schedule/dedupe changes are included. The 35-metric candidate is not yet a main-branch capability or source-authentication claim.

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

1. **Owner review of PR #348:** the integrated 35-metric candidate at head `ae5b66d6d617896afafbec7568b3ce46b129bcc6` is synchronized with main and has 19 successful checks plus three intentionally skipped manual/live gates. It remains Draft; obtain explicit owner approval and reconcile shared files with PR #353 before merge or PWA publication. Neither CI nor published assets authenticate CODAL sources or figures.
2. **Continue Phase A and parallel Module 8/9 development:** keep the 16-module matrix current while reviewing PR #348 and the new review-only peer-comparison tranche in PR #353. The owner has explicitly approved this parallel development; do not treat either Draft PR as main functionality.
3. **Implement one coherent intake-to-evidence tranche:** update row intake, audit-review allowlist, structured links, evidence validation, trend handling, UI, versioned assets, and adversarial tests in one draft PR. Keep all output unverified/manual-only.
4. **Add calculations only after data coverage:** gross margin, interest coverage, turnover/days metrics, and cash-flow composition require their full numerator/denominator and matched opening/closing balances. Missing inputs must withhold the result.
5. **Peer comparison code is present in Draft PR #353**, but any authenticated industry comparison remains blocked until an official, time-aware industry classification source and comparable peer financial evidence are independently established.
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

This document remains a source-code-backed gap analysis against main SHA `327ddd92da8fce213db8b56651ab7f01e11e7b7b`. Main still has the 20-metric evidence engine and 18-metric local intake baseline; the 35-metric PR #348 candidate at head `ae5b66d6d617896afafbec7568b3ce46b129bcc6` is Draft and unmerged, synchronized with current main (164 ahead, zero behind). The component PRs #339 and #341–#347 are closed as superseded, not merged. It does not change application code, PWA assets, Worker, D1, secrets, market-data access, payments, Checkout or Production configuration. Module 8 remains `INCOMPLETE`; peer comparison remains `OWNER/LIVE-EVIDENCE REQUIRED`; fair-value valuation remains `NOT_IMPLEMENTED / OWNER_METHODOLOGY_REQUIRED`.
