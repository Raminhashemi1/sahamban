# Daily Candlestick Analysis — Design Preparation Baseline (2026-12-26)

## Status and scope boundary

**Status: DESIGN PREPARATION ONLY. No candlestick implementation, live market request, PWA change, Worker/D1 change, or deployment is included in this document.**

This note records what can be prepared without depending on the scheduled Module 11 live capture. Issue #318 remains the controlling execution order: Phase A (determine all 16 existing modules), then Phase B (complete fundamental analysis), then Phase C (daily candlestick analysis). This document does not reorder those phases and does not create a new numbered module.

Approved product scope:
- Daily candles only.
- Alerts inside the application only.
- No Push, SMS, email, external notification, auto-order, or automatic buy/sell instruction.
- A candlestick pattern by itself is not a trading signal.

## Main-branch reuse audit

Reviewed against main SHA `327ddd92da8fce213db8b56651ab7f01e11e7b7b`.

| Existing component | What it provides | Why it is not yet a candlestick pipeline |
|---|---|---|
| `market-data-quality-v1.js` | Jalali/Gregorian date normalization, duplicate-date checks, and `normalizeDailyHistory`. | The normalized daily-history contract currently returns date/close only. Its InsCode check is conditional when a row contains an InsCode; a candle pipeline must require exact symbol and InsCode identity on every accepted row. |
| `market-history-xlsx-v1.js` | Parses TSE Database spreadsheet rows with open/high/low/last/close, volume, trade count, date ordering, and basic price-range checks. | Output is explicitly `TSEDB_XLSX_HISTORY_PARSED_UNVERIFIED`; the parser checks symbol-column consistency but does not authenticate the publisher, prove a licensed feed, or establish an approved adjusted-price basis. It is useful for offline fixture/import research only. |
| `tse-client-three-mode-adapter-v161.js` | Normalizes caller-supplied TSE-client history in raw/capital-only/total-return close modes. | It handles date/close arrays, not OHLCV. It explicitly returns `providerAuthenticated=false`, `entryEligible=false`, and `tradingSignalsEnabled=false`; request metadata is caller-asserted. |
| `price-basis-attestor-v1.js` | Fail-closed review of historical price-basis evidence tied to instrument identity, CODAL documents, and TSETMC corporate-action streams. | Its current series contract is close-price based. It is not a source of daily OHLCV and does not automatically attest open/high/low/volume. Reuse must be limited to a separately reviewed basis-evidence gate. |
| `market-freshness-v111.js` | Tehran-session and last-trade freshness classification for live quotes. | A daily candle needs a distinct finalized-session/complete-candle rule; intraday quote freshness is not proof that the daily bar is complete. |
| Module 14 price-alert path in `app.js` | Existing in-app price-alert interaction and status handling. | It is not a candlestick pattern engine or a deduplicated pattern-alert ledger. Audit for safe shared UI reuse before adding any new alert surface. |

No standalone candlestick engine, candlestick UI module, or candlestick-specific test suite was found in the current main tree. Do not duplicate the existing market-date, symbol, price-basis, or alert infrastructure.

## Required daily OHLCV evidence contract

Before any pattern can be displayed as verified, each accepted candle must bind to:

- Exact normalized symbol, market, and string InsCode/security identifier.
- Trading date in the Tehran market calendar; never infer a trading day from a calendar-day sequence.
- Open, high, low, close, and volume, with explicit currency/scale and source.
- Source identifier/URL, retrieval timestamp, and source-document or response fingerprint where available.
- Price basis explicitly declared as raw or adjusted, with the supporting corporate-action evidence/version.
- Session state explicitly marked finalized; an intraday/incomplete current-day candle cannot trigger a daily pattern alert.

Minimum validation:
1. All OHLC values are finite and positive for a traded session.
2. `low <= min(open, close) <= max(open, close) <= high`.
3. Volume is a non-negative integer; zero-volume/no-trade rows must be explicitly classified and excluded from pattern calculations unless the source contract defines their OHLC semantics.
4. Dates are valid, unique, strictly ordered after normalization, and belong to the selected instrument.
5. Every row has the same exact symbol/InsCode and the same price basis; mixed instruments or mixed raw/adjusted series fail closed.
6. Missing sessions are not interpolated. The official trading calendar and no-trade-day semantics must be preserved.
7. Corporate actions, symbol changes, and instrument-code changes must not be silently bridged across the series.
8. Missing, stale, conflicting, or unlicensed source evidence returns an unverified/insufficient status and suppresses actionable alerts.

## Pattern engine — proposed first tranche

Implement as a pure, deterministic, versioned engine only after the Phase C gate opens. It should consume validated, finalized daily OHLCV and must not fetch network data itself.

Initial pattern coverage from the approved roadmap:
- Doji
- Hammer
- Shooting Star
- Bullish and Bearish Engulfing
- Morning Star and Evening Star
- Three White Soldiers and Three Black Crows

Pattern definitions must explicitly specify body size, upper/lower shadow, candle range, prior-candle relationship, and any gap requirement. Thresholds should be configurable/versioned and tested against canonical positive and near-miss fixtures; do not hard-code a numeric probability or imply statistical confidence without calibration.

A pattern result should contain:
- Pattern identifier and rule-version.
- Exact symbol/InsCode and candle date.
- Input price basis and source/retrieval metadata.
- Pattern geometry measurements and satisfied/failed conditions.
- Prior trend context, nearby support/resistance context, relative-volume context, and whether a later closed candle confirms or invalidates it.
- Qualitative evidence grade with explicit opposing factors; no probability percentage without out-of-sample calibration.

## Context and false-positive controls

- Determine prior trend from a documented lookback and avoid using future bars.
- Support/resistance must be derived only from observations available on or before the pattern date.
- Relative volume requires a valid, same-basis lookback and must disclose when volume is missing or unreliable.
- A next-candle confirmation is a later observation; it must never be used to backdate the original detection timestamp.
- Alerts are emitted only after the daily session is finalized and all identity, source, basis, and history checks pass.
- A duplicate key of instrument + pattern + trading date + rule-version must not create repeated alerts.

## Backtest and acceptance requirements

Before enabling alerts:
- Use chronological train/validation/out-of-sample partitions; never random-shuffle time series.
- Prevent look-ahead bias, survivorship bias, and corporate-action leakage.
- Include trading fees, market price limits, liquidity constraints, and realistic execution assumptions.
- Report precision/recall or false-alert rate on an untouched out-of-sample period; do not claim profitability from pattern recognition alone.
- Keep fixture tests separate from market-source validation and physical-device acceptance.

Required regression cases:
- One canonical fixture per supported pattern and near-miss fixtures.
- Invalid OHLC ordering, non-finite/zero prices, negative/fractional volume, duplicate/out-of-order dates, missing history, and conflicting date calendars.
- Missing or mismatched symbol/InsCode, mixed price basis, unresolved corporate action, unverified source, and incomplete current-day candle.
- Insufficient lookback for trend/support/resistance/relative volume.
- No duplicate alert for the same instrument/pattern/date/rule-version.
- No external notification path and no buy/sell signal from a pattern-only result.

## Owner/source gates before implementation

1. Owner-approved daily OHLCV provider with documented terms and permission for in-app use/redistribution. The currently observed TSETMC API may be used for development-only technical validation until its stability and commercial-use permission are documented; it is not presumed licensed for production.
2. Approved raw-versus-adjusted price-basis policy and corporate-action evidence source.
3. Approved Tehran trading calendar and explicit treatment of no-trade sessions and instrument-code changes.
4. Confirmation that alerts remain in-app only; no external notification channels are added.
5. Phase A closure and Phase B fundamental-analysis completion per Issue #318 before Phase C implementation begins.

## Explicit non-goals

- No live TSETMC/CODAL request or network probe.
- No new market-data provider integration.
- No price-history rewrite or automatic adjustment.
- No Worker, D1, Secrets, user portfolio, payment, Checkout, or Production change.
- No automatic order placement, buy/sell recommendation, or standalone trading signal.
- No candlestick implementation or PWA asset publication in this preparation PR.

## Evidence references

- Project execution order and approved Phase A/B/C sequence: Issue #318.
- Daily candle and in-app alert requirements: `ROADMAP-NEW-FEATURES-2026-12-03.md`.
- Existing price-basis limitations: `price-basis-attestor-v1.js` and `tse-client-three-mode-adapter-v161.js`.
- Existing unverified OHLCV spreadsheet parser: `market-history-xlsx-v1.js`.
- Existing date/close history normalizer: `market-data-quality-v1.js`.
