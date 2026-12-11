# CODAL mobile XLSX extraction — owner screenshot evidence (2026-12-10)

## Recorded result

**Status: `OWNER-REPORTED PASS — MOBILE XLSX EXTRACTION / PREVIEW ONLY`.**

The owner had already run this test on the phone using the Chrome-installed app/PWA and supplied screenshots in the conversation. The screenshots show:

- The XLSX reader was run using the on-device action labelled «خواندن سلول‌های XLSX در همین دستگاه».
- The UI reported that content from **3 worksheets** in the selected XLSX file had been read.
- The displayed worksheet summary reported **566 cells read** and **566 cells in the preview**.
- Extracted worksheet content was rendered in the app, including the financial-row labels and values visible in the supplied screenshots.

This is accepted as evidence that the phone/PWA successfully opened the selected XLSX and extracted/rendered its worksheet preview. **Do not ask the owner to repeat this extraction test or upload the same XLSX again merely to reconfirm this result.**

## Scope and limits

The UI itself explicitly stated that issuer/source authenticity, units, financial figures, and the relationship between the selected file and a CODAL disclosure had not been confirmed, and that no signal was generated.

Accordingly, this record does **not** claim:

- authentication of the XLSX as an original CODAL file;
- verification of the issuer, disclosure identity, reporting period, or financial units;
- independent verification of the extracted financial figures;
- successful exact-cell comparison through `codal-xlsx-match-v142`;
- eligibility to produce financial or trading signals.

## Evidence provenance

- Evidence source: owner-supplied screenshots in the ChatGPT conversation (not separately archived as raw image files in this repository).
- Test environment: phone, Chrome-installed app/PWA, as reported by the owner.
- Exact phone model, Android version, Chrome version, app build identifier, original XLSX filename, and test timestamp are not legible/recorded in the screenshots.
- The screenshot-visible result is the basis for the counts above; no additional device run is implied.

## Follow-up handling

- Preserve this successful extraction/preview result as completed.
- Do not repeat the extraction test or request the same input files from the owner.
- If later acceptance work needs to establish a distinct property (for example, exact cell matching or independent CODAL source corroboration), use the existing code/tests and available evidence first; keep that separate from the already-passed phone extraction test.
