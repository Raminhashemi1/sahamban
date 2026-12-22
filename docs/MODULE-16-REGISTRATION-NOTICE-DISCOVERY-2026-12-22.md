# Module 16 — bounded CODAL registration-notice discovery (2026-12-22)

## Purpose

Find the original official CODAL registration notices for the two pre-2020 Folad capital increases associated with issuer commitments 176310 and 232739. The commitments are not proof of completed registration, and the fiscal-year-end dates in their titles are not legal registration dates or ex-dates.

## Evidence already present — do not repeat

- **176171** is the official extraordinary-meeting decision for the 1393/05/12 capital increase from 36,000,000,000 to 50,000,000,000 shares. The prior bounded search window **1393/04/01–1393/06/31** has already been captured.
- **230402** is the official extraordinary-meeting decision for the 1394/07/20 capital increase from 50,000,000,000 to 75,000,000,000 shares. The prior bounded search window **1394/05/01–1394/08/30** has already been captured.
- **176310:1** and **232739:1** are one-page issuer-commitment attachments. Their OCR results contain no registration-date candidates or effective-date language. They are not registration certificates.
- The six-document attachment audit was already dispatched as workflow run **50992014943**. Its sanitized artifact is **sahamban-codal-folad-registration-pdf-audit-v1** (artifact ID **17518887910**). The run failed closed because the OCR confidence for two table-heavy PDF pages was below threshold; the source documents were captured, but no legal date was established. See **MODULE-16-REGISTRATION-PDF-AUDIT-REPAIR-2026-12-21.md** for the byte-exact manual reviews and the 176310/232739 attachment dispositions.
- The previous search windows and attachment downloads are not to be repeated.

## Bounded follow-up windows

The new discovery code searches only the seven non-overlapping windows below. They begin strictly after the previously captured windows.

| Follow-up commitment | From | To | Purpose |
|---|---|---|---|
| 176310 | 1393/07/01 | 1393/09/30 | Search for a subsequent official registration notice |
| 176310 | 1393/10/01 | 1393/12/29 | Same |
| 176310 | 1394/01/01 | 1394/03/31 | Same |
| 176310 | 1394/04/01 | 1394/04/30 | End at the FY1393 annual meeting date |
| 232739 | 1394/09/01 | 1394/12/29 | Search after the already-captured 1394/08/30 boundary |
| 232739 | 1395/01/01 | 1395/03/31 | Includes the secondary-source date lead 1395/02/04 |
| 232739 | 1395/04/01 | 1395/04/29 | End at the FY1394 annual meeting date |

The FY1393 annual decision is tracing **221500** (meeting date 1394/04/30); the FY1394 annual decision is tracing **286638** (meeting date 1395/04/29). These dates bound the issuer's stated "before the annual meeting" commitments; they do not prove that the registration obligation was fulfilled.

## Search and privacy contract

- Workflow mode: seven fixed, bounded official CODAL search windows; three-page cap per window.
- Search identity: issuer symbol **فولاد**, official CODAL search API, exact date windows above.
- Raw CODAL search JSON is parsed and hashed in memory only. The runner persists and uploads exactly one file, `capture.json`, containing per-page byte counts/SHA-256 and PII-minimized public filing metadata. Raw search-page JSON is not written to disk or included in the public artifact. Candidate rows include the official tracing number, title, publication time, and validated LetterSerial / LetterType / PDF metadata.
- Registration notices and issuer commitments are classified separately. A commitment is never promoted to a registration notice.
- No tracing number, LetterSerial, LetterType, PDF URL, or registry date is guessed.
- This operation makes **no PDF/document requests** and persists no raw PDF, scanned attachment, or OCR text.
- A complete bounded search is not proof of complete corporate-action history. allHistoryCovered, legalEffectiveDatesVerified, priceAdjustmentAllowed, and totalReturnApproved remain false.

## Secondary search lead — not primary evidence

A third-party broker channel reports that the 50bn-to-75bn increase was registered on 1395/02/04. This is a useful date lead for the sixth window only. It is not an official CODAL filing and cannot close the legal-date gate: https://telegram.me/s/edbibroker?q=%23%D8%B3%DA%A9%D8%A7%D8%B1%D9%88%D9%86

## Owner-triggered operation

The GitHub connection can inspect repository contents and workflow runs but cannot dispatch this manual workflow. After the branch checks pass, the owner must start exactly one read-only run:

- Workflow: https://github.com/Raminhashemi1/sahamban/actions/workflows/codal-iran-relay-pilot.yml
- Branch: feat/modules-11-16-market-data-validation-v1
- Approval input: RUN_FOLAD_REGISTRATION_NOTICE_WINDOWS
- Expected artifact: sahamban-codal-folad-registration-notice-discovery-v1

The workflow uses the existing dedicated Iran CODAL relay, verifies deployed source SHA, and stops the app with scale-zero verification. It does not create an app, provision a paid resource, change Cloudflare, download PDFs, or alter production data.

## Next step after discovery

Review each REGISTRATION_NOTICE_CANDIDATE against the official search row. Only then construct an exact official PDF URL from that row's returned metadata and capture the specific notice. Compare its capital amounts and date with the 176171/230402 decisions and the 176310/232739 commitments. If no notice appears in a complete bounded window, record the result as "not found in the searched windows", not as proof that no registration occurred.

## Current status

- Discovery implementation and offline tests: added on the Module 16 branch; awaiting CI.
- Live seven-window search: not yet dispatched.
- Official registration notices for the 1393 and 1394 capital increases: not yet independently located.
- Legal registration/effective dates and ex-dates: unverified.
- Price adjustment and total return: not approved.


### 2026-12-22 privacy hardening

The registration-notice discovery runner previously wrote each raw CODAL search JSON page into its output directory, while the workflow uploaded that directory. This was unnecessary for the audit and wider than the documented metadata-only retention boundary. The runner now hashes and parses each response in memory without persisting the raw page; the workflow uploads only `capture.json`; regression tests assert that it is the only output file and that raw payload/identity-bearing fields are absent. No live CODAL request was made for this code change.


## 2026-12-22 — official registration-notice candidates found; targeted PDF audit prepared

The seven-window discovery completed successfully in workflow run 51088094477 (HEAD 3dcfcec28988e3b02f24c3907e8ecb74f6d0f7eb). Artifact sahamban-codal-folad-registration-notice-discovery-v1 (ID 17560241459, ZIP SHA-256 4b2d6f639b02a1be2dc74dc7c925f21d54f0cc93eef357d4cbdd7b190dda6a86) contains only capture.json. All seven official search windows returned HTTP 200; no PDF was requested in that discovery run.

Two exact registration-notice candidates were found:
- 203229, title آگهی ثبت افزایش سرمایه, published ۱۳۹۳/۱۲/۲۳ ۱۰:۵۹:۰۲, associated with commitment 176310. Search window 1393/10/01–1393/12/29, page SHA-256 830c764928dbfaf053411fedb91daf2764221de0bbeaa35c0f88e98fec4c57a8. Exact official PDF URL: https://codal.ir/DownloadFile.aspx?hs=EOOObOOOjupiefZ0qE8hGGo1fqfQ%3d%3d&ft=1005&let=28.
- 256562, title آگهی ثبت افزایش سرمایه, published ۱۳۹۵/۰۲/۰۵ ۰۸:۱۷:۴۵, associated with commitment 232739. Search window 1395/01/01–1395/03/31, page SHA-256 753822ff604b26b1f451427143c58f76e87c0ecd1b957980c8c720946fbea5cf. Exact official PDF URL: https://codal.ir/DownloadFile.aspx?hs=qLnvDPUP1UIFepvqzunQ9w%3d%3d&ft=1005&let=28.

A separate fixed-scope operation is prepared to request only these two PDFs. It reuses the established in-memory PDF/OCR extractor, verifies exact URL, PDF signature, byte count, SHA-256 and Iran-relay provenance, and persists only PII-minimized date/amount candidates, flags and OCR diagnostics. It does not persist PDF bytes or extracted text. The new operation is classified public-safe only because its sole artifact is the sanitized capture.json; all legal/effective-date, correction-precedence, price-adjustment and total-return gates remain false.

- Workflow: https://github.com/Raminhashemi1/sahamban/actions/workflows/codal-iran-relay-pilot.yml
- Branch: feat/modules-11-16-market-data-validation-v1
- Exact approval input after the new commit and CI pass: RUN_FOLAD_REGISTRATION_NOTICE_PDFS
- Expected artifact: sahamban-codal-folad-registration-notice-pdf-audit-v1

This operation has NOT been dispatched. Do not reuse the previous seven-window discovery approval; that search is complete.


## 2026-12-22 — targeted official registration-notice PDF capture completed

The two exact official PDFs identified above were captured through the Iran CODAL relay in workflow run **51094723815** (run number **61**, conclusion **success**, HEAD **6828f9436a5cf569f40739107ea3403c148d339f**) using approval input `RUN_FOLAD_REGISTRATION_NOTICE_PDFS`. The deployed relay source SHA matched the checked-out source. Both documents passed exact-source, PDF-format, byte-count, SHA-256 and relay-provenance checks.

| TracingNo | Related commitment | Published | PDF bytes | PDF SHA-256 | Extracted date candidate |
|---|---|---|---:|---|---|
| 203229 | 176310 | 1393/12/23 10:59:02 | 31,070 | `66f1b8473e3eccec4d25a3a09ee658b64ab0384bcc0d0a65e57ecbdb205d36a3` | 1393/05/12 — meeting/capital-increase reference only |
| 256562 | 232739 | 1395/02/05 08:17:45 | 31,422 | `86ab49029658f67f706f16a37e531932553135474aca3e326b01ad16d2cad2cc` | 1394/07/20 — meeting/capital-increase reference only |

Both PDFs are one page and were read through their text layer; OCR was not needed. The sanitized extractor found capital-increase and registration references, plus AGM/meeting references, in both documents. It did **not** find a date explicitly attributable to legal registration or an effective-date clause: `effectiveDateLanguagePresent=false` for both. The only extracted date candidates are the respective extraordinary-meeting dates already known from decisions 176171 and 230402. Do not promote those meeting dates, the CODAL publication dates, or the fiscal-year-end dates in the commitment titles to legal registration dates or ex-dates.

The audit artifact is `sahamban-codal-folad-registration-notice-pdf-audit-v1` (ID **17561912681**; ZIP SHA-256 `7d1b5e1f6cb296362372ac29d34634e5e85768d3a3030ac552660d4dff5656e3`). It contains only the sanitized `capture.json` manifest. PDF bytes and extracted raw text were processed in memory and were not persisted. The manifest status is `TWO_REGISTRATION_NOTICE_CANDIDATES_CAPTURED_AND_TEXT_EXTRACTED`; it explicitly keeps `legalRegistrationDatesVerified=false`, `effectiveDatesVerified=false`, `correctionPrecedenceVerified=false`, `priceAdjustmentAllowed=false`, and `totalReturnApproved=false`.

The temporary Liara app was stopped after capture and the follow-up check confirmed `scale=0`. No production, main-branch, price-series or trading-signal changes were made.

### Current disposition and next evidence

- The discovery and targeted PDF transport/capture stages are complete; do not repeat the seven-window search or recapture these same two PDFs just to reproduce the hashes.
- The two notices are now captured official documents, but their legal date fields are **not yet manually verified**. The public artifact intentionally does not contain the source PDFs or raw text.
- The remaining step is a manual review of the two exact PDF pages against their hashes above. Supply the original PDFs from CODAL for visual/text review, or perform the review in a private owner-controlled archive. Record the date exactly as printed and distinguish registry date, notice/publication date and any separate effective date.
- Until that review and cross-check against the corresponding decisions/commitments is complete, legal registration dates, effective dates and ex-dates remain unresolved; price adjustment and total return remain unapproved.

This section supersedes the earlier preparation note above that said the targeted PDF operation had not yet been dispatched.
