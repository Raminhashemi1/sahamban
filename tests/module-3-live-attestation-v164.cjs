'use strict';

/*
 * Read-only Module 3 acceptance evidence for فولاد.
 * This probe never signs, never trusts mirror files as original CODAL documents,
 * and never enables a price basis or trading signal.
 */

const fs = require('node:fs');
const path = require('node:path');
const live = require('../decision-support-tsetmc-live-v163.js');
const codal = require('../codal-disclosure-v137.js');
const attestor = require('../price-basis-attestor-v1.js');
const trustRegistry = require('../config/price-basis-trust-anchors.v1.json');

const SYMBOL = 'فولاد';
const CODAL_SEARCH_URL = 'https://search.codal.ir/api/search/v2/q';
const MAX_SEARCH_PAGES = 20;
const MAX_DOCUMENTS = 12;
const MAX_METADATA_BYTES = 1024 * 1024;
const EVENT_TITLE = /افزایش\s*سرمایه|سود\s*نقدی|مجمع/i;

function save(status, details = {}) {
  const report = {
    schema: 'sahamban.module3.live-attestation.v164',
    checkedAt: new Date().toISOString(),
    symbol: SYMBOL,
    status,
    scope: 'One public issuer; read-only TSETMC history and direct CODAL metadata/document probes. No private key, no signature, no portfolio data, no trading authorization.',
    ...details
  };
  fs.mkdirSync(path.join(__dirname, '..', 'test-artifacts'), { recursive: true });
  fs.writeFileSync(
    path.join(__dirname, '..', 'test-artifacts', 'module-3-live-attestation-v164.json'),
    JSON.stringify(report, null, 2) + '\n'
  );
  console.log('MODULE_3_LIVE_ATTESTATION_STATUS: ' + status);
  console.log('MODULE_3_LIVE_ATTESTATION_EVIDENCE: ' + JSON.stringify(report));
}

async function readBoundedText(response, maxBytes) {
  const length = response.headers?.get?.('content-length');
  if (length !== null && length !== undefined &&
      (!/^\d+$/.test(length) || Number(length) > maxBytes)) {
    throw Object.assign(new Error('CODAL_RESPONSE_SIZE_INVALID'), { code: 'CODAL_RESPONSE_SIZE_INVALID' });
  }
  const reader = response.body?.getReader?.();
  if (!reader) throw Object.assign(new Error('CODAL_RESPONSE_BODY_UNAVAILABLE'), { code: 'CODAL_RESPONSE_BODY_UNAVAILABLE' });
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value?.byteLength || 0;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw Object.assign(new Error('CODAL_RESPONSE_SIZE_INVALID'), { code: 'CODAL_RESPONSE_SIZE_INVALID' });
      }
      chunks.push(Buffer.from(part.value));
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  if (!total) throw Object.assign(new Error('CODAL_EMPTY_RESPONSE'), { code: 'CODAL_EMPTY_RESPONSE' });
  return Buffer.concat(chunks, total).toString('utf8');
}

async function fetchDirectCodalPage(pageNumber) {
  const url = new URL(CODAL_SEARCH_URL);
  url.search = new URLSearchParams({
    Symbol: SYMBOL,
    PageNumber: String(pageNumber),
    LetterType: '-1',
    Category: '-1',
    TracingNo: '-1',
    search: 'true'
  }).toString();

  const response = await fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      Accept: 'application/json, application/xml;q=0.8, text/xml;q=0.7',
      'User-Agent': 'Mozilla/5.0 (compatible; SahambanModule3ReadOnly/1.0)'
    }
  });
  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) {
    throw Object.assign(new Error('CODAL_HTTP_' + response.status), {
      code: 'CODAL_HTTP_ERROR',
      httpStatus: response.status,
      contentType
    });
  }
  const raw = await readBoundedText(response, MAX_METADATA_BYTES);
  const parsed = codal.parsePayload(raw, contentType);
  const reviewed = codal.review(parsed, SYMBOL);
  if (!Number.isSafeInteger(parsed.Total) || parsed.Total < 0 ||
      !Array.isArray(parsed.Letters) || parsed.Letters.length > 100) {
    throw Object.assign(new Error('CODAL_METADATA_SCHEMA_INVALID'), { code: 'CODAL_METADATA_SCHEMA_INVALID' });
  }

  const items = parsed.Letters.map(row => {
    const checked = codal.review({ Total: 1, Page: pageNumber, Letters: [row] }, SYMBOL).items[0];
    if (!checked) return null;
    return {
      symbol: checked.symbol,
      title: checked.title,
      tracingNo: checked.tracingNo,
      published: checked.published,
      hasPdf: checked.hasPdf,
      hasExcel: checked.hasExcel,
      reportUrl: codal.reportUrl(row?.Url),
      attachmentUrl: codal.reportUrl(row?.AttachmentUrl),
      excelUrl: codal.excelUrl(row?.ExcelUrl)
    };
  }).filter(Boolean);

  return {
    pageNumber,
    httpStatus: response.status,
    contentType,
    total: parsed.Total,
    returned: parsed.Letters.length,
    accepted: items,
    rejected: reviewed.rejected,
    status: reviewed.status
  };
}

function isDirectBinaryUrl(raw) {
  if (typeof raw !== 'string') return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return false;
    const host = url.hostname.toLowerCase();
    if (host === 'excel.codal.ir') return /^\/service\/Excel\/GetAll\/[A-Za-z0-9%=_-]{8,256}\/\d{1,3}$/i.test(url.pathname);
    if (host !== 'codal.ir' && host !== 'www.codal.ir') return false;
    if (/^\/DownloadFile\.aspx$/i.test(url.pathname)) return url.searchParams.size > 0;
    return /^\/Reports\/(?!Decision\.aspx$)/i.test(url.pathname) && url.searchParams.size > 0;
  } catch {
    return false;
  }
}

async function searchDirectCodal() {
  const first = await fetchDirectCodalPage(1);
  const pageSize = Math.max(first.returned, 1);
  const pageCount = Math.max(1, Math.ceil(first.total / pageSize));
  const pagesToFetch = Math.min(pageCount, MAX_SEARCH_PAGES);
  const pages = [first];
  for (let page = 2; page <= pagesToFetch; page++) {
    pages.push(await fetchDirectCodalPage(page));
  }

  const unique = new Map();
  let rejected = 0;
  let pageTotalsConsistent = true;
  for (const result of pages) {
    rejected += result.rejected;
    if (result.total !== first.total) pageTotalsConsistent = false;
    for (const item of result.accepted) {
      if (unique.has(item.tracingNo)) {
        pageTotalsConsistent = false;
        continue;
      }
      unique.set(item.tracingNo, item);
    }
  }

  const complete = pages.length === pageCount &&
    pageTotalsConsistent &&
    rejected === 0 &&
    unique.size === first.total;
  const filings = [...unique.values()];
  const eventCandidates = filings.filter(item => EVENT_TITLE.test(item.title));
  return {
    status: complete ? 'DIRECT_CODAL_METADATA_COMPLETE' : 'DIRECT_CODAL_METADATA_PARTIAL',
    directCodal: true,
    originVerified: true,
    fallbackUsed: false,
    sourceUrl: CODAL_SEARCH_URL,
    totalResults: first.total,
    pageCount,
    pagesFetched: pages.length,
    acceptedFilings: filings.length,
    rejectedFilings: rejected,
    complete,
    pageTotalsConsistent,
    eventCandidateCount: eventCandidates.length,
    eventCandidates,
    filings
  };
}

async function fetchOriginalDocuments(eventCandidates) {
  const results = [];
  const selected = eventCandidates.slice(0, MAX_DOCUMENTS);
  for (const filing of selected) {
    const urls = [];
    if (isDirectBinaryUrl(filing.attachmentUrl)) urls.push(filing.attachmentUrl);
    if (isDirectBinaryUrl(filing.excelUrl) && !urls.includes(filing.excelUrl)) urls.push(filing.excelUrl);
    if (isDirectBinaryUrl(filing.reportUrl) && !urls.includes(filing.reportUrl)) urls.push(filing.reportUrl);

    if (!urls.length) {
      results.push({
        tracingNo: filing.tracingNo,
        title: filing.title,
        published: filing.published,
        status: 'ORIGINAL_BINARY_URL_UNAVAILABLE',
        reportUrl: filing.reportUrl,
        attachmentUrl: filing.attachmentUrl,
        excelUrl: filing.excelUrl
      });
      continue;
    }

    let accepted = null;
    const attempts = [];
    for (const url of urls) {
      try {
        const evidence = await attestor.fetchOfficialCodalDocument({
          tracingNo: filing.tracingNo,
          originalUrl: url,
          fetchImpl: globalThis.fetch,
          timeoutMs: 15000,
          retrievedAt: new Date().toISOString()
        });
        accepted = {
          tracingNo: evidence.tracingNo,
          title: filing.title,
          published: filing.published,
          originalUrl: evidence.originalUrl,
          retrievedAt: evidence.retrievedAt,
          sha256: evidence.sha256,
          format: evidence.format,
          fileSizeBytes: evidence.fileSizeBytes,
          originVerified: evidence.originVerified
        };
        break;
      } catch (error) {
        attempts.push({
          url,
          reason: String(error?.code || error?.message || 'DOCUMENT_FETCH_FAILED').slice(0, 160)
        });
      }
    }
    results.push(accepted || {
      tracingNo: filing.tracingNo,
      title: filing.title,
      published: filing.published,
      status: 'ORIGINAL_DOCUMENT_FETCH_FAILED',
      attempts
    });
  }
  return {
    candidateCount: eventCandidates.length,
    attemptedCount: selected.length,
    limit: MAX_DOCUMENTS,
    complete: eventCandidates.length > 0 &&
      eventCandidates.length <= MAX_DOCUMENTS &&
      results.length === eventCandidates.length &&
      results.every(item => item.originVerified === true),
    results
  };
}

async function main() {
  let liveQuote = null;
  let reviewPacket = null;
  let reviewPacketError = null;
  let tsetmc = { status: 'NOT_RUN' };
  let codalSearch = { status: 'NOT_RUN', directCodal: false, originVerified: false };
  let documents = { candidateCount: 0, attemptedCount: 0, complete: false, results: [] };

  try {
    const quote = await live.fetchSymbol({ symbol: SYMBOL, fetchImpl: globalThis.fetch });
    liveQuote = quote;
    const series = quote.priceBasisSeries || {};
    const events = quote.priceBasisEvidence?.events || {};
    const raw = Array.isArray(series.raw) ? series.raw : [];
    const total = Array.isArray(series.totalReturnCandidate) ? series.totalReturnCandidate : null;
    const capital = Array.isArray(series.capitalOnlyAdjusted) ? series.capitalOnlyAdjusted : [];
    tsetmc = {
      status: quote.priceBasisStatus,
      instrument: quote.priceBasisEvidence?.instrument || null,
      historyRange: {
        from: raw[0]?.date || null,
        to: raw.at(-1)?.date || null,
        rowCount: raw.length
      },
      series: {
        rawRows: raw.length,
        totalReturnRows: total?.length || 0,
        capitalOnlyRows: capital.length,
        rawSha256: raw.length ? attestor.sha256(raw) : null,
        totalReturnSha256: total?.length ? attestor.sha256(total) : null,
        capitalOnlySha256: capital.length ? attestor.sha256(capital) : null
      },
      events: {
        priceAdjustmentsInRange: events.priceAdjustmentsInRange || [],
        shareChangesInRange: events.shareChangesInRange || [],
        overlaps: events.overlaps || [],
        overlapCount: Number(events.overlapCount || 0),
        totalReturnAvailable: events.totalReturnAvailable === true
      },
      tradeAuthorization: {
        providerAuthenticated: false,
        corporateActionsVerified: false,
        priceBasisAttested: false,
        capitalAdjustmentAllowed: false,
        entryEligible: false,
        tradingSignalsEnabled: false
      }
    };
  } catch (error) {
    tsetmc = {
      status: 'INSUFFICIENT_EVIDENCE',
      reason: String(error?.code || error?.message || 'TSETMC_FETCH_FAILED').slice(0, 200)
    };
  }

  if (liveQuote) {
    try {
      reviewPacket = attestor.buildCodalReviewPacket(liveQuote);
    } catch (error) {
      reviewPacketError = String(error?.code || error?.message || 'REVIEW_PACKET_BUILD_FAILED').slice(0, 200);
    }
  }

  try {
    codalSearch = await searchDirectCodal();
    documents = await fetchOriginalDocuments(codalSearch.eventCandidates);
  } catch (error) {
    codalSearch = {
      status: 'DIRECT_CODAL_UNVERIFIED',
      directCodal: false,
      originVerified: false,
      fallbackUsed: false,
      reason: String(error?.code || error?.message || 'CODAL_SEARCH_FAILED').slice(0, 200),
      httpStatus: error?.httpStatus || null,
      contentType: error?.contentType || null
    };
  }

  const blockers = [];
  if (tsetmc.status !== 'THREE_MODE_FETCHED_FOR_REVIEW') blockers.push('TSETMC_HISTORY_NOT_FETCHED');
  if (Number(tsetmc.events?.overlapCount || 0) > 0) blockers.push('TSETMC_EVENT_OVERLAPS_REQUIRE_CODAL_RECONCILIATION');
  if (codalSearch.complete !== true) blockers.push('DIRECT_CODAL_METADATA_COVERAGE_INCOMPLETE');
  if (documents.complete !== true) blockers.push('ORIGINAL_CODAL_DOCUMENT_COVERAGE_INCOMPLETE');
  if (trustRegistry.status !== 'CONFIGURED' || !Array.isArray(trustRegistry.keys) || !trustRegistry.keys.length) {
    blockers.push('APPROVED_ED25519_PUBLIC_KEY_NOT_CONFIGURED');
  }
  blockers.push('INDEPENDENT_DOCUMENT_AND_RATIO_REVIEW_NOT_SUPPLIED');
  if (reviewPacket) blockers.push('CODAL_REVIEW_PACKET_REQUIRES_INDEPENDENT_COMPLETION');
  blockers.push('ED25519_PRIVATE_KEY_NOT_PROVIDED_TO_CI');

  let status = 'NOT_READY_FOR_ATTESTATION';
  if (tsetmc.status !== 'THREE_MODE_FETCHED_FOR_REVIEW') status = 'TSETMC_FETCH_UNAVAILABLE';
  else if (Number(tsetmc.events?.overlapCount || 0) > 0) status = 'TSETMC_OVERLAP_REVIEW_REQUIRED';
  else if (codalSearch.complete !== true) status = 'DIRECT_CODAL_METADATA_INCOMPLETE';
  else if (documents.complete !== true) status = 'ORIGINAL_CODAL_DOCUMENTS_INCOMPLETE';

  save(status, {
    tsetmc,
    reviewPacket,
    reviewPacketError,
    codalSearch,
    originalDocuments: documents,
    trustRegistryStatus: trustRegistry.status,
    attestation: {
      issued: false,
      status: 'NOT_ISSUED',
      blockers,
      privateKeyLoaded: false,
      signer: null
    }
  });
}

main().catch(error => {
  save('UNVERIFIED_DIAGNOSTIC_ERROR', {
    reason: String(error?.code || error?.message || 'UNVERIFIED_DIAGNOSTIC_ERROR').slice(0, 200),
    attestation: { issued: false, status: 'NOT_ISSUED', privateKeyLoaded: false }
  });
});
