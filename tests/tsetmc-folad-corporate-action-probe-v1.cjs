'use strict';
// Bounded, read-only TSETMC corporate-action probe for one public instrument.
// No retries, no auth, no anti-bot bypass, no portfolio access, no mutations.
const fs = require('node:fs');
const path = require('node:path');

const INSTRUMENT = Object.freeze({ symbol: 'فولاد', insCode: '46348559193224090' });
const DATE_FROM = '20220801';
const DATE_TO = '20220820';
const TIMEOUT_MS = 12000;
const MAX_BYTES = 2 * 1024 * 1024;
const ORIGIN = 'https://cdn.tsetmc.com';
const TARGETS = Object.freeze([
  {
    role: 'price_adjustments',
    url: ORIGIN + '/api/ClosingPrice/GetPriceAdjustList/' + INSTRUMENT.insCode,
    responseKey: 'priceAdjust'
  },
  {
    role: 'share_changes',
    url: ORIGIN + '/api/Instrument/GetInstrumentShareChange/' + INSTRUMENT.insCode,
    responseKey: 'instrumentShareChange'
  }
]);

function classifyNetworkError(error) {
  const code = String(error?.cause?.code || error?.code || '').toUpperCase();
  const name = String(error?.name || 'Error');
  if (['EAI_AGAIN', 'ENOTFOUND', 'EAI_FAIL', 'EAI_NODATA'].includes(code)) return 'DNS';
  if (/^(CERT_|ERR_TLS_|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT)/.test(code)) return 'TLS';
  if (['UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'ETIMEDOUT', 'ECONNABORTED', 'ABORT_ERR'].includes(code) ||
      name === 'AbortError' || name === 'TimeoutError') return 'CONNECT_TIMEOUT';
  if (code === 'ECONNREFUSED') return 'CONNECTION_REFUSED';
  if (['ECONNRESET', 'UND_ERR_SOCKET', 'EPIPE'].includes(code)) return 'CONNECTION_RESET';
  return 'UNKNOWN';
}

function selectRelevantRows(target, payload) {
  const rows = payload?.[target.responseKey];
  if (!Array.isArray(rows)) return { status: 'UNVERIFIED_RESPONSE_SCHEMA', totalRows: null, relevantRows: [] };
  const relevantRows = rows.filter(row => {
    const date = String(row?.dEven ?? '').replace(/\D/g, '');
    return /^\d{8}$/.test(date) && date >= DATE_FROM && date <= DATE_TO;
  });
  if (target.role === 'share_changes') {
    const seen = new Set();
    const unique = [];
    for (const row of relevantRows) {
      const key = [row.dEven, row.numberOfShareOld, row.numberOfShareNew].join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(row);
    }
    return {
      status: unique.length ? 'HTTP_200_RELEVANT_ROWS' : rows.length ? 'HTTP_200_NO_ROWS_IN_WINDOW' : 'HTTP_200_EMPTY',
      totalRows: rows.length,
      relevantRows: unique,
      duplicateRowsRemoved: relevantRows.length - unique.length
    };
  }
  return {
    status: relevantRows.length ? 'HTTP_200_RELEVANT_ROWS' : rows.length ? 'HTTP_200_NO_ROWS_IN_WINDOW' : 'HTTP_200_EMPTY',
    totalRows: rows.length,
    relevantRows
  };
}

async function fetchTarget(target, { fetchImpl = globalThis.fetch } = {}) {
  let parsedUrl;
  try { parsedUrl = new URL(target.url); } catch { return { role: target.role, status: 'REJECTED_INVALID_URL' }; }
  if (parsedUrl.origin !== ORIGIN || parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
    return { role: target.role, status: 'REJECTED_NON_OFFICIAL_ORIGIN' };
  }
  const started = Date.now();
  let response;
  try {
    response = await fetchImpl(target.url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'manual',
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; SahambanReadOnlyAudit/1.0)' },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (error) {
    return {
      role: target.role, url: target.url, status: 'NETWORK_ERROR',
      elapsedMs: Date.now() - started,
      networkCategory: classifyNetworkError(error),
      errorName: String(error?.name || 'Error'),
      errorCode: String(error?.cause?.code || error?.code || '') || null
    };
  }
  const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() || null;
  if (response.status >= 300 && response.status < 400) {
    return { role: target.role, url: target.url, status: 'UNVERIFIED_REDIRECT_NOT_FOLLOWED', httpStatus: response.status, contentType };
  }
  if (!response.ok) return { role: target.role, url: target.url, status: 'HTTP_ERROR', httpStatus: response.status, contentType };
  if (contentType && !/(json|text\/plain)/i.test(contentType)) {
    return { role: target.role, url: target.url, status: 'UNVERIFIED_CONTENT_TYPE', httpStatus: response.status, contentType };
  }
  let bytes;
  try {
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared > MAX_BYTES) return { role: target.role, url: target.url, status: 'RESPONSE_SIZE_LIMIT', declaredBytes: declared };
    bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_BYTES) return { role: target.role, url: target.url, status: 'RESPONSE_SIZE_LIMIT', byteCount: bytes.length };
  } catch (error) {
    return { role: target.role, url: target.url, status: 'RESPONSE_READ_ERROR', errorName: String(error?.name || 'Error') };
  }
  let payload;
  try { payload = JSON.parse(bytes.toString('utf8')); }
  catch { return { role: target.role, url: target.url, status: 'UNVERIFIED_INVALID_JSON', httpStatus: response.status, byteCount: bytes.length }; }
  const selected = selectRelevantRows(target, payload);
  return {
    role: target.role, url: target.url, status: selected.status,
    httpStatus: response.status, contentType, byteCount: bytes.length,
    elapsedMs: Date.now() - started, totalRows: selected.totalRows,
    relevantRows: selected.relevantRows, duplicateRowsRemoved: selected.duplicateRowsRemoved || 0
  };
}

async function run({ fetchImpl = globalThis.fetch, outputPath = path.join(process.cwd(), 'test-artifacts', 'tsetmc-folad-corporate-action-probe-v1.json') } = {}) {
  const results = [];
  for (const target of TARGETS) results.push(await fetchTarget(target, { fetchImpl }));
  const verified = results.filter(x => x.status === 'HTTP_200_RELEVANT_ROWS');
  const report = {
    schema: 'sahamban.tsetmc.folad-corporate-action-probe.v1',
    checkedAt: new Date().toISOString(),
    instrument: INSTRUMENT,
    dateWindowGregorian: { from: DATE_FROM, to: DATE_TO },
    scope: 'Two bounded read-only HTTPS GETs to the TSETMC CDN for one public instrument; no retries, auth, anti-bot bypass, holdings access or production mutation.',
    results,
    status: verified.length === 2 ? 'DIRECT_TSETMC_BOTH_FEEDS_VERIFIED' : verified.length ? 'DIRECT_TSETMC_PARTIAL' : 'UNVERIFIED_DIRECT_TSETMC',
    priceAdjustmentAllowed: false,
    totalReturnSeriesApproved: false
  };
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + '\n');
  console.log('TSETMC_FOLAD_CORPORATE_ACTION_STATUS: ' + report.status);
  console.log('TSETMC_FOLAD_CORPORATE_ACTION: ' + JSON.stringify(report));
  return report;
}

if (require.main === module) run().catch(error => {
  console.error('TSETMC_FOLAD_CORPORATE_ACTION_FATAL: ' + String(error?.name || 'Error'));
  process.exitCode = 1;
});

module.exports = Object.freeze({
  INSTRUMENT, DATE_FROM, DATE_TO, ORIGIN, TARGETS,
  classifyNetworkError, selectRelevantRows, fetchTarget, run
});
