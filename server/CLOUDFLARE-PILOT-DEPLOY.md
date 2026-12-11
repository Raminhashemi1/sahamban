# Cloudflare pilot deployment status — no commercial payment

## First deployment completed on 2026-11-12

The owner-authorized free pilot deployment succeeded at GitHub Actions
https://github.com/Raminhashemi1/sahamban/actions/runs/43287886357 .
The existing `sahamban-pro-pilot` Worker was updated, and both
`server/d1-schema.sql` and `server/d1-prepaid-migration.sql` were applied
to the existing owner-controlled `sahamban-pilot` D1 database, previously
confirmed empty. The published health endpoint responded successfully with
`paymentsEnabled:false` and `checkoutEnabled:false`.

URL: https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/health

**This is an API pilot, not commercial Pro launch or Android store publication.**
No real identity provider, payment gateway, refund/chargeback processor,
paid-feature access integration or storefront checkout is live. Both
`PILOT_ORDERS_ENABLED` and `PREPAID_ORDERS_ENABLED` are explicitly false.

## Safe subsequent deployments

`.github/workflows/cloudflare-pilot-deploy.yml` is **manual-only**, gated by
the exact approval phrase `DEPLOY_PILOT_NO_PAYMENTS`, branch `main`, and the
existing `cloudflare-pilot` environment secret and variables.

It validates the GitHub-held Cloudflare user token, builds the Worker, checks
the Worker signing secret exists, then reads only table names from remote D1:

- **Empty database:** initial installation of base and additive prepaid schema
  is permitted before deploying the Worker.
- **All eleven expected application tables present:** both migration steps are
  skipped; only the Worker is updated.
- **Partial/incomplete schema:** deployment is refused and requires operator
  review. It does not automatically patch or delete existing tables.

The workflow additionally checks that the live health endpoint reports no
payment and that unauthenticated entitlement/order/overview and checkout
requests are denied. Future preview URLs are explicitly disabled in the
generated Wrangler configuration.

The repeat-deployment changes and tests were added **after** the successful
first deployment. They are in repository source control and have not
themselves been applied to Cloudflare. Confirm relevant CI results before
triggering a second manual deployment.

## Guardrails

Do not paste the Cloudflare API token, Worker signing secret, customer data,
payment information or private bank/merchant information into a repository,
screenshots or chat. A green GitHub job proves only what its steps actually
tested. A full business launch still requires real sign-in, provider-verified
and atomic settlement, refund handling, policy and support details,
device acceptance and all Pro release gates.


## TSETMC read-only market proxy — pending review/deployment

A separate implementation branch now adds a strict, read-only TSETMC proxy route to the existing Worker:
`GET /api/v1/public/tsetmc`. It permits only symbol search, closing-price info and daily history; the upstream host and endpoint paths are fixed in code. Requests are limited to the exact GitHub Pages origin, with bounded timeout/one network retry, JSON validation and a 2 MiB response cap. The independent market diagnostic page is changed to use this route; the production portfolio/pricing path is not changed.

The code is in draft PR review and **is not deployed yet**. The existing manual deployment workflow remains gated by the exact owner approval phrase `DEPLOY_PILOT_NO_PAYMENTS`; no payment or checkout setting is enabled by this change. After merge, the owner must deliberately run the workflow, verify the public Worker health and proxy route, and then repeat the seven-symbol mobile/laptop diagnostic. Do not treat a successful build as proof of live TSETMC availability or freshness.


## CODAL disclosure discovery fallback — PR #256

Direct `search.codal.ir` requests from the global Worker/CI paths failed at the network layer. The CODAL search route now resolves the exact issuer with TSETMC instrument search and reads issuer-scoped disclosure metadata through the fixed TSETMC CDN endpoint `/api/Codal/GetPreparedDataByInsCode/{top}/{insCode}`.

This fallback is intentionally metadata-only:
- Every response labels `source: TSETMC_CODAL_MIRROR`, `directCodal: false`, and `originVerified: false`.
- It returns matching symbol, title, tracing number, publication date, and Excel/PDF availability flags.
- It does not invent a CODAL `LetterSerial`, original CODAL URL, or Excel URL. It does not certify the original document or financial figures.
- The mobile connectivity diagnostic now describes the TSETMC mirror rather than claiming a direct CODAL connection.

Read-only live probe for `ونوین` on 2026-12-11 returned HTTP 200 from instrument search and prepared-data endpoints, with 50 exact-symbol metadata rows. A separate attachment-byte attempt did **not** pass: the primary TSETMC attachment endpoint returned HTTP 500 and the secondary mirror failed DNS. Original attachment download remains blocked and must not be reported as verified.

After PR #256 is merged, the owner-authorized manual Worker deployment includes a post-deploy CODAL fallback check. The deployment remains manual-only and gated by `DEPLOY_PILOT_NO_PAYMENTS`; this change does not enable checkout or payments.


## Revalidation — 2026-12-11: deployed Worker egress is blocked

A new read-only probe now checks the already-deployed Worker itself, separately from direct CI-runner requests to the public mirror. Results:

- Direct CI-runner requests to the fixed TSETMC CDN returned HTTP 200 for issuer search and prepared disclosure metadata. The separate attachment probe retrieved two PDF files and validated their PDF signatures. These bytes remain TSETMC-mirror material, not proof of direct CODAL origin or verified financial figures.
- The deployed Worker route `GET /api/v1/public/tsetmc?resource=instrument-search&symbol=ونوین` returned HTTP 502 `UPSTREAM_NETWORK_ERROR` after both configured CDN attempts. Therefore, a successful direct request from GitHub Actions must not be presented as proof that the deployed Worker can reach TSETMC.
- Direct `search.codal.ir`, official `www.codal.ir/ReportList.aspx`, and official `excel.codal.ir` probes from the CI runner remain `UNVERIFIED_NETWORK` (network/DNS/connectivity errors).
- The new PR live probe also checks exact-origin CORS, rejection of an untrusted origin, issuer metadata provenance, and attachment metadata through the Worker. It is read-only and records live availability as an informational result; deterministic code and regression tests remain hard CI checks.
- The PR branch now retains safe upstream error classification/type and retry count when fetch fails. The already-deployed Worker is still running the older main-branch code, so these richer diagnostics are not visible there until an owner-approved deployment.

**Release decision: HOLD.** Do not merge or deploy this change as a completed CODAL integration yet. The currently deployed Worker cannot reach the TSETMC mirror, and official CODAL transport is also unverified. The next valid step is owner-side, read-only Cloudflare/Worker egress diagnosis or a provider-approved data route; no geo/access-control bypass, proxy workaround, deployment, or secret access was attempted.

## Mobile CODAL connection test — 2026-12-11

A live browser run at 390x844 with touch emulation loaded the published diagnostic page at the exact allowed GitHub Pages origin and sent one read-only GET for ونوین. CORS matched `https://raminhashemi1.github.io`, but the deployed Worker returned HTTP 502 `UPSTREAM_NETWORK_ERROR`; no disclosure metadata was established. This confirms that the mobile page can reach the Worker, while the Worker-to-upstream connection remains the blocker. The separate CODAL-only debug APK was built and signature-verified for physical-device testing; it is not a production release. Physical phone acceptance is still pending.


## User-run Android Chrome CODAL check — 2026-12-11

The owner ran the published Sahmino PWA CODAL search on an Android phone for the exact symbol «ونوین». The app displayed: “درگاه سهمینو نتوانست از آینه داده‌ای TSETMC اطلاعات اطلاعیه‌ها را دریافت کند.” It explicitly reported insufficient fundamental information and no generated financial values or signal. This is consistent with the previously observed deployed Worker HTTP 502 UPSTREAM_NETWORK_ERROR on the instrument-search step. It is a failed live connection, not evidence that the issuer has no disclosures. The mobile app UI and form submission are functioning; the unresolved fault is Worker-to-TSETMC upstream transport. No portfolio data was involved.

The current CI transport evidence narrows the other network paths as follows: direct search.codal.ir returned UND_ERR_CONNECT_TIMEOUT; official www.codal.ir and excel.codal.ir returned EAI_AGAIN (DNS). The deployed Worker’s current response does not expose a lower-level cause (networkCategory: UNKNOWN) because the deployed main-branch Worker predates the richer diagnostics in this draft PR. Do not retry repeatedly, interpret this as an empty result, merge, or deploy as a successful CODAL integration. Next safe step is a separately approved diagnostic deployment or an owner-approved provider route; no credentials or deployment action was taken.


## Owner-confirmed second PDF on physical Android — 2026-12-11

The owner opened the second attachment endpoint for tracing number `1646290` in Android Chrome. The supplied screenshot shows the multi-page PDF viewer rendering the document pages. Combined with the preceding owner-confirmed first attachment screenshot, both PDF attachment routes were opened and rendered on the physical phone. This confirms direct top-level browser navigation/download of the TSETMC mirror bytes for the two PDFs. It does **not** yet prove that JavaScript `fetch()` from the GitHub Pages app origin can read TSETMC responses (CORS), nor that the app's Worker path works; the deployed Worker instrument-search path previously returned HTTP 502 `UPSTREAM_NETWORK_ERROR`. A dedicated read-only browser-origin/CORS probe was added to the main Pages site as `codal-mobile-origin-test.html`; it checks instrument search, prepared disclosures, attachment metadata, and bounded PDF/XLS/XLSX bytes using fixed TSETMC hosts and GET only, without portfolio data or uploads. Physical Android CORS result is pending.


## Mobile browser-origin probe published and validated — 2026-12-11

A standalone public read-only diagnostic page is available at `https://raminhashemi1.github.io/sahamban/codal-mobile-origin-test.html`. Main commit `19a1a6b4eb9c4aeac53da82d02a84690f400f04d` includes the CORS-safelisted `Accept` header (`application/json` for metadata and `*/*` for files), fixed hosts (`cdn.tsetmc.com`, `cdn10.tsetmc.com`), GET-only requests, omitted credentials, redirects rejected, 1 MiB JSON / 15 MiB file limits, PDF/XLS/XLSX signature checks, and no portfolio or browser-storage access. `codal-mobile-origin-test-v161.test.cjs` passed in public deployment smoke run `48866799945`; the Pages build and deployment for this commit completed successfully in run `48866796588`. The page has not yet been run on the owner's physical phone. Its purpose is to determine whether TSETMC permits browser-origin JavaScript CORS reads from GitHub Pages; successful top-level URL navigation alone does not answer this.
