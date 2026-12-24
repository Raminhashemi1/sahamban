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

## Direct original-CODAL candidate probe — 15 December 2026 (Run 49573025960)

A dedicated read-only probe was added for the two historical candidate filings already identified in this repository:
- `921899`: extraordinary general meeting decisions (official CODAL decision page and its linked PDF URL).
- `922050`: annual general meeting decisions (official CODAL decision page and its linked PDF URL).

Probe policy:
- Exactly four bounded HTTPS GET requests (one decision page and one PDF URL per candidate).
- No retries, no proxy, no mirror fallback, no anti-bot bypass.
- Redirects are followed only while the destination remains HTTPS on `codal.ir` or a subdomain.
- HTTP 403/429 are terminal statuses; a 404 is not interpreted as an empty search or proof that the legal event did not occur.
- PDF bytes are retained only after HTTP 200, official CODAL final host, `application/pdf` content type, and `%PDF-` signature checks. SHA-256 is calculated only for captured bytes.

Deterministic tests:
- `tests/codal-original-candidate-probe-v1.test.cjs`: **10 passed, 0 failed**.
- The tests cover official-host validation, exact candidate URLs, PDF MIME/signature/hash, same-domain and off-domain redirects, 403/429 no-retry handling, 404 semantics, network error classification, and response size limits.

Live result:
- Workflow run: `49573025960` — overall **success**.
- Candidate requests: **4/4 attempted**.
- 921899 decision page: `UND_ERR_CONNECT_TIMEOUT`.
- 921899 PDF: `UND_ERR_CONNECT_TIMEOUT`.
- 922050 decision page: `UND_ERR_CONNECT_TIMEOUT`.
- 922050 PDF: `UND_ERR_CONNECT_TIMEOUT`.
- Captured PDF files: **0**.
- SHA-256 values for the candidate PDFs: **not available** (no bytes received).
- This is a connection timeout, not proof that the filings are absent and not a DNS/TLS classification.

The same run's live Module 3 artifact at `2026-12-15T15:15:14Z` confirms:
- TSETMC history: 1,667 rows for `فولاد`.
- Event windows: 14 created, 14 attempted, 14 failed, 0 not attempted.
- Each window failed with `CODAL_WORKER_HTTP_502_CODAL_NETWORK_ERROR`.
- CODAL event candidates: 0; original documents selected/downloaded: 0.
- Worker diagnostic category remains `UNKNOWN`; direct CODAL origin and fallback were not verified.
- Attestation: `NOT_ISSUED`; total-return series unavailable; price adjustment remains disallowed.

The exact-candidate probe artifact is retained under workflow run `49573025960`, artifact `sahamban-codal-original-candidate-probe-v1`. The Module 3 artifact is `sahamban-module-3-folad-live-attestation-v164`.

## Live-probe execution policy

Repeated live network probes are now opt-in rather than part of every pull-request validation:
- The normal PR workflow runs deterministic tests and the bounded candidate-probe tests only.
- The two exact historical CODAL URLs can be tested explicitly with `RUN_CODAL_ORIGINAL_DOCUMENT_CANDIDATES`.
- Broader live Module 3 / browser / Worker diagnostics require the separate `RUN_CODAL_DIAGNOSTIC_PREVIEW` choice.
- Default `SKIP` performs no live upstream diagnostics.
This prevents repeated CODAL/TSETMC timeouts on every code change while preserving an explicit, auditable re-test path.



## Post-snapshot update — TSETMC mirror evidence reconciliation (15 December 2026, 15:39 UTC)

A bounded read-only TSETMC Codal-mirror probe has now returned 1,353 issuer-filtered prepared-data rows. All 14 event windows had candidates; 119 unique tracing numbers were discovered, 30 were selected, and 28 PDF attachments were captured. Two selected filings had no PDF attachment.

Manual page review and SHA-256 verification of the selected mirror PDFs produced:
- Seven capital-increase documents whose before/after share counts reproduce all seven TSETMC share-change ratios exactly.
- Seven annual-general-meeting documents whose declared cash dividends reproduce all seven TSETMC price-adjustment ratios within 0.06 rial; six are exact using the displayed pre-event close.
- The 2022 overlap is semantically supported as two separate corporate actions: the 921904 AGM minute records 1,700 rial cash dividend per share (page 2), while 921899 extraordinary-meeting minutes record capital increasing from 293,000 to 530,000 billion rial (page 1). The corresponding TSETMC events are six calendar days apart and their independent ratios match the mirror-document amounts.

This materially improves the historical reconciliation but does not close the official evidence gate:
- Source is TSETMC_CODAL_MIRROR, not direct CODAL.
- officialCodalOriginVerified=false; the prior direct-CODAL requests timed out.
- Two original/correction pairs returned byte-identical attachments: 921904/922050 and 749046/751160.
- The 1580625 original AGM PDF is a visually blank one-page PDF; the 55-rial dividend was reviewed in correction 1582657.
- The trust registry remains NOT_CONFIGURED.

Updated disposition: event economics reconciled provisionally; official provenance and attestation remain BLOCKED. The total-return series remains unavailable, totalReturnCandidate=null, capital adjustment remains disallowed, and no trading authorization is issued. See the overlap investigation and the deterministic fixture/test pair for the full event-by-event values and hashes.


## Direct CODAL access closure — consolidated evidence (15 December 2026)

This section consolidates the completed direct-origin attempts so the project does not repeat identical probes.

### Observed results

1. **GitHub runner transport matrix** — run `49591322117`, artifact `16904788854`.
   - System DNS resolves `codal.ir` to `185.117.205.17`.
   - System DNS lookup for `search.codal.ir` times out, but both Cloudflare and Google DNS-over-HTTPS resolve it to `185.117.204.15`.
   - TCP/443 and TLS/443 time out to both CODAL IPs, including when using the independently resolved IP.
   - On the same runner, `cdn.tsetmc.com` TCP and certificate-authorized TLS succeed (TLS 1.3).
   - Both ordinary and DNS-pinned official search GETs time out.
   - No HTTP 403, HTTP 429, TLS certificate error, or anti-bot response was observed.

2. **Two exact official filing candidates** — run `49588162815`, artifact `16904755979`.
   - Four bounded read-only GETs were made for the page and PDF of tracing numbers `921899` and `922050`.
   - All four ended with `UND_ERR_CONNECT_TIMEOUT`; captured official PDF bytes: **0**.

3. **Isolated Cloudflare preview Worker** — run `49566343257`, artifact `16892014110`.
   - The temporary Worker deployed successfully and issued one bounded read-only official search request.
   - Its result was `UPSTREAM_NETWORK_ERROR`, `TypeError`, category `UNKNOWN`, with no safe error code or cause. This is not an HTTP 403/429 and does not establish a geographic or anti-bot block.
   - The same run's published browser direct-origin check timed out; the deployed Worker general and historical search endpoints returned HTTP 502 upstream-network errors.
   - The in-run Wrangler delete step failed with Cloudflare API authentication error 10000. A subsequent cleanup job in run `49591322117` returned `TEMPORARY_WORKER_ALREADY_ABSENT`; the temporary Worker is therefore confirmed absent.

4. **Earlier Module 3 live attestation** — run `49566343257`, artifact `16892259931`.
   - TSETMC live history fetch was unavailable in that particular run; event-window count was 0 and CODAL event search was not attempted. This live attestation is not evidence that the 14-window mirror reconciliation failed; the latter was separately captured in run `49591322117`.

5. **Historical mirror reconciliation** — run `49591322117`, artifact `16905471832`.
   - 1,353 prepared-data rows, 14 event windows with candidates, 119 unique candidate tracing numbers, 30 selected candidates and 28 captured PDFs.
   - Source remains `TSETMC_CODAL_MIRROR`, not direct CODAL.

### Interpretation and stop condition

DNS resolution is not the only failure: CODAL IPv4 addresses are known from independent resolvers, but TCP/TLS do not complete from the tested GitHub runner. A Cloudflare Worker request also fails before returning an HTTP response. The evidence does **not** identify whether the remaining cause is origin-side filtering, upstream routing, or the egress policy of those hosting networks. Do not describe this as proven geo-blocking, anti-bot blocking, or a CODAL 403/429.

**Stop repeating the same GitHub-runner and Cloudflare fetch probes.** A new attempt is justified only after changing to a network path that demonstrably reaches the official CODAL host, or after receiving the original filing bytes from an authorized source. The direct-source gate remains blocked; no official document was captured.

Machine-readable evidence and five regression assertions are stored in:
- `tests/fixtures/module-3-codal-direct-access-evidence-v1.json`
- `tests/module-3-codal-direct-access-evidence-v1.test.cjs`

Disposition remains fail-closed: `officialCodalOriginVerified=false`, `originalReportVerified=false`, `legalEventVerified=false`, `priceAdjustmentAllowed=false`, `totalReturnCandidate=null`, `attestationIssued=false`. No Production resource or trading data was changed.

## Module 3 UI and independent mirror-window closure update — 15 December 2026, 17:53 UTC

The current PWA implementation now exposes two independent result sections:
1. **Direct CODAL event-window search** — only responses with the expected direct-CODAL provenance and matching upstream query can populate this section.
2. **TSETMC CODAL mirror discovery** — separate, explicitly indirect metadata candidates, ranked by calendar-day distance and linked to the TSETMC event window(s) that produced each candidate.

The mirror path uses exact-symbol instrument resolution, the bounded `GetPreparedDataByInsCode/2000` response, 12 MiB response cap, timeout, redirect rejection, JSON content-type checks, 300 ms minimum request interval, 180-day lookback / 60-day lookahead, and a maximum of 50 candidates per event window. Rejected rows or a full 2,000-row response keep the result marked partial. The local intake accepts only the two known TSETMC CDN hosts and the exact bounded prepared-data URL path; mirror metadata does not create an official CODAL report URL.

### Latest read-only live result

Artifact: `sahamban-module-3-live-three-mode-v163`, checked at `2026-12-15T17:53:51.757Z`.

- TSETMC history: 1,668 raw rows from `20200101` through `20261215`; adjusted mode 1 returned zero rows and capital-only mode 2 returned 1,668 rows.
- In-range event records: 7 price-adjustment records and 7 share-count changes; one temporal overlap. Total-return series remains unavailable.
- The targeted 2022 event windows `20220803` and `20220809` were both attempted through direct CODAL. Both returned `CODAL_NETWORK_ERROR`; direct CODAL candidates: 0.
- The separate TSETMC mirror search returned 1,760 prepared-data rows; 1,353 exact-issuer rows; 407 rejected rows; 20 temporal/title candidates across the two windows. Result status is `TSETMC_MIRROR_EVENT_WINDOWS_PARTIAL`, not complete.
- Closest mirror candidates:
  - `922050`: annual general meeting decisions (correction), published 1401/05/12; 0 calendar days from `20220803`.
  - `921904`: annual general meeting decisions, published 1401/05/11; 1 calendar day from `20220803`.
  - `921896`: extraordinary-meeting invitation, published 1401/05/11; 7 calendar days from `20220809`.
  - `921899`: extraordinary-meeting decisions, published 1401/05/11; 7 calendar days from `20220809`.
- All four are mirror metadata candidates. `originalUrl=null`; no original CODAL file or official-origin proof was produced by this run.

The UI presents the direct and mirror sections separately, labels each candidate with its event window and calendar distance, and offers local-file review through the existing intake. The user must obtain and inspect the original filing separately. The application does not treat the mirror list as official evidence.

### Latest validation

At commit `144fa545b6729871169f6c0a9f407d08f9daa5db`, all **17/17 pull-request workflow runs** completed successfully, including CODAL regressions, Module 3 deterministic tests, browser/Chromium, WebKit mobile, PDF/OCR intake, PWA asset inventory, and Worker build verification.

This is engineering closure for independent event-window discovery and UI provenance handling only. It is **not** official evidence closure: direct CODAL remains unreachable from the tested runner path, mirror results remain partial, no document attestation was issued, total-return remains unavailable, capital adjustment remains disallowed, and trading signals remain disabled. No Production deployment or operational Worker change was made.



## Independent local replay of the 14 selected mirror PDFs and supplied page — 15 December 2026

This replay was performed against the downloaded workflow artifact, not by repeating the already-failed CODAL network probes.

### Artifact integrity

- Workflow artifact: run `49591322117`, artifact `16905471832`.
- Downloaded ZIP SHA-256: `e1588c346eff8813239f36a3570eef1d77caa8828fc4c496e32d624281fcb219` — matches the hash retained in the direct-access evidence fixture.
- Extracted probe JSON SHA-256: `6926677cade5460689ab06c278449d7ea19460cd50997bbf300743b0804f82ea` — matches the fixture.
- The 14 primary event PDFs were checked locally. All 14 byte counts and SHA-256 values match their respective artifact-manifest entries; the selected PDFs total 15,562,130 bytes and 36 pages.
- This verifies integrity relative to the downloaded TSETMC artifact manifest. It does not establish that TSETMC's mirror files originated from CODAL.

### Selected-page OCR replay

Tesseract 5.5.0 with Persian and English language data (`fas+eng`) was run locally on the event pages already identified in the reconciliation fixture. The extracted key values agree with the existing mirror-evidence fixture:

**Capital-increase documents (billion rials):**

| Tracing number | Reviewed page | Capital before | Capital after |
|---|---:|---:|---:|
| 599752 | 2 | 130,000 | 209,000 |
| 749046 | 1 | 209,000 | 293,000 |
| 921899 | 1 | 293,000 | 530,000 |
| 1003037 | 1 | 530,000 | 800,000 |
| 1154650 | 1 | 800,000 | 1,080,000 |
| 1314193 | 1 | 1,080,000 | 1,500,000 |
| 1502445 | 1 | 1,500,000 | 1,935,000 |

**Cash-dividend documents (rial per share):**

| Tracing number | Reviewed page | Extracted dividend |
|---|---:|---:|
| 662313 | 2 | 225 |
| 779976 | 2 | 400 |
| 921904 | 2 | 1,700 |
| 1059109 | 2 | 500 |
| 1215186 | 2 | 400 |
| 1388394 | 3 | 280 |
| 1582657 | 2 | 55 |

These are OCR-assisted content cross-checks against the existing reviewed fixture and TSETMC ratios. They are not a new legal opinion, and OCR output alone is not accepted as a verified financial figure.

### Supplied image cross-check for 921904

The page image supplied in this conversation (`921904-2.png`) was compared with page 2 rendered from `codal-mirror-921904-row-1.pdf` in artifact `16905471832`.

- Supplied image SHA-256: `d13140c626d7b22ec060f5b6b79c9e17c9884dbbe6ade7b982b3022b9de050cd`.
- Mirror PDF SHA-256: `dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803`.
- Supplied image dimensions: 992 × 1,404; rendered PDF page: 1,060 × 1,500.
- After grayscale resizing for comparison: correlation `0.93345697`, mean absolute pixel difference `4.5072`, and SSIM `0.95255212`. This is strong visual correspondence, not byte identity.
- The page identifies فولاد مبارکه اصفهان and the financial year ended 1400/12/29. Item 4 visibly states a cash dividend of **1,700 rial per share**, with the balance transferred to retained earnings.
- The page itself does not visibly print tracing number 921904; the association with that tracing number is supplied by the TSETMC mirror metadata and attachment mapping, not by the page image alone.

**OCR disagreement retained:** Tesseract PSM 6 read 1,700 on the supplied image but misread the PDF-rendered copy as 18,700. Visual inspection of both corresponding page images reads 1,700. The fixture's 1,700 value is retained, but this discrepancy is an explicit reason not to accept OCR without visual review.

### Updated disposition

The selected mirror artifacts and the supplied 921904 page are now cross-checked locally; the two 2022 economic amounts remain consistent with the TSETMC price and share-change ratios. The provenance boundary is unchanged:

- Source: `TSETMC_CODAL_MIRROR`.
- `officialCodalOriginVerified=false`.
- `originalReportVerified=false`.
- `legalEventVerified=false`.
- `priceAdjustmentAllowed=false`.
- `totalReturnCandidate=null`.
- `attestationIssued=false`.

No formula, production data, trust key, or deployment was changed. The remaining blocker is still official-source retrieval and independent attestation, not OCR implementation or the arithmetic reconciliation.


## Follow-up — 16 December 2026: issuer-scope correction and CODAL egress evidence

### Incorrectly scoped generic CODAL probe found and corrected

The post-merge run `49731874477` of `.github/workflows/codal-monitor-v136.yml` produced a successful GitHub job, but its artifact showed:
- `symbol=ونوین`, not فولاد;
- a fixed Excel URL associated with a public secondary listing, not a filing selected from فولاد's fourteen TSETMC events;
- both search and document requests ended in `UND_ERR_CONNECT_TIMEOUT`;
- `originalReportVerified=false`, `originVerified=false`, `figuresVerified=false`, and `financialEvidence=INSUFFICIENT_EVIDENCE`.

That run is not evidence for Module 3 فولاد and is not counted as a successful CODAL retrieval. The unrelated fixed Excel probe has been removed from the CODAL monitoring workflow. The generic direct-search diagnostic is now explicitly scoped to `فولاد`, runs only on manual workflow dispatch, and has an offline regression test. The acceptance artifact now identifies فولاد while leaving the official tracing number, filing URL and period unset until actual CODAL metadata is obtained.

### Transport diagnosis — existing bounded matrix, not a new retry

The retained transport matrix from run `49591322117` (artifact `16904788854`) establishes:
- System DNS resolves `codal.ir` to `185.117.205.17`.
- System DNS lookups for `search.codal.ir` time out; independent Cloudflare and Google DNS-over-HTTPS both resolve it to `185.117.204.15`.
- TCP and TLS connection attempts to both official CODAL hosts time out, including the independently resolved search host.
- The same runner completes TCP and certificate-authorized TLS 1.3 to `cdn.tsetmc.com`.
- No HTTP 403, HTTP 429, certificate-validation failure or anti-bot response was observed.

This is evidence of an egress/connectivity timeout on the tested runner path. It is not evidence that the official filing is absent, nor evidence of a CODAL anti-bot block.

### Actual Module 3 coverage and the later 2022 local capture

The retained فولاد live-attestation artifact from run `49573025960` records 1,667 TSETMC history rows and fourteen event windows (seven price-adjustment events and seven share-change events). All fourteen official-Worker event-window requests failed with `CODAL_WORKER_HTTP_502_CODAL_NETWORK_ERROR`; zero official CODAL candidates were returned by that run. The same packet does contain normalized direct TSETMC event rows for the 2022-08-03 price adjustment and 2022-08-09 share-count change; the raw upstream JSON body was not retained.

The separate TSETMC mirror discovery artifact from run `49591322117` found candidates in all fourteen windows, 119 unique tracing numbers, selected thirty candidates and captured twenty-eight PDFs. The 36-page OCR coverage is complete for the fourteen retained mirror PDFs. These results remain mirror evidence only and do not establish CODAL origin.

**Additional owner-supplied local capture, reconciled 2026-12-18:** the ZIP `sahamban-codal-evidence.zip` (3,029,198 bytes; SHA-256 `f7a29c0fad40ad83add5ba2f868a5aee07b3e8e9ba23b38d630d3e26d93f3aa0`) contains six PDF byte streams for filings 921899, 921904 and 922050. Its manifest records HTTP 200, `application/pdf`, final host `codal.ir`; all six member hashes were independently recomputed. The original filenames for the first two candidate records were reversed; the PDF body tracking numbers and minutes OCR resolve the correct mapping. This local 2022 bundle is real captured evidence and supersedes the older statement that no original CODAL bytes were available for the 2022 pair. It does **not** fill the other eleven event windows or independently attest legal registration/effective dates.

### Current disposition and next dependency

- 2022 local capture: **six PDF byte streams captured and hash-verified**; content mapping for 921899 (extraordinary meeting), 921904 (annual meeting) and 922050 (second annual-meeting record) is resolved.
- Local capture manifest identifies the official transport host as `codal.ir`; independent legal/cryptographic attestation of the filings is **not issued**.
- Other eleven event windows: original CODAL bytes and legal identities remain **unverified**.
- Exact legal registration date for the 921899 capital increase: **unresolved**. The PDF says it would not be registered before the 921904 annual meeting; TSETMC records the share-count event on 1401/05/18, which is a market event date, not proof of registry filing date.
- 922050 annual-meeting minutes are byte-identical to the 921904 minutes; the main reports differ. CodalPlus secondary metadata labels 922050 as a correction, but legal precedence remains unverified.
- Total-return series: **unavailable**.
- Capital adjustment allowed: **false**.
- Attestation issued: **false**.

The repository already contains the read-only Iran relay pilot workflow at `.github/workflows/codal-iran-relay-pilot.yml`. It requires an owner-provisioned dedicated Iran-region Liara Docker app, `LIARA_API_TOKEN`, a private `CODAL_RELAY_TOKEN` of at least 32 characters, and the `LIARA_APP_NAME` repository variable. The workflow validates the app/plan, performs one official CODAL search and stops the temporary app. No Liara resource was provisioned or started in this work, and no credentials were created or assumed.

**Stop condition:** do not repeat the already-documented GitHub-runner/Cloudflare timeout probes as if they could resolve the blocker. The next live retrieval must use the owner-provisioned Iran relay or a separately confirmed official-access environment, then retain the exact official search metadata, the 984139 registration/capital report and any actual registration notice. Until the registration date, ex-date and event-window originals are adequately evidenced, the Module 3 price basis remains blocked.

## Evidence-gap priority handoff — 18 December 2026

The prioritized per-event evidence matrix is maintained in `docs/MODULE-16-FOLAD-EVIDENCE-GAP-PRIORITY-2026-12-18.md`.

- Fourteen 2020–2026 event PDFs are byte/size-verified against the TSETMC mirror manifest and all 36/36 pages have OCR coverage. Separately, the owner-supplied ZIP contains six local CODAL-domain PDFs for the three 2022 tracking numbers; this does not establish official CODAL coverage for all fourteen event windows.
- P0: 2022 capital/AGM cluster: 921899 (extraordinary meeting, 293→530 billion rial capital), 921904 (annual meeting, DPS 1,700 rial) and 922050 (second annual-meeting record). Six local PDFs are captured and identity-mapped. New secondary chronology candidates: 944069 (delay-in-registration notice, 1401/07/16) and 948692 (registration notice, 1401/07/30; PDF/HTML reported available in the prior mirror artifact). The 948692 PDF must be captured from official CODAL through the prepared Iran relay before the legal date can be read; exact registration date and legal precedence of 922050 remain unresolved.
- P1: largest screening residuals 599752, 1003037, 662313, 1388394. Screening residuals include market movement and event-to-next-trade gaps; they are not pure adjustment-factor errors.
- P2: remaining 2020–2026 events still require official original and effective-date evidence even where numeric screening is close.
- Duplicate 921904/922050 minutes are now also verified byte-identical in the local capture; their main reports differ. The 749046/751160 duplicate remains mirror-only. Official correction/precedence metadata is still required.
- The existing Iran relay pilot is the only already-documented alternate official CODAL egress path; owner provisioning and secrets are prerequisites. Do not repeat the same GitHub/Cloudflare timeout probes.
- `officialCodalOriginVerified=false` for the complete fourteen-window dataset; `priceAdjustmentAllowed=false`, `totalReturnCandidate=null`, `attestationIssued=false`. No main/production deployment has been performed.

## 2026-12-18 — تطبیق جهش‌های خام TSEDB با دو رویداد مجزای ۱۴۰۵

دو مقدار پایانی ثبت‌شده در ممیزی قبلی TSEDB، 3359→2604 و 2604→2549، با دو ردیف TSETMC در سال 1405 تطبیق عددی دارند:
- 3359→2604: رویداد تغییر تعداد سهام 2026-03-30 / 1405/01/10، رهگیری آینه‌ای 1502445، از 1.5 تریلیون به 1.935 تریلیون سهم؛ نسبت 0.7751937984496124. قیمت محاسباتی 2603.87597 ریال است که به 2604 گرد می‌شود.
- 2604→2549: رویداد تعدیل قیمت 2026-08-03 / 1405/05/12، رهگیری آینه‌ای اصلاحیه 1582657، DPS=55 ریال؛ نسبت 0.9788786482334869 و خروجی دقیق 2549 ریال.

حاصل‌ضرب دو نسبت فقط کنترل زنجیره‌ای است؛ رویدادها تاریخ‌های مستقل دارند و نباید به یک ضریب واحد تبدیل شوند. این دو رویداد 1405 را نباید با زوج مجمع 921899/921904 در 1401 مخلوط کرد.

این محاسبه از مقادیر TSEDB و SHA قبلاً ممیزی‌شده استفاده می‌کند؛ فایل Excel در این بازبینی دوباره خوانده نشده است. اسناد 1502445 و 1582657 از آینه TSETMC هستند و official CODAL origin احراز نشده؛ تاریخ ثبت حقوقی افزایش سرمایه و ex-date سود نقدی نیز مستقل تأیید نشده‌اند. قیمت خام، totalReturnCandidate=null، priceAdjustmentAllowed=false و attestationIssued=false بدون تغییر می‌مانند.

جزئیات و آزمون بازتولیدپذیر: docs/MODULE-3-FOLAD-TSEDB-PRICE-JUMP-RECONCILIATION-2026-12-18.md و tests/fixtures/module-3-folad-mirror-evidence-reconciliation-v1.json.

## PR304 fixed-candidate mirror retrieval — 18 December 2026

A subsequent read-only PR304 run attempted 32 fixed Folad tracing numbers against the TSETMC Codal mirror. The prepared-data request and all 32 attachment-metadata requests returned `NETWORK_ERROR`; no prepared rows, event-window candidates or PDFs were captured. The run itself and artifact upload succeeded, which must not be confused with successful evidence retrieval.

The selected 2022 capital-increase chronology candidates 944069 and 948692 therefore remain unresolved, as do the other fixed candidates. The artifact did not retain network error categories; the result is not proof of filing absence. Artifact `17258696526` (run `50366785796`) is integrity-recorded in the Module 16 registration-date resolution note. Do not repeat the same GitHub-runner-to-TSETMC-CDN route without a changed egress path.

## 2026-12-18 — تاریخ درج‌شده آگهی ثبت افزایش سرمایه ۱۴۰۵

در artifact آینه TSETMC از run 49591322117 / artifact 16905471832، PDF رهگیری 1502666 بازیابی و OCR شد. سند یک‌صفحه‌ای از اداره ثبت شرکت‌ها و موسسات غیرتجاری اصفهان، تاریخ وصول مدارک و صدور را 1404/12/24 ثبت می‌کند؛ ساعت صدور 12:35 است. سرمایه از 1,500,000 به 1,935,000 میلیارد ریال از محل سود انباشته افزایش یافته است. SHA-256 فایل: 6ac9c398b83cbb1a6ba66c913a7f3949849ea4bf97ce3f73239d367645cd1eed. این تاریخ، تاریخ درج‌شده در سند ثبت است؛ چون نسخه از آینه TSETMC آمده و اعتبارسنجی My.SSAA انجام نشده، اصالت مبدأ مستقل هنوز تأیید نشده است. تاریخ تغییر تعداد سهام TSETMC برابر 1405/01/10 و 17 روز بعد است.

## 2026-12-18 — نامزد دیرهنگام آگهی ثبت افزایش سرمایه ۱۴۰۱

در داده discovery آینه TSETMC، رهگیری 944069 با عنوان اطلاعیه علت تأخیر در ثبت افزایش سرمایه در 1401/07/16 و رهگیری 948692 با عنوان آگهی ثبت افزایش سرمایه در 1401/07/30 دیده شد. این توالی با ثبت دیرهنگام افزایش سرمایه 921899 (293 به 530 میلیارد سهم) سازگار است، اما PDF رهگیری 948692 دریافت نشده و تاریخ داخل سند معلوم نیست. probe مجدد 32 نامزد در 2026-12-18 به‌علت NETWORK_ERROR در هر 32 درخواست شکست خورد و هیچ PDF جدیدی تولید نکرد. تاریخ 1401/07/30 فعلاً فقط تاریخ انتشار candidate است، نه تاریخ ثبت قطعی.

حکم: 2026 capital registration document-stated date=1404/12/24 (origin authentication pending); 2022 legal registration date=UNRESOLVED; 2022 candidate=948692 (1401/07/30, PDF missing).

## Final Module 3 engineering disposition — 24 December 2026

The historical evidence findings above remain unchanged. The engineering work item is now closed under a bounded safe-mode acceptance, recorded in [MODULE-3-FINAL-ACCEPTANCE-2026-12-24.md](MODULE-3-FINAL-ACCEPTANCE-2026-12-24.md).

- Engineering/functional status: **COMPLETE_WITH_RESTRICTIONS (SAFE-MODE)**.
- Accepted implementation basis: merged PR #287 fail-closed gates and merged PR #303 event-window accounting/regression coverage.
- PR #303 dedicated event-search test: 46/46 PASS. Its post-merge check set had fourteen successful checks and one skipped live three-mode workflow; no live-data success is claimed.
- PRs #300, #302, #293 and #313 are closed unmerged; their branches remain available for reference. PR #313 was not accepted because its caller-injected verifier/trust-registry path conflicts with the trust policy.
- Official CODAL origin for the complete fourteen-window dataset, independent legal effective dates, and production trust anchor remain unverified. Accordingly `priceAdjustmentAllowed=false`, `totalReturnCandidate=null`, and `attestationIssued=false` remain unchanged.
- No production signal activation, D1/user-data change, Worker change, or relay provisioning is part of this closure.

This closes Module 3 engineering in its safe operating mode. Any future production activation is a separate evidence-and-owner-approval gate, not an open feature-development task.
