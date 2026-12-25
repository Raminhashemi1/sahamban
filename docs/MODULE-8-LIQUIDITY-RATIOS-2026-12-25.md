# Module 8 — traceable liquidity ratios (2026-12-25)

## Scope

This increment adds three balance-sheet liquidity ratios to the existing review-only financial evidence engine:

- Current ratio = current assets / current liabilities.
- Quick ratio = (current assets − inventories − prepaid expenses) / current liabilities.
- Cash ratio = cash and cash equivalents / current liabilities.

The inputs are explicit financial statement line items, each with a source row and either a PDF page or an exact XLSX worksheet/cell locator, plus the same filing currency unit already required by the evidence schema. Share-count units cannot be used for these monetary fields.

## Evidence contract

New accepted metric names:

- `current_assets`
- `current_liabilities`
- `inventories`
- `prepaid_expenses`
- `cash_and_cash_equivalents`

All five require finite numeric amounts and traceable source-row/page or worksheet/cell references; the Module 9 XLSX locator contract remains intact. Negative amounts are rejected. Where the corresponding parent line is supplied, validation rejects current assets above total assets, current liabilities above total liabilities, inventories above current assets, combined inventories and prepayments above current assets, prepayments above current assets, and cash above current assets.

Zero current liabilities do not produce an infinite ratio: liquidity ratios are withheld and a review flag is emitted. Missing inventory or prepaid expenses is never silently treated as zero for the quick ratio; missing cash is never treated as zero for the cash ratio. Each ratio remains unavailable until its exact source rows are supplied.

## Interpretation boundaries

These ratios are arithmetic review outputs, not credit ratings, solvency guarantees, investment recommendations, or buy/sell signals. They are period-end snapshots and do not establish intraperiod liquidity. Banks, insurers, brokers, investment companies and other financial institutions may require industry-specific liquidity analysis; the generic ratios must not be ranked against industrial-company thresholds.

No annualization, peer comparison, intrinsic valuation, or industry normalization is added by this change. Source authenticity remains `UNVERIFIED_USER_SUPPLIED`; a hash or user attestation does not independently authenticate CODAL origin.

## Tests

Regression coverage includes five financial-evidence tests plus a UI visibility assertion:
- exact arithmetic for all three ratios;
- missing inputs withheld rather than imputed as zero;
- zero denominator fail-closed behavior;
- rejection of negative components and impossible balance-sheet subsets;
- UI visibility and disclosure of missing liquidity inputs.

This is a software increment only. No Worker, D1, live market request, external service, production deployment, user data, secret, payment or Checkout path is changed.
