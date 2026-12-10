# ADR-2026-12-10: Single documented data provider for Sahmino

- Status: Proposed; no runtime changes or deployments authorized by this ADR.
- Date: 2026-12-10
- Decision owner: Sahmino project
- Tracking: GitHub issue #253

## Context

The existing experimental Codal/TSETMC intake depends on direct browser/Worker requests to undocumented or operationally fragile endpoints. The live CODAL probes from CI were not reliable from the runner network, while the TSETMC attachment pilot established transport evidence only and did not establish source-use rights or official REST contract compatibility. Keeping separate scrapers and mirrors creates avoidable operational and provenance risk.

Fundai publishes a versioned Data API v1 and an OpenAPI 3.1 contract. Its published documentation describes company identity, raw daily prices, technical indicators, adjustments, index history, market flow, trading state, depth, raw Codal statements, Codal letters, and raw monthly sales.

References:
- https://fundai.ir/developers
- https://fundai.ir/api/data/v1/openapi.json
- https://fundai.ir/enterprise

## Decision

Adopt Fundai Data API v1 as the single operational data-provider interface for Sahmino. All provider requests must be made server-side through the existing Worker/server boundary. Do not call provider endpoints from browser JavaScript or Android WebView.

Do not add new direct scraping of:
- cdn.tsetmc.com
- cdn10.tsetmc.com
- search.codal.ir

Keep official CODAL source URLs as provenance references and use original PDFs for independent audit/review classification where needed; the provider's metadata is not a substitute for reading an auditor's report.

## Commercial and operational conditions

The provider's OpenAPI states that market datasets including prices, technical indicators, adjustments, index history, money flow, trading state, depth, trades, streams, and market watch are permitted for commercial use without a separate agreement. It also states that the other datasets, including Codal statements and letters, are for personal use unless the customer makes a formal enterprise request and receives written approval.

Therefore:
1. Phase 1 may integrate only the explicitly commercial-free market datasets.
2. Phase 2 fundamental datasets remain disabled for commercial product use until written approval and terms covering display, storage, caching, and redistribution are recorded.
3. No API key may appear in client code, localStorage, logs, APKs, or the repository. Store it only as a server-side secret.
4. Credit usage must be budgeted, bounded, observable, and capped before scheduled polling is enabled.
5. The self-service documentation describes a limit of 50 fundamental-data companies per month and three years of history; broader coverage/history requires an enterprise arrangement. Reconfirm these limits and terms in writing before production.

## Data quality contract

Every accepted market-data record must retain:
- provider and dataset version;
- canonical company slug and exact symbol mapping;
- source timestamp / meta.updated_at;
- stale state / meta.stale;
- unit and scale (e.g. Rial, million Rial, Rial per share, shares, percent);
- request ID and relevant provider metadata;
- local retrieval time.

Reject data for trading decisions if it is stale, incomplete, mismatched to the exact instrument, missing required timestamps, or has an unknown unit. Do not convert null to zero.

For fundamentals:
- Prefer raw statements, raw sales, and letter metadata over provider-computed ratios/TTM.
- Preserve filing version, correction status, publication date, period, standalone/consolidated basis, and source tracing number.
- A Boolean is_audited flag or a filing title alone cannot distinguish a full audit from an interim limited review. Read the original auditor's report when classification is ambiguous.
- Reconcile selected rows and units against the official CODAL original before promoting any values into the fundamental evidence gate.
- Maintain INSUFFICIENT_EVIDENCE and disabled trading gates until independent verification is complete.

## Rollout plan

### Phase 0 — access and contract
- Obtain a server-side API key and a bounded credit budget.
- Obtain written commercial permission for fundamentals before enabling those datasets.
- Confirm API SLA, rate limits, data freshness, company coverage, historical retention, caching, and redistribution terms.

### Phase 1 — market data adapter
- Implement a narrow Worker adapter for company directory, daily prices, technical indicators, adjustments, index history, money flow, and trading state.
- Add strict OpenAPI-derived response validation, pagination, bounded retries, rate-limit handling, idempotency, ETag/cache handling, stale checks, and credit budget enforcement.
- Run fixture and provider-sandbox tests before a limited read-only live test.
- Do not change the existing portfolio storage, symbols, alert settings, or decision outputs during this phase.

### Phase 2 — fundamentals adapter
- Enable statements, letters, and raw monthly sales only after written commercial approval.
- Test audited annual, unaudited interim, interim limited-review, correction, and consolidated/standalone cases.
- Preserve all available filing versions and independently inspect the original auditor report for ambiguous classifications.
- Feed data into existing local calculation modules only after unit, period, symbol, source, and accounting reconciliations pass.

### Phase 3 — decision-support integration
- Integrate fundamental evidence with technical indicators and portfolio analysis only after both source adapters pass acceptance.
- Any stale or incomplete required input blocks a buy/sell recommendation and trading alert.
- Keep Android release and production deployment behind existing acceptance gates.

## Non-goals

- No auto-trading or broker order placement.
- No migration, deletion, or rewriting of user portfolio data.
- No new production deployment as part of this ADR.
- No claim that a passing software test proves the provider's underlying source is correct.

## Acceptance criteria

- Written terms and server-side credentials are recorded securely.
- Provider OpenAPI schema and representative responses are contract-tested.
- Credit caps and stale-data behavior are tested.
- All existing smoke, browser, WebKit, Android, portfolio, risk, and indicator tests remain green.
- Fundamental data is independently reconciled against original CODAL documents before use in decision support.
- No release is promoted while any required evidence gate remains open.
