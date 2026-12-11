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


## Follow-up owner confirmation — exact-cell comparison (2026-12-11)

The owner explicitly confirmed that the separate exact-cell comparison test in the `codal-xlsx-match-v142` UI had already been completed on the previous day and its result had already been sent in the earlier conversation. **Do not request the owner to repeat the cell-comparison test or resend its screenshot.**

Status: `OWNER-REPORTED PASS` for the phone exact-cell comparison, based on the owner's direct confirmation. The exact worksheet/cell addresses, expected label/value, displayed result text, device build, and screenshot are not present in the currently accessible conversation context, so those details are intentionally not reconstructed or invented. This is separate from the screenshot-visible 3-worksheet / 566-cell extraction result above.

The comparison remains a local file-content check only; it does not authenticate CODAL origin or independently validate financial statements.


## CODAL search transport acceptance — BLOCKED (2026-12-11)

The owner supplied a phone screenshot from the separate «آزمون اتصال کدال» diagnostic for symbol `ونوین`. It returned HTTP 502 / `UPSTREAM_NETWORK_ERROR`. The diagnostic itself correctly explains that this is a transport failure, not evidence that no disclosure exists.

Independent CI evidence from the deployed read-only Worker probe (workflow run `48722144014`, checked at `2026-12-11T05:38:38Z`) corroborates the same outcome:
- Exact GitHub Pages CORS preflight and wrong-origin denial checks passed before the request.
- The allowed-origin GET returned HTTP 502 with `UPSTREAM_NETWORK_ERROR`.
- The direct CODAL search diagnostic from the GitHub runner recorded `EAI_AGAIN` / DNS resolution failure.
- The official Excel endpoint probe separately recorded `UND_ERR_CONNECT_TIMEOUT`.
- The artifact is retained as `sahamban-codal-worker-live-v149`; its recorded statuses are `UNVERIFIED_WORKER_OR_UPSTREAM_HTTP`, `UNVERIFIED_NETWORK`, and `UNVERIFIED_NETWORK`, respectively.

**Acceptance status: `BLOCKED_EXTERNAL_NETWORK`.** This establishes that CODAL search and the official Excel endpoint were unreachable from the tested Worker/CI paths at that check time. It does not establish a global CODAL outage or an absence of issuer disclosures. Do not mark live CODAL discovery, official document transport, original-report authenticity, or financial figures as passed. Do not ask the owner to repeat the already-passed XLSX extraction or exact-cell comparison, or to re-run the same connectivity check while this external transport failure remains unresolved.

Next acceptance action: retry the read-only Worker probe when the upstream network path is available; resume mobile acceptance only after the probe returns a valid CODAL search response. No PWA code change or new financial-data upload is required for this blocked-state record.
