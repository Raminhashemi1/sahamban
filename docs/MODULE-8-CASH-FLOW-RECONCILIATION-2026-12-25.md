# Module 8 — cash-flow statement reconciliation (2026-12-25)

## Scope

This increment adds two signed cash-flow statement rows:

- `net_change_in_cash`: reported net increase/decrease in cash and cash equivalents during the reporting period.
- `exchange_rate_effect_on_cash`: separately reported exchange-rate effect on cash and cash equivalents.

Both values retain the exact reported sign. Together with the already-supported operating, investing and financing cash-flow rows, they enable a direct arithmetic cross-check.

## Reconciliation formula

`operating_cash_flow + investing_cash_flow + financing_cash_flow + exchange_rate_effect_on_cash = net_change_in_cash`

The check runs only when all five rows are present and independently traceable.

- Values are normalized to IRR using the report's declared unit.
- The comparison tolerance is the greater of two report units or 0.1% of the larger absolute reported/calculated net change.
- A difference within tolerance returns `PASS_WITH_ROUNDING_TOLERANCE`.
- A larger difference returns `MISMATCH` and adds `CASH_FLOW_RECONCILIATION_MISMATCH`; the underlying source rows remain visible for human investigation.
- Missing components return `INSUFFICIENT_EVIDENCE`; no missing flow is imputed as zero.
- Non-finite arithmetic returns `CASH_FLOW_RECONCILIATION_OUT_OF_RANGE`.

This is a statement arithmetic cross-check, not authentication of CODAL origin, proof of the truth of source figures, or a signal that the issuer is financially sound.

## Multi-period trend behavior

The new rows are flow metrics in the 2–12 period trend analyzer. Their signed absolute changes are preserved. Percentage changes remain withheld when the prior period is zero or negative. Each period retains the reconciliation result alongside source-row/page or worksheet/cell provenance, filing identity, audit/assurance basis and document hash.

## Intake, audit review and limits

The local row selector, unverified packet builder, evidence validator and human audit-review importer now accept both rows. The supported metric set on this stacked branch is 25 rows, with a coordinated hard limit of 26 fields across intake, evidence and audit review. The extra row of headroom is a bound, not an instruction to fabricate missing statement lines.

Packets remain `LOCAL_ROW_REFERENCES_UNVERIFIED`; the arithmetic check does not change their evidence status or enable decision-gate eligibility.

## Regression coverage

Tests cover exact reconciliation, signed investing/FX effects, mismatches beyond tolerance, missing components, matched-period flow trends, 25-row intake/import, browser-global calculation, and service-worker asset version ordering.

## Dependency and safety boundary

This PR is stacked on PR #341, which itself depends on Draft PR #339 for opening-assets/PPE-capex intake integration. It is documentation and application code only; it does not merge or publish its prerequisites. No live market request, CODAL download, Worker/D1/secret mutation, user-data persistence, payment, Checkout or Production deployment is performed. Peer comparison and fair-value valuation remain blocked on their separate owner/source/methodology gates.
