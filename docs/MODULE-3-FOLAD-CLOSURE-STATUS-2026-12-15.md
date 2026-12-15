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

