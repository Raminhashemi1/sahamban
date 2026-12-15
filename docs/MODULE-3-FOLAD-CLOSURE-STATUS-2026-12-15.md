# Module 3 — Folad closure snapshot (2026-12-15)

## Decision

**Engineering implementation: complete for the current CODAL event-window scope.  
Evidence/attestation: BLOCKED — not approved for adjusted-price publication or trading use.**

This is a closure snapshot of the work performed on Module 3. It does not claim that the historical CODAL evidence chain is complete.

## Verified live inputs

- Issuer/instrument: فولاد — فولاد مبارکه اصفهان
- TSETMC instrument code: `46348559193224090`
- History range: `20200101`–`20261214`
- TSETMC history rows: 1,667
- Event set: 7 TSETMC price-adjustment records + 7 share-count changes = 14 events
- Raw history SHA-256: `4048df18f772495a455bbe5388eb1864698f0ac57152686ab7d31f25cd88a509`
- Capital-only series SHA-256: `f860a9065b44a0e2dae41f55ae58c7aacba68620c784c6380fb0a4a2e4018214`
- Total-return series: unavailable

## Historical CODAL event-window execution

Policy in the live artifact:
- One independent window per TSETMC event.
- 180 days lookback and 60 days lookahead.
- Jalali `FromDate` / `ToDate` conversion.
- Maximum 3 pages per window.

Observed result:
- Windows created: **14**
- Windows attempted: **14**
- Windows complete: **0**
- Windows failed: **14**
- Windows not attempted: **0**
- CODAL candidates returned: **0**
- Original documents selected/downloaded: **0**
- Failure: `CODAL_WORKER_HTTP_502_CODAL_NETWORK_ERROR`
- Diagnostic category: `UNKNOWN` (the captured response did not provide enough underlying DNS/TLS/socket fields to classify it)

All 14 windows have `WINDOW_FETCH_FAILED`; none is represented as an empty successful search. The actual FromDate/ToDate pairs are retained in the live artifact.

## Browser-origin fallback and PDF — not accepted as official evidence

The mobile browser fallback returned 33 filing rows from the TSETMC mirror and fetched a PDF:
- Tracing number selected by the fallback: `1646290`
- File: `گزارش تفسیری مدیریت(کدال) 14050631-O.pdf`
- Size: 11,403,232 bytes
- SHA-256: `1cb75811df407bb3825bff9e70c5857d1fda78e3be48aa02c75f829386ca89fc`
- File signature: `%PDF-`
- Source: `TSETMC_CODAL_MIRROR`
- Direct CODAL origin verified: **false**

OCR/extraction:
- PDF pages: 80
- Pages with existing text: 24
- Pages OCRed: 5
- Pages still requiring OCR: 56
- OCR coverage complete: **false**
- Report type and conclusion: `UNDETERMINED`
- Financial evidence: `INSUFFICIENT_EVIDENCE`

The 33-row fallback list includes titles that identify other companies/subsidiaries. It is therefore not safe to treat the list, the selected PDF, or any row within it as a complete issuer-filtered CODAL result for فولاد. This PDF is not evidence for a capital increase or cash dividend and must not enter the price-adjustment calculation.

The fallback's direct official-browser probe ended with `DIRECT_CODAL_BROWSER_TIMEOUT`.

## Historical leads — unverified, not evidence

Third-party Codal360 index search surfaced:
- `921899`: extraordinary general meeting decisions for فولاد, meeting date 1401/05/11; third-party summary reports an 81% capital increase from retained earnings.
- `922050`: ordinary annual general meeting decisions for فولاد, meeting date 1401/05/11; third-party summary reports cash dividend of 1,700 rials per share.

These are **search leads only**. The original CODAL filing pages/files, issuer identity, signatures, and document hashes have not been independently fetched and verified in this work. Do not treat the third-party summaries as legal evidence or as a basis for a price adjustment.

## Unresolved event overlap

- TSETMC price-adjustment event: `20220803`
- TSETMC share-count change: `20220809`
- Separation: 6 calendar days
- Status: `PENDING_CODAL_DOCUMENT_REVIEW`

Temporal proximity is not proof that the two records describe the same legal corporate action. No combined factor is approved.

## Attestation and permissions

The live artifact records:
- Attestation issued: **false**
- Attestation status: `NOT_ISSUED`
- Trust registry: `NOT_CONFIGURED`
- Approved Ed25519 public key: not configured
- Private key loaded in CI: false
- Independent document/ratio review: not supplied
- Capital adjustment allowed: false
- Entry eligible: false
- Trading signals enabled: false

No production deployment, trading authorization, or signed price-basis attestation was performed.

## CI / workflow evidence

- Run `49569068678`: overall conclusion **success**.
- Unit, integration, and syntax steps in the live-codal-worker-probe job completed successfully.
- The manual deployed-worker search steps were skipped.
- The ephemeral Cloudflare probe job in this run was skipped.
- The separate temporary-worker cleanup job completed successfully; its log reported `TEMPORARY_WORKER_ALREADY_ABSENT` for `sahamban-codal-probe-49566343257`.
- Earlier run `49566343257` did execute the ephemeral probe; its recorded result was `UPSTREAM_NETWORK_ERROR` with `networkCategory=UNKNOWN`.

A green CI result validates the tested code paths; it does **not** mean CODAL was reachable or the filing evidence was obtained.

## Final Module 3 disposition

**Close the current engineering loop as BLOCKED ON EXTERNAL OFFICIAL EVIDENCE.**

Do not:
1. infer a successful CODAL search from a timeout/502;
2. treat TSETMC or mirror metadata as an official CODAL document;
3. accept the partially OCRed PDF as corporate-action evidence;
4. resolve the 2022 overlap using date proximity;
5. publish a total-return or adjusted-price series as verified;
6. issue an independent attestation.

Reopen the evidence work only when original CODAL filing pages/files for the relevant events can be retrieved and validated. Required chain remains:

`TSETMC event → CODAL original filing → original PDF/Excel → SHA-256/origin validation → complete OCR/extraction → legal event review → independent ratio review → price calculation → independent attestation`

No further changes to the price-adjustment formula are justified by the current evidence.
