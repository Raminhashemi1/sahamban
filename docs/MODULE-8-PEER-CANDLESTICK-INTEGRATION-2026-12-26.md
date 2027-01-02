# Module 8, Peer Comparison and Candlestick Integration — 2026-12-26

## Integration candidate

- Branch: `integration/module8-peer-candlestick-20261226`
- Base: PR #348 head `ae5b66d6d617896afafbec7568b3ce46b129bcc6`, synchronized with current `main`.
- Scope: preserve the 40-field fundamental evidence catalog and current CODAL/Module 11 asset versions; add the review-only peer-comparison and daily candlestick modules from PR #353.
- This is a draft integration candidate. It is not merged into `main`, deployed, or accepted as a production release.

## Preserved and integrated behavior

1. The 40-field fundamental evidence catalog (source fields, not 40 derived ratios), dated beginning/ending balance evidence, cash-flow checks, and existing multi-period trend analysis are retained from PR #348. EPS uses net income for standalone statements and parent-attributable net income for consolidated statements; it never substitutes one statement basis for the other.
2. P/B and P/S require a dated share-count basis and a separately declared market-quote price basis. Both must be `RAW` or `ADJUSTED` and must match. The UI never copies the share-basis declaration onto market-price evidence and no longer promotes the latest three-mode TSETMC history close to `VERIFIED_MARKET_CLOSE`. Until an independent quote source and its price basis are attested, P/E, P/B and P/S remain unavailable in the fundamental review UI.
3. The peer-comparison engine is included for review, but its UI remains disabled until an owner approves an official, time-aware, reproducible industry-classification source. Each ratio requires at least five eligible peers. ROA and ROE use dated average opening/closing balances; opening-balance dates must equal the financial period start, and period returns are not annualized.
4. The candlestick engine is a local daily-OHLCV review tool with 15 deterministic pattern identifiers: Doji, Hammer, Hanging Man, Shooting Star, Inverted Hammer, bullish/bearish Engulfing, bullish/bearish Harami, Piercing Line, Dark Cloud Cover, Morning Star, Evening Star, Three White Soldiers and Three Black Crows. It reports a qualitative context-completeness status separately from next-candle confirmation; this is not a probability, forecast or expected-return score. The UI now includes Persian pattern explanations, qualitative context-strength labels, trend, prior-20-session support/resistance, relative-volume interpretation and next-candle confirmation, alongside the auditable JSON result. UI asset version is `1.7`. Session finalization is user-declared only; the Tehran trading calendar is not connected. Alerts and trading signals remain disabled.
5. The PWA service-worker cache is `sahamban-static-v150-141`; the fundamental review UI asset is `129.46`; the newer CODAL, trend, decision-gate, and Module 11 assets from PR #348 are preserved.

## Validation scope

The branch workflow runs the repository smoke suite, the fundamental evidence and gate tests, browser-runtime tests, peer-comparison tests, candlestick tests, and the existing application suites. External TSETMC/CODAL probes remain opt-in and are not triggered by push or pull-request CI.

## Acceptance gates still open

- Independent approval and verification of an official industry-classification source before peer output is enabled.
- Independent verification of market-price basis and source provenance; user-entered declarations remain unverified.
- An authenticated Tehran trading calendar and independently finalized daily sessions before any production session-status claim.
- Licensing/provenance validation for OHLCV data.
- Owner review of the integrated diff and successful exact-head CI before merge or PWA publication.


## Integrated quote-evidence correction — 2026-12-26

The focused correction from PR #355 has been ported into this consolidated candidate so that the integration branch cannot reintroduce the unsafe valuation behavior:

- Three-mode TSETMC history remains technical-review input and is no longer synthesized into `VERIFIED_MARKET_CLOSE` for the fundamental gate.
- The UI no longer sets `asOfDate` equal to the latest history date; P/E, P/B and P/S stay withheld until independent quote-source and RAW/ADJUSTED price-basis evidence is available.
- The UI explains why the market multiples are unavailable.
- A browser-level regression verifies that the fundamental gate receives neither `marketPriceEvidence` nor `asOfDate` from three-mode history.
- Asset/cache versions are `decision-support-ui-v129.js?v=129.37` and `sahamban-static-v150-121`.


## Peer ratio-basis consistency correction — 2026-12-26

The peer-comparison methodology description now matches the evidence engine: ROA uses total net income divided by average opening/closing total assets; standalone ROE uses total net income divided by average opening/closing equity; consolidated ROE uses parent-attributable net income divided by average opening/closing parent equity. Opening-balance evidence must be dated exactly to `period_start`. A peer regression test now verifies the average-balance arithmetic is carried through to the target ratios and peer comparison metrics. No ending-balance shortcut or annualization is used.

 
## Candlestick provenance timestamp hardening — 2026-12-26

The daily OHLCV review engine now requires `sourceEvidence.retrievedAt` to be an ISO-8601 timestamp with an explicit timezone (`Z` or numeric offset). Timezone-free local timestamps and invalid calendar dates fail closed as incomplete source metadata. This only validates timestamp syntax; source identity, URL ownership, content hash correctness, OHLCV licensing and data authenticity remain unverified and alerts/signals remain disabled.

## Directional-efficiency refinement — 2026-12-27

- Trend context now requires both the existing minimum net-change threshold and a minimum directional-efficiency ratio: absolute close-to-close net displacement divided by the sum of absolute close-to-close movements over the prior lookback.
- Default directional-efficiency threshold is 0.35; the configurable range is 0.10–1.00. Choppy paths no longer qualify as UP/DOWN context solely because the first and last closes differ.
- The result exposes the ratio and threshold in the prior-trend evidence; the Persian summary labels it as a path-efficiency measure, not a probability or success score.
- Candlestick rule version is 1.4.0; engine asset is 1.8, UI asset is 1.5, and PWA static cache is 133.
- The change remains deterministic and review-only. It does not authenticate OHLCV data, verify Tehran session finalization or price/volume basis, enable alerts, or generate trading signals.

## Inverted-hammer pattern addition — 2026-12-27

- Added the bullish Inverted Hammer as the fifteenth deterministic daily-candlestick pattern. It is recognized only after a qualifying prior downtrend, with a long upper shadow and a short lower shadow; the same geometry after an uptrend remains a Shooting Star, not an Inverted Hammer.
- Added Persian UI explanation and positive/negative-context regression coverage.
- Candlestick rule version is 1.5.0; engine asset is 1.9, UI asset is 1.6, and PWA static cache is 134.
- Pattern detection remains review-only; a next-candle confirmation is reported separately and never enables alerts or trading signals.

## DuPont ROE decomposition — 2026-12-27

- Added a three-factor DuPont decomposition: profit margin × asset turnover × equity multiplier, using opening/closing average balance-sheet values dated to the reporting-period start.
- Standalone statements use net income, revenue, average total assets and average total equity. Consolidated statements use parent-attributable net income and average parent-attributable equity with consolidated revenue/assets, so the product reconciles to parent-attributable ROE. The consolidated equity multiplier is explicitly identified as parent-attributable, not the conventional total-equity leverage multiplier.
- The engine reports direct ROE, DuPont-implied ROE and the reconciliation difference. Missing opening balances, unsupported statement basis, or non-positive denominators withhold the affected component; no annualization is performed.
- The Persian fundamental-review UI displays all three components, reconciliation and missing evidence.
- Evidence engine asset is 150.19; decision-support UI asset is 129.44; PWA static cache is 135. The feature remains review-only and does not authorize an investment decision.

## Working-capital cycle extension — 2026-12-27

The fundamental evidence contract now carries a 40th metric, `beginning_inventories`, with an exact `period_start` measurement date. The existing closing `inventories` amount is used for DIO only when its explicit measurement date equals `period_end`. DIO and the DSO + DIO − DPO cash-conversion-cycle proxy are displayed only with the required evidence; the UI preserves the proxy limitations. Intake, audit review and calculation allowlists are kept in set parity. This extension does not authenticate CODAL origin or authorize valuation/trading decisions.

## Price/volume basis provenance retention — 2026-12-27

The candlestick engine now retains the validated user-supplied price-basis and volume-basis references and their normalized coverage dates in the review result. The Persian summary exposes both references and coverage windows. References are bounded to 240 characters and array-shaped evidence objects are rejected.

This improves traceability only: both evidence objects remain `UNVERIFIED_USER_SUPPLIED`; no source authenticity, licence, price/volume adjustment basis, or Tehran trading-calendar status is inferred. Pattern rules are unchanged (`RULE_VERSION=1.5.0`). Engine asset is `1.10`, UI asset is `1.7`, and static cache is `sahamban-static-v150-141`.


## Industry-classification source assessment — 2026-12-30

### Evidence reviewed

| Candidate | What is established | What is not established | Decision |
|---|---|---|---|
| `https://new.tse.ir/listing.html` | A Tehran Securities Exchange-branded Telegram post dated 2019-01-15 links to this page specifically for company information by industry and symbol. | The page was not retrievable in the 2026-12-30 review. Current schema, update timestamp, coverage, instrument/issuer identifiers and historical classification changes are unknown. | Primary official-source lead; not yet operationally verified. |
| `https://webgw.tse.ir/InstrumentProvider/api/v1/MarketWatch/MarketWatchCash/fa` | The host is under the TSE domain. Community-maintained endpoint notes describe it as a gateway used by `tse.ir` and show `Items` rows with `instrumentId` (ISIN), symbol/company display names, market metadata, and parent/sub-industry IDs and labels. One captured sample reports 533 rows; another independent project reports 582 shares in its own capture. | These are community observations, not an official API contract. The endpoint was not fetched by Sahamban in this review. The community documentation reports no SLA and says server access is restricted to Iranian IPs. The two observed counts are not a coverage guarantee and may reflect different capture times/filters. No explicit legal-issuer ID, ordinary-share allowlist, classification effective date, or historical membership is established. | Candidate for offline normalization and controlled read-only verification only; NOT APPROVED for peer eligibility. |
| `https://cdn.tsetmc.com/api/ClosingPrice/GetMarketWatch` plus `/StaticData/GetStaticData` | A third-party implementation documents `insID`, `insCode`, and a `csv` sector code, with static `IndustrialGroup` names. Sahamban already has a separate TSETMC public-HTTPS integration for market history. | The CDN surface is undocumented and was not live-verified for classification in this review. A sector code from this feed does not independently establish a sub-industry or legal issuer identity. | Secondary cross-check only; never silently promote to the authoritative classification record. |
| Third-party aggregators / exported lists | Useful for discovering missing symbols, possible naming differences and discrepancies. | They are not the exchange's primary source and may have their own coverage, mapping and update delays. | Discovery / discrepancy checks only; excluded from authoritative ingestion. |

The official-channel pointer establishes the existence of an official-source lead, not that the linked page is currently live or that any third-party captured API response is endorsed by the exchange. No successful live request to either TSE endpoint is claimed in this review.

### Data contract required before activation

1. **Instrument identity is not issuer identity.** Preserve the exact exchange instrument identifier (candidate gateway key: `instrumentId`) separately from the normalized trading symbol and legal issuer. Never join records by symbol alone. A gateway-to-TSETMC crosswalk may use exact `instrumentId` ↔ `insID` equality only after a live, multi-symbol verification; fuzzy symbol/name matching is discovery-only.
2. **Security-type allowlist.** Validate the gateway's market and security-type fields against live examples and the official listing page. Ordinary shares only may enter the peer universe. Rights, funds/ETFs, debt, options, futures, commodities and non-equity instruments must be excluded. Do not assume the observed `securitiesid=O` and `marketid=20/30` values are a complete allowlist until confirmed against official current documentation or a sufficiently broad direct sample.
3. **Classification hierarchy stays explicit.** Store parent industry ID/name and sub-industry ID/name separately. Direct peers must match the same classification scheme, hierarchy level, exact code and snapshot date. Never mix a parent-industry cohort with a sub-industry cohort. If the sub-industry cohort has fewer than five eligible peers, report insufficient coverage; any separately labelled parent-industry comparison would require a distinct owner-approved methodology.
4. **Point-in-time integrity.** Record `retrievedAt` (timezone-aware), `sourceUpdatedAt` when supplied, source URL, adapter version, response SHA-256, instrument identifier, market/security type, classification IDs and labels. A current snapshot must not be backdated to a prior reporting or quote date. Historical membership requires archived official snapshots or explicit official effective dates; otherwise it is unknown.
5. **Issuer cross-check.** Reconcile symbol and issuer name against the relevant CODAL publisher / original issuer disclosure. A market-watch label alone does not prove that the financial report belongs to the same legal entity. Consolidated subsidiaries and parent companies must not be collapsed into one issuer.
6. **Fail-closed change handling.** Missing IDs/names, malformed JSON, duplicate instrument IDs, conflicting duplicate symbols, null classifications, unsupported security types, changed codes, stale snapshots and source disagreement must produce a withheld/needs-review state, never a guessed industry.
7. **Valuation timing.** The current peer engine requires classification evidence to strictly pre-date the quote date for valuation multiples. A same-day date-only snapshot does not prove intraday ordering and must keep P/E, P/B and P/S peer comparison withheld. Ratio-only peer medians remain descriptive review outputs and still require the exact matching classification snapshot and financial-evidence gates.

### Required acceptance tests

- Directly fetch the official listing page and candidate gateway from the approved server-side environment; save only sanitized metadata and a response hash in the private evidence route, not raw market payloads in public CI artifacts.
- Validate response schema, non-empty coverage, retrieval timestamp, duplicate handling, security-type filtering, exact instrument crosswalk and parent/sub-industry hierarchy.
- Cross-check a stratified sample across multiple industries and both equity markets against the official listing page and CODAL issuer identity. No target symbol is selected by this work; owner selection remains required.
- Repeat on at least two distinct trading dates and record code/name changes. Do not infer historical effective dates from first-observed dates.
- Add deterministic fixture tests for missing/duplicate IDs, duplicate symbols, unsupported securities, null/mismatched industry IDs, stale snapshots, changed classifications and same-day quote timing.
- Keep the peer UI disabled and the engine's `USER_SUPPLIED_UNVERIFIED` status unchanged until the owner accepts the source, schema, coverage, hierarchy and historical limitations.

### Current implementation boundary

No classification adapter, browser fetch, Worker/D1 write, secret, production setting, or peer-UI activation was made. Existing peer comparison continues to treat all supplied classification records as `USER_SUPPLIED_UNVERIFIED`; the five-peer threshold does not authenticate the classification source. This document records a source assessment and an acceptance plan, not a successful live integration.


## Offline TSE industry adapter — 2026-12-30

### Scope implemented

- Added `tse-industry-classification-v1.js`, a pure offline normalizer for the community-documented `MarketWatchCash` response envelope (`Items`).
- Added `tests/tse-industry-classification-v1.test.cjs` and wired its test plus `node --check` into the existing branch-local smoke workflow.
- No network, browser fetch, local storage, IndexedDB, Worker, D1, Secrets, PWA registration, HTML script tag, or UI activation was added. The adapter is not loaded by the application.
- The adapter requires the exact HTTPS endpoint URL, a timezone-aware retrieval timestamp, and a 64-hex SHA-256 field supplied by the caller. It validates the hash's format only; it does not calculate or authenticate the digest.
- It preserves instrument ISIN separately from symbol and company display name; parent industry and sub-industry IDs/labels remain separate. Numeric identifiers must be safe integers; wrapper objects are accepted only in the explicit `{value, state}` shape.
- Duplicate exact instrument IDs invalidate the whole snapshot. Invalid rows are returned as rejection codes; any partial snapshot is explicitly marked `PARTIAL_NEEDS_REVIEW`. Duplicate display symbols are flagged without merging instruments.
- Every record remains `peerEligible: false`. No `asOfDate` is emitted. Observation time is not treated as an effective date or proof of historical membership. Legal issuer identity and ordinary-share/security-type eligibility remain unverified.

### Source and coverage caveats

The public community repository `BabakEslami/tse-market-data` describes `webgw.tse.ir` as a gateway observed through the official site's browser traffic, but explicitly states that its documentation is unofficial, has no SLA, and may change. It also reports server-side access limitations to Iranian IP addresses. Its documented MarketWatchCash capture reports 533 items. A separate community project, `msmahdinejad/iran-bourse-mcp`, reports 582 shares in its own observation. These counts are evidence of differing captures, not a guaranteed universe or proof of completeness. References:
- `https://github.com/BabakEslami/tse-market-data`
- `https://github.com/BabakEslami/tse-market-data/blob/main/ENDPOINTS.md`
- `https://github.com/msmahdinejad/iran-bourse-mcp/blob/main/docs/DATA_SOURCES.fa.md`

### Acceptance boundary

This commit adds only a deterministic offline parser and synthetic tests. It does not establish that the current live endpoint matches the captured contract, that all ordinary shares are present, that the displayed company name is a legal issuer identifier, that market-type fields are an adequate security allowlist, or that the classification was effective on any historical date. The adapter output must not be passed into the peer engine as verified membership. Owner approval, an authorized live read-only capture from an allowed network, issuer/CODAL reconciliation, multi-date snapshots, security-type validation, and an independently reviewed effective-date policy remain mandatory before peer comparison can be enabled.


## Local TSE capture audit CLI — 2026-12-30

### Tool

Added `tools/audit-tse-industry-capture-v1.cjs`. It accepts a locally saved UTF-8 JSON response body, requires an explicit timezone-aware `--retrieved-at`, optionally accepts `--source-updated-at`, computes SHA-256 from the exact input bytes, and passes that digest into the existing offline adapter.

The CLI:
- reads only a regular, non-symlink local file, with a 16 MiB maximum;
- rejects empty files, oversized files, malformed UTF-8 and malformed JSON;
- never calls a network endpoint, browser API, storage API or application persistence layer;
- never modifies, copies, deletes, or echoes the raw response envelope;
- writes a normalized audit report to stdout, including byte length, digest, supplied observation time and explicit unverified acceptance gates;
- does not authenticate TLS/HTTP origin, verify an HTTP status or headers, recompute a source-provided digest, prove issuer identity, classify ordinary-share eligibility, or establish historical effective dates.

### Operator procedure

1. From an authorized network and permitted access path, save the **response body only** for the exact MarketWatchCash URL as a UTF-8 JSON file. Do not put the raw capture in this public repository, GitHub Actions artifacts, issue comments, or a public PR.
2. Keep the raw file in an approved private evidence location. Record the actual retrieval time with an explicit Tehran offset (or UTC); do not substitute the file modification time or invent a source update timestamp.
3. Run the local audit from the repository root:

```sh
node tools/audit-tse-industry-capture-v1.cjs \
  --input /secure/private/MarketWatchCash.json \
  --retrieved-at 2026-12-30T12:30:00+03:30
```

If the source response itself explicitly provides a trustworthy update timestamp, add `--source-updated-at <ISO-8601-with-timezone>`. Do not infer this field from a browser capture time.

4. Redirect stdout only to an approved private location if a persistent report is required:

```sh
node tools/audit-tse-industry-capture-v1.cjs \
  --input /secure/private/MarketWatchCash.json \
  --retrieved-at 2026-12-30T12:30:00+03:30 \
  > /secure/private/MarketWatchCash.audit.json
```

The CLI does not create the output file itself; shell redirection is an operator action. Keep both raw input and normalized report private.

### Exit codes and acceptance

- `0`: all rows normalized into `NORMALIZED_REVIEW_ONLY`; this is not source or issuer approval.
- `1`: partial rows or duplicate display-symbol collisions; manual reconciliation required.
- `2`: invalid arguments/file/size/UTF-8/JSON/provenance or invalid snapshot.

The output hard-codes `sourceAuthenticated=false`, `issuerIdentityVerified=false`, `ordinaryShareEligibilityVerified=false`, `classificationEffectiveDateVerified=false`, `peerUniverseEligible=false`, and `tradingSignalsEnabled=false`. A successful CLI exit is only a local integrity/normalization result. The operator must independently verify capture origin/status, then reconcile instrument ISIN to the correct legal CODAL publisher and official security type. The tool is not a live-ingestion service and must not be wired into the browser or CI as a market-data fetcher.

### Regression coverage

Added `tests/tse-industry-capture-audit-v1.test.cjs` and wired it into the smoke workflow. Tests cover exact-byte SHA-256, strict UTF-8/JSON parsing, input-size limits, required timestamp metadata, partial/collision exit codes, no raw-envelope echo, symlink/directory rejection, no input mutation, and the absence of network/storage/persistence operations.


## Issuer identity and ordinary-share reconciliation — 2026-12-30

Added `tse-issuer-reconciliation-v1.js`, `tests/tse-issuer-reconciliation-v1.test.cjs`, and `docs/TSE-ISSUER-RECONCILIATION-V1.md`.

The validator checks one reconciliation record against one normalized snapshot row using exact ISIN, symbol, feed issuer name, industry code, and sub-industry code matches. It requires a legal issuer name, an 11-digit issuer-identifier format, a classification-as-of date, four distinct evidence classes (CODAL issuer disclosure, TSE instrument profile, security type, and industry classification), HTTPS references on per-kind hostname allowlists, and one or two timezone-aware reviewer attestations.

The validator is deliberately offline: it does not fetch URLs, verify document contents, authenticate reviewer identities, check the national identifier checksum or registry, prove ordinary-share status, or establish official historical effective dates. The two-reviewer state means two distinct caller-supplied reviewer IDs, not two authenticated people. The allowlist arrays are immutable and input counts/URL lengths are bounded.

Statuses are review workflow states only: `READY_FOR_SECOND_REVIEW` or `MANUAL_ATTESTATION_COMPLETE_PENDING_ALLOWLIST` do not make a security eligible. All machine assurance flags for issuer identity, ordinary-share eligibility, classification effective date, peer inclusion, and trading signals remain false. Non-ordinary instrument types are excluded. Symbol collisions remain explicitly warned while ISIN remains the matching key.

The new test suite is wired into the smoke workflow alongside the capture audit and industry adapter tests. No real issuer reconciliation or live evidence lookup has been performed; this is a fail-closed review framework awaiting a private real capture and official evidence.
