# Sahamban CODAL Iran Relay (pilot)

This is an isolated, read-only relay intended for a short egress feasibility test from an Iran-region runtime. It is not yet wired into the production Cloudflare Worker and it must not be treated as deployed.

## Why this exists

The 2026-12-15 checks showed:
- direct CODAL search from the GitHub runner timed out;
- direct CODAL search from the published mobile browser timed out;
- the TSETMC browser-origin fallback also failed in that run;
- the Module 3 live packet had 1,668 raw TSETMC history rows and 1,668 capital-only adjusted rows, but no total-return series and 0/14 completed official CODAL event windows. The mirror-PDF content review has since reconciled all 14 event windows (7 price + 7 share), but no original CODAL bytes or legal-event attestation have been obtained.

The relay tests one specific hypothesis: an application running in an Iran-region data centre may have a different permitted network path to CODAL. It does not bypass login, CAPTCHA, rate limits, or access denials. Explicit 401, 403, and 429 responses are preserved; redirects are rejected.

## Current live status (2026-12-16)

- Three PR-synchronization captures checked the official CODAL page and PDF URLs for tracing numbers 921899, 921904, and 922050 from GitHub Actions (18 bounded GETs total).
- The latest live TSETMC three-mode fetch returned 1,668 raw rows, 0 total-return candidate rows exposed (the candidate is withheld by the overlap gate), and 1,668 capital-only adjusted rows.
- Three PR-synchronization captures made 18 bounded GETs for the three official CODAL page/PDF pairs: 16 connection timeouts and 2 DNS errors; zero official PDF bytes were captured.
- Manual mirror-PDF review now covers all 14 TSETMC event windows: 7 dividend/price-adjustment events and 7 share-count/capital events. All seven share ratios match old/new capital exactly; all seven price factors reconcile to the documented dividend within 0.06 rial.
- The 2025 and 2026 dividend amounts (280 and 55 rials per share) also have issuer payment-schedule mirror-PDF cross-checks: 1390163 and 1583983.
- The 2022 six-day overlap maps to two different mirror documents: 921904 records a 1,700-rial cash dividend (price event 20220803), and 921899 records capital increasing from 293,000 to 530,000 billion rials (share-count event 20220809). This resolves the economic interpretation at mirror-document level, but not official CODAL provenance.
- The 921904 and 922050 mirror attachments are byte-identical. The mirror metadata labels 922050 as a correction, while the Codal360 third-party listing omits that label; correction status remains unverified.
- This confirms the runner path is still unusable; it does not prove a geographic block, anti-bot denial, or an HTTP 403/429.
- No Iran-region relay has been deployed. Liara is retained only as a legacy pilot path; the prepared NSIN CLOUD route is a separate owner-controlled ZIP deployment and has not been provisioned.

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

## NSIN CLOUD Iran-region pilot (preferred alternative)

The relay Dockerfile now uses the official `node:22-alpine` base image and is provider-neutral; it no longer depends on Liara's Docker mirror. A build-only workflow packages the isolated relay directory for NSIN CLOUD:

- Package workflow: `.github/workflows/codal-nsincloud-package.yml`
- Artifact: `sahamban-codal-relay-nsincloud` (ZIP plus SHA-256)
- Operator runbook: [NSINCLOUD-DEPLOYMENT-FA.md](./NSINCLOUD-DEPLOYMENT-FA.md)
- Live verification workflow: `.github/workflows/codal-nsincloud-relay-verify.yml`

The package workflow runs the relay tests, builds the Docker image, and emits the minimal ZIP. It does not create an account, provision a resource, deploy, set a secret, or call the NSIN CLOUD API. The owner uploads the ZIP through the NSIN CLOUD panel, explicitly chooses the Iran region, sets port 8080 and a private `CODAL_RELAY_TOKEN`, and configures a spending cap before starting the app.

After deployment, the owner stores the same relay token as the GitHub Actions secret `CODAL_RELAY_TOKEN` and the app's HTTPS root as the non-secret repository variable `CODAL_RELAY_URL`. Creating `codal-iran-relay/NSINCLOUD-VERIFY-READY.txt` with the single word `ready` on this branch explicitly triggers the live verification workflow. That workflow is restricted to `.nsincloud.ir` hosts and runs the fixed-document and fourteen-event checks. It does not have NSIN CLOUD account credentials and therefore cannot stop the app; the operator must stop the app in the panel immediately after the run.

This is transport verification only. Even a complete 14/14 original-document and SHA-256 match does not automatically finish legal event mapping, OCR/content review, independent attestation, or price adjustment. The gate remains `priceAdjustmentAllowed=false`, and no Production Worker integration is part of this pilot.

## Legacy Liara pilot deployment (not the selected path)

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

5. The CLI build-location flag controls where the image is built; it does not change the app's runtime region. Verify the app was created on an Iran-region plan. Verify /healthz, then run one authenticated search for فولاد. Confirm the relay response contains:
   - HTTP 200;
   - X-Sahamban-Relay-Transport: iran;
   - X-Sahamban-Relay-Source: CODAL_DIRECT;
   - X-Sahamban-Relay-Upstream-Status: 200;
   - a JSON/XML content type and a valid CODAL schema.
6. The automated pilot retains the exact-byte check for the three known CODAL PDFs (921899, 921904, and 922050), then runs `module-3-codal-event-search-v165.js` against all 14 TSETMC event dates. Each independent window covers 180 days before through 60 days after its event, with at most three CODAL pages and a 2.2-second minimum interval between relay requests. The report records the exact TSETMC-derived historical manifest path, schema, event IDs, and SHA-256 so the search input is reproducible and is not mistaken for a fresh live TSETMC fetch. The script prioritizes the fourteen tracing numbers already identified in the TSETMC mirror review, but only when those IDs independently appear in the official CODAL search results. It then retrieves the selected original PDF/XLS/XLSX files through the relay and validates the exact official upstream URL, HTTP 200 provenance headers, no-redirect status, file signature, content type, byte length, and SHA-256. Each original is compared with its TSETMC mirror byte/hash baseline. Missing event IDs, incomplete windows, failed original downloads, or any byte mismatch block the pilot acceptance gate; the captured files and per-window evidence are preserved as a GitHub Actions artifact. A successful transport/hash match still does not establish legal event mapping or authorize price adjustment. If CODAL provenance and the document's own SHA-256 are valid but the bytes differ from the mirror baseline, the report preserves `originVerified: true` while the pilot acceptance remains `ok: false`; this is a document discrepancy requiring review, not a reason to relabel an authenticated CODAL response as a failed origin.
7. If any official request times out, is denied, returns a challenge, or returns malformed content, stop the pilot and do not keep paying for the instance. Do not rotate through public proxies or try to defeat access controls.

## Legacy Liara automated pilot workflow (not used by the NSIN CLOUD path)

A manual-only GitHub Actions workflow is prepared at .github/workflows/codal-iran-relay-pilot.yml. It never creates a Liara app or selects a paid plan. Before deployment, it verifies that the exact named app exists, is Docker-based, uses a plan listed by Liara as an available Iran-region plan, and is already stopped (scale=0). It arms cleanup before the first Liara mutation, including `env set` (which may restart an app), writes the private token, verifies that the token persisted without disclosure and that the app remains stopped, then starts the app (required by the current CLI before deployment) and deploys the relay. Once cleanup is armed, `app stop` is attempted on every exit path, even if an intermediate step fails; Liara is queried again and the app must be at scale zero or the workflow fails visibly. Before running it, the account owner must:

- create a Docker app on an Iran-region plan in Liara;
- in GitHub, open **Settings → Secrets and variables → Actions** and add the repository secret `LIARA_API_TOKEN`;
- on the **Variables** tab, add repository variable `LIARA_APP_NAME` with the dedicated app name you created. These two values are sufficient for `PREFLIGHT_ONLY`;
- only before the separate deployment option, generate the relay secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`, then add it as the `CODAL_RELAY_TOKEN` repository secret. Do not send it in chat or commit it to the repository;
- open **Actions → Temporary Liara Iran CODAL egress test → Run workflow**, select branch `fix/codal-original-candidate-tracing-mapping`, and run `PREFLIGHT_ONLY` first. Only after reviewing a successful preflight should the owner start a separate run with the explicit `RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST` choice.

The workflow starts the existing app, deploys this relay, checks one live official CODAL search, verifies the three fixed filing PDFs, then runs the v165 historical search across all fourteen TSETMC event windows and attempts to retrieve the fourteen expected original documents. It preserves separate artifacts for the fixed-file byte comparison and the fourteen-window search/document capture, enforces complete window coverage plus official-origin and exact mirror byte/hash checks, and then stops the app even if a retrieval gate fails. This prevents an unsuccessful feasibility test from leaving compute running. The app is stopped after a successful test too; keeping it online for Worker integration requires a separate explicit decision. Stopping is not a guarantee that every provider charge becomes zero; check Liara billing for any reserved resources and delete the test app if it will not be used again.

## Next integration step

Only after a real Iran-region smoke test passes, wire the relay URL and token into the Cloudflare Worker as secrets/configuration. The Worker will remain the only public entry point and will continue to enforce the existing exact PWA origin, per-IP rate limit, strict query validation, and no-store response policy. The PWA must never receive the relay token.

A successful three-document pilot proves transport feasibility only; it does not complete Module 3. Final acceptance still requires:
- direct official CODAL retrieval for all 14 TSETMC corporate-action events (7 price adjustments and 7 share-count changes), with complete event-window coverage;
- original filing/PDF identity, issuer, effective date, document page, and SHA-256 provenance checks for every event;
- official-origin document verification, legal/effective-date review, and independent recomputation of every price/dividend and share-count ratio (mirror-content reconciliation is 14/14 complete);
- an independently approved Ed25519 trust anchor and signed price-basis attestation bound to the exact TSETMC history fingerprints;
- end-to-end regression proving the attested total-return series is the only price basis used for indicators/signals, while raw and capital-only series remain separately inspectable.

Until all of these gates pass, total-return publication, capital adjustment authorization, and trading signals remain disabled.

No Cloudflare deployment, Liara account creation, paid resource, or secret provisioning is performed by this repository change.


## Running the legacy Liara GitHub Actions pilot safely

The default-branch (`main`) copy of `.github/workflows/codal-iran-relay-pilot.yml` is an older free-text approval form. The prepared branch `fix/codal-original-candidate-tracing-mapping` contains the current safer choice input, defaulting to `SKIP`, with a separate `PREFLIGHT_ONLY` option.

When opening the workflow's **Run workflow** form, first set **Use workflow from** to `fix/codal-original-candidate-tracing-mapping`. Only then open/submit the form. Confirm that the approval field is a dropdown showing `SKIP`, `PREFLIGHT_ONLY`, and `RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST`. If it is a free-text field, or the run summary later shows branch `main`, stop: the old workflow version was selected and the pilot must not be retried from that form.

The `SKIP` option is non-deploying and makes no Liara API calls. The `PREFLIGHT_ONLY` option validates only the `LIARA_API_TOKEN` secret and `LIARA_APP_NAME` variable, then uses read-only Liara app/plan queries to verify that the dedicated Iran-region Docker app already exists and is stopped; it does not require `CODAL_RELAY_TOKEN`, set environment variables, start, deploy, or stop resources. The separate deployment option requires both `LIARA_API_TOKEN` and `CODAL_RELAY_TOKEN` (at least 32 characters). Use it before any deployment attempt. The preflight uses pinned `@liara/cli@9.7.0`: its `plan list` implementation filters to available `g2` plans whose region is `iran`, and `app list` exposes the app's platform, plan ID, and scale for the cross-check. See the [pinned Liara plan-list implementation](https://github.com/liara-cloud/cli/blob/v9.7.0/src/commands/plan/list.ts) and [app-list implementation](https://github.com/liara-cloud/cli/blob/v9.7.0/src/commands/app/list.ts). The deployment job independently checks the same prerequisites, but a prior `PREFLIGHT_ONLY` run is a manual owner-reviewed gate, not a machine-enforced dependency between workflow runs; do not select deployment unless that preflight has succeeded and been reviewed. Never put secret values in chat, workflow inputs, commits, or logs.

The deployment workflow registers the cleanup attempt before changing the app environment, because Liara's environment update can restart an app. It then reads the environment and app list back, verifies the relay token was persisted without printing it, and confirms the app remains at scale zero before issuing `liara app start`. The `always()` cleanup path is therefore armed before the first app mutation; the stop result is independently verified from Liara's reported scale. A successful workflow dispatch request is not a successful deployment. Confirm the selected branch, approval option, preflight result, Liara deployment, official CODAL provenance headers, document hashes, and final stop verification in the run logs and artifacts.