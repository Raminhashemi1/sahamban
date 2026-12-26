# Parallel Fundamental and Candlestick Implementation — 2026-12-26

## Owner decision

On 26 December 2026, the owner explicitly approved starting implementation of the Fundamental Analysis and Daily Candlestick modules in parallel, before all Phase A module determinations are closed. This is an addendum to Issue #318; it does not erase the existing Phase A workstream.

## Fundamental tranche delivered in this branch

- Adds a local-only, deterministic peer-group comparison engine.
- Requires exact issuer identity, valid CODAL evidence schema, matching period start/end, statement basis, currency unit, audit status and assurance conclusion.
- Requires an explicitly dated group industry classification reference plus dated issuer-level industry membership evidence for the target and every peer; each record must match the same scheme, code and classification date. These records remain user-supplied and unverified, must not post-date the analysis as-of date, and must pre-date any market close used for valuation multiples. Financial report publication dates must also be on or before the analysis as-of date. For valuation multiples, both the financial report publication date and industry classification date must strictly pre-date the market quote date; date-only same-day publication evidence is insufficient to establish intraday ordering.
- Calculates unweighted peer medians for available operating margin, net margin, ROE, ROA, leverage, liquidity and cash-flow quality ratios. Every issuer's ratio fields are returned explicitly, with unavailable values represented as null.
- Returns each issuer's calculated ratios and individual P/E/P/B/P/S values alongside source-row references, EPS share-basis provenance, and market-price/share-basis valuation provenance. Per-multiple comparability is explicit; all supplied source claims remain unauthenticated.
- Compares Jalali report/classification dates with Gregorian compact or Jalali market-history dates on a common ordinal timeline. Individual P/E, P/B and P/S values are returned only when issuer-level publication-date, industry-date, quote and share-basis gates pass. A peer median for each multiple is shown only when the target and every peer have a positive, review-ready value for that specific multiple on the same market date and explicit raw/adjusted price basis. P/B and P/S require each issuer's dated share-count basis to declare the same price basis as its market quote. The single-company fundamental review accepts this declaration through the local JSON field and carries it to the quote evidence; it remains user-supplied and unverified; partial peer medians are withheld.
- Never imputes missing values, applies a sector score, calls a multiple cheap/expensive, or estimates intrinsic value.
- Includes a local JSON review panel; no financial file is uploaded or transmitted.

## Candlestick tranche delivered in this branch

- Adds a pure daily OHLCV analysis engine and a local JSON review panel.
- Supports Doji, Hammer, Shooting Star, Bullish/Bearish Engulfing, Morning/Evening Star, Three White Soldiers and Three Black Crows.
- Validates exact symbol/InsCode, date order, OHLC range, integer volume, consistent row price and volume bases, source metadata and full price/volume-basis coverage.
- Preserves explicit no-trade sessions and excludes them from pattern calculations; no sessions are interpolated.
- Adds prior-trend, support/resistance and relative-volume context only when the required lookback is complete.
- Reports next-candle confirmation separately and does not backdate detection.
- All source and basis metadata remains user-supplied/unverified. Pattern alerts and trading signals remain disabled.

## Boundaries

- No live TSETMC/CODAL requests, Worker, D1, Secrets, payment, Checkout, Liara, production or deployment changes.
- No external notification, push, SMS, email, auto-order or buy/sell instruction.
- No intrinsic fair-value model is added; methodology approval and validated source data remain required.
- These local review engines do not authenticate original CODAL documents, industry classifications or OHLCV provider licensing.
- The existing PR #348 35-metric fundamental candidate remains separate and unmerged; this branch is based on current main and does not copy unmerged candidate code.

## Validation

- New Node test suites cover peer comparison constraints and all nine candlestick pattern families, data-quality rejection, no-trade handling, confirmation and alert fail-closed behavior.
- The repository smoke workflow is extended to run the new suites and syntax checks.
- No production acceptance is claimed until CI, source licensing, independent price-basis evidence and owner/device review are complete.
