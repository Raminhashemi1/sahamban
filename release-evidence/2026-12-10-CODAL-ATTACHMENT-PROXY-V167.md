# TSETMC attachment transport proxy — v167 (2026-12-10)

## Why the proxy layer is required
The prior Node-based discovery job fetched the two TSETMC attachments after matching the tracing-number and main-row metadata. The isolated Chromium-origin diagnostic on 2026-12-10 could not complete a direct browser request to \`GetFileAttachmentByTracingNo\` within the bounded 45-second timeout. This is a browser-origin transport failure in that CI environment, not proof that the upstream endpoint is universally unavailable.

## Changes in this draft
- The existing public Worker TSETMC route now has fixed allowlisted resources for disclosure index, attachment metadata by tracing number, attachment metadata by main-row ID, and attachment bytes by tracing number plus row order.
- Every request is GET-only, exact-PWA-origin CORS, rate-limited through the existing TSETMC binding, no-store, and constrained to fixed TSETMC mirrors. No caller-supplied host or URL is accepted.
- JSON responses remain bounded to 2 MiB. Binary attachment responses are bounded to 15 MiB per file, checked against PDF/XLS/XLSX signatures and MIME type, and returned with \`nosniff\`.
- Browser intake independently cross-matches attachment ID, tracing number, filename, extension, and row order across both TSETMC metadata routes before fetching bytes. It calculates SHA-256 in memory and exposes a user-initiated download link. No raw file is persisted or uploaded by this UI.
- Distinct attachments under the same tracing number are now retained as one notice with an attachment list; only exact repeated attachment IDs count as duplicates. Conflicting metadata rejects the notice.

## CI acceptance evidence
- Code commit tested: `24a9ceb8d07c8f16ea4096c2788f2f650854c5cf`; the documentation/PR-description follow-up is `ecf5090289fa00be85431d1bd4065b9afb4435a5`.
- GitHub Actions smoke + full Chromium workflow: run `48498019872` — **success**. This includes the CODAL disclosure/module unit suites, the synthetic Chromium download UI test, the broader browser suite, accessibility/PWA checks, and constrained Chromium regression.
- Worker offline bundle verification: run `48498026730` — **success**, including `tests/worker-api.test.cjs` and the CODAL intake test step.
- The direct browser-origin TSETMC diagnostic still returned an unverified timeout in the isolated CI browser; it is diagnostic-only and non-blocking. The synthetic browser UI test uses a controlled Worker response and proves UI wiring, metadata matching, download links, SHA-256 display, and unchanged localStorage. It does **not** prove production upstream availability.
- No production Worker deployment, real-origin browser acceptance, official CODAL file comparison, or financial extraction was performed.

## Latest verification on 2026-12-10

- Current PR head: `8337f64a99cc970bab4568da0cb6174bb4268b8f` (documentation/evidence follow-up on functional head `2fdb1c8978c2035bbfa228ba804b3685db035f49`).
- All 14 PR workflow runs completed successfully on the current head. The PR check set is green, including smoke, Chromium browser, Worker offline bundle, WebKit, Android debug APK, portfolio lifecycle, technical indicators, risk, broker amount boundaries and asset inventory.
- Synthetic Chromium attachment UI acceptance passed with two controlled fixture attachments, two SHA-256 displays, unchanged localStorage and no page errors. This verifies UI wiring and client-side metadata matching against fixtures only; it is not live TSETMC acceptance.
- Live browser-origin disclosure-index request through the Worker returned `EXCHANGE_HTTP_502`. The direct browser-origin attachment metadata probe timed out at `ATTACHMENTS_BY_TRACING` after its bounded 45-second timeout. No live attachment bytes were downloaded in that browser probe. These outcomes do not prove that TSETMC is universally unavailable; they establish that this CI browser path did not complete.
- The attachment diagnostic's earlier `ATTACHMENT_IDENTITY_NOT_CORROBORATED` result was caused by a test-only field-name error (`entry.attachmentID` instead of `entry.id`). That diagnostic was corrected. The current result is a timeout, not an identity mismatch.
- Production client traffic now stays behind the Worker; the direct-browser CDN fallback was removed so network errors cannot bypass the Worker rate limiter and origin policy. The attachment request uses a short CORS-safelisted `Accept: application/octet-stream` value. The synthetic Chromium test now mirrors the Worker preflight policy and verifies no preflight is required.
- The Android workflow in this PR verifies APK installation, process presence and top-resumed Activity only. Its latest emulator screenshot shows the WebView error page `net::ERR_NAME_NOT_RESOLVED`; therefore this run is **not** accepted as successful live-PWA loading. Separate draft PR [#248 — Android emulator acceptance for the live Sahmino PWA](https://github.com/Raminhashemi1/sahamban/pull/248) adds runner-host DNS/HTTPS checks, explicit emulator DNS, bounded WebView retries and a DOM-level Persian-title/RTL/sync-button assertion. Its latest reported head run passed, but that PR remains separate and unmerged.
- TSETMC announced a new REST web service and guide at `https://api.tsetmc.com/docs/`. A 6 Dey 1404 report says the previous web service was SOAP-based, both services would remain supported until further notice, and new development would be delivered only on REST. That announcement does not map the current fixed CDN JSON endpoints to the official REST contract. The official documentation content could not be inspected in this review.
- A Tasnim report dated 18 Aban 1405 quoting Tehran Securities Technology Management Company says access to the **old TSETMC website** stops on 30 Azar 1405 (2026-12-21), while the new website continues providing market-information services. It does not announce retirement of `cdn.tsetmc.com/api`, `cdn10.tsetmc.com`, or the REST API. Treat website migration and API lifecycle as separate questions. Reference: https://www.tasnimnews.ir/fa/news/1405/08/18/3743860/نسخه-قدیمی-وبسایت-بورس-از-30-آذر-غیرفعال-می-شود.
- No clear public redistribution permission for the CDN endpoints or attachment bytes was located. Written source-use authorization and official API contract compatibility remain unresolved. Follow-up issue [#250 — official REST contract and usage rights](https://github.com/Raminhashemi1/sahamban/issues/250) tracks these gates.
- No Cloudflare Worker production deployment, real-PWA-origin acceptance of the new routes, independent CODAL original-file hash comparison, or financial extraction was performed. Keep this PR in draft; do not merge or deploy until the API/source-use gates are accepted.

## Non-claims and acceptance gates
- TSETMC is still the transport source. This does **not** authenticate the original CODAL file, certify the report title's audit classification, validate extracted financial figures, or authorize redistribution.
- No PDF OCR, row-level financial ingestion, valuation, or trading-signal activation is introduced here. Financial evidence remains \`INSUFFICIENT_EVIDENCE\`; all signal gates remain false.
- The Worker source and local tests are changed in this draft only. No Cloudflare Worker deployment or production configuration change was made. The deployed Worker must be updated and then tested from the real PWA origin before the new download button can operate end to end.
- The direct-browser diagnostic remains explicitly diagnostic; its successful CI step means the probe ran and retained evidence, not that upstream attachment access passed.

## Next acceptance gates
1. Resolve #250: inspect the official REST contract and obtain written usage/redistribution authorization; complete this before the 30 Azar legacy-website cutoff where feasible.
2. Implement and contract-test any required documented-API adapter in a separate reviewed change; preserve fail-closed behavior and the fixed-host allowlist.
3. Only after explicit authorization and PR approval/merge, deploy through the protected workflow and verify metadata plus PDF/XLS/XLSX bytes from the real PWA origin.
4. Independently retrieve the same filing from official CODAL and compare report identity and file hash before marking any source as CODAL-authenticated.
5. Keep OCR, financial extraction, valuation, and decision-engine integration out of scope until separate provenance and accounting checks are accepted.
