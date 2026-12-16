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
const codalEventSearch = require('../module-3-codal-event-search-v165.js');
const trustRegistry = require('../config/price-basis-trust-anchors.v1.json');

const SYMBOL = 'فولاد';
const CODAL_WORKER_BASE_URL = String(process.env.SAHAMBAN_CODAL_WORKER_URL || 'https://sahamban-pro-pilot.rhashemi284.workers.dev').replace(/\/+$/, '');
const PWA_ORIGIN = 'https://raminhashemi1.github.io';
const MAX_PAGES_PER_EVENT_WINDOW = 3;
const MAX_DOCUMENTS = 14;
const CODAL_MIN_REQUEST_INTERVAL_MS = 2200;
const waitForCodalRequest = codalEventSearch.createMinimumIntervalGate({
  minimumIntervalMs: CODAL_MIN_REQUEST_INTERVAL_MS
});
const MAX_METADATA_BYTES = 1024 * 1024;
const EVENT_TITLE = /افزایش\s*سرمایه|سود\s*نقدی|مجمع/i;

function save(status, details = {}) {
  const report = {
    schema: 'sahamban.module3.live-attestation.v164',
    checkedAt: new Date().toISOString(),
    symbol: SYMBOL,
    status,
    scope: 'One public issuer; read-only TSETMC history and official CODAL search/document reads through the exact-origin, allowlisted Cloudflare Worker proxy. No private key, no signature, no portfolio data, no trading authorization.',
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

async function fetchDirectCodalPage(pageNumber, window = {}) {
  await waitForCodalRequest();
  const url = new URL('/api/v1/public/codal-event-search', CODAL_WORKER_BASE_URL);
  url.search = new URLSearchParams({
    symbol: SYMBOL,
    pageNumber: String(pageNumber),
    fromDate: String(window.fromDate || ''),
    toDate: String(window.toDate || '')
  }).toString();
  const response = await fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(25000),
    headers: { Origin: PWA_ORIGIN, Accept: 'application/json' }
  });
  const envelope = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error('CODAL_WORKER_HTTP_' + response.status + '_' +
      String(envelope?.error || 'INVALID_RESPONSE')), {
      code: 'CODAL_WORKER_HTTP_' + response.status + '_' + String(envelope?.error || 'INVALID_RESPONSE'),
      httpStatus: response.status,
      networkCategory: typeof envelope?.networkCategory === 'string' ? envelope.networkCategory : null,
      upstreamStatus: Number.isSafeInteger(envelope?.upstreamStatus) ? envelope.upstreamStatus : null,
      networkDiagnostic: envelope && typeof envelope === 'object' ? {
        networkCategory: typeof envelope.networkCategory === 'string' ? envelope.networkCategory : 'UNKNOWN',
        errorName: typeof envelope.errorName === 'string' && /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(envelope.errorName) ? envelope.errorName : null,
        errorCode: typeof envelope.errorCode === 'string' && /^[A-Z0-9_]{1,64}$/.test(envelope.errorCode) ? envelope.errorCode : null,
        causeName: typeof envelope.causeName === 'string' && /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(envelope.causeName) ? envelope.causeName : null,
        causeCode: typeof envelope.causeCode === 'string' && /^[A-Z0-9_]{1,64}$/.test(envelope.causeCode) ? envelope.causeCode : null
      } : null
    });
  }
  if (!envelope || envelope.source !== 'CODAL_DIRECT' ||
      envelope.directCodal !== true || envelope.originVerified !== true ||
      envelope.fallbackUsed !== false || typeof envelope.raw !== 'string' ||
      typeof envelope.contentType !== 'string' || typeof envelope.sourceUrl !== 'string') {
    throw Object.assign(new Error('CODAL_WORKER_PROVENANCE_UNVERIFIED'), {
      code: 'CODAL_WORKER_PROVENANCE_UNVERIFIED'
    });
  }
  const sourceUrl = new URL(envelope.sourceUrl);
  if (sourceUrl.origin !== 'https://search.codal.ir' ||
      sourceUrl.pathname !== '/api/search/v2/q' ||
      sourceUrl.searchParams.get('Symbol') !== SYMBOL ||
      sourceUrl.searchParams.get('PageNumber') !== String(pageNumber) ||
      sourceUrl.searchParams.get('FromDate') !== String(window.fromDate) ||
      sourceUrl.searchParams.get('ToDate') !== String(window.toDate)) {
    throw Object.assign(new Error('CODAL_WORKER_QUERY_PROVENANCE_MISMATCH'), {
      code: 'CODAL_WORKER_QUERY_PROVENANCE_MISMATCH'
    });
  }

  const parsed = codal.parsePayload(envelope.raw, envelope.contentType);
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
    contentType: envelope.contentType,
    total: parsed.Total,
    returned: parsed.Letters.length,
    accepted: items,
    rejected: reviewed.rejected,
    status: reviewed.status,
    source: envelope.source,
    sourceUrl: envelope.sourceUrl,
    originVerified: envelope.originVerified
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

async function searchDirectCodal(events) {
  return codalEventSearch.searchEventWindows({
    symbol: SYMBOL,
    events,
    lookbackDays: 180,
    lookaheadDays: 60,
    maxPagesPerWindow: MAX_PAGES_PER_EVENT_WINDOW,
    fetchPage: args => fetchDirectCodalPage(args.pageNumber, args)
  });
}

async function fetchOfficialCodalDocumentViaWorker(originalUrl, options = {}) {
  await waitForCodalRequest();
  const endpoint = new URL('/api/v1/public/codal-document', CODAL_WORKER_BASE_URL);
  endpoint.searchParams.set('url', originalUrl);
  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: options.signal || AbortSignal.timeout(25000),
    headers: {
      Origin: PWA_ORIGIN,
      Accept: 'application/pdf, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream'
    }
  });
  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw Object.assign(new Error('CODAL_WORKER_DOCUMENT_HTTP_' + response.status + '_' +
      String(errorBody?.error || 'INVALID_RESPONSE')), {
      code: 'CODAL_WORKER_DOCUMENT_HTTP_' + response.status + '_' + String(errorBody?.error || 'INVALID_RESPONSE'),
      httpStatus: response.status
    });
  }
  if (response.headers.get('X-Sahamban-Source') !== 'CODAL_DIRECT' ||
      response.headers.get('X-Sahamban-Origin-Verified') !== 'true' ||
      response.headers.get('X-Sahamban-Original-URL') !== originalUrl) {
    throw Object.assign(new Error('CODAL_WORKER_DOCUMENT_PROVENANCE_UNVERIFIED'), {
      code: 'CODAL_WORKER_DOCUMENT_PROVENANCE_UNVERIFIED'
    });
  }
  const bytes = await response.arrayBuffer();
  const workerSha256 = response.headers.get('X-Sahamban-Document-SHA256');
  const localSha256 = attestor.sha256(Buffer.from(bytes));
  if (!workerSha256 || workerSha256 !== localSha256) {
    throw Object.assign(new Error('CODAL_WORKER_DOCUMENT_SHA256_MISMATCH'), {
      code: 'CODAL_WORKER_DOCUMENT_SHA256_MISMATCH'
    });
  }
  return {
    ok: true,
    status: 200,
    url: originalUrl,
    redirected: false,
    arrayBuffer: async () => bytes
  };
}

async function fetchOriginalDocuments(codalSearch) {
  const eventCandidates = Array.isArray(codalSearch?.eventCandidates) ? codalSearch.eventCandidates : [];
  const selected = codalEventSearch.selectCandidatesForDocumentFetch(codalSearch, MAX_DOCUMENTS);
  const results = [];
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
        candidateEventIds: filing.candidateEventIds || [],
        candidateWindowIds: filing.candidateWindowIds || [],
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
          fetchImpl: fetchOfficialCodalDocumentViaWorker,
          timeoutMs: 20000,
          retrievedAt: new Date().toISOString()
        });
        accepted = {
          tracingNo: evidence.tracingNo,
          title: filing.title,
          published: filing.published,
          candidateEventIds: filing.candidateEventIds || [],
          candidateWindowIds: filing.candidateWindowIds || [],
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
      candidateEventIds: filing.candidateEventIds || [],
      candidateWindowIds: filing.candidateWindowIds || [],
      status: 'ORIGINAL_DOCUMENT_FETCH_FAILED',
      attempts
    });
  }
  const coverage = codalEventSearch.assessSelectedCandidateDocumentCoverage(
    codalSearch, selected, results
  );
  return {
    candidateCount: eventCandidates.length,
    candidatePoolCount: coverage.candidatePoolCount,
    attemptedCount: selected.length,
    selectedCandidateCount: coverage.selectedCandidateCount,
    verifiedSelectedDocumentCount: coverage.verifiedSelectedDocumentCount,
    limit: MAX_DOCUMENTS,
    selectedTracingNos: selected.map(item => item.tracingNo),
    candidateSelectionTruncated: coverage.candidateSelectionTruncated,
    candidateTransportComplete: coverage.selectedCandidateTransportComplete,
    eventWindowCount: coverage.eventWindowCount,
    coveredEventWindowCount: coverage.coveredEventWindowCount,
    eventWindowCoverageComplete: coverage.eventWindowCoverageComplete,
    eventWindowCoverage: coverage.windows,
    legalEventMappingComplete: false,
    complete: false,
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
    const eventSearch = await codalEventSearch.searchReviewPacketEvents({
      reviewPacket,
      searchEventWindows: searchDirectCodal
    });
    if (!eventSearch.attempted) {
      codalSearch = {
        status: 'NOT_ATTEMPTED_TSETMC_EVENTS_UNAVAILABLE',
        source: null,
        sourceUrl: codalEventSearch.API_URL,
        directCodal: false,
        originVerified: false,
        fallbackUsed: false,
        symbol: SYMBOL,
        searchPolicy: {
          basis: 'TSETMC_EVENT_DATE_WINDOWS',
          lookbackDays: 180,
          lookaheadDays: 60,
          maxPagesPerWindow: MAX_PAGES_PER_EVENT_WINDOW,
          eventWindowCount: 0,
          queryFilters: ['Symbol', 'FromDate', 'ToDate', 'PageNumber', 'LetterType=-1', 'Category=-1', 'TracingNo=-1']
        },
        eventWindowCount: 0,
        attemptedWindowCount: 0,
        notAttemptedWindowCount: 0,
        complete: false,
        failedWindowCount: 0,
        firstFailure: eventSearch.reason,
        networkCategories: [],
        networkDiagnostics: [],
        eventWindows: [],
        eventCandidateCount: 0,
        eventCandidates: []
      };
    } else {
      codalSearch = eventSearch.result;
      documents = await fetchOriginalDocuments(codalSearch);
    }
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
  if (codalSearch.complete !== true) blockers.push('DIRECT_CODAL_EVENT_WINDOW_METADATA_COVERAGE_INCOMPLETE');
  if (documents.candidateTransportComplete !== true) blockers.push('OFFICIAL_CODAL_CANDIDATE_TRANSPORT_INCOMPLETE');
  blockers.push('OFFICIAL_CODAL_EVENT_TO_DOCUMENT_LEGAL_MAPPING_PENDING');
  if (trustRegistry.status !== 'CONFIGURED' || !Array.isArray(trustRegistry.keys) || !trustRegistry.keys.length) {
    blockers.push('APPROVED_ED25519_PUBLIC_KEY_NOT_CONFIGURED');
  }
  blockers.push('INDEPENDENT_DOCUMENT_AND_RATIO_REVIEW_NOT_SUPPLIED');
  if (reviewPacket) blockers.push('CODAL_REVIEW_PACKET_REQUIRES_INDEPENDENT_COMPLETION');
  blockers.push('ED25519_PRIVATE_KEY_NOT_PROVIDED_TO_CI');

  let status = 'NOT_READY_FOR_ATTESTATION';
  if (tsetmc.status !== 'THREE_MODE_FETCHED_FOR_REVIEW') status = 'TSETMC_FETCH_UNAVAILABLE';
  else if (codalSearch.complete !== true) status = 'DIRECT_CODAL_EVENT_WINDOW_METADATA_INCOMPLETE';
  else if (documents.candidateTransportComplete !== true) status = 'OFFICIAL_CODAL_CANDIDATE_TRANSPORT_INCOMPLETE';
  else if (Number(tsetmc.events?.overlapCount || 0) > 0) status = 'TSETMC_OVERLAP_REVIEW_REQUIRED';
  else status = 'OFFICIAL_CODAL_CANDIDATES_FETCHED_REVIEW_REQUIRED';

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
