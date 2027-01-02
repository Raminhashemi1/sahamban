# Module 8 — explicit tax-effect normalization and effective tax rate (2026-12-25)

## Scope

This increment adds `income_tax_expense` as a signed flow metric and derives an effective tax rate only when both tax effect and positive pre-tax profit are independently traceable.

The normalized convention is always:

- positive `income_tax_expense` = tax expense;
- negative `income_tax_expense` = tax benefit.

Because source statements can present tax expense/benefit signs differently, the local row intake requires an explicit source-sign convention for each tax row.

## Source sign conventions

The reviewer must select one of:

- `EXPENSE_NEGATIVE_BENEFIT_POSITIVE`: a source expense is negative and a source tax benefit is positive. Normalized amount is the negative of the reported amount.
- `EXPENSE_POSITIVE_BENEFIT_NEGATIVE`: a source expense is positive and a source tax benefit is negative. Normalized amount equals the reported amount.

The original `reported_amount`, normalized `amount`, normalized `sign_convention: EXPENSE_POSITIVE_BENEFIT_NEGATIVE`, and selected `reported_sign_convention` are all retained. Missing/unknown convention or an amount that does not reconcile to the selected convention fails closed. The code never guesses based on the sign alone.

## Effective tax rate

When `profit_before_tax > 0` and a validated tax effect exists:

`effective_tax_rate_pct = income_tax_expense / profit_before_tax × 100`

- A tax expense produces a positive rate.
- A tax benefit produces a negative rate.
- Zero or negative pre-tax profit withholds the ratio and emits `EFFECTIVE_TAX_RATE_REQUIRES_POSITIVE_PRE_TAX_PROFIT`.
- Missing tax or pre-tax profit withholds the ratio; no tax expense is imputed as zero.

This is a descriptive period ratio. It is not a forecast of the statutory tax rate, cash tax rate or normalized future tax burden; one-off items, deferred tax, loss carryforwards, exemptions and accounting differences require separate analysis.

## Trend behavior

`income_tax_expense` is a flow metric in matched-duration year-over-year comparisons. Its normalized sign (expense positive, benefit negative) is preserved. Trend output retains both raw source sign and source-sign convention. Effective-tax-rate deltas are expressed in percentage points.

## Intake and audit review

The local row selector includes a mandatory tax sign-convention selector. The unverified packet and audit-review importer validate the same mapping independently. The supported metric set is 33 rows with a coordinated 34-row hard limit.

All manually entered rows remain `LOCAL_ROW_REFERENCES_UNVERIFIED`; sign normalization is not source authentication.

## Regression coverage

Tests cover both source conventions, expense and benefit normalization, raw-sign preservation, invalid convention rejection, positive pre-tax denominator, effective-rate arithmetic, matched-period percentage-point deltas, local intake, audit import, browser decision gate and PWA cache/version ordering.

## Dependency and safety boundary

This PR is stacked on PR #345, itself stacked on #344, #342, #341 and prerequisite #339. All remain Draft pending owner approval. No merge or publication is performed. No statutory tax forecast, peer ranking, fair-value output, buy/sell signal, live market request, Worker/D1/secret mutation, user-data persistence, payment, Checkout or Production deployment is performed.
