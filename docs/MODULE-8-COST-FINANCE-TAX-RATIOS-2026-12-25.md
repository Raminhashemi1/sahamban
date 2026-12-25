# Module 8 — cost structure, finance costs and tax ratios (2026-12-25)

## Scope

This draft extends the manual, review-only CODAL evidence path with four income-statement rows:

- `cost_of_revenue`: period expense, normalized to a non-negative magnitude with `EXPENSE_POSITIVE`; the original signed amount is retained.
- `finance_costs`: period expense, normalized with the same explicit contract and raw amount retention.
- `profit_before_tax`: signed period flow; the reported sign is preserved.
- `income_tax_expense`: signed period flow; a negative amount remains a tax benefit and is not converted into an expense.

The local intake, evidence validator, audit-review importer, and matched-period trend engine share the same metric allowlist and metadata contract. The coordinated packet limit is 30 rows; 29 distinct metrics are currently supported.

## Reconciliation and calculations

When all three rows are present, the evidence engine checks:

`gross_profit = revenue - cost_of_revenue`

The check uses a documented tolerance of `max(2 filing units, 0.1% of absolute revenue)`. A material mismatch makes the evidence insufficient; an arithmetic pass does not authenticate the filing.

Conditional ratios:

- Cost-of-revenue margin: `cost_of_revenue / revenue × 100`, only for positive revenue.
- Operating-profit-to-finance-costs multiple: `operating_profit / finance_costs`, only when both inputs exist and normalized finance costs are strictly positive. It is not labelled as contractual debt-service coverage.
- Effective tax rate: `income_tax_expense / profit_before_tax × 100`, only when both inputs exist and profit before tax is positive. Tax benefits remain negative and are flagged.

The matched-period engine compares all four new rows only for same-symbol prior-year periods with compatible period duration, unit, statement basis, audit status and assurance conclusion. Ratio deltas remain descriptive percentage-point or multiple changes.

Return-on-assets and return-on-equity methodology:

- ROA uses total net income divided by average opening and closing total assets.
- Standalone ROE uses net income divided by average opening and closing total equity.
- Consolidated ROE uses parent-attributable net income divided by average opening and closing parent-attributable equity.
- Opening equity rows (`beginning_equity`, `beginning_equity_attributable_to_parent`) and opening total assets must carry a traceable source locator and `measurementDate` equal to `period_start`.
- Missing opening balances or a mismatched numerator/denominator scope withhold the return ratio. Parent-attributable income is never substituted for total net income in ROA or net margin. Period returns are not annualized.

## Provenance and safety

- Expense normalization preserves `reportedAmount` and requires `signConvention: EXPENSE_POSITIVE`; capex retains its separate `OUTFLOW_POSITIVE` contract.
- Signed tax and pre-tax profit values are not normalized.
- PDF page or exact XLSX worksheet/cell provenance remains mandatory.
- No missing field is imputed as zero; no interim period is annualized.
- User-entered packets remain `LOCAL_ROW_REFERENCES_UNVERIFIED`; hashes and row locators do not authenticate CODAL origin or the underlying amounts.
- No peer ranking, fair-value target, forecast, buy/sell signal, Worker/D1 mutation, live-market request, payment change or Production deployment is included.

## Intake UI consistency correction\n\nThe local Module 9 row-entry control enforces the same 28-row ceiling as the evidence validator and audit-review importer. A browser-level regression enters all 27 currently supported unique metrics through the actual add-button handler; this prevents a UI-only 24-row ceiling from silently blocking otherwise valid packets. The values remain user-entered and unverified.\n\n## Remaining restrictions

Peer comparison remains blocked pending an owner-approved, time-aware official issuer classification source. Intrinsic/fair valuation remains blocked pending an explicit owner-approved methodology and assumptions. Broader working-capital turnover, debt composition and full cash-flow free-cash-flow definitions remain outside this tranche.

Module 8 remains `INCOMPLETE` pending the remaining catalog, independent source/figure review, peer-source decision and valuation-methodology decision.
