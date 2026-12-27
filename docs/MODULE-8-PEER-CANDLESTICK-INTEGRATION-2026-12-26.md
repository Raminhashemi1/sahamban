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
