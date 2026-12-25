# Module 9 — opening assets and PPE capex row-intake integration (2026-12-25)

## Gap

The Module 8 evidence engine already accepts `beginning_total_assets` and `capital_expenditures_ppe`, and the matched-period analyzer uses them for accrual intensity and narrow free-cash-flow review. This increment also exposes `beginning_equity` and `beginning_equity_attributable_to_parent` so ROE can use average opening/closing equity. The local Module 9 row-intake and downstream audit-review allowlists must preserve all four rows through the normal CODAL row-reference workflow.

## Change in this draft

- Add `beginning_total_assets`, `capital_expenditures_ppe`, `beginning_equity` and `beginning_equity_attributable_to_parent` to the local row-intake allowlist and selector.
- `beginning_total_assets` requires a positive amount, exact PDF-page or XLSX worksheet/cell provenance, and an explicit `measurementDate` equal to the filing's normalized `periodStart`.
- Opening equity rows require exact PDF-page or XLSX worksheet/cell provenance and `measurementDate` equal to `periodStart`; their sign is preserved, including negative equity, and ROE is withheld if the average opening/closing equity is non-positive.
- `capital_expenditures_ppe` accepts the signed amount as entered from the statement, preserves it as `reportedAmount`, and records the normalized positive magnitude as `amount` with `signConvention: OUTFLOW_POSITIVE`. The two amounts must reconcile exactly.
- The downstream audit-review packet validator accepts only these exact metadata contracts and preserves them through structured finding-to-row links.
- Regression tests cover valid and invalid dates, zero opening assets, missing or conflicting sign metadata, amount mismatches, and tampered review links.

## Evidence and safety boundary

This remains manual row annotation, not automatic extraction. The packet status stays `LOCAL_ROW_REFERENCES_UNVERIFIED`; `financialEvidence` remains `INSUFFICIENT_EVIDENCE`, `originVerified=false`, and `tradingSignalsEnabled=false`. A hash, page/cell locator, or human-entered amount does not authenticate CODAL origin or prove the reported figure.

The change is local-only in the PWA. It adds no network request, Worker route, D1 write, storage, credential, payment, Checkout, portfolio access, or Production backend change. The PR is intentionally Draft pending regression CI and owner review; no merge or public deployment is performed here.
