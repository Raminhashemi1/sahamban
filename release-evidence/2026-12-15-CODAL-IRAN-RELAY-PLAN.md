# CODAL transport decision — 2026-12-15

## Latest live evidence

The GitHub Actions run 49520100238 completed all deterministic tests and recorded the following live evidence:

- Official CODAL search from GitHub Actions: UNVERIFIED_NETWORK / connect timeout.
- Official CODAL search from the published 390x844 mobile browser: DIRECT_CODAL_BROWSER_TIMEOUT.
- TSETMC browser-origin fallback and real attachment: UNVERIFIED_BROWSER_FALLBACK; cdn.tsetmc.com aborted and cdn10.tsetmc.com failed to fetch.
- Module 3 raw TSETMC history: 1,667 rows, SHA-256 recorded.
- Capital-only adjusted TSETMC history: 1,667 rows, SHA-256 recorded.
- Total-return history: 0 rows; one event overlap remains unresolved.
- Official CODAL event windows: 0/14 complete; first Worker response was HTTP 502 CODAL_NETWORK_ERROR.
- Original CODAL documents: 0 candidates and 0 verified.
- Price-basis attestation: NOT_ISSUED, with seven blockers.

The PR workflow intentionally treats live network probes as best-effort so deterministic tests remain useful. Therefore a green PR workflow is not evidence that live CODAL transport succeeded. The manual workflow_dispatch gate is separate and remains required for a live acceptance verdict.

## Decision

Do not buy or provision an Iran server until an egress feasibility test is ready. Prepare a small, isolated, stateless, read-only relay and test it in an Iran-region runtime for a short period. Liara is the selected candidate because its public pricing material advertises Iran-region services and an initial credit; account, current price, region, billing and eligibility must be confirmed by the account owner before creating any resource.

The relay implementation lives in codal-iran-relay/. It:
- permits only GET requests to fixed official CODAL search/document endpoints;
- rejects browser-origin requests, invalid query parameters, redirects, access denials, rate limits, challenge HTML and malformed payloads;
- requires a private bearer secret;
- caps search responses at 2 MiB and documents at 15 MiB;
- hashes received document bytes but does not authenticate report contents;
- has no database, persistence, uploads, payments, portfolio access or trading functions.

## Acceptance sequence

1. Run local unit tests.
2. Create the smallest temporary Docker app in Liara's Iran region only after the account owner approves any billing and current terms.
3. Set a random 32+ character CODAL_RELAY_TOKEN in the provider's secret environment.
4. Deploy the relay for a short smoke test.
5. Probe official search for فولاد and ونوین and one known official PDF/Excel URL. Verify HTTP status, official upstream URL, response content type, schema or file signature, byte length, SHA-256 and relay transport headers.
6. If the route is blocked, challenged, rate-limited or times out, stop and delete/stop the temporary app; do not use public proxies or evade access controls.
7. Only if the test passes, wire the relay into the Cloudflare Worker with a server-side secret. Never expose the relay token to the PWA.
8. Re-run all 14 فولاد event windows, retrieve official attachments, reconcile corporate actions and price-series overlaps, then request independent review. No attestation is issued before every existing trust gate passes.

## Status

- Relay source and tests: prepared in this PR.
- Iran-region runtime: NOT PROVISIONED.
- CODAL relay live probe: NOT RUN.
- Cloudflare Worker integration: NOT IMPLEMENTED.
- Official CODAL evidence and price-basis attestation: BLOCKED.
- Payments, checkout and trading signals: unchanged and disabled.
