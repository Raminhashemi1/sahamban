# Module 16 — software acceptance closure (2026-12-22)

## Decision

**MODULE_16_OFFLINE_SOFTWARE_ACCEPTANCE = COMPLETE**

The offline historical-market-data implementation and its evidence-handling work are accepted as delivered and merged to `main`. This closure covers software behavior, reproducible offline analysis, data-quality validation, and repository evidence records. It does **not** approve a legally adjusted price series, total-return series, investment signal, or independent attestation.

## Repository integration

- Pull request: [#304](https://github.com/Raminhashemi1/sahamban/pull/304)
- Merge commit: `34dee5db9b75a458f809028f5747a050eddf9834`
- The PR was merged successfully; `main` was verified at the merge commit before this closure record.
- PR workflow checks on code commit `a94ce34269de484db761bcf8d5acff33d5087bbb`: **19/19 success, 0 failures**.
- Two commits between the tested code commit and the pre-merge head were documentation-only; no application or workflow code changed in those commits.
- Related successful runs: CODAL regressions `51105426502`; local PDF/OCR `51105426690`; smoke `51105426949`.

## Delivered scope

- Offline historical price-series validation and analysis.
- CSV/XLSX ingestion, Jalali/Gregorian date validation, duplicate and malformed-row rejection, and provenance/fingerprint handling.
- TSEDB workbook structural checks: 4,040 ordered observations, including 3,936 traded rows and 104 no-trade candidates; the local workbook fingerprint matched the registered SHA-256.
- Folad evidence matrix: 23 adjustment records and 12 share-count changes documented; 21/23 adjustment amounts have direct primary-document support, while 2/23 remain indirect.
- Historical CODAL capture, PDF text extraction/OCR regression, SHA-256 checks, and public-artifact privacy controls.
- No repeated download or owner upload is required for the already-reviewed `123.pdf` and `345.pdf`.

## Explicit exclusions and unresolved financial/legal gates

The following remain unapproved and must not be inferred from green CI:

```
legalEffectiveDatesVerified = false
methodologyVerified = false
priceAdjustmentAllowed = false
totalReturnApproved = false
independentAttestationIssued = false
```

Specific unresolved evidence includes the legal registration/effective date for CODAL filing 203229, primary-source confirmation of the 1395/02/04 registration-date candidate for filing 256562, official ex-dates, the full correction-precedence chain, the two indirectly supported early dividend decisions, and independent methodology/trust-registry review.

These are deliberately recorded as **financial/legal authorization gaps**, not as blockers to the completed offline software scope. No adjusted-price or total-return series is authorized, no historical prices are silently rewritten, and no trading signal is enabled.

## Deployment and safety boundary

- No Worker, Liara, or Production deployment was performed by PR #304.
- No live data source was promoted to trusted/independent status.
- No credentials, private CODAL originals, personal identifiers, or synthetic attestations were added to the public repository.
- The owner is not asked to re-download or re-upload files already reviewed.

## Handoff

Module 16's offline software scope is closed. The next active workstream is **Module 11 — live market quote identity, last-trade timestamp, same-day history reconciliation, and physical-device acceptance**. Module 11 must reuse the existing TSETMC/Agah diagnostics and must not repeat prior probes without a material diagnostic change.

---
Recorded on `main` after PR #304 merge. This file is the concise acceptance record; the detailed evidence and limitations remain in the linked reports under `docs/`.
