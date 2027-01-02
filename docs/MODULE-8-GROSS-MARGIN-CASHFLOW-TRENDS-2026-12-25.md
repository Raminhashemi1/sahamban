# Module 8 — gross margin and investing/financing cash-flow coverage (2026-12-25)

## Scope

This increment extends the review-only fundamental evidence and matched-period trend pipeline with three explicit statement rows:

- `gross_profit`: income-statement flow; preserves the signed reported amount.
- `investing_cash_flow`: net investing cash flow; preserves the signed reported amount.
- `financing_cash_flow`: net financing cash flow; preserves the signed reported amount.

No expense or cash-flow sign normalization is applied to these three rows. Negative values remain negative and positive values remain positive exactly as entered from the source row. This is deliberate: investing and financing statements may report net cash used or provided, and silently converting one sign convention would distort cross-period comparison.

## Gross margin

When both `gross_profit` and strictly positive `revenue` are present, the evidence engine calculates:

`gross_margin_pct = gross_profit / revenue × 100`

- Gross profit must be a separately disclosed, traceable row. It is not inferred as revenue minus cost of revenue.
- A negative gross profit is preserved and produces a negative margin; it is not clamped to zero.
- If revenue is missing, zero, or negative, gross margin is withheld and `GROSS_MARGIN_REQUIRES_POSITIVE_REVENUE` is emitted when gross profit was supplied.
- This is a descriptive ratio, not a sector-adjusted assessment or trading signal.

## Multi-period trends

The trend engine now treats all three new fields as flow metrics. They are compared only for same-symbol prior-year pairs with matching start/end date shifts, duration, currency, statement basis, audit status and assurance conclusion.

- Monetary values are normalized to IRR.
- Signed investing/financing cash flows remain signed.
- Percentage change is withheld when the prior period is zero or negative, while absolute change and the explicit sign-transition interpretation remain available.
- Source row, PDF page or exact XLSX worksheet/cell location, filing identity, publication date, audit basis and document hash remain attached to each period.

The analyzer still refuses to derive standalone quarters from cumulative interim reports, annualize interim values, or select an arbitrary prior-year match.

## Intake and audit-review path

The local Module 9 row selector, unverified packet builder and human audit-review importer now allow the three new rows. The supported field set is 23 metrics on the stacked branch (including the two opening-assets/PPE-capex intake fields from prerequisite PR #339). The hard limit is 24 rows in the local intake, evidence validator and audit-review packet; a larger packet fails closed.

The packet remains `LOCAL_ROW_REFERENCES_UNVERIFIED` and `INSUFFICIENT_EVIDENCE`. Adding an allowlisted row does not authenticate the original CODAL filing or its figures and does not automatically transfer user-entered values into calculation-ready evidence.

## Regression coverage

Tests cover:
- gross-margin arithmetic and the positive-revenue requirement;
- preservation of negative investing cash flow and positive financing cash flow;
- matched-period percentage and absolute-change semantics for signed flows;
- gross-margin percentage-point changes;
- provenance and 23-row intake/import acceptance;
- rejection above the 24-row cap;
- browser-global decision-gate calculation and PWA asset/cache version ordering.

## Boundaries and dependencies

- This PR is stacked on Draft PR #339 because both changes touch the same Module 9 intake, audit-review and PWA files. Review/merge of this increment depends on owner approval and merge of PR #339 first.
- It does not merge or publish PR #339, deploy PWA assets, or change Worker, D1, secrets, live market access, user data, payments, Checkout or Production configuration.
- Peer comparison remains disabled pending owner-approved time-aware official issuer classification evidence.
- Fair-value / intrinsic-value output remains unimplemented pending owner-approved methodology and assumptions.
- No buy/sell signal or decision-gate eligibility is added.
