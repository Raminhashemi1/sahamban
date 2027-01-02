# Module 8 — dated working-capital analysis (2026-12-25)

## Scope

This increment adds five explicitly traceable financial-statement rows:

- `cost_of_revenue`: expense magnitude normalized to positive with `reported_amount` and `sign_convention: EXPENSE_POSITIVE`; the original signed source amount is retained.
- `trade_receivables` and `trade_payables`: closing point-in-time balances measured exactly at `period_end`.
- `beginning_trade_receivables` and `beginning_trade_payables`: opening point-in-time balances measured exactly at `period_start`.

Trade balances must be non-negative. Opening and closing dates are mandatory and must match the declared period boundaries. A closing balance is never silently reused as an opening balance.

## Descriptive working-capital day proxies

The engine calculates a period duration from validated Persian-calendar start and end dates, inclusive.

### Days sales outstanding — revenue proxy

`average_trade_receivables / revenue × period_duration_days`

where average trade receivables is the arithmetic mean of the independently sourced opening and closing trade-receivable balances.

### Days payables outstanding — cost-of-revenue proxy

`average_trade_payables / cost_of_revenue × period_duration_days`

where average trade payables is the arithmetic mean of the independently sourced opening and closing trade-payable balances.

Both ratios require all inputs and a valid positive denominator. Missing rows, invalid dates, zero/negative denominators or non-positive average balances withhold the relevant ratio. No annualization or substitution is performed.

**Interpretation limitation:** revenue is only a proxy for credit sales; cost of revenue is only a proxy for credit purchases. Cash sales, inventory movements, non-trade payables, related-party balances, one-off purchases and payment terms can materially distort both. Outputs are named `daysSalesOutstandingRevenueProxy` and `daysPayablesOutstandingCostOfRevenueProxy` to make this limitation explicit. They are descriptive estimates, not actual contractual collection/payment days.

## Trend behavior

Cost of revenue is treated as a signed-source-normalized flow metric (positive expense magnitude) in matched-duration year-over-year comparisons. Trade receivables/payables and their opening balances are stock metrics and are compared only on the already-enforced same-period alignment. Day-proxy ratio deltas are expressed in days, not percentage points or generic multiples.

## Intake and audit review

The local row intake, packet builder, evidence validator and human audit-review importer support 30 metrics on this stacked branch, with a coordinated hard limit of 32 fields. Cost-of-revenue source sign metadata and all four trade-balance measurement dates are retained through the packet.

The resulting packet remains `LOCAL_ROW_REFERENCES_UNVERIFIED`; no manual entry becomes calculation-ready without the existing independent review process.

## Regression coverage

Tests cover:
- cost-of-revenue signed normalization and metadata preservation;
- mandatory opening/closing measurement dates;
- average-balance DSO/DPO proxy arithmetic and exact period duration;
- fail-closed behavior on date/sign errors;
- matched-period working-capital trend output and day-unit deltas;
- 30-row intake and audit-review packet acceptance within the 32-row bound;
- browser-global decision-gate calculation and PWA asset/cache version order.

## Dependency and safety boundary

This PR is stacked on PR #342, which is stacked on PR #341 and prerequisite PR #339. All remain Draft pending owner approval. No merge or publication is performed. Peer comparison and fair-value valuation remain blocked on their separate official-source and owner-methodology gates. No live CODAL/TSETMC call, Worker/D1/secret mutation, user-data persistence, payment, Checkout or Production deployment is performed.

## Extension — inventory days and cash-conversion-cycle proxies (2026-12-27)

The evidence catalog now includes `beginning_inventories` as its 40th financial metric. It is an opening stock balance and must carry a measurement date exactly equal to `period_start`. The existing `inventories` closing balance may carry an explicit measurement date; DIO is withheld unless that date is present and exactly equals `period_end`. The manual intake and audit-review packet preserve both dates and source-row references.

### Days inventory outstanding — cost-of-revenue proxy

`average_inventory / cost_of_revenue × inclusive_period_duration_days`

Average inventory is the arithmetic mean of the independently sourced opening and closing inventory balances. Both amounts must be non-negative, and the opening/closing dates must match the declared period boundaries. A missing closing measurement date withholds DIO rather than silently treating an undated inventory amount as period-end evidence.

### Cash conversion cycle — proxy

`DSO revenue proxy + DIO cost-of-revenue proxy − DPO cost-of-revenue proxy`

CCC is emitted only when all three day proxies are available. The engine labels it as a proxy: cost of revenue is not credit purchases, and production mix, seasonality, inventory write-downs, cash sales, non-trade balances and payment terms can materially distort the estimate. It is not a cash forecast or a contractual collection/payment measure.

The working-capital status is `READY_FOR_REVIEW` only when DSO, DIO and DPO are all available; otherwise it is partial or insufficient. No annualization, zero imputation or missing-date substitution is performed. Outputs remain user-supplied, unauthenticated review calculations.
