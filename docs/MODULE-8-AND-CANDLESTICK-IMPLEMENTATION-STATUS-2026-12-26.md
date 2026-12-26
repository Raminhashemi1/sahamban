# Parallel Fundamental and Candlestick Implementation — 2026-12-26

## Owner decision

On 26 December 2026, the owner explicitly approved starting implementation of the Fundamental Analysis and Daily Candlestick modules in parallel, before all Phase A module determinations are closed. This is an addendum to Issue #318; it does not erase the existing Phase A workstream.

## Fundamental tranche delivered in this branch

- Adds a local-only, deterministic peer-group comparison engine.
- Requires exact issuer identity, valid CODAL evidence schema, matching period start/end, statement basis, currency unit, audit status and assurance conclusion.
- Requires an explicitly dated group industry classification reference plus dated issuer-level industry membership evidence for the target and every peer; each record must match the same scheme, code and classification date. These records remain user-supplied and unverified, must not post-date the analysis as-of date, and must pre-date any market close used for valuation multiples. Financial report publication dates must also be on or before the analysis as-of date. For valuation multiples, both the financial report publication date and industry classification date must strictly pre-date the market quote date; date-only same-day publication evidence is insufficient to establish intraday ordering.
- The engine requires at least five eligible peers and at least five eligible observations for each ratio median. The product panel is intentionally disabled until the owner approves an official, time-aware, reproducible industry-classification source; no peer median, ranking or peer valuation multiple is displayed while that source gate is open.
- The local engine retains validation and regression coverage for issuer-level ratios and valuation inputs, but its product UI is disabled pending source approval. User-supplied industry classifications and CODAL metadata are not authenticated.
- The single-company fundamental UI no longer copies `valuationShareBasis.priceBasis` into market-price evidence. The current three-mode TSETMC bridge does not independently attest a selected RAW/ADJUSTED quote basis, so the UI does not construct market-price evidence for valuation; P/E, P/B and P/S remain unavailable until independent quote-basis evidence is connected. Share-count basis and quote basis remain separate.
- Never imputes missing values, applies a sector score, calls a multiple cheap/expensive, or estimates intrinsic value.
- Includes a local JSON review panel; no financial file is uploaded or transmitted.

## Candlestick tranche delivered in this branch

- Adds a pure daily OHLCV analysis engine and a local JSON review panel.
- Supports Doji, Hammer, Shooting Star, Bullish/Bearish Engulfing, Morning/Evening Star, Three White Soldiers and Three Black Crows.
- Validates exact symbol/InsCode, date order, OHLC range, integer volume, consistent row price and volume bases, source metadata and full price/volume-basis coverage.
- Preserves explicit no-trade sessions and excludes them from pattern calculations; no sessions are interpolated.
- Adds prior-trend, support/resistance and relative-volume context only when the required lookback is complete.
- Reports next-candle confirmation separately and does not backdate detection.
- All source and basis metadata remains user-supplied/unverified. `sessionFinalized` is only a user declaration (`FINALIZED_AS_DECLARED_BY_INPUT`); no Tehran trading calendar or independent session-finalization evidence is connected. Pattern alerts and trading signals remain disabled.

## Boundaries

- No live TSETMC/CODAL requests, Worker, D1, Secrets, payment, Checkout, Liara, production or deployment changes.
- No external notification, push, SMS, email, auto-order or buy/sell instruction.
- No intrinsic fair-value model is added; methodology approval and validated source data remain required.
- These local review engines do not authenticate original CODAL documents, industry classifications or OHLCV provider licensing. Peer comparison remains disabled in the product until official time-aware classification-source approval; no peer median is displayed. Price-basis claims are not inferred from share-count inputs.
- The existing PR #348 35-metric fundamental candidate remains separate and unmerged; this branch is based on current main and does not copy unmerged candidate code.

## Validation

- New Node test suites cover peer comparison constraints and all nine candlestick pattern families, data-quality rejection, no-trade handling, confirmation and alert fail-closed behavior.
- The repository smoke workflow is extended to run the new suites and syntax checks.
- No production acceptance is claimed until CI, source licensing, independent price-basis evidence and owner/device review are complete.
