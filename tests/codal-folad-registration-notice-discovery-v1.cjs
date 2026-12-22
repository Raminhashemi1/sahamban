'use strict';
// Bounded follow-up discovery only. No guessed tracing numbers, PDF requests,
// raw-document downloads, or legal/financial acceptance decisions.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildRelayRoot, boundedResponseBytes } = require('./codal-iran-relay-document-capture-v1.cjs');
const { normalizeFa, normalizeLetter, buildOfficialPdfUrl } = require('./codal-iran-relay-registration-notice-capture-v1.cjs');

const REGISTRATION_WINDOWS = Object.freeze([
  Object.freeze({ followupForTracingNo: '176310', relatedMarketDate: 20140806, oldShares: 36000000000, newShares: 50000000000, fromDate: '1393/07/01', toDate: '1393/09/30' }),
  Object.freeze({ followupForTracingNo: '176310', relatedMarketDate: 20140806, oldShares: 36000000000, newShares: 50000000000, fromDate: '1393/10/01', toDate: '1393/12/29' }),
  Object.freeze({ followupForTracingNo: '176310', relatedMarketDate: 20140806, oldShares: 36000000000, newShares: 50000000000, fromDate: '1394/01/01', toDate: '1394/03/31' }),
  Object.freeze({ followupForTracingNo: '176310', relatedMarketDate: 20140806, oldShares: 36000000000, newShares: 50000000000, fromDate: '1394/04/01', toDate: '1394/04/30' }),
  Object.freeze({ followupForTracingNo: '232739', relatedMarketDate: 20151018, oldShares: 50000000000, newShares: 75000000000, fromDate: '1394/09/01', toDate: '1394/12/29' }),
  Object.freeze({ followupForTracingNo: '232739', relatedMarketDate: 20151018, oldShares: 50000000000, newShares: 75000000000, fromDate: '1395/01/01', toDate: '1395/03/31' }),
  Object.freeze({ followupForTracingNo: '232739', relatedMarketDate: 20151018, oldShares: 50000000000, newShares: 75000000000, fromDate: '1395/04/01', toDate: '1395/04/29' })
]);
const PRIOR_SEARCH_WINDOWS = Object.freeze([
  Object.freeze({ fromDate: '1393/04/01', toDate: '1393/06/31', marketDate: 20140806 }),
  Object.freeze({ fromDate: '1394/05/01', toDate: '1394/08/30', marketDate: 20151018 })
]);
const PAGE_CAP = 3;

function targets(root, window, page) {
  const relay = new URL('/v1/codal/search', root);
  relay.searchParams.set('symbol', 'فولاد');
  relay.searchParams.set('pageNumber', String(page));
  relay.searchParams.set('fromDate', window.fromDate);
  relay.searchParams.set('toDate', window.toDate);

  const source = new URL('https://search.codal.ir/api/search/v2/q');
  source.search = new URLSearchParams({
    Symbol: 'فولاد',
    PageNumber: String(page),
    LetterType: '-1',
    Category: '-1',
    TracingNo: '-1',
    search: 'true',
    FromDate: window.fromDate,
    ToDate: window.toDate
  }).toString();
  return { relay: relay.href, source: source.href };
}

function classify(title) {
  const value = normalizeFa(title);
  if (value.includes(normalizeFa('آگهی ثبت افزایش سرمایه'))) return 'REGISTRATION_NOTICE_CANDIDATE';
  if (value.includes(normalizeFa('تعهد ثبت افزایش سرمایه')) ||
      value.includes(normalizeFa('ثبت افزایش سرمایه تا قبل'))) return 'ISSUER_COMMITMENT_CANDIDATE';
  if (value.includes(normalizeFa('افزایش سرمایه')) ||
      value.includes(normalizeFa('مجمع عمومی فوق العاده'))) return 'CAPITAL_ACTION_CANDIDATE';
  if (value.includes(normalizeFa('مجمع عمومی عادی سالیانه'))) return 'ANNUAL_DECISION_CANDIDATE';
  return 'OTHER';
}

function nullableBoolean(value) {
  if (value === true || value === 1 || value === '1' ||
      (typeof value === 'string' && value.trim().toLowerCase() === 'true')) return true;
  if (value === false || value === 0 || value === '0' ||
      (typeof value === 'string' && value.trim().toLowerCase() === 'false')) return false;
  return null;
}

function safeCandidate(rawLetter, window) {
  const letter = normalizeLetter(rawLetter);
  const kind = classify(letter.title);
  if (kind === 'OTHER') return null;
  const hasHtml = nullableBoolean(rawLetter?.HasHtml ?? rawLetter?.hasHtml);
  let officialPdfUrl = null;
  if (letter.hasPdf === true) {
    try { officialPdfUrl = buildOfficialPdfUrl(letter); } catch {}
  }
  return {
    tracingNo: letter.tracingNo,
    title: letter.title,
    publishDateTime: letter.publishDateTime,
    kind,
    letterSerial: letter.letterSerial,
    letterType: letter.letterType,
    hasPdf: letter.hasPdf,
    hasHtml,
    officialPdfUrl,
    pdfMetadataReady: Boolean(officialPdfUrl),
    searchWindowCommitmentTracingNo: window.followupForTracingNo,
    relatedMarketDate: window.relatedMarketDate
  };
}

async function run({
  appName = process.env.LIARA_APP_NAME,
  token = process.env.CODAL_RELAY_TOKEN,
  fetchImpl = globalThis.fetch,
  outputDir = path.join('test-artifacts', 'codal-folad-registration-notice-discovery-v1')
} = {}) {
  const root = buildRelayRoot(appName);
  if (typeof token !== 'string' || token.length < 32) throw new Error('CODAL_RELAY_TOKEN_INVALID');
  fs.mkdirSync(outputDir, { recursive: true });

  const report = {
    schema: 'sahamban.codal.folad-registration-notice-discovery.v1',
    symbol: 'فولاد',
    checkedAt: new Date().toISOString(),
    scope: 'Seven bounded official CODAL search windows after the previously captured 1393/04/01–1393/06/31 and 1394/05/01–1394/08/30 windows. Search metadata only; no PDF/document requests.',
    priorSearchWindowsExcluded: PRIOR_SEARCH_WINDOWS,
    windows: [],
    registrationNoticeCandidates: [],
    issuerCommitmentCandidates: [],
    pdfRequestsMade: false,
    downloadedDocumentCount: 0,
    status: 'INCOMPLETE',
    allHistoryCovered: false,
    legalEffectiveDatesVerified: false,
    correctionPrecedenceVerified: false,
    priceAdjustmentAllowed: false,
    totalReturnApproved: false
  };

  let denied = false;
  for (const window of REGISTRATION_WINDOWS) {
    if (denied) break;
    const result = { ...window, pages: [], candidates: [], status: 'INCOMPLETE' };
    report.windows.push(result);
    const seen = new Set();
    let total = null;
    let stable = true;

    for (let page = 1; page <= PAGE_CAP; page++) {
      const target = targets(root, window, page);
      const row = { page, sourceUrl: target.source, status: 'INCOMPLETE' };
      result.pages.push(row);
      try {
        const response = await fetchImpl(target.relay, {
          method: 'GET',
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(20000),
          headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }
        });
        row.httpStatus = response.status;
        const headers = response.headers;
        if (response.status !== 200 || response.redirected ||
            headers.get('x-sahamban-relay-transport') !== 'iran' ||
            headers.get('x-sahamban-relay-source') !== 'CODAL_DIRECT' ||
            headers.get('x-sahamban-relay-upstream-status') !== '200' ||
            headers.get('x-sahamban-relay-upstream-url') !== target.source ||
            !String(headers.get('content-type') || '').toLowerCase().includes('application/json')) {
          throw new Error('OFFICIAL_SEARCH_PROVENANCE_UNVERIFIED');
        }
        const bytes = await boundedResponseBytes(response);
        if (!bytes || bytes.length > 2 * 1024 * 1024) throw new Error('SEARCH_BYTES_UNVERIFIED');
        row.file = 'registration-' + window.fromDate.replace(/\//g, '') +
          '-to-' + window.toDate.replace(/\//g, '') + '-page-' + page + '.json';
        row.byteCount = bytes.length;
        row.sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
        fs.writeFileSync(path.join(outputDir, row.file), bytes);

        const payload = JSON.parse(bytes.toString('utf8'));
        if (!Array.isArray(payload?.Letters) ||
            !Number.isSafeInteger(Number(payload.Total)) ||
            payload.Total === null || Number(payload.Total) < 0) {
          throw new Error('SEARCH_SCHEMA_UNVERIFIED');
        }
        const reportedTotal = Number(payload.Total);
        if (total === null) total = reportedTotal;
        else if (total !== reportedTotal) stable = false;
        row.total = reportedTotal;
        row.rows = payload.Letters.length;

        for (const rawLetter of payload.Letters) {
          const letter = normalizeLetter(rawLetter);
          const id = String(letter.tracingNo || '');
          if (!/^[1-9]\d{0,11}$/.test(id) ||
              normalizeFa(letter.symbol) !== 'فولاد' ||
              typeof letter.title !== 'string' || !letter.title.trim()) {
            throw new Error('SEARCH_ROW_IDENTITY_UNVERIFIED');
          }
          if (seen.has(id)) {
            stable = false;
            continue;
          }
          seen.add(id);
          const candidate = safeCandidate(rawLetter, window);
          if (!candidate) continue;
          result.candidates.push(candidate);
          if (candidate.kind === 'REGISTRATION_NOTICE_CANDIDATE') {
            report.registrationNoticeCandidates.push(candidate);
          } else if (candidate.kind === 'ISSUER_COMMITMENT_CANDIDATE') {
            report.issuerCommitmentCandidates.push(candidate);
          }
        }

        row.status = 'OFFICIAL_SEARCH_BYTES_CAPTURED';
        if (stable && seen.size === total) {
          result.status = 'WINDOW_SEARCH_COMPLETE';
          break;
        }
        if (!payload.Letters.length) {
          result.status = 'PAGINATION_INCOMPLETE';
          break;
        }
      } catch (error) {
        row.error = String(error?.message || error).slice(0, 160);
        if ([401, 403, 429].includes(row.httpStatus)) denied = true;
        break;
      }
    }

    result.uniqueRows = seen.size;
    result.reportedTotal = total;
    if (result.status === 'INCOMPLETE' &&
        result.pages.length === PAGE_CAP &&
        result.pages.every(item => item.status === 'OFFICIAL_SEARCH_BYTES_CAPTURED')) {
      result.status = 'PAGE_CAP_OR_UNSTABLE_PAGINATION';
    }
  }

  report.status = report.windows.length === REGISTRATION_WINDOWS.length &&
    report.windows.every(window => window.status === 'WINDOW_SEARCH_COMPLETE')
    ? 'SEVEN_BOUNDED_REGISTRATION_WINDOWS_COMPLETE'
    : 'PARTIAL_DISCOVERY';

  fs.writeFileSync(path.join(outputDir, 'capture.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('CODAL_FOLAD_REGISTRATION_NOTICE_DISCOVERY: ' + JSON.stringify(report));
  return report;
}

if (require.main === module) {
  run().then(report => {
    if (report.status !== 'SEVEN_BOUNDED_REGISTRATION_WINDOWS_COMPLETE') process.exitCode = 1;
  }).catch(error => {
    console.error(String(error?.message || error).slice(0, 160));
    process.exitCode = 1;
  });
}

module.exports = Object.freeze({
  REGISTRATION_WINDOWS,
  PRIOR_SEARCH_WINDOWS,
  PAGE_CAP,
  targets,
  classify,
  safeCandidate,
  run
});
