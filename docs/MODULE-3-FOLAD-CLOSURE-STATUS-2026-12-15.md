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

### Actual Module 3 coverage remains unchanged

The retained فولاد live-attestation artifact from run `49573025960` records 1,667 TSETMC history rows and fourteen event windows (seven price-adjustment events and seven share-change events). All fourteen official-Worker event-window requests failed with `CODAL_WORKER_HTTP_502_CODAL_NETWORK_ERROR`; zero official CODAL candidates and zero original documents were retrieved in that run.

The separate TSETMC mirror discovery artifact from run `49591322117` found candidates in all fourteen windows, 119 unique tracing numbers, selected thirty candidates and captured twenty-eight PDFs. The 36-page OCR coverage is complete for the fourteen retained mirror PDFs. These results remain mirror evidence only and do not establish CODAL origin.

### Current disposition and next dependency

- Official CODAL origin verified: **false**.
- Original CODAL reports verified: **false**.
- Legal identity of all fourteen events independently verified: **false**.
- Total-return series: **unavailable**.
- Capital adjustment allowed: **false**.
- Attestation issued: **false**.

The repository already contains the read-only Iran relay pilot workflow at `.github/workflows/codal-iran-relay-pilot.yml`. It requires an owner-provisioned dedicated Iran-region Liara Docker app, `LIARA_API_TOKEN`, a private `CODAL_RELAY_TOKEN` of at least 32 characters, and the `LIARA_APP_NAME` repository variable. The workflow validates the app/plan, performs one official CODAL search and stops the temporary app. No Liara resource was provisioned or started in this work, and no credentials were created or assumed.

**Stop condition:** do not repeat the already-documented GitHub-runner/Cloudflare timeout probes as if they could resolve the blocker. The next live retrieval must use the owner-provisioned Iran relay or a separately confirmed official-access environment, then retain the exact official search metadata and original document bytes. Until then, the Module 3 price basis remains explicitly blocked.

## Post-snapshot update — 16 December 2026, 07:10 UTC

### Latest live market packet

- Run: `49740315019`; artifact: `16971918349`.
- Instrument: فولاد / `46348559193224090`.
- TSETMC history: 1,668 raw rows, from `20200101` to `20261215`.
- Event set: 7 price-adjustment records + 7 share-count changes = 14 events.
- Capital-only adjusted rows: 1,668.
- Total-return candidate rows exposed: 0; the candidate remains withheld by the seven-day overlap gate.
- The 2022 temporal overlap is economically explained by mirror-document content as two distinct actions: 921904 records a 1,700-rial cash dividend matching the 2022-08-03 price factor; 921899 records capital increasing from 293,000 to 530,000 billion rials matching the 2022-08-09 share-count change. This does not authenticate the mirror documents as original CODAL files.

### Filing attachment identity

- TSETMC mirror PDF 921899: 1,202,066 bytes; SHA-256 `bc51a4b8c9dc2a0cd7ca5a9b43658bce0e0e00e61485de2e107dbfc91e0598f0`; page 1 reviewed.
- TSETMC mirror PDF 921904: 977,483 bytes; SHA-256 `dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803`; page 2 reviewed; 1,700 rial dividend.
- TSETMC mirror PDF 922050: same 977,483 bytes and same SHA-256 as 921904. The mirror metadata labels it a correction; the third-party Codal360 listing display omits that label. The correction status is not independently established.

### Direct CODAL transport

Three bounded PR-synchronization captures (runs `49739162088`, `49739521746`, and `49739582468`) made 18 GET requests for the three official decision pages and PDF URLs:
- 16 connection timeouts (`UND_ERR_CONNECT_TIMEOUT`);
- 2 DNS errors (`EAI_AGAIN`, `ENOTFOUND`);
- zero official PDF bytes captured.

No HTTP 403/429 or anti-bot response was observed. Do not repeat this same egress path without a material network change.

### Current engineering validation

At the latest previously validated PR head `0b8b509f970a466ec94d444f5dbd486e7a9b41dd`, all 15 active CI checks passed; the 2 Cloudflare temporary-worker jobs were intentionally skipped. The new supplemental schedule cross-check test is pending CI. The PR remains Draft because official-origin document verification and independent attestation are not complete.

### Remaining external acceptance dependencies

1. Owner-provisioned, dedicated Iran-region Liara Docker app, already stopped (scale 0).
2. GitHub Actions secrets `LIARA_API_TOKEN` and `CODAL_RELAY_TOKEN` (32+ random characters) and repository variable `LIARA_APP_NAME`.
3. Explicit manual workflow dispatch using `RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST`.
4. Successful official CODAL search and exact retrieval/hash/provenance validation for all three filings.
5. Direct official CODAL retrieval and review for all fourteen event documents (the TSETMC mirror content review is now 14/14 complete), independent legal/effective-date review and ratio recomputation, and owner-approved Ed25519 trust anchor before any signed attestation.

No Liara resource was provisioned or started; no secret was created or assumed; no production Worker or price-basis setting was changed. Until the external evidence and independent trust requirements pass, adjusted-price publication and trading signals remain disabled.

## Full 14-event mirror-level content review — 16 December 2026

Manual review of the relevant pages in the captured TSETMC mirror PDFs now covers all seven price-adjustment events and all seven share-count events. This is content reconciliation only; the captured bytes still originate from TSETMC CDN mirrors, not a successful direct CODAL retrieval.

### Price-adjustment events

| TSETMC date | Mirror filing(s) / page(s) | Dividend per share (rial) | TSETMC raw close | TSETMC factor |
|---|---|---:|---:|---:|
| 2020-08-05 | 662313 p.2 | 225 | 20,940 | 0.9892575794 |
| 2021-08-03 | 779976 p.2 | 400 | 10,950 | 0.9634703196 |
| 2022-08-03 | 921904 p.2 | 1,700 | 11,170 | 0.8478066249 |
| 2023-07-22 | 1059109 p.2 | 500 | 5,460 | 0.9084249084 |
| 2024-07-21 | 1215186 p.2 | 400 | 5,200 | 0.9230769231 |
| 2025-08-04 | 1388394 p.3; payment schedule 1390163 p.1 | 280 | 2,860 | 0.9020979021 |
| 2026-08-03 | 1582657 p.2; payment schedule 1583983 p.1 | 55 | 2,604 | 0.9788786482 |

For each event, `rawClose × (1 − TSETMC factor)` reconciles to the mirror document's dividend per share within 0.06 rial. Six events are exact at the recorded precision; the 2020 event has a 0.0537-rial residual. The 2025 and 2026 amounts have additional issuer payment-schedule PDF cross-checks (1390163 and 1583983).

### Share-count / capital events

| TSETMC date | Mirror filing / page | Capital before (billion rial) | Capital after (billion rial) | TSETMC ratio |
|---|---|---:|---:|---:|
| 2020-01-12 | 599752 p.2 | 130,000 | 209,000 | 0.6220095694 |
| 2021-05-24 | 749046 p.1 | 209,000 | 293,000 | 0.7133105802 |
| 2022-08-09 | 921899 p.1 | 293,000 | 530,000 | 0.5528301887 |
| 2023-03-19 | 1003037 p.1 | 530,000 | 800,000 | 0.6625000000 |
| 2024-02-27 | 1154650 p.1 | 800,000 | 1,080,000 | 0.7407407407 |
| 2025-03-12 | 1314193 p.1 | 1,080,000 | 1,500,000 | 0.7200000000 |
| 2026-03-30 | 1502445 p.1 | 1,500,000 | 1,935,000 | 0.7751937984 |

All seven share ratios equal `capitalBefore / capitalAfter` exactly. The capital chain is continuous from 130,000 to 1,935,000 billion rials.

### Disposition

- Mirror content review: 14/14 event windows (7 price + 7 share) complete.
- Official CODAL retrieval and provenance: 0/14 complete; the three direct-CODAL captures still ended with 16 timeouts, 2 DNS errors, and zero official PDF bytes.
- The 2022 six-day overlap is explained at mirror-content level by separate dividend and capital-increase filings; legal identity/effective dates remain unverified against official CODAL.
- The 922050 mirror attachment remains byte-identical to 921904 despite unresolved correction metadata; the 1580625 original attachment remains a visually blank PDF.
- `totalReturnCandidate=null`, `priceAdjustmentAllowed=false`, `attestationIssued=false`, and trading signals remain disabled pending official-origin verification, independent legal/financial review, and signed attestation.

## v167 — candidate-document transport coverage correction — 16 December 2026

- Code-validation head before this documentation-only snapshot: `ea372047b74b597f34ed6723a03fef1d96984b48`.
- PR #300 remains Draft.
- CI on this head: 15 active checks passed; 2 Cloudflare temporary-worker jobs were intentionally skipped; 0 failed checks.
- CODAL workflow run `49747502508` completed successfully. Its deterministic CODAL job passed, including 48 tests for historical event search/selection and 6 tests for the live evidence gate. The manual upstream probes were skipped on this PR run.
- Fixed a structural mismatch in `tests/module-3-live-attestation-v164.cjs`: the previous completion test compared at most 14 selected documents against the entire event-candidate pool. It now reports the candidate pool and selected candidate set separately.
- Added `assessSelectedCandidateDocumentCoverage`. Candidate transport is complete only if the official event-window search is complete, every event window has a selected candidate, and every selected file is retrieved with verified official-origin provenance.
- The live artifact now exposes `candidateTransportComplete`, per-window coverage, candidate-pool size and selected-document count. `legalEventMappingComplete` remains `false`; temporal/title selection and file transport do not prove legal event identity.
- Updated the manual evidence gate and Persian attestor runbook. No change was made to price-basis authorization, the overlap fail-closed rule, trust registry, production Worker, or trading signals.

### Current acceptance state

- TSETMC mirror review: 14/14 events (7 price adjustments and 7 share-count changes); all 36 pages across the 14 retained mirror PDFs have OCR coverage.
- Official CODAL origin for the 14 event documents: not verified.
- Independent legal/effective-date mapping and ratio approval: pending.
- Total-return candidate: `null`; capital adjustment: disabled; attestation: not issued; trading signals: disabled.
- Next external dependency remains a changed/working route to official CODAL (or original bytes supplied by an authorized source), followed by independent event review and owner-approved Ed25519 trust configuration.

## Browser attestation integration — 16 December 2026

A separate stacked implementation change is now available in PR #302, based on this CODAL transport/evidence branch.

- Added \`price-basis-attestation-v1.js\`, a browser WebCrypto Ed25519 verifier aligned to the existing server attestor and JSON Schema. The incompatible simplified verifier from the stale PR #293 was not reused.
- Added local signed-pack intake bound to exact symbol and InsCode. The file is not uploaded; a new TSETMC snapshot invalidates the previous pack and analysis.
- The decision UI now awaits verification before producing any score, candidate, stop, target, holdout result, or export. The report retains the signed envelope.
- Temporal holdout and signal audit pass verification only to internally-derived prefixes of the already-verified quote.
- The focused PR #302 workflow completed 158/158 tests, zero failures, zero skips, and all syntax checks passed.

This is engineering integration only. The trust registry remains \`NOT_CONFIGURED\`; no production key was generated or approved. Direct official CODAL origin and complete legal-event coverage remain blocked as documented above. No production adjustment, trading authorization, release, or store submission is implied.


## Additional direct-origin probe — 16 December 2026

A further read-only probe from the current execution runtime attempted the official 921899 PDF on both \`codal.ir\` and \`www.codal.ir\`, plus its official Decision page. Both hostnames failed DNS resolution. Web fetch also could not access the official page/PDF URLs for candidates 921899, 921904 and 922050. No official bytes or hashes were obtained. This records a DNS/access failure only; it does not establish geo-blocking, anti-bot filtering, or an upstream policy. No proxy, paid relay, retry loop, or production Worker change was used.

PR #302 adds the browser-side signed-attestation verifier and immutable quote binding. Its latest focused workflow run \`49796224707\` passed 160/160 tests and all syntax checks. The trust registry remains \`NOT_CONFIGURED\`; official CODAL provenance and legal event mapping remain pending.


## Server/browser attestation-pack contract — 16 December 2026

The Node attestor now assembles exact local packs with \`buildAttestationPack(entries)\`; the corresponding schema is \`schemas/price-basis-attestation-pack-v1.schema.json\`. Regression tests prove that the server pack attaches in the browser only to the matching symbol/InsCode and reject duplicates and extension fields. The latest focused Module 3 workflow run \`49796812938\` passed 162/162 tests with zero failures, skips, or todos. Official CODAL origin and the owner-approved trust anchor remain unresolved.


## Strict trust registry and signed-pack builder — 16 December 2026

A dedicated schema, \`schemas/price-basis-trust-anchors-v1.schema.json\`, now defines the owner-managed trust registry. Node and browser validators enforce matching exact-key structure, unique key IDs, Ed25519-only records, SHA-256 fingerprint format, validity and revocation consistency, and bounded unique symbol/InsCode scopes. The server \`buildAttestationPack\` now requires the configured registry and verifies each envelope's signature, fingerprint, active status, validity and instrument scope before packaging.

Focused run \`49830319632\` passed **167/167 tests**, zero failures/skips/todos, and syntax validation. The production registry remains \`NOT_CONFIGURED\`; no key was generated or approved.


## Cache-safe trust registry refresh — 16 December 2026

The trust registry is excluded from service-worker precache and all Cache Storage fallback. If the same-origin network fetch fails or is redirected, the browser receives a non-cacheable 503 and verification fails closed. The loader shares only in-flight fetches; each analysis batch receives one fresh registry snapshot, with a new fetch on the next batch. Node, browser and JSON Schema now share the canonical PEM contract and minimum key length.

Run \`49836596286\` passed **174/174 tests**, with no failures, skips or todos; syntax validation passed. Production trust remains intentionally \`NOT_CONFIGURED\`.
