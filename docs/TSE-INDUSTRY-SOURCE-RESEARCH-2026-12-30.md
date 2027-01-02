# TSE industry-classification source research — 2026-12-30

## Research question

Identify a primary source published by Tehran Stock Exchange (TSE) for company listings grouped by industry and trading symbol, and determine whether its current page structure is sufficiently verified for automated ingestion.

## Finding: an official TSE channel points to the listing page

The public Telegram channel `@tse_co_ir` identifies itself as **Tehran Securities Exchange**. Its profile lists the TSE website (`www.tse.ir`), a TSE email address (`pr@tse.ir`), and TSE telephone numbers. The channel's public post dated **15 January 2019** says that information about companies, grouped by industry and symbol, is available at:

- `https://new.tse.ir/listing.html`

The post is useful provenance for discovering the page: it is an explicit pointer from the TSE-branded channel to the TSE subdomain and describes the page's intended subject. It does **not** prove that the page remains live, that its present content is unchanged, or that it exposes a stable machine-readable contract.

Public references inspected:

- TSE channel profile: `https://t.me/s/tse_co_ir`
- TSE channel post/search permalink: `https://t.me/s/tse_co_ir?before=242`
- TSE listing page named by the post: `https://new.tse.ir/listing.html`
- TSE website named in the channel profile: `https://www.tse.ir/`

## Operational access result

On 30 December 2026, attempts to open the listing URL through the available web inspection path using both HTTPS and HTTP did not return page content. The TSE root site also did not return page content through that inspection path.

This is an **inspection-path access failure**, not proof that the TSE site is offline or that the page is unavailable to a user in Iran. No direct HTTP request, browser session from an Iranian network, API request, or production request was made by Sahamban.

The following properties remain unverified:

| Property | Status |
|---|---|
| TSE publisher reference to the URL | Historically confirmed by the TSE-branded channel post |
| Current page accessibility | Not verified |
| Current HTML/DOM structure | Not inspected |
| Stable JSON/API response | Not established |
| Field names and data types | Not established |
| Pagination and full-market coverage | Not established |
| Treatment of funds, rights, debt, ETFs, suspended and delisted instruments | Not established |
| Classification effective dates and revision history | Not established |
| Update cadence, SLA and completeness guarantee | Not established |

## Secondary lead — not an authoritative contract

A community-maintained GitHub data-source note describes `https://webgw.tse.ir` as a TSE gateway used as a fallback/complement to MarketWatchCash and mentions industry/sub-industry fields. This is a useful technical lead for later investigation, but it is not an official TSE API specification and does not establish authorization, stability, coverage, or historical effective-date semantics.

Reference: `https://github.com/msmahdinejad/iran-bourse-mcp/blob/main/docs/DATA_SOURCES.fa.md`

Do not promote this community description into a production source contract without independent official documentation and controlled verification.

## Decision

Source state:

`OFFICIAL_REFERENCE_DISCOVERED_BUT_NOT_OPERATIONALLY_VERIFIED`

The URL is recorded as a **candidate source only**. Do not:
- configure an automated fetcher or schedule against it;
- claim that it is currently reachable or machine-readable;
- infer an API schema from a historical HTML listing;
- populate the production industry master from secondary aggregators;
- enable peer comparison or trading decisions from this source.

The issuer-reconciliation validator's HTTPS hostname check is only a structural evidence-reference check. An allowed TSE hostname is not an assertion that the current page or its contents have been verified.

## Required acceptance procedure before source activation

A controlled manual browser inspection (preferably from a network that can access the TSE site) must capture the current page without modifying the source response. Preserve the raw response in approved private storage and record:

1. Exact final URL, redirects, TLS/host identity, response status and content type.
2. Page title, retrieval timestamp with timezone, and any source-published update timestamp.
3. The actual field names, types, nullability and sample rows for symbol, instrument/ISIN identifier, issuer name, industry and sub-industry.
4. Pagination, row count, market coverage and instrument-type coverage.
5. Whether the page exposes historical changes or only the latest classification.
6. Whether an official effective-from/effective-to date is supplied, or whether classification changes must be established from separate official notices.
7. SHA-256 of the exact raw response bytes.

Repeat the capture at a later date and compare records. Only after the page structure, coverage and update semantics are verified should an adapter be registered as an active source. Any parser must fail closed on missing identifiers, duplicate ISINs, unknown instrument types, incomplete pagination or unrecognized schema changes.

## Controlled one-shot page probe — added, not yet executed

A separate read-only diagnostic has been added:

- `tools/probe-tse-industry-listing-v1.cjs`
- `tests/tse-industry-official-listing-probe-v1.test.cjs`

Run it manually from a network that can reach the TSE site:

```sh
node tools/probe-tse-industry-listing-v1.cjs
```

The probe is intentionally separate from the MarketWatchCash JSON capture adapter. It performs one GET to the historically referenced listing URL, follows at most three HTTPS redirects within the `tse.ir` domain, enforces a 15-second timeout and a 2 MiB response limit, and sends no cookies or credentials. It does not follow script/API links.

For an HTML response it emits only a sanitized diagnostic: final URL path, status/content type, retrieval time, response hash over fetch-decoded entity-body bytes, cache/ETag/Last-Modified headers, page title/language/canonical URL, table and row counts, table-header labels, same-domain script paths, external script hostnames, and boolean framework/API/industry hints. It never prints or writes raw HTML or row values, and it cannot append to the history ledger.

A successful result is named `OFFICIAL_PAGE_CAPTURED_REVIEW_ONLY`; this is not source authentication, completeness evidence, or permission to ingest. JSON, non-success HTTP responses, invalid UTF-8, oversize bodies, unsafe redirects, timeouts, and network failures remain explicit non-acceptance states. All ingestion, peer, and trading flags remain false.

The probe has not been run against the live TSE site. Its CI tests use mocked responses only. A successful local diagnostic is the next evidence needed to inspect the actual page contract before any parser or official-source adapter is written.

## Historical industry master design constraints

The historical master must be append-only and distinguish three separate times:

- `observedAt`: when Sahamban captured the source;
- `effectiveFrom`: when the exchange says the classification became effective;
- `effectiveTo`: when the exchange says it ceased to apply.

Never substitute `observedAt` for `effectiveFrom`. If an official effective date is absent, store the observation as `EFFECTIVE_DATE_UNVERIFIED`; do not manufacture a historical interval.

Use ISIN/instrument identity as the primary key, not ticker alone. Retain the original symbol, issuer display name, industry code/name, sub-industry code/name, source URL, exact capture hash, source update time, and reviewer decision for each observation. Preserve old records rather than overwriting them. A later snapshot proves that the observed classification changed; it does not, by itself, prove the exact legal effective date of the change.

## Scope and safety

This report is public-source research only. No live TSE/CODAL request, local raw capture, issuer reconciliation, source ingestion, Production deployment, or peer-universe activation was performed. The source remains disabled pending the acceptance procedure above.
