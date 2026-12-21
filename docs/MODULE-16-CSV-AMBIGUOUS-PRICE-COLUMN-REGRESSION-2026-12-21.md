# Module 16 — ambiguous CSV columns regression fix

Date: 2026-12-21  
Scope: offline historical-price CSV parser only.

## Finding

The parser selected the first header matching a recognized closing-price alias and the first matching date alias. A CSV containing both `close` and `adjclose` (or duplicate date columns such as `date` and `marketdate`) could therefore be accepted according to column order without the user explicitly choosing which series to analyze.

This is an input ambiguity, not a price-basis attestation. It must fail closed.

## Change

- Reject CSV headers containing more than one recognized closing-price column.
- Reject CSV headers containing more than one recognized date column.
- Preserve the existing single-column `close` and single-column `adjclose` behavior. A lone `adjclose` remains analyzed exactly as supplied and is not relabeled as raw or attested; the existing unverified-basis/no-signal disclosure remains.
- Add unit coverage for both ambiguous-header cases.
- Add a Chromium file-picker regression proving that an ambiguous close/adjclose upload is rejected and the chart is cleared.
- Bump the parser URL and service-worker cache version so installed PWA clients load the fix.

## Validation boundary

The existing accepted paths (date sorting, single `close`, single `adjclose`, duplicate-date rejection, manual-price order disclosure) are not redesigned here. CI results for this branch must be checked before calling the change PASS.

This patch does not authenticate CODAL documents, establish legal effective/ex-dates, approve TSETMC adjustment methodology, or issue a price-basis attestation. Adjusted-price/total-return use remains blocked until those independent evidence gates are satisfied.
