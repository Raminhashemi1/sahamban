'use strict';
// Read-only diagnostic of the already-deployed TSETMC Worker route.
// Uses one public instrument and the exact PWA Origin. No user data, writes,
// order endpoints, deployment, or direct CDN fallback are involved.
const fs = require('node:fs');
const quality = require('../market-data-quality-v1.js');
const { parseExactIdentityJson, exactCode } = require('../tsetmc-exact-identity-v1.js');
const { classifyTehranQuoteFreshness } = require('./market-freshness-v111.cjs');

const WORKER_BASE = 'https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/public/tsetmc';
const PWA_ORIGIN = 'https://raminhashemi1.github.io';
const SYMBOL = 'فولاد';
const MAX_RESPONSE_CHARS = 2 * 1024 * 1024;

function endpoint(params) {
  const url = new URL(WORKER_BASE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  return url.toString();
}

function recordOutcome(status, details = {}) {
  const report = {
    schema: 'sahamban.tsetmc-worker-live.v1',
    status,
    checked_at: new Date().toISOString(),
    timezone: 'Asia/Tehran',
    source: WORKER_BASE,
    origin: PWA_ORIGIN,
    symbol: SYMBOL,
    scope: 'Read-only GET diagnostic through the existing Worker using the exact public PWA Origin. No holdings, storage, orders, deployment or trading authorization.',
    ...details
  };
  fs.mkdirSync('test-artifacts', { recursive: true });
  fs.writeFileSync('test-artifacts/tsetmc-worker-live-v1.json', JSON.stringify(report, null, 2) + '\n');
  console.log('TSETMC_WORKER_LIVE_STATUS: ' + status);
}

async function get(params, stage) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(endpoint(params), {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
      headers: { Origin: PWA_ORIGIN, Accept: 'application/json' }
    });
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_RESPONSE_CHARS) {
      throw Object.assign(new Error('WORKER_RESPONSE_TOO_LARGE'), {
        stage, status: response.status, code: 'WORKER_RESPONSE_TOO_LARGE'
      });
    }
    const raw = await response.text();
    if (raw.length > MAX_RESPONSE_CHARS) {
      throw Object.assign(new Error('WORKER_RESPONSE_TOO_LARGE'), {
        stage, status: response.status, code: 'WORKER_RESPONSE_TOO_LARGE'
      });
    }
    let body;
    try {
      body = parseExactIdentityJson(raw);
    } catch (_) {
      throw Object.assign(new Error('WORKER_INVALID_JSON'), {
        stage, status: response.status, code: 'WORKER_INVALID_JSON'
      });
    }
    if (!response.ok) {
      throw Object.assign(new Error(String(body?.error || ('WORKER_HTTP_' + response.status))), {
        stage, status: response.status, code: String(body?.error || ''),
        details: body
      });
    }
    if (response.headers.get('access-control-allow-origin') !== PWA_ORIGIN) {
      throw Object.assign(new Error('WORKER_CORS_HEADER_MISMATCH'), {
        stage, status: response.status, code: 'WORKER_CORS_HEADER_MISMATCH'
      });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw Object.assign(new Error('WORKER_RESPONSE_SCHEMA_INVALID'), {
        stage, status: response.status, code: 'WORKER_RESPONSE_SCHEMA_INVALID'
      });
    }
    return body;
  } catch (error) {
    if (!error.stage) error.stage = stage;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function failureStatus(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || '');
  if (/^MARKET_HISTORY_/.test(message)) return 'UNVERIFIED_MARKET_DATA_INVALID';
  if (code === 'ORIGIN_NOT_ALLOWED' || error?.status === 403) return 'UNVERIFIED_WORKER_ORIGIN_DENIED';
  if (code === 'RATE_LIMITED' || error?.status === 429) return 'UNVERIFIED_WORKER_RATE_LIMITED';
  if (code === 'RATE_LIMITER_UNAVAILABLE' || error?.status === 503) return 'UNVERIFIED_WORKER_RATE_LIMITER_UNAVAILABLE';
  if (code === 'UPSTREAM_TIMEOUT' || error?.status === 504) return 'UNVERIFIED_WORKER_UPSTREAM_TIMEOUT';
  if (code === 'UPSTREAM_NETWORK_ERROR') return 'UNVERIFIED_WORKER_UPSTREAM_NETWORK';
  if (code === 'UPSTREAM_HTTP_ERROR' || error?.status === 502) return 'UNVERIFIED_WORKER_UPSTREAM_ERROR';
  if (code === 'WORKER_CORS_HEADER_MISMATCH') return 'UNVERIFIED_WORKER_CORS_HEADER';
  if (code === 'WORKER_INVALID_JSON' || code === 'WORKER_RESPONSE_SCHEMA_INVALID') return 'UNVERIFIED_WORKER_RESPONSE_INVALID';
  if (error?.name === 'AbortError') return 'UNVERIFIED_WORKER_TIMEOUT';
  if (error instanceof TypeError) return 'UNVERIFIED_WORKER_NETWORK';
  return 'UNVERIFIED_WORKER_ERROR';
}

async function main() {
  let stage = 'instrument-search';
  try {
    const search = await get({ resource: 'instrument-search', symbol: SYMBOL }, stage);
    if (!Array.isArray(search.instrumentSearch)) {
      recordOutcome('UNVERIFIED_WORKER_SEARCH_SCHEMA', { stage, responseKeys: Object.keys(search).sort() });
      return;
    }
    const candidates = [...new Map(search.instrumentSearch
      .filter(item => quality.normalizeSymbol(item?.lVal18AFC ?? '') === quality.normalizeSymbol(SYMBOL) &&
        exactCode(item?.insCode) !== null)
      .map(item => [exactCode(item.insCode), item])).values()];
    if (candidates.length === 0) {
      recordOutcome('UNVERIFIED_NO_EXACT_INSTRUMENT', { stage, searchRows: search.instrumentSearch.length });
      return;
    }
    if (candidates.length !== 1) {
      recordOutcome('UNVERIFIED_AMBIGUOUS_INSTRUMENT', {
        stage, candidateCount: candidates.length,
        candidateCodes: candidates.map(item => String(item.insCode))
      });
      return;
    }

    const instrumentId = String(candidates[0].insCode);
    stage = 'closing-price';
    const quotePayload = await get({ resource: 'closing-price', instrumentId }, stage);
    const quote = quotePayload.closingPriceInfo;
    if (!quote || typeof quote !== 'object' || Array.isArray(quote)) {
      recordOutcome('UNVERIFIED_QUOTE_SCHEMA', { stage, instrumentId, responseKeys: Object.keys(quotePayload).sort() });
      return;
    }
    if (exactCode(quote.insCode) !== instrumentId) {
      recordOutcome('UNVERIFIED_INSTRUMENT_IDENTITY_MISMATCH', {
        stage, instrumentId, responseInsCode: String(quote.insCode)
      });
      return;
    }
    const price = Number(quote.pClosing ?? quote.pc);
    if (!Number.isFinite(price) || price <= 0) {
      recordOutcome('UNVERIFIED_QUOTE_DATA_INVALID', {
        stage, instrumentId, priceValue: quote.pClosing ?? quote.pc ?? null
      });
      return;
    }
    const quoteDate = quality.normalizeDate(quote.dEven ?? quote.date ?? quote.lastDate);

    stage = 'daily-history';
    const historyPayload = await get({ resource: 'daily-history', instrumentId }, stage);
    if (!Array.isArray(historyPayload.closingPriceDaily) ||
        historyPayload.closingPriceDaily.some(row => exactCode(row?.insCode) !== instrumentId)) {
      recordOutcome('UNVERIFIED_INSTRUMENT_IDENTITY_MISMATCH', {
        stage, instrumentId, historyRows: Array.isArray(historyPayload.closingPriceDaily)
          ? historyPayload.closingPriceDaily.length : null
      });
      return;
    }
    const history = quality.normalizeDailyHistory(historyPayload.closingPriceDaily, {
      expectedInsCode: instrumentId, minRows: 15
    });
    const matching = history.rows.filter(row => row.date === quoteDate);
    if (matching.length === 0) {
      recordOutcome(history.lastDate < quoteDate ? 'UNVERIFIED_HISTORY_NOT_PUBLISHED' : 'UNVERIFIED_HISTORY_MISMATCH', {
        stage, instrumentId, quoteDate, quotePriceRial: price,
        historyRows: history.rowCount, latestHistoryDate: history.lastDate
      });
      return;
    }
    if (matching.length !== 1 || matching[0].close !== price) {
      recordOutcome('UNVERIFIED_HISTORY_MISMATCH', {
        stage, instrumentId, quoteDate, quotePriceRial: price,
        historyPriceRial: matching[0]?.close ?? null,
        matchingRows: matching.length, historyRows: history.rowCount,
        latestHistoryDate: history.lastDate
      });
      return;
    }

    const freshness = classifyTehranQuoteFreshness({
      marketDate: quoteDate,
      lastTradeTime: quote.lastHEven,
      now: new Date(),
      maxAgeMinutes: 15
    });
    if (freshness.status !== 'FRESH') {
      recordOutcome('UNVERIFIED_QUOTE_NOT_FRESH', {
        stage, instrumentId, quoteDate, priceRial: price,
        historyRows: history.rowCount, latestHistoryDate: history.lastDate,
        historyMatched: true, freshness
      });
      return;
    }
    recordOutcome('WORKER_QUOTE_HISTORY_FRESH_MATCH', {
      stage, instrumentId, quoteDate, priceRial: price,
      historyRows: history.rowCount, latestHistoryDate: history.lastDate,
      historyMatched: true, freshness
    });
  } catch (error) {
    recordOutcome(failureStatus(error), {
      stage: error.stage || stage,
      httpStatus: error.status ?? null,
      workerError: error.code || null,
      workerDiagnostics: typeof error.details?.networkCategory === 'string'
        ? 'AVAILABLE'
        : 'UNAVAILABLE_OR_LEGACY',
      networkCategory: error.details?.networkCategory || null,
      upstreamStatus: error.details?.upstreamStatus ?? null,
      upstreamErrorName: error.details?.errorName || null,
      upstreamErrorCode: error.details?.errorCode || null,
      upstreamCauseName: error.details?.causeName || null,
      upstreamCauseCode: error.details?.causeCode || null,
      errorName: error.name || null,
      errorCode: error.cause?.code || null,
      errorMessage: String(error.message || error).slice(0, 240)
    });
  }
}

main().catch(error => {
  recordOutcome('UNVERIFIED_DIAGNOSTIC_ERROR', {
    errorName: error?.name || null,
    errorMessage: String(error?.message || error).slice(0, 240)
  });
});
