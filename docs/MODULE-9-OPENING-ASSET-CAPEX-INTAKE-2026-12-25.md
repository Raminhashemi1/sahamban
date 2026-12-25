# Module 9 — opening assets and PPE capex row-intake integration (2026-12-25)

## Gap

The Module 8 evidence engine already accepts `beginning_total_assets` and `capital_expenditures_ppe`, and the matched-period analyzer uses them for accrual intensity and narrow free-cash-flow review. The local Module 9 row-intake and downstream audit-review allowlists did not expose these two metrics. As a result, they could be supplied only through a manually assembled evidence JSON, not the normal CODAL row-reference workflow.

## Change in this draft

- Add the opening asset and PPE capex metrics to the local row-intake allowlist and selector. The subsequent average-return-ratio increment also adds `beginning_equity` and `beginning_equity_attributable_to_parent` with the same exact period-start measurement-date contract.
- `beginning_total_assets` requires a positive amount, exact PDF-page or XLSX worksheet/cell provenance, and an explicit `measurementDate` equal to the filing's normalized `periodStart`.
- `capital_expenditures_ppe` accepts the signed amount as entered from the statement, preserves it as `reportedAmount`, and records the normalized positive magnitude as `amount` with `signConvention: OUTFLOW_POSITIVE`. The two amounts must reconcile exactly.
- The downstream audit-review packet validator accepts only these exact metadata contracts and preserves them through structured finding-to-row links.
- Regression tests cover valid and invalid dates, zero opening assets, missing or conflicting sign metadata, amount mismatches, and tampered review links.

## Evidence and safety boundary

This remains manual row annotation, not automatic extraction. The packet status stays `LOCAL_ROW_REFERENCES_UNVERIFIED`; `financialEvidence` remains `INSUFFICIENT_EVIDENCE`, `originVerified=false`, and `tradingSignalsEnabled=false`. A hash, page/cell locator, or human-entered amount does not authenticate CODAL origin or prove the reported figure.

The change is local-only in the PWA. It adds no network request, Worker route, D1 write, storage, credential, payment, Checkout, portfolio access, or Production backend change. The PR is intentionally Draft pending regression CI and owner review; no merge or public deployment is performed here.

## Average-balance return-ratio extension

The local intake and audit-review packet now also preserve `beginning_equity` and `beginning_equity_attributable_to_parent`. Both require a measurement date equal to the filing's `periodStart`; unlike opening total assets, opening equity is allowed to be negative because negative equity can be reported. ROE is withheld unless the relevant average opening/closing equity is positive. The shared manual intake and audit-review packet ceiling is 30 rows; all 29 currently supported metrics fit within that limit.
