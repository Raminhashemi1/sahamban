'use strict';

/*
 * Independent CODAL/TSETMC price-basis attestation service.
 *
 * This module is deliberately fail-closed. It does not contain a production
 * trust anchor, generate production keys, interpret OCR, or make legal claims
 * about a document. An independent reviewer supplies the documented ratio
 * inputs and calculation method; this module recomputes numerator/denominator,
 * binds the result to original CODAL document hashes and TSETMC event streams,
 * and verifies an Ed25519 signature against an owner-approved trust registry.
 */

const crypto = require('node:crypto');

const ENVELOPE_SCHEMA = 'sahamban.price-basis-attestation.v1';
const PAYLOAD_SCHEMA = 'sahamban.price-basis-payload.v1';
const TRUST_SCHEMA = 'sahamban.price-basis-trust-anchors.v1';
const PRICE_BASIS = 'TSETMC_ADJUSTED_PRICES_1';
const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const RATIO_TOLERANCE = 1e-10;
const CODAL_HOSTS = new Set(['codal.ir', 'www.codal.ir', 'excel.codal.ir']);
const EVENT_TYPES = new Set(['CAPITAL_INCREASE', 'CASH_DIVIDEND']);
const TSETMC_SOURCES = new Set([
  'TSETMC_PRICE_ADJUST_LIST',
  'TSETMC_INSTRUMENT_SHARE_CHANGE'
]);
const FETCHED_DOCUMENTS = new WeakSet();

function error(code, message = code) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function assertExactKeys(value, expected, code) {
  if (!isPlainObject(value)) throw error(code);
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (actual.length !== wanted.length || actual.some((key, index) => key !== wanted[index])) throw error(code);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function canonicalize(value, seen = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw error('NON_FINITE_CANONICAL_NUMBER');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) throw error('CYCLIC_CANONICAL_VALUE');
    seen.add(value);
    const result = '[' + value.map(item => canonicalize(item, seen)).join(',') + ']';
    seen.delete(value);
    return result;
  }
  if (isPlainObject(value)) {
    if (seen.has(value)) throw error('CYCLIC_CANONICAL_VALUE');
    seen.add(value);
    const keys = Object.keys(value).sort();
    const result = '{' + keys.map(key => {
      if (value[key] === undefined) throw error('UNDEFINED_CANONICAL_VALUE');
      return JSON.stringify(key) + ':' + canonicalize(value[key], seen);
    }).join(',') + '}';
    seen.delete(value);
    return result;
  }
  throw error('UNSUPPORTED_CANONICAL_VALUE');
}

function sha256(value) {
  const bytes = Buffer.isBuffer(value)
    ? value
    : Buffer.from(typeof value === 'string' ? value : canonicalize(value), 'utf8');
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function validDate(value) {
  if (typeof value !== 'string') return false;
  const text = value;
  if (!/^\d{8}$/.test(text)) return false;
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(4, 6));
  const day = Number(text.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day;
}

function validDateTime(value) {
  if (typeof value !== 'string' || value.length > 64) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day, hour, minute, second] = match;
  // Reject calendar rollover and 24:00 before Date.parse normalizes them.
  const y = Number(year), m = Number(month), d = Number(day);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return y > 0 && m >= 1 && m <= 12 && d >= 1 && d <= days[m - 1] &&
    Number(hour) < 24 && Number(minute) < 60 && Number(second) < 60 &&
    Number.isFinite(Date.parse(value));
}

function timestampNs(value) {
  // All callers validate first. Date.parse truncates fractions to milliseconds;
  // retain the remaining six digits when ordering signed temporal claims.
  const fraction = (/\.(\d{1,9})(?:Z|[+-]\d{2}:\d{2})$/.exec(value)?.[1] ?? '').padEnd(9, '0');
  return BigInt(Date.parse(value)) * 1000000n + BigInt(fraction.slice(3));
}

function normalizeSymbol(value) {
  return String(value ?? '').normalize('NFKC')
    .replace(/[\s\u200c\u200e\u200f\ufeff]/g, '')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').toUpperCase();
}

function normalizeIdentity(value) {
  return String(value ?? '').normalize('NFKC')
    .replace(/[\s\u200c\u200e\u200f\ufeff]/g, '')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
}

function safeCodalUrl(raw) {
  if (typeof raw !== 'string' || raw.length > 2048 || !raw.startsWith('https://') ||
      /[\s\\\u0000-\u001f\u007f]/.test(raw)) {
    throw error('INVALID_CODAL_URL');
  }
  let url;
  try { url = new URL(raw); } catch { throw error('INVALID_CODAL_URL'); }
  const host = url.hostname.toLowerCase();
  const reportHost = host === 'codal.ir' || host === 'www.codal.ir';
  const reportPath = /^\/Reports\//i.test(url.pathname) || /^\/DownloadFile\.aspx$/i.test(url.pathname);
  const excelPath = host === 'excel.codal.ir' &&
    /^\/service\/Excel\/GetAll\/[A-Za-z0-9%=_-]{8,256}\/\d{1,3}$/i.test(url.pathname);
  const officialReportDocument = reportHost && reportPath && url.searchParams.size > 0;
  const officialExcelDocument = excelPath && url.searchParams.size === 0;
  if (url.protocol !== 'https:' || !CODAL_HOSTS.has(host) || url.username || url.password ||
      url.port || url.hash || (!officialReportDocument && !officialExcelDocument)) {
    throw error('CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED');
  }
  return url.href;
}

function detectDocumentFormat(bytes) {
  if (bytes.length >= 5 && bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) return 'PDF';
  if (bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return 'XLSX';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return 'XLS';
  return null;
}

async function fetchOfficialCodalDocument({
  tracingNo,
  originalUrl,
  fetchImpl = globalThis.fetch,
  timeoutMs = 20000,
  retrievedAt = new Date().toISOString(),
  expectedSha256
} = {}) {
  const tracing = String(tracingNo ?? '').trim();
  if (!/^\d{1,20}$/.test(tracing) || BigInt(tracing) <= 0n) throw error('INVALID_CODAL_TRACING_NO');
  const url = safeCodalUrl(originalUrl);
  if (typeof fetchImpl !== 'function') throw error('CODAL_FETCH_UNAVAILABLE');
  if (!validDateTime(retrievedAt)) throw error('INVALID_DOCUMENT_RETRIEVAL_TIME');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(Math.max(timeoutMs, 1000), 30000));
  try {
    let response;
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        redirect: 'error',
        cache: 'no-store',
        credentials: 'omit',
        signal: controller.signal,
        headers: { Accept: 'application/pdf, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream' }
      });
    } catch (cause) {
      throw error('CODAL_ORIGINAL_DOCUMENT_FETCH_FAILED', String(cause?.message || cause).slice(0, 180));
    }
    if (!response || response.ok !== true || Number(response.status) !== 200) {
      throw error('CODAL_ORIGINAL_DOCUMENT_HTTP_FAILURE');
    }
    const finalUrl = safeCodalUrl(String(response.url ?? ''));
    if (finalUrl !== url || response.redirected === true) throw error('CODAL_REDIRECT_NOT_ALLOWED');
    if (typeof response.arrayBuffer !== 'function') throw error('CODAL_DOCUMENT_BODY_UNAVAILABLE');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_DOCUMENT_BYTES) throw error('CODAL_DOCUMENT_SIZE_INVALID');
    const format = detectDocumentFormat(bytes);
    if (!format) throw error('CODAL_DOCUMENT_FORMAT_UNRECOGNIZED');
    const digest = sha256(bytes);
    if (expectedSha256 && String(expectedSha256).toLowerCase() !== digest) throw error('CODAL_DOCUMENT_SHA256_MISMATCH');
    const evidence = Object.freeze({
      tracingNo: tracing,
      originalUrl: url,
      retrievedAt,
      sha256: digest,
      originVerified: true,
      format,
      fileSizeBytes: bytes.length
    });
    FETCHED_DOCUMENTS.add(evidence);
    return evidence;
  } finally {
    clearTimeout(timer);
  }
}

function calculateDocumentedRatio(calculation) {
  if (!isPlainObject(calculation) || typeof calculation.method !== 'string' ||
      !calculation.method.trim() || calculation.method.length > 120 ||
      calculation.independentlyRecomputed !== true || !isPlainObject(calculation.inputs)) {
    throw error('INDEPENDENT_CALCULATION_EVIDENCE_REQUIRED');
  }
  const inputs = calculation.inputs;
  const numerator = inputs.numerator;
  const denominator = inputs.denominator;
  if (!Number.isFinite(numerator) || numerator <= 0 || !Number.isFinite(denominator) || denominator <= 0 ||
      typeof inputs.numeratorEvidence !== 'string' || !inputs.numeratorEvidence.trim() ||
      typeof inputs.denominatorEvidence !== 'string' || !inputs.denominatorEvidence.trim() ||
      typeof inputs.codalSymbol !== 'string' || !normalizeSymbol(inputs.codalSymbol) ||
      typeof inputs.codalIssuerIdentity !== 'string' || !normalizeIdentity(inputs.codalIssuerIdentity) ||
      !/^\d{1,20}$/.test(String(inputs.codalTracingNo ?? '')) || !validDate(inputs.codalEffectiveDate) ||
      !TSETMC_SOURCES.has(inputs.tsetmcSource)) {
    throw error('INDEPENDENT_CALCULATION_INPUTS_INVALID');
  }
  const ratio = numerator / denominator;
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio > 1000) throw error('INDEPENDENT_CALCULATED_RATIO_OUT_OF_RANGE');
  if (!Number.isFinite(calculation.outputRatio) || calculation.outputRatio <= 0 ||
      Math.abs(calculation.outputRatio - ratio) > RATIO_TOLERANCE) {
    throw error('INDEPENDENT_CALCULATION_RESULT_MISMATCH');
  }
  return ratio;
}

// Match the provider adapter's old/new ratio; do not coerce rounded or
// string share counts into apparently valid financial evidence.
function validShareChange(item) {
  return Number.isSafeInteger(item.oldShares) && item.oldShares >= 1000 &&
    Number.isSafeInteger(item.newShares) && item.newShares >= 1000 &&
    item.oldShares !== item.newShares &&
    Math.abs(item.oldShares / item.newShares - item.ratio) <= RATIO_TOLERANCE;
}

function buildCodalReviewPacket(quote, { generatedAt = new Date().toISOString() } = {}) {
  if (!isPlainObject(quote) || quote.priceBasisStatus !== 'THREE_MODE_FETCHED_FOR_REVIEW' ||
      !isPlainObject(quote.priceBasisEvidence) || !isPlainObject(quote.priceBasisEvidence.instrument) ||
      !isPlainObject(quote.priceBasisEvidence.events) || !isPlainObject(quote.priceBasisSeries)) {
    throw error('TSETMC_REVIEW_PACKET_QUOTE_INVALID');
  }
  if (!validDateTime(generatedAt)) throw error('TSETMC_REVIEW_PACKET_TIME_INVALID');

  const instrument = quote.priceBasisEvidence.instrument;
  const symbol = String(instrument.symbol ?? quote.symbol ?? '').trim();
  const insCode = typeof instrument.insCode === 'string' ? instrument.insCode : '';
  const issuerIdentity = String(instrument.name ?? instrument.issuerIdentity ?? '').trim();
  if (!normalizeSymbol(symbol) || normalizeSymbol(symbol) !== normalizeSymbol(quote.symbol) ||
      !/^\d{8,25}$/.test(insCode) || !issuerIdentity) {
    throw error('TSETMC_REVIEW_PACKET_INSTRUMENT_INVALID');
  }

  const series = quote.priceBasisSeries;
  const raw = series.raw;
  const total = Array.isArray(series.totalReturnCandidate) ? series.totalReturnCandidate : null;
  const capital = series.capitalOnlyAdjusted;
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 10000 ||
      !Array.isArray(capital) || capital.length !== raw.length ||
      (total && total.length !== raw.length)) {
    throw error('TSETMC_REVIEW_PACKET_SERIES_INVALID');
  }
  const dates = raw.map(row => row?.date);
  if (dates.some((date, index) => !validDate(date) || (index > 0 && date <= dates[index - 1]))) {
    throw error('TSETMC_REVIEW_PACKET_RAW_DATES_INVALID');
  }
  for (const list of [capital, ...(total ? [total] : [])]) {
    if (list.some((row, index) => row?.date !== dates[index] ||
        !Number.isFinite(row?.close) || row.close <= 0)) {
      throw error('TSETMC_REVIEW_PACKET_SERIES_COVERAGE_MISMATCH');
    }
  }
  if (raw.some(row => !Number.isFinite(row?.close) || row.close <= 0)) {
    throw error('TSETMC_REVIEW_PACKET_RAW_VALUE_INVALID');
  }

  const streams = quote.priceBasisEvidence.events;
  if (!Array.isArray(streams.priceAdjustmentsInRange) || !Array.isArray(streams.shareChangesInRange) ||
      !Array.isArray(streams.overlaps)) {
    throw error('TSETMC_REVIEW_PACKET_EVENT_STREAMS_MISSING');
  }

  const contextAround = (rows, date) => {
    let onOrBefore = null;
    let next = null;
    for (const row of rows) {
      if (row.date <= date) onOrBefore = row;
      else { next = row; break; }
    }
    const pick = row => row ? { date: row.date, close: row.close } : null;
    return { onOrBefore: pick(onOrBefore), next: pick(next) };
  };

  const normalizeStream = (list, source) => {
    const seen = new Set();
    return list.map(item => {
      if (!isPlainObject(item) || !validDate(item.date) || item.date < dates[0] || item.date > dates.at(-1) ||
          !Number.isFinite(item.ratio) || item.ratio <= 0 || item.ratio > 1000 ||
          (item.source && item.source !== source) || seen.has(item.date)) {
        throw error('TSETMC_REVIEW_PACKET_EVENT_INVALID');
      }
      seen.add(item.date);
      const oldShares = item.oldShares ?? null;
      const newShares = item.newShares ?? null;
      if (source === 'TSETMC_INSTRUMENT_SHARE_CHANGE' && !validShareChange(item)) {
        throw error('TSETMC_REVIEW_PACKET_SHARE_COUNTS_INVALID');
      }
      return {
        eventId: source + ':' + item.date,
        tsetmc: {
          source,
          eventDate: item.date,
          reportedRatio: item.ratio,
          oldShares,
          newShares
        },
        codal: {
          tracingNo: null,
          eventType: null,
          publishedDate: null,
          effectiveDate: null,
          originalDocumentUrl: null,
          documentSha256: null,
          pageReferences: []
        },
        independentCalculation: {
          method: null,
          numerator: null,
          denominator: null,
          ratio: null,
          evidence: null,
          reviewerIdentity: null,
          reviewedAt: null,
          approved: false
        },
        priceComparison: {
          status: 'PENDING_INDEPENDENT_COMPARISON',
          seriesFingerprints: {
            raw: sha256(raw),
            totalReturnCandidate: total ? sha256(total) : null,
            capitalOnlyAdjusted: sha256(capital)
          },
          context: {
            raw: contextAround(raw, item.date),
            totalReturnCandidate: total ? contextAround(total, item.date) : null,
            capitalOnlyAdjusted: contextAround(capital, item.date)
          }
        },
        reviewStatus: 'PENDING_CODAL_REVIEW'
      };
    });
  };

  const priceEvents = normalizeStream(streams.priceAdjustmentsInRange, 'TSETMC_PRICE_ADJUST_LIST');
  const shareEvents = normalizeStream(streams.shareChangesInRange, 'TSETMC_INSTRUMENT_SHARE_CHANGE');
  const overlapCount = Number(streams.overlapCount ?? streams.overlaps.length);
  if (!Number.isSafeInteger(overlapCount) || overlapCount < 0 || overlapCount !== streams.overlaps.length) {
    throw error('TSETMC_REVIEW_PACKET_OVERLAP_COUNT_MISMATCH');
  }
  const priceDates = new Set(priceEvents.map(item => item.tsetmc.eventDate));
  const shareDates = new Set(shareEvents.map(item => item.tsetmc.eventDate));
  const overlaps = streams.overlaps.map(item => {
    if (!isPlainObject(item) || !validDate(item.shareDate) || !shareDates.has(item.shareDate) ||
        !Array.isArray(item.matchingPriceAdjustments) ||
        item.matchingPriceAdjustments.some(date => !validDate(date) || !priceDates.has(date))) {
      throw error('TSETMC_REVIEW_PACKET_OVERLAP_INVALID');
    }
    const matchCount = Number(item.matchCount ?? item.matchingPriceAdjustments.length);
    if (!item.matchingPriceAdjustments.length || !Number.isSafeInteger(matchCount) ||
        matchCount !== item.matchingPriceAdjustments.length) {
      throw error('TSETMC_REVIEW_PACKET_OVERLAP_COUNT_MISMATCH');
    }
    return {
      shareDate: item.shareDate,
      matchingPriceAdjustments: [...item.matchingPriceAdjustments],
      matchCount,
      resolutionStatus: 'PENDING_CODAL_DOCUMENT_REVIEW'
    };
  });

  const sourceOrder = new Map([
    ['TSETMC_PRICE_ADJUST_LIST', 0],
    ['TSETMC_INSTRUMENT_SHARE_CHANGE', 1]
  ]);
  const events = [...priceEvents, ...shareEvents].sort((a, b) =>
    a.tsetmc.eventDate.localeCompare(b.tsetmc.eventDate) ||
    sourceOrder.get(a.tsetmc.source) - sourceOrder.get(b.tsetmc.source));
  const totalReturnAvailable = streams.totalReturnAvailable === true && total !== null;
  const blockers = [];
  if (overlapCount > 0) blockers.push('UNRESOLVED_TSETMC_EVENT_OVERLAP');
  if (!totalReturnAvailable) blockers.push('TOTAL_RETURN_SERIES_UNAVAILABLE');
  if (events.length === 0) blockers.push('NO_TSETMC_CORPORATE_ACTION_EVENTS');
  blockers.push('CODAL_DOCUMENT_IDENTITIES_AND_EVENT_TYPES_PENDING');
  blockers.push('INDEPENDENT_EVENT_RATIO_CALCULATIONS_PENDING');
  blockers.push('THREE_MODE_PRICE_COMPARISON_PENDING');
  blockers.push('INDEPENDENT_REVIEW_APPROVAL_PENDING');
  blockers.push('APPROVED_ED25519_TRUST_ANCHOR_REQUIRED');

  return {
    schema: 'sahamban.module3.codal-review-packet.v1',
    generatedAt,
    status: 'REVIEW_REQUIRED',
    instrument: { symbol, insCode, issuerIdentity },
    historyRange: { from: dates[0], to: dates.at(-1), rowCount: raw.length },
    seriesFingerprints: {
      raw: sha256(raw),
      totalReturnCandidate: total ? sha256(total) : null,
      capitalOnlyAdjusted: sha256(capital)
    },
    eventCounts: {
      priceAdjustments: priceEvents.length,
      shareChanges: shareEvents.length,
      total: events.length,
      unresolvedOverlaps: overlapCount
    },
    events,
    overlaps,
    attestation: {
      issued: false,
      status: 'NOT_ISSUED',
      attestationAllowed: false,
      blockers
    }
  };
}

function validateSeries(quote) {
  if (!quote || quote.priceBasisStatus !== 'THREE_MODE_FETCHED_FOR_REVIEW' ||
      !isPlainObject(quote.priceBasisEvidence) || !isPlainObject(quote.priceBasisEvidence.instrument) ||
      !isPlainObject(quote.priceBasisEvidence.events) || !isPlainObject(quote.priceBasisSeries)) {
    throw error('TSETMC_THREE_MODE_EVIDENCE_REQUIRED');
  }
  const events = quote.priceBasisEvidence.events;
  if (events.totalReturnAvailable !== true || !Array.isArray(events.overlaps) || events.overlaps.length !== 0 ||
      Number(events.overlapCount ?? events.overlaps.length) !== 0) {
    throw error('UNRESOLVED_TSETMC_OVERLAP');
  }
  const series = quote.priceBasisSeries;
  const raw = series.raw;
  const total = series.totalReturnCandidate;
  const capital = series.capitalOnlyAdjusted;
  if (![raw, total, capital].every(x => Array.isArray(x) && x.length > 0 && x.length <= 10000)) {
    throw error('TSETMC_THREE_MODE_SERIES_INCOMPLETE');
  }
  const dates = raw.map(row => row?.date);
  if (dates.some((date, index) => !validDate(date) || (index > 0 && date <= dates[index - 1]))) {
    throw error('TSETMC_RAW_SERIES_DATE_INVALID');
  }
  for (const list of [raw, total, capital]) {
    if (list.length !== raw.length || list.some((row, index) => row?.date !== dates[index] ||
      !Number.isFinite(row?.close) || row.close <= 0)) {
      throw error('TSETMC_THREE_MODE_COVERAGE_MISMATCH');
    }
  }
  if (!Array.isArray(events.priceAdjustmentsInRange) || !Array.isArray(events.shareChangesInRange)) {
    throw error('TSETMC_EVENT_STREAMS_MISSING');
  }
  for (const [stream, list] of [
    ['TSETMC_PRICE_ADJUST_LIST', events.priceAdjustmentsInRange],
    ['TSETMC_INSTRUMENT_SHARE_CHANGE', events.shareChangesInRange]
  ]) {
    const seen = new Set();
    for (const item of list) {
      if (!isPlainObject(item) || !validDate(item.date) || !Number.isFinite(item.ratio) || item.ratio <= 0 || item.ratio > 1000) {
        throw error('TSETMC_EVENT_STREAM_ROW_INVALID');
      }
      if (item.date < dates[0] || item.date > dates.at(-1)) throw error('TSETMC_EVENT_OUTSIDE_HISTORY_RANGE');
      if (seen.has(item.date)) throw error('TSETMC_EVENT_STREAM_DUPLICATE_DATE');
      seen.add(item.date);
      if (item.source && item.source !== stream) throw error('TSETMC_EVENT_STREAM_SOURCE_MISMATCH');
      if (stream === 'TSETMC_INSTRUMENT_SHARE_CHANGE' && !validShareChange(item)) {
        throw error('TSETMC_EVENT_SHARE_COUNTS_INVALID');
      }
    }
  }
  // Do not trust a caller-cleared overlap flag. Same-day / seven-day
  // proximity is independently detectable even without trade-count metadata.
  const day = value => Date.UTC(+String(value).slice(0, 4), +String(value).slice(4, 6) - 1, +String(value).slice(6, 8));
  // Reconstruct gaps from the signed raw series itself. A common observed
  // gap is sufficient to block, not to establish legal identity. Explicit
  // no-trade rows cannot be inferred from close-only history.
  const gap = value => {
    let lo = 0, hi = dates.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (dates[mid] < value) lo = mid + 1;
      else hi = mid;
    }
    return lo > 0 && lo < dates.length ? lo : -1;
  };
  if (events.shareChangesInRange.some(share => events.priceAdjustmentsInRange.some(price =>
      Math.abs(day(share.date) - day(price.date)) <= 7 * 86400000 ||
      (gap(share.date) !== -1 && gap(share.date) === gap(price.date))))) {
    throw error('UNRESOLVED_TSETMC_OVERLAP');
  }
  return { raw, total, capital, dates, events };
}

function reconcileEvents(quote, reviewedEvents) {
  const { events: streams } = validateSeries(quote);
  const instrument = quote.priceBasisEvidence.instrument;
  const quoteIssuer = String(instrument.name ?? instrument.issuerIdentity ?? '').trim();
  if (!quoteIssuer) throw error('TSETMC_ISSUER_IDENTITY_MISSING');
  if (!Array.isArray(reviewedEvents) || reviewedEvents.length > 500) throw error('CODAL_REVIEWED_EVENTS_INVALID');
  const available = [
    ...streams.priceAdjustmentsInRange.map(event => ({ ...event, stream: 'TSETMC_PRICE_ADJUST_LIST' })),
    ...streams.shareChangesInRange.map(event => ({ ...event, stream: 'TSETMC_INSTRUMENT_SHARE_CHANGE' }))
  ];
  const used = new Set();
  for (const event of reviewedEvents) {
    if (!isPlainObject(event) || !EVENT_TYPES.has(event.type) || !validDate(event.effectiveDate) ||
        !/^\d{1,20}$/.test(String(event.codalTracingNo ?? '')) ||
        !Array.isArray(event.pageReferences) || event.pageReferences.length < 1 ||
        event.pageReferences.some(ref => typeof ref !== 'string' || !ref.trim() || ref.length > 80)) {
      throw error('CODAL_EVENT_REVIEW_FIELDS_INVALID');
    }
    const ratio = calculateDocumentedRatio(event.calculation);
    const inputs = event.calculation.inputs;
    if (normalizeSymbol(inputs.codalSymbol) !== normalizeSymbol(quote.symbol) ||
        normalizeIdentity(inputs.codalIssuerIdentity) !== normalizeIdentity(quoteIssuer)) {
      throw error('CODAL_ISSUER_OR_SYMBOL_MISMATCH');
    }
    if (String(inputs.codalTracingNo) !== String(event.codalTracingNo) || inputs.codalEffectiveDate !== event.effectiveDate) {
      throw error('CODAL_EVENT_IDENTITY_MISMATCH');
    }
    const source = inputs.tsetmcSource;
    if (source === 'TSETMC_INSTRUMENT_SHARE_CHANGE' && event.type !== 'CAPITAL_INCREASE') {
      throw error('CODAL_EVENT_TYPE_SOURCE_MISMATCH');
    }
    const matches = available.map((item, index) => ({ item, index })).filter(({ item, index }) =>
      !used.has(index) && item.stream === source && item.date === event.effectiveDate);
    if (matches.length !== 1) throw error(matches.length ? 'TSETMC_EVENT_MATCH_AMBIGUOUS' : 'TSETMC_EVENT_NOT_MATCHED');
    if (!Number.isFinite(matches[0].item.ratio) || Math.abs(matches[0].item.ratio - ratio) > RATIO_TOLERANCE) {
      throw error('TSETMC_EVENT_RATIO_MISMATCH');
    }
    used.add(matches[0].index);
  }
  if (used.size !== available.length) throw error('TSETMC_EVENT_COVERAGE_INCOMPLETE');
  return { allEventsCovered: true, unresolvedOverlaps: 0, missingDocuments: 0 };
}

function validateDocumentRecord(doc, { requireFetched = false } = {}) {
  if (requireFetched && !FETCHED_DOCUMENTS.has(doc)) throw error('CODAL_DOCUMENT_NOT_FETCHED_BY_ATTESTOR');
  if (!isPlainObject(doc) || !/^\d{1,20}$/.test(String(doc.tracingNo ?? '')) ||
      !/^[a-f0-9]{64}$/.test(String(doc.sha256 ?? '')) || doc.originVerified !== true ||
      !validDateTime(doc.retrievedAt)) throw error('CODAL_ORIGINAL_DOCUMENT_EVIDENCE_INVALID');
  const originalUrl = safeCodalUrl(doc.originalUrl);
  return { tracingNo: String(doc.tracingNo), originalUrl, retrievedAt: doc.retrievedAt,
    sha256: String(doc.sha256), originVerified: true };
}

function buildAttestationPayload({
  quote,
  events,
  documents,
  review,
  issuer,
  policyVersion,
  issuedAt = new Date().toISOString(),
  attestationId = crypto.randomUUID(),
  oracleVersion = 'sahamban-price-basis-attestor-v1'
} = {}) {
  const { raw, total, capital, dates } = validateSeries(quote);
  if (!Array.isArray(documents) || documents.length < 1 || documents.length > 100) throw error('CODAL_DOCUMENTS_REQUIRED');
  const checkedDocs = documents.map(doc => validateDocumentRecord(doc, { requireFetched: true }));
  const docsByTracing = new Map();
  for (const doc of checkedDocs) {
    if (docsByTracing.has(doc.tracingNo)) throw error('DUPLICATE_CODAL_TRACING_NO');
    docsByTracing.set(doc.tracingNo, doc);
  }
  if (!Array.isArray(events) || events.length < 1) throw error('CODAL_REVIEWED_EVENTS_REQUIRED');
  const reviewedEvents = events.map(event => {
    const doc = docsByTracing.get(String(event?.codalTracingNo ?? ''));
    if (!doc) throw error('CODAL_EVENT_DOCUMENT_MISSING');
    if (event.documentSha256 && String(event.documentSha256).toLowerCase() !== doc.sha256) {
      throw error('CODAL_EVENT_DOCUMENT_HASH_MISMATCH');
    }
    const ratio = calculateDocumentedRatio(event.calculation);
    return {
      eventId: String(event.eventId ?? '').trim(),
      type: event.type,
      effectiveDate: event.effectiveDate,
      codalTracingNo: String(event.codalTracingNo),
      documentSha256: doc.sha256,
      pageReferences: [...event.pageReferences],
      calculation: {
        method: event.calculation.method,
        inputs: { ...event.calculation.inputs },
        outputRatio: ratio,
        independentlyRecomputed: true
      }
    };
  });
  for (const event of reviewedEvents) {
    if (!event.eventId || event.eventId.length > 128) throw error('CODAL_EVENT_ID_INVALID');
  }
  if (new Set(reviewedEvents.map(event => event.eventId)).size !== reviewedEvents.length) {
    throw error('DUPLICATE_ATTESTATION_EVENT_ID');
  }
  const referencedDocs = new Set(reviewedEvents.map(event => event.codalTracingNo));
  if (referencedDocs.size !== checkedDocs.length || checkedDocs.some(doc => !referencedDocs.has(doc.tracingNo))) {
    throw error('UNREFERENCED_CODAL_DOCUMENT');
  }
  const reconciliation = reconcileEvents(quote, reviewedEvents);
  if (!isPlainObject(review) || typeof review.reviewerIdentity !== 'string' ||
      review.reviewerIdentity.trim().length < 3 || review.reviewerIdentity.length > 160 ||
      review.independentOfDataProvider !== true || review.approved !== true || !validDateTime(review.reviewedAt)) {
    throw error('INDEPENDENT_REVIEW_APPROVAL_REQUIRED');
  }
  if (typeof issuer !== 'string' || issuer.trim().length < 3 || issuer.length > 160 ||
      typeof policyVersion !== 'string' || !policyVersion.trim() || policyVersion.length > 64 ||
      !validDateTime(issuedAt) || typeof oracleVersion !== 'string' || !oracleVersion.trim() || oracleVersion.length > 64) {
    throw error('ATTESTATION_METADATA_INVALID');
  }
  const instrument = quote.priceBasisEvidence.instrument;
  const symbol = String(instrument.symbol ?? quote.symbol ?? '').trim();
  const insCode = typeof instrument.insCode === 'string' ? instrument.insCode : '';
  if (!normalizeSymbol(symbol) || !/^\d{8,25}$/.test(insCode) || normalizeSymbol(symbol) !== normalizeSymbol(quote.symbol)) {
    throw error('TSETMC_INSTRUMENT_IDENTITY_INVALID');
  }
  return {
    schema: PAYLOAD_SCHEMA,
    attestationId,
    issuer: issuer.trim(),
    policyVersion: policyVersion.trim(),
    issuedAt,
    instrument: { insCode, symbol, issuerIdentity: String(instrument.name ?? instrument.issuerIdentity ?? '').trim() },
    historyRange: {
      from: dates[0],
      to: dates.at(-1),
      rowCount: raw.length,
      rawSeriesSha256: sha256(raw),
      totalReturnSeriesSha256: sha256(total),
      capitalOnlySeriesSha256: sha256(capital)
    },
    priceBasis: PRICE_BASIS,
    events: reviewedEvents,
    sourceDocuments: checkedDocs,
    reconciliation: {
      ...reconciliation,
      oracleVersion,
      result: 'PRICE_BASIS_RECONCILED_FOR_REVIEW'
    },
    review: {
      reviewerIdentity: review.reviewerIdentity.trim(),
      independentOfDataProvider: true,
      reviewedAt: review.reviewedAt,
      approved: true
    }
  };
}

async function createAttestation({
  quote,
  events,
  documentRequests,
  review,
  issuer,
  policyVersion,
  keyId,
  privateKey,
  fetchImpl = globalThis.fetch,
  issuedAt = new Date().toISOString(),
  timeoutMs = 20000
} = {}) {
  if (!Array.isArray(documentRequests) || documentRequests.length < 1 || documentRequests.length > 100) {
    throw error('CODAL_DOCUMENT_REQUESTS_REQUIRED');
  }
  const documents = [];
  for (const request of documentRequests) {
    documents.push(await fetchOfficialCodalDocument({
      ...request,
      fetchImpl,
      timeoutMs,
      retrievedAt: issuedAt
    }));
  }
  const payload = buildAttestationPayload({
    quote, events, documents, review, issuer, policyVersion, issuedAt
  });
  return { envelope: signAttestation(payload, { keyId, privateKey }), documentEvidence: documents };
}

function signAttestation(payload, { keyId, privateKey } = {}) {
  if (typeof keyId !== 'string' || !/^[A-Za-z0-9._:-]{8,128}$/.test(keyId)) throw error('ATTESTATION_KEY_ID_INVALID');
  if (!privateKey) throw error('EXTERNAL_ATTESTOR_PRIVATE_KEY_REQUIRED');
  let key;
  try { key = privateKey?.type === 'private' ? privateKey : crypto.createPrivateKey(privateKey); } catch { throw error('ATTESTOR_PRIVATE_KEY_INVALID'); }
  if (key.asymmetricKeyType !== 'ed25519') throw error('ATTESTOR_KEY_MUST_BE_ED25519');
  validatePayloadShape(payload);
  const bytes = Buffer.from(canonicalize(payload), 'utf8');
  const signature = crypto.sign(null, bytes, key).toString('base64');
  return { schema: ENVELOPE_SCHEMA, algorithm: 'Ed25519', keyId, payload, signature };
}

function validatePayloadShape(payload) {
  assertExactKeys(payload, ['schema', 'attestationId', 'issuer', 'policyVersion', 'issuedAt', 'instrument', 'historyRange', 'priceBasis', 'events', 'sourceDocuments', 'reconciliation', 'review'], 'ATTESTATION_PAYLOAD_INVALID');
  if (!isPlainObject(payload) || payload.schema !== PAYLOAD_SCHEMA ||
      typeof payload.attestationId !== 'string' || payload.attestationId.length < 12 || payload.attestationId.length > 128 ||
      typeof payload.issuer !== 'string' || payload.issuer.trim().length < 3 || payload.issuer.length > 160 ||
      typeof payload.policyVersion !== 'string' || !payload.policyVersion.trim() || payload.policyVersion.length > 64 ||
      !validDateTime(payload.issuedAt) || payload.priceBasis !== PRICE_BASIS) {
    throw error('ATTESTATION_PAYLOAD_INVALID');
  }
  const instrument = payload.instrument;
  assertExactKeys(instrument, ['insCode', 'symbol', 'issuerIdentity'], 'ATTESTATION_INSTRUMENT_INVALID');
  if (!isPlainObject(instrument) || typeof instrument.insCode !== 'string' || !/^\d{8,25}$/.test(instrument.insCode) ||
      typeof instrument.symbol !== 'string' || !normalizeSymbol(instrument.symbol) || instrument.symbol.length > 64 ||
      typeof instrument.issuerIdentity !== 'string' || !instrument.issuerIdentity.trim() || instrument.issuerIdentity.length > 160) {
    throw error('ATTESTATION_INSTRUMENT_INVALID');
  }
  const range = payload.historyRange;
  assertExactKeys(range, ['from', 'to', 'rowCount', 'rawSeriesSha256', 'totalReturnSeriesSha256', 'capitalOnlySeriesSha256'], 'ATTESTATION_HISTORY_RANGE_INVALID');
  if (!isPlainObject(range) || !validDate(range.from) || !validDate(range.to) || range.to < range.from ||
      !Number.isSafeInteger(range.rowCount) || range.rowCount < 1 || range.rowCount > 10000 ||
      !/^[a-f0-9]{64}$/.test(String(range.rawSeriesSha256 ?? '')) ||
      !/^[a-f0-9]{64}$/.test(String(range.totalReturnSeriesSha256 ?? '')) ||
      !/^[a-f0-9]{64}$/.test(String(range.capitalOnlySeriesSha256 ?? ''))) {
    throw error('ATTESTATION_HISTORY_RANGE_INVALID');
  }
  if (!Array.isArray(payload.sourceDocuments) || payload.sourceDocuments.length < 1 || payload.sourceDocuments.length > 100) throw error('ATTESTATION_SOURCE_DOCUMENTS_MISSING');
  const docs = payload.sourceDocuments.map(doc => {
    assertExactKeys(doc, ['tracingNo', 'originalUrl', 'retrievedAt', 'sha256', 'originVerified'], 'ATTESTATION_SOURCE_DOCUMENT_INVALID');
    return validateDocumentRecord(doc);
  });
  const docsByTracing = new Map(docs.map(doc => [doc.tracingNo, doc]));
  if (docsByTracing.size !== docs.length) throw error('DUPLICATE_CODAL_TRACING_NO');
  if (!Array.isArray(payload.events) || payload.events.length < 1 || payload.events.length > 500) throw error('ATTESTATION_EVENTS_MISSING');
  const referencedDocuments = new Set();
  const eventIds = new Set();
  for (const event of payload.events) {
    assertExactKeys(event, ['eventId', 'type', 'effectiveDate', 'codalTracingNo', 'documentSha256', 'pageReferences', 'calculation'], 'ATTESTATION_EVENT_INVALID');
    assertExactKeys(event?.calculation, ['method', 'inputs', 'outputRatio', 'independentlyRecomputed'], 'ATTESTATION_EVENT_INVALID');
    if (!isPlainObject(event) || typeof event.eventId !== 'string' || !event.eventId.trim() || event.eventId.length > 128 ||
        !EVENT_TYPES.has(event.type) || !validDate(event.effectiveDate) ||
        !/^\d{1,20}$/.test(String(event.codalTracingNo ?? '')) ||
        !/^[a-f0-9]{64}$/.test(String(event.documentSha256 ?? '')) ||
        !Array.isArray(event.pageReferences) || event.pageReferences.length < 1 ||
        event.pageReferences.some(ref => typeof ref !== 'string' || !ref.trim() || ref.length > 80)) {
      throw error('ATTESTATION_EVENT_INVALID');
    }
    if (eventIds.has(event.eventId.trim())) throw error('DUPLICATE_ATTESTATION_EVENT_ID');
    eventIds.add(event.eventId.trim());
    if (event.effectiveDate < range.from || event.effectiveDate > range.to) throw error('ATTESTATION_EVENT_OUTSIDE_HISTORY_RANGE');
    const doc = docsByTracing.get(String(event.codalTracingNo));
    if (!doc || doc.sha256 !== event.documentSha256) throw error('ATTESTATION_EVENT_DOCUMENT_BINDING_INVALID');
    referencedDocuments.add(String(event.codalTracingNo));
    calculateDocumentedRatio(event.calculation);
    const inputs = event.calculation.inputs;
    if (String(inputs.codalTracingNo) !== String(event.codalTracingNo) || inputs.codalEffectiveDate !== event.effectiveDate ||
        normalizeSymbol(inputs.codalSymbol) !== normalizeSymbol(instrument.symbol) ||
        normalizeIdentity(inputs.codalIssuerIdentity) !== normalizeIdentity(instrument.issuerIdentity)) {
      throw error('ATTESTATION_EVENT_IDENTITY_MISMATCH');
    }
    if (event.calculation.inputs.tsetmcSource === 'TSETMC_INSTRUMENT_SHARE_CHANGE' && event.type !== 'CAPITAL_INCREASE') {
      throw error('CODAL_EVENT_TYPE_SOURCE_MISMATCH');
    }
  }
  if (referencedDocuments.size !== docs.length) throw error('UNREFERENCED_CODAL_DOCUMENT');
  const reconciliation = payload.reconciliation;
  assertExactKeys(reconciliation, ['allEventsCovered', 'unresolvedOverlaps', 'missingDocuments', 'oracleVersion', 'result'], 'ATTESTATION_RECONCILIATION_INVALID');
  if (!isPlainObject(reconciliation) || reconciliation.allEventsCovered !== true ||
      reconciliation.unresolvedOverlaps !== 0 || reconciliation.missingDocuments !== 0 ||
      typeof reconciliation.oracleVersion !== 'string' || !reconciliation.oracleVersion.trim() || reconciliation.oracleVersion.length > 64 ||
      reconciliation.result !== 'PRICE_BASIS_RECONCILED_FOR_REVIEW') {
    throw error('ATTESTATION_RECONCILIATION_INVALID');
  }
  const review = payload.review;
  assertExactKeys(review, ['reviewerIdentity', 'independentOfDataProvider', 'reviewedAt', 'approved'], 'ATTESTATION_INDEPENDENT_REVIEW_INVALID');
  if (!isPlainObject(review) || typeof review.reviewerIdentity !== 'string' || review.reviewerIdentity.trim().length < 3 || review.reviewerIdentity.length > 160 ||
      review.independentOfDataProvider !== true || review.approved !== true || !validDateTime(review.reviewedAt)) {
    throw error('ATTESTATION_INDEPENDENT_REVIEW_INVALID');
  }
  return true;
}

function verifyAttestation(envelope, { trustRegistry, quote, now = new Date().toISOString() } = {}) {
  try {
    assertExactKeys(envelope, ['schema', 'algorithm', 'keyId', 'payload', 'signature'], 'ATTESTATION_ENVELOPE_INVALID');
    if (!isPlainObject(envelope) || envelope.schema !== ENVELOPE_SCHEMA || envelope.algorithm !== 'Ed25519' ||
        typeof envelope.keyId !== 'string' || !/^[A-Za-z0-9._:-]{8,128}$/.test(envelope.keyId) ||
        typeof envelope.signature !== 'string') throw error('ATTESTATION_ENVELOPE_INVALID');
    validatePayloadShape(envelope.payload);
    const signature = Buffer.from(envelope.signature, 'base64');
    if (signature.length !== 64 || signature.toString('base64') !== envelope.signature) throw error('ATTESTATION_SIGNATURE_ENCODING_INVALID');
    if (!isPlainObject(trustRegistry) || trustRegistry.schema !== TRUST_SCHEMA ||
        trustRegistry.status !== 'CONFIGURED' || trustRegistry.algorithm !== 'Ed25519' ||
        !Array.isArray(trustRegistry.keys) || trustRegistry.keys.length === 0) {
      return { status: 'NOT_CONFIGURED', verified: false, reason: 'TRUST_REGISTRY_NOT_CONFIGURED' };
    }
    if (!validDateTime(now)) throw error('VERIFICATION_TIME_INVALID');
    const matches = trustRegistry.keys.filter(key => key?.keyId === envelope.keyId);
    if (matches.length !== 1) throw error(matches.length ? 'TRUST_KEY_ID_AMBIGUOUS' : 'TRUST_KEY_NOT_FOUND');
    const trusted = matches[0];
    if (trusted.algorithm !== 'Ed25519' || trusted.status !== 'ACTIVE' || trusted.revokedAt) throw error('TRUST_KEY_NOT_ACTIVE');
    if (!validDateTime(trusted.validFrom) || !validDateTime(trusted.validUntil) ||
        timestampNs(now) < timestampNs(trusted.validFrom) || timestampNs(now) > timestampNs(trusted.validUntil)) {
      throw error('TRUST_KEY_OUTSIDE_VALIDITY_WINDOW');
    }
    if (!isPlainObject(trusted.scope) || !Array.isArray(trusted.scope.symbols) || !Array.isArray(trusted.scope.insCodes) ||
        !trusted.scope.symbols.some(symbol => normalizeSymbol(symbol) === normalizeSymbol(envelope.payload.instrument.symbol)) ||
        !trusted.scope.insCodes.includes(envelope.payload.instrument.insCode)) {
      throw error('TRUST_KEY_SCOPE_MISMATCH');
    }
    let publicKey;
    try { publicKey = crypto.createPublicKey(trusted.publicKeyPem); } catch { throw error('TRUST_PUBLIC_KEY_INVALID'); }
    if (publicKey.asymmetricKeyType !== 'ed25519') throw error('TRUST_KEY_MUST_BE_ED25519');
    const fingerprint = sha256(publicKey.export({ type: 'spki', format: 'der' }));
    if (!/^[a-f0-9]{64}$/.test(String(trusted.fingerprintSha256 ?? '')) || fingerprint !== trusted.fingerprintSha256) {
      throw error('TRUST_KEY_FINGERPRINT_MISMATCH');
    }
    const valid = crypto.verify(null, Buffer.from(canonicalize(envelope.payload), 'utf8'), publicKey, signature);
    if (!valid) throw error('ATTESTATION_SIGNATURE_INVALID');
    // These are signed claims about issuance, not an independent timestamp authority.
    const issuedTime = timestampNs(envelope.payload.issuedAt);
    if (issuedTime > timestampNs(now)) throw error('ATTESTATION_ISSUED_IN_FUTURE');
    if (issuedTime < timestampNs(trusted.validFrom) || issuedTime > timestampNs(trusted.validUntil)) {
      throw error('ATTESTATION_ISSUED_OUTSIDE_TRUST_WINDOW');
    }
    if (timestampNs(envelope.payload.review.reviewedAt) > issuedTime ||
        envelope.payload.sourceDocuments.some(doc => timestampNs(doc.retrievedAt) > issuedTime)) {
      throw error('ATTESTATION_EVIDENCE_AFTER_ISSUANCE');
    }
    if (!quote) throw error('CURRENT_TSETMC_QUOTE_REQUIRED');
    const { raw, total, capital, dates } = validateSeries(quote);
    const instrument = quote.priceBasisEvidence.instrument;
    if (typeof instrument.insCode !== 'string' || instrument.insCode !== envelope.payload.instrument.insCode ||
        normalizeSymbol(instrument.symbol) !== normalizeSymbol(envelope.payload.instrument.symbol) ||
        normalizeSymbol(quote.symbol) !== normalizeSymbol(envelope.payload.instrument.symbol) ||
        normalizeIdentity(instrument.name ?? instrument.issuerIdentity) !== normalizeIdentity(envelope.payload.instrument.issuerIdentity)) {
      throw error('ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
    }
    const range = envelope.payload.historyRange;
    if (range.from !== dates[0] || range.to !== dates.at(-1) || range.rowCount !== raw.length ||
        range.rawSeriesSha256 !== sha256(raw) || range.totalReturnSeriesSha256 !== sha256(total) ||
        range.capitalOnlySeriesSha256 !== sha256(capital)) {
      throw error('ATTESTATION_QUOTE_FINGERPRINT_MISMATCH');
    }
    reconcileEvents(quote, envelope.payload.events);
    return {
      status: 'PRICE_BASIS_ATTESTED',
      verified: true,
      keyId: envelope.keyId,
      attestationId: envelope.payload.attestationId,
      payloadSha256: sha256(canonicalize(envelope.payload))
    };
  } catch (err) {
    return { status: 'REJECTED', verified: false, reason: String(err?.code || err?.message || 'ATTESTATION_REJECTED') };
  }
}

function createQuoteVerifier({ trustRegistry, envelope, now } = {}) {
  return quote => verifyAttestation(envelope, { trustRegistry, quote, now }).status === 'PRICE_BASIS_ATTESTED';
}

module.exports = Object.freeze({
  ENVELOPE_SCHEMA,
  PAYLOAD_SCHEMA,
  TRUST_SCHEMA,
  MAX_DOCUMENT_BYTES,
  canonicalize,
  sha256,
  safeCodalUrl,
  detectDocumentFormat,
  fetchOfficialCodalDocument,
  calculateDocumentedRatio,
  buildCodalReviewPacket,
  validateSeries,
  reconcileEvents,
  buildAttestationPayload,
  createAttestation,
  signAttestation,
  validatePayloadShape,
  verifyAttestation,
  createQuoteVerifier
});
