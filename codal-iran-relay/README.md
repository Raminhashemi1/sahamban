# Sahamban CODAL Iran Relay (pilot)

This is an isolated, read-only relay intended for a short egress feasibility test from an Iran-region runtime. The Worker source has an optional, fail-closed Folad-only adapter behind private bindings, but those bindings are not configured and no production Worker integration is deployed.

## Why this exists

The 2026-12-15 checks showed:
- direct CODAL search from the GitHub runner timed out;
- direct CODAL search from the published mobile browser timed out;
- the TSETMC browser-origin fallback also failed in that run;
- the Module 3 live packet had 1,667 TSETMC history rows and 1,667 capital-only adjusted rows, but no total-return series and fourteen unresolved official CODAL event windows.
- the owner-supplied local ZIP subsequently provided six hash-verified PDF byte streams for 2022 filings 921899, 921904 and 922050; their content mapping is resolved, but no registration notice is included.
- a prior TSETMC-mirror event-window artifact identifies 944069 (delay-in-registration notice, 1401/07/16) and 948692 (capital-increase registration notice, 1401/07/30; PDF/HTML reported available). The 948692 PDF bytes and official CODAL LetterSerial are not yet captured.

The relay tests one specific hypothesis: an application running in an Iran-region data centre may have a different permitted network path to CODAL. It does not bypass login, CAPTCHA, rate limits, or access denials. Explicit 401, 403, and 429 responses are preserved; redirects are rejected.

## Security boundary

- GET only; no POST, upload, mutation, trading, payment, or order endpoints.
- Only fixed official hosts and reviewed paths are accepted:
  - search.codal.ir/api/search/v2/q
  - codal.ir / www.codal.ir report and DownloadFile paths
  - excel.codal.ir/service/Excel/GetAll paths
- Requires a bearer token of at least 32 characters.
- Browser Origin headers are rejected. Only the server-to-server Cloudflare Worker should call it.
- 60 requests per minute per running instance; the Cloudflare Worker must also apply its existing edge rate limiter.
- No persistence, database, file storage, request-body logging, or user/portfolio data.
- Search responses are limited to 2 MiB; documents to 15 MiB and must have PDF/XLS/XLSX signatures.
- All responses are no-store. Redirects are disabled.
- A successful response proves transport from this relay to the official CODAL URL, not that the report's issuer, period, accounting units, audit status, or financial figures have been independently validated.

## Local validation

Requires Node.js 22 or newer.

    cd codal-iran-relay
    npm test
    CODAL_RELAY_TOKEN='replace-with-a-random-secret-at-least-32-characters' PORT=8080 npm start

Health check:

    curl -i http://127.0.0.1:8080/healthz

Authenticated search check:

    curl -i -H 'Authorization: Bearer YOUR_RANDOM_TOKEN' \
      'http://127.0.0.1:8080/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF'

Authenticated official document check (use a real official CODAL URL):

    curl -i -H 'Authorization: Bearer YOUR_RANDOM_TOKEN' \
      'http://127.0.0.1:8080/v1/codal/document?url=URL_ENCODED_OFFICIAL_CODAL_URL'

## Liara pilot deployment

Liara is the selected candidate, not an already-connected or paid service. Its public pricing page currently lists an initial 500,000 toman credit and Iran-region cloud options. Confirm the current plan, region, account verification requirements, traffic charges, and any tax before creating a billable resource.

1. Create a Liara account and a dedicated Docker application named sahamban-codal-relay (or sahamban-codal-relay- plus a short suffix) using an Iran-region resource plan. The app region is selected when the app is created; do not select a Germany-region plan.
2. Start with the smallest Docker plan that can run Node 22; the relay needs no database or persistent disk.
3. Set CODAL_RELAY_TOKEN in the app environment to a newly generated random secret (at least 32 characters). Never commit or paste this token into GitHub source, logs, or chat.
4. Deploy this directory with the Liara CLI, selecting the existing app and Iran region:

       npm install -g @liara/cli@9.7.0
       liara login
       liara env set "CODAL_RELAY_TOKEN=YOUR_RANDOM_SECRET" --app YOUR_LIARA_APP_NAME --force
       liara app start --app YOUR_LIARA_APP_NAME
       liara deploy --platform docker --port 8080 --build-location iran --app YOUR_LIARA_APP_NAME --path codal-iran-relay

5. The CLI build-location flag controls where the image is built; it does not change the app's runtime region. Verify the app was created on an Iran-region plan. Verify /healthz, then run one authenticated general search for فولاد and the exact bounded tracing-number searches for 944069 and 948692. Confirm the relay response contains:
   - HTTP 200;
   - X-Sahamban-Relay-Transport: iran;
   - X-Sahamban-Relay-Source: CODAL_DIRECT;
   - X-Sahamban-Relay-Upstream-Status: 200;
   - a JSON/XML content type and a valid CODAL schema.
6. If either official request times out, is denied, returns a challenge, or returns malformed content, stop the pilot and do not keep paying for the instance. Do not rotate through public proxies or try to defeat access controls.

## Automated short pilot workflow

A manual-only GitHub Actions workflow is prepared at .github/workflows/codal-iran-relay-pilot.yml. It never creates a Liara app or selects a paid plan. Before deploying, it verifies that the exact named app exists, is Docker-based, uses a plan listed by Liara as an available Iran-region plan, and is stopped (scale=0) before the pilot starts. If the owner-approved, exact dedicated Iran Docker app reports precisely one running instance, the pilot first requests a controlled stop through the pinned Liara CLI and re-reads app state. Unknown or multiple-instance scale values, a failed stop, or failure of the original strict scale-zero preflight prevent start/deployment. This handles the newly created app whose console stop button is disabled; it does not assume that the provider will accept the stop request. It sets the private token, starts the app (required by the current CLI before deployment), deploys the relay, and stops the app only if the start step succeeded. It then queries Liara again and requires the app scale to be zero; if stop cannot be confirmed, the workflow fails visibly. Before running it, the account owner must:

- create a Docker app on an Iran-region plan in Liara;
- generate the relay secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Do not send it in chat or commit it to the repository;
- in GitHub, open **Settings → Secrets and variables → Actions** and add repository secrets named LIARA_API_TOKEN and CODAL_RELAY_TOKEN. Store the generated value only in CODAL_RELAY_TOKEN;
- on the **Variables** tab, add repository variable LIARA_APP_NAME with the dedicated app name you created;
- open **Actions → Temporary Liara Iran CODAL egress test → Run workflow**, enter the exact approval phrase RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST, and start the run.

The workflow starts the existing app, deploys this relay, checks one general official CODAL search, then performs exact tracing-number searches for 944069 and 948692 within 1401/07/01–1401/07/30. It captures the 948692 registration-notice PDF plus the six previously identified PDFs (three main filing reports and three assembly minutes). The 944069 delay notice is preserved as official search metadata; no PDF is assumed for that record. It uploads SHA-256/provenance manifests and captured PDF bytes, then stops the app even if a network test fails. Both capture steps are attempted independently; the workflow fails unless the 948692 PDF and all six fixed PDFs pass transport, size, signature and SHA-256 checks. Artifact upload and stop/scale-zero verification still run after capture failure. Cleanup is also triggered when the app-start command itself returns a failure, because a failed CLI response may still follow a partial start. This prevents an unsuccessful feasibility test from leaving compute running. The app is stopped after a successful search/document capture too; keeping it online for Worker integration requires a separate explicit decision. The six-file capture does not itself verify the legal event, correction chain, financial figures or adjustment factors. Stopping is not a guarantee that every provider charge becomes zero; check Liara billing for any reserved resources and delete the test app if it will not be used again.

## Next integration step

Only after a real Iran-region smoke test passes, wire the relay URL and token into the Cloudflare Worker as secrets/configuration. The Worker will remain the only public entry point and will continue to enforce the existing exact PWA origin, per-IP rate limit, strict query validation, and no-store response policy. The PWA must never receive the relay token.

No Cloudflare deployment, Liara account creation, paid resource, or secret provisioning is performed by this repository change.


### 2022 registration-notice target

The exact tracing-number searches use the relay's bounded `tracingNo` filter, not an unrestricted query. The targets are:

- `944069`: `اطلاع رسانی در خصوص علت تاخیر در ثبت افزایش سرمایه`, secondary publication date 1401/07/16. Preserve the official CODAL search metadata; do not assume a PDF attachment.
- `948692`: `آگهی ثبت افزایش سرمایه`, secondary mirror publication date 1401/07/30. Require a matching official CODAL search row, extract its LetterSerial and LetterType from the response, construct the official PDF URL from those returned fields, then capture and hash the PDF through the Iran relay. Never hard-code or guess the LetterSerial.

The 1401/07/30 publication date is not itself the legal registration date. The exact date must be read from the captured official PDF and independently checked against the notice text. Until then `legalRegistrationDateVerified=false` and adjustment/total-return gates remain closed.

### Bounded TSETMC reuse after successful CODAL capture

Use the same manual Workflow on the development branch with approval `RUN_TEMPORARY_TSETMC_IRAN_EGRESS_TEST`. It reuses the already provisioned dedicated Iran Docker app, existing secrets and scale-zero checks. It does not repeat CODAL PDF downloads. Five authenticated fixed GET routes target only Folad (46348559193224090) on cdn.tsetmc.com: search, quote, daily history, price adjustments and share changes. No caller-supplied URL, code or symbol; no redirects, no public browser access, no retries, 2 MiB response cap per request. Artifacts retain original JSON bytes, SHA-256, source URL and separate freshness/reconciliation verdict. A transport pass is not module acceptance. The workbook baseline is a previously recorded value, not a reread. The same stop and scale-zero verification run even on failure. No permanent deployment, no adjustment or trading authorization.


## Optional Cloudflare Worker integration (Folad-only pilot)

The Worker source contains an opt-in server-to-server adapter for exactly three fixed Folad requests: instrument search for `فولاد`, closing-price info for InsCode `46348559193224090`, and daily history for that same code. It does not expose a caller-controlled URL, path, host, symbol, or instrument ID to the relay.

The adapter is disabled unless both Worker bindings are provisioned:
- `TSETMC_IRAN_RELAY_URL`: HTTPS origin on the dedicated `sahamban-codal-relay[-suffix].liara.run` host; origin only, no path, query, credentials, or port.
- `TSETMC_IRAN_RELAY_TOKEN`: private bearer secret of at least 32 characters.

The Worker sends GET without a browser Origin header, verifies relay transport/source/upstream URL/status and SHA-256 before parsing, and fails closed on auth denial, rate limiting, timeout, redirect, provenance mismatch, or hash mismatch. It never falls back to direct CDN after a configured relay failure. Other instruments continue to use the existing direct Worker egress path.

**Current deployment state:** these bindings are not configured by this change; the Liara app remains stopped. This is source-code preparation only. Do not start the app, add secrets, or deploy the Worker without separate owner approval. The relay is not an official TSETMC API and does not grant live-quote acceptance.
