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

## Final review on 2026-12-10
- Current PR head before this evidence refresh: `c5ad29177e08592493bb7eb1b6c0c50c40db1b81`.
- Current-head GitHub Actions PR checks: 14/14 completed successfully, including Worker offline bundle, CODAL Node suites, Chromium synthetic attachment UI, PWA, accessibility, mobile, and broader application safety checks. Smoke run `48499562031` and Worker verification run `48499561979` both completed successfully.
- The synthetic Chromium test uses controlled Worker fixtures. It validates browser UI wiring, metadata matching, user-initiated download links, SHA-256 display, and unchanged localStorage. It is not a live upstream test.
- The direct browser-origin TSETMC diagnostic remains a diagnostic timeout in isolated CI. The diagnostic is non-blocking by design and does not prove upstream unavailability in all environments.
- TSETMC announced a new REST web service and documentation at `https://api.tsetmc.com/docs/` (reported 6 Dey 1404). This draft still uses fixed CDN endpoints `cdn.tsetmc.com` / `cdn10.tsetmc.com`; migration or compatibility with the documented REST API has not been verified.
- No clear public redistribution license/permission for the old CDN endpoints or attachment bytes was located in this review. Source-use authorization remains unresolved; obtain written authorization or a valid data-use agreement before operational use or redistribution.
- No Cloudflare production deployment, real-PWA-origin acceptance, official CODAL hash comparison, or financial extraction was performed. The deployment workflow only runs from `main` and requires its protected manual approval input.

## Non-claims and acceptance gates
- TSETMC is still the transport source. This does **not** authenticate the original CODAL file, certify the report title's audit classification, validate extracted financial figures, or authorize redistribution.
- No PDF OCR, row-level financial ingestion, valuation, or trading-signal activation is introduced here. Financial evidence remains \`INSUFFICIENT_EVIDENCE\`; all signal gates remain false.
- The Worker source and local tests are changed in this draft only. No Cloudflare Worker deployment or production configuration change was made. The deployed Worker must be updated and then tested from the real PWA origin before the new download button can operate end to end.
- The direct-browser diagnostic remains explicitly diagnostic; its successful CI step means the probe ran and retained evidence, not that upstream attachment access passed.

## Next acceptance gates
1. Run \`tests/worker-api.test.cjs\`, the new attachment-module unit tests, and the Worker dry-run bundle.
2. Deploy the reviewed Worker update only after explicit release approval, then verify both metadata routes and PDF bytes from the real PWA origin.
3. Independently retrieve the same filing from official CODAL and compare its report identity and file hash before marking any source as CODAL-authenticated.
4. Extract PDF/XLS/XLSX data with page/sheet/cell provenance, independently reconcile financial statement totals and auditor/review classification, and keep unverified figures out of the decision engine.
