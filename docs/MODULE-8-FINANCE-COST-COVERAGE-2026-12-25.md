# Module 8 — finance-cost coverage and pre-tax profit rows (2026-12-25)

## Scope

This increment adds two income-statement rows:

- `finance_costs`: reported expense normalized to a positive magnitude under `EXPENSE_POSITIVE`; the original signed `reported_amount` is retained.
- `profit_before_tax`: signed reported profit/loss before tax, preserved as entered.

Both rows are accepted by the local row intake, unverified audit packet, evidence validator and matched-period trend engine.

## Finance-cost coverage

When operating profit and a strictly positive finance-cost amount are both available, the evidence engine calculates:

`operating_profit / finance_costs`

The output is named `operatingProfitToFinanceCosts`, not pure interest coverage, because the disclosed finance-cost line may include more than interest expense. If finance costs are zero, the ratio is withheld with `FINANCE_COST_COVERAGE_REQUIRES_POSITIVE_FINANCE_COSTS`. If either input is absent, it is withheld and a missing-input review flag is emitted when at least one side is present. Negative operating profit is retained and can produce a negative coverage multiple.

`profit_before_tax` is currently captured and compared across matched periods; it is not used to infer tax expense or effective tax rate.

## Sign and provenance rules

- The source's raw finance-cost sign is retained in `reported_amount`.
- The normalized amount must be the absolute reported magnitude and explicitly declare `EXPENSE_POSITIVE`.
- A mismatched raw amount, sign convention or non-finite value fails closed.
- The trend output retains `reportedAmount`, `reportedAmountUnit` and `signConvention` so normalization is visible to reviewers.
- Pre-tax profit is signed and is not clamped or converted to a positive amount.

## Trend behavior

Finance costs and pre-tax profit are flow metrics in matched-duration year-over-year comparisons. Finance costs are compared as positive expense magnitudes; pre-tax profit preserves profit/loss sign. The coverage ratio delta is expressed as a multiple, not percentage points.

## Intake and audit review

The local row selector, packet builder, evidence validator and audit-review importer support 32 metrics on this stacked branch, with a coordinated hard limit of 34 fields. No manual row is promoted automatically into calculation-ready evidence.

## Regression coverage

Tests cover expense sign normalization, raw-sign preservation, positive finance-cost denominator, zero-cost withholding, trend changes, source metadata, 32-row intake/audit acceptance, browser decision-gate calculation and PWA cache/version ordering.

## Dependency and safety boundary

This PR is stacked on PR #344, itself stacked on #342, #341 and prerequisite #339. All remain Draft pending owner approval. No merge or publication is performed. No effective tax rate, peer ranking, fair-value output, buy/sell signal, live market request, Worker/D1/secret mutation, user-data persistence, payment, Checkout or Production deployment is performed.
