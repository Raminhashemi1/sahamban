# Module 8 — full fundamental-analysis coverage gap analysis (2026-12-25)

## Purpose and evidence baseline

This note translates the approved Module 8 scope in Issue #318 into a code-backed coverage inventory. It is an analysis artifact, not a claim that the module is complete.

- Repository: `Raminhashemi1/sahamban`
- Main baseline reviewed: `86b7909d4aca1ba2cab133cf5de5dcf359044105`
- Main includes the Module 8 evidence engine, decision gate, matched-period trend engine, and the local trend UI integrated by PR #338.
- PR #339 (`466ed330a3176e2d852cbe3e09ab3acf0d4b01b6`) is still Draft and unmerged. It adds local intake/audit-review support for the two evidence-engine metrics `beginning_total_assets` and `capital_expenditures_ppe`. Its 18/18 workflows passed; this draft does not change the main baseline.
- This review used repository source and tests only. No live CODAL/TSETMC request, private financial document, Production deployment, Worker/D1 mutation, or user data was used.

## Current normalized evidence coverage

The current `fundamental-evidence.js` allowlist contains 20 metrics:

| Statement area | Metrics currently accepted by the evidence engine |
|---|---|
| Income statement | `revenue`, `operating_profit`, `net_income`, `net_income_attributable_to_parent` |
| Balance sheet | `total_assets`, `total_liabilities`, `current_assets`, `current_liabilities`, `inventories`, `prepaid_expenses`, `cash_and_cash_equivalents`, `equity`, `equity_attributable_to_parent`, `beginning_total_assets` |
| Cash flow / investment | `operating_cash_flow`, `capital_expenditures_ppe` |
| Share / dividend data | `shares_outstanding`, `weighted_average_shares`, `cash_dividend_approved_total`, `dividend_eligible_shares` |

The main-branch Module 9 row-intake allowlist currently exposes 18 of those 20 metrics. PR #339 supplies the missing two intake paths and preserves their metadata through the audit-review importer. Until that PR is owner-approved and merged, the main-branch intake gap remains open.

### Existing calculations and safeguards

The code currently provides:

- EPS from parent-attributable net income and weighted-average shares, with an optional independently traceable capital-adjusted share basis.
- DPS only from AGM-approved cash dividend total, record-date eligible shares, and separately referenced approval/record-date evidence.
- Operating and net margins, sales per share, ROE, ROA, liabilities/assets, liabilities/equity, current ratio, quick ratio, and cash ratio when the required fields and denominators exist.
- Operating-cash-flow conversion, narrow free cash flow (operating cash flow less disclosed tangible-PPE purchases), FCF margin, FCF/net-income conversion, and a descriptive accrual-intensity proxy.
- Matched-duration year-over-year analysis for 2–12 periods, with same-symbol, statement-basis, unit, period-duration, audit-basis, and source-location checks.
- Conditional P/E, P/B, and P/S descriptive multiples only when the market-price evidence, market-date share basis, and complete twelve-month period requirements pass.

Missing values are not silently treated as zero. Invalid or incomplete inputs withhold calculations. The current gate does not produce DCF, intrinsic value, fair-value targets, forecasts, or buy/sell recommendations.

## Remaining software coverage gaps

The following rows are not in the current evidence-engine metric allowlist. The list is a candidate normalized catalog, not a claim that every issuer reports every line under the same title.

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

1. **Close the intake integration:** owner review of PR #339; merge only after explicit approval because it changes public PWA assets. Verify post-merge CI and published asset availability, without treating either as source/figure verification.
2. **Approve a normalized metric catalog:** prioritize gross-profit/cost structure, finance costs/tax, receivables/payables, non-current asset/liability composition, and investing/financing cash flows. Define flow/stock and sign semantics before coding.
3. **Implement one coherent intake-to-evidence tranche:** update row intake, audit-review allowlist, structured links, evidence validation, trend handling, UI, versioned assets, and adversarial tests in one draft PR. Keep all output unverified/manual-only.
4. **Add calculations only after data coverage:** gross margin, interest coverage, turnover/days metrics, and cash-flow composition require their full numerator/denominator and matched opening/closing balances. Missing inputs must withhold the result.
5. **Keep peer comparison blocked** until the official classification-source checklist is satisfied.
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

This document is a source-code-backed gap analysis. It does not change application code, PWA assets, Worker, D1, secrets, market-data access, payments, Checkout, or Production configuration. Module 8 remains `INCOMPLETE`; peer comparison remains `OWNER/LIVE-EVIDENCE REQUIRED`; fair-value valuation remains `NOT_IMPLEMENTED / OWNER_METHODOLOGY_REQUIRED`.
