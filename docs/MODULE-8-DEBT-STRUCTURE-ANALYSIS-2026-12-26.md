# Module 8 — Debt Structure Evidence and Analysis (2026-12-26)

## Scope

This tranche extends the local, user-entered CODAL financial evidence contract from 35 to 39 rows. It adds four carrying-value balance-sheet rows:

- `current_borrowings`
- `non_current_borrowings`
- `current_lease_liabilities`
- `non_current_lease_liabilities`

The fields are optional. Missing disclosures remain missing and are never imputed as zero.

## Evidence contract

Each row must retain its source page or XLSX worksheet/cell reference, source label, statement unit, and a measurement date exactly equal to the selected statement's `period_end`. Negative carrying values are rejected.

The intake, audit packet validator, and fundamental evidence engine share the same 39-row ceiling and allowlist. The four debt/lease rows are included in year-over-year stock-balance comparisons.

Where the corresponding totals are supplied, the evidence engine also checks:

- Current borrowings plus current lease liabilities do not exceed current liabilities.
- Non-current borrowings plus non-current lease liabilities do not exceed total liabilities less current liabilities.

These are arithmetic consistency checks, not independent verification of the filing or classification.

## Derived review outputs

All monetary outputs are normalized to IRR for calculation and presentation.

- Total borrowings = current borrowings + non-current borrowings, when both are disclosed.
- Total lease liabilities = current lease liabilities + non-current lease liabilities, when both are disclosed.
- Gross debt including leases = all four disclosed carrying values, only when all four are present.
- Gross debt / equity = gross debt including leases divided by positive total equity.
- Gross debt / assets = gross debt including leases divided by positive total assets.
- Current classified debt share = current borrowings plus current lease liabilities, divided by gross debt including leases.
- Cash-offset proxy = gross debt including leases less reported cash and cash equivalents.

Partial inputs produce a partial-evidence state. The cash-offset proxy is not a conclusion about freely available cash: restricted cash, minimum operating cash, pledged deposits and liquidity access are not assessed.

## Interpretation boundaries

The current/non-current balance-sheet classification is **not** a contractual maturity ladder. This tranche does not calculate undiscounted instalments, principal repayment schedules, interest-rate repricing, covenant headroom, guarantees, collateral, refinancing concentration, debt-service coverage or cash-flow-at-maturity.

A complete debt-service and refinancing assessment still requires the relevant notes to the financial statements, contractual maturity tables, interest terms, repayment schedules, covenant disclosures and available-liquidity evidence.

All values remain user-supplied and unauthenticated. A `READY_FOR_REVIEW` result is not an audit opinion, valuation, credit rating, buy/sell recommendation or trading authorization. Existing fail-closed trading gates remain unchanged.

## Regression coverage

- 39-field fundamental evidence contract and overflow rejection.
- Exact period-end date validation for all four debt/lease rows.
- Rejection of debt components exceeding their current or non-current liability buckets.
- Leverage, current-classification share and cash-offset calculations.
- Partial disclosures are not treated as zero.
- Year-over-year matched-period comparison of all four debt/lease balances and derived ratios.
- CODAL intake and audit-packet provenance checks.
- Decision-detail display and PWA cache-version alignment.
