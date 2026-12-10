# ADR-2026-12-10: Single documented data provider for Sahmino

- Status: Proposed; no runtime changes or deployments authorized by this ADR.
- Date: 2026-12-10
- Decision owner: Sahmino project
- Tracking: GitHub issue #253

## Context

The existing experimental Codal/TSETMC intake depends on direct browser/Worker requests to undocumented or operationally fragile endpoints. The live CODAL probes from CI were not reliable from the runner network, while the TSETMC attachment pilot established transport evidence only and did not establish source-use rights or official REST contract compatibility. Keeping separate scrapers and mirrors creates avoidable operational and provenance risk.

Fundai publishes a versioned Data API v1 and an OpenAPI 3.1 contract. The live OpenAPI document was checked on 2026-12-10 and reports version **1.17.3** (the earlier issue draft cited 1.17.1). Its documented datasets include company identity, raw daily prices, technical indicators, adjustments, index history, market flow, trading state, depth, raw Codal statements, Codal letters, and raw monthly sales.

References:
- https://fundai.ir/developers
- https://fundai.ir/api/data/v1/openapi.json
- https://fundai.ir/enterprise
- https://fundai.ir/regulations

## Decision

Adopt Fundai Data API v1 as the single operational data-provider interface for Sahmino. All provider requests must be made server-side through the existing Worker/server boundary. Do not call provider endpoints from browser JavaScript or Android WebView.

Do not add new direct scraping of:
- cdn.tsetmc.com
- cdn10.tsetmc.com
- search.codal.ir

Keep official CODAL source URLs as provenance references and use original PDFs for independent audit/review classification where needed; the provider's metadata is not a substitute for reading an auditor's report.

## Commercial and operational conditions

The current Fundai OpenAPI and current regulations (document FND-REG-02.4, version 2.15, effective 16 Azar 1405) distinguish commercial market-data use from other datasets:

- Market data explicitly listed in regulations clause 5.7—including company/industry directories and company cards, daily prices (raw and adjusted), price adjustments, technical indicators, candles, intraday flow, index history, whole-market money flow, trading state, order book, order-book history, trades, streams and market watch—may be used commercially in an app or service without a separate contract.
- This permission does **not** permit resale or redistribution of raw market data as a data feed, API, or bulk downloadable file; that requires an enterprise agreement.
- Other datasets under clause 5.8—including financial statements, ratios, monthly reports, CODAL letters, dividends, portfolios and market returns—are for personal/non-commercial use unless Fundai approves a formal enterprise request and separate contract in writing. These datasets remain disabled for commercial product use until that approval and the applicable display, storage, caching and redistribution terms are recorded.
- The provider may change prices and request limits. Read the live free `/datasets/` endpoint for current pricing/caps; do not rely on hard-coded credit costs.
- The API key is equivalent to an account password and must be kept server-side only. It must never appear in client code, localStorage, logs, APKs, CI artifacts or the repository.
- Credit usage must be budgeted, bounded, observable and capped before scheduled polling is enabled. No automatic polling or live requests are authorized yet.
- Self-service fundamentals are limited to 50 distinct companies per Persian month and the latest three years; wider coverage/history requires an enterprise arrangement.
- The provider does not warrant correctness, completeness, timeliness or continuity of the data and does not guarantee uninterrupted API availability. The application must independently validate data and retain provenance; an enterprise SLA, if required, must be agreed separately.
- A sandbox key returns sample data, not verified market evidence. Sandbox access and live acceptance are not yet available because no account/key has been provisioned and no credit budget has been approved.

Therefore:
1. Phase 1 may integrate only the explicitly commercial-free market datasets and must not redistribute raw data as a bulk feed/API/file.
2. Phase 2 fundamental datasets remain disabled for commercial product use until written approval and terms are accepted.
3. No API key may appear in client code, localStorage, logs, APKs, CI artifacts or the repository. Store it only as a server-side secret.
4. Credit usage must be budgeted, bounded, observable and capped before scheduled polling is enabled.
5. The self-service fundamental limits and API terms must be rechecked before production; the provider may change them.

## Data quality contract

Every accepted market-data record must retain:
- provider and dataset/OpenAPI version;
- canonical company slug and exact symbol mapping;
- source timestamp / `meta.updated_at`;
- stale state / `meta.stale`;
- unit and scale (e.g. Rial, million Rial, Rial per share, shares, percent);
- request ID and relevant provider metadata;
- local retrieval time.

Reject data for trading decisions if it is stale, incomplete, mismatched to the exact instrument, missing required timestamps, or has an unknown unit. Do not convert null to zero. A successful HTTP response or a passing software test does not prove that the underlying source value is correct.

For fundamentals:
- Prefer raw statements, raw sales, and letter metadata over provider-computed ratios/TTM.
- Preserve filing version, correction status, publication date, period, standalone/consolidated basis, and source tracing number.
- A Boolean `is_audited` flag or a filing title alone cannot distinguish a full audit from an interim limited review. Read the original auditor's report when classification is ambiguous.
- Reconcile selected rows and units against the official CODAL original before promoting any values into the fundamental evidence gate.
- Maintain `INSUFFICIENT_EVIDENCE` and disabled trading gates until independent verification is complete.

## Rollout plan

### Phase 0 — access and contract
- Obtain a server-side API key and a bounded credit budget.
- Obtain written commercial permission for fundamentals before enabling those datasets.
- Confirm API SLA, rate limits, data freshness, company coverage, historical retention, caching, raw-data redistribution and display terms.
- Recheck the live OpenAPI version and `/datasets/` price/cap metadata before implementation and again before production.

### Phase 1 — market data adapter
- Implement a narrow Worker adapter for company directory, daily prices, technical indicators, adjustments, index history, money flow and trading state. Add order-book/trade routes only when their per-symbol credit costs and polling cadence are explicitly budgeted.
- Add strict OpenAPI-derived response validation, pagination, bounded retries, rate-limit handling, idempotency, ETag/cache handling, stale checks and credit-budget enforcement.
- Run fixture and provider-sandbox tests before a limited read-only live test.
- Do not change the existing portfolio storage, symbols, alert settings or decision outputs during this phase.
- Do not enable scheduled polling or expose raw bulk-data export.

### Phase 2 — fundamentals after written permission
- Enable statements, letters and raw monthly sales only after written commercial approval.
- Test audited annual, unaudited interim, interim limited-review, correction, and consolidated/standalone cases.
- Preserve all available filing versions and independently inspect the original auditor report for ambiguous classifications.
- Feed data into existing local calculation modules only after unit, period, symbol, source and accounting reconciliations pass.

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
- All existing smoke, browser, WebKit, Android, portfolio, risk and indicator tests remain green.
- Fundamental data is independently reconciled against original CODAL documents before use in decision support.
- No release is promoted while any required evidence gate remains open.
