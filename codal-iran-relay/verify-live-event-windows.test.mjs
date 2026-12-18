import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DEFAULT_MANIFEST, DEFAULT_MANIFEST_SHA256, runVerification } from './verify-live-event-windows.mjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const codalEventSearch = require('../module-3-codal-event-search-v165.js');
const TOKEN = 'test-relay-token-0123456789-abcdef';
const ROOT = 'https://relay.example';
const WINDOWS = codalEventSearch.buildEventDateWindows(
  DEFAULT_MANIFEST.eventDocuments.map(item => ({
    eventId: item.eventId,
    date: item.tsetmc.eventDate
  })),
  { lookbackDays: 180, lookaheadDays: 60 }
);

function pdfFor(tracingNo) {
  return Buffer.from('%PDF-1.7\nSahamban test document ' + tracingNo + '\n%%EOF\n');
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function manifestWithPdfBaselines() {
  const manifest = structuredClone(DEFAULT_MANIFEST);
  for (const item of manifest.eventDocuments) {
    const tracingNo = String(item.officialCodal.tracingNo);
    const bytes = pdfFor(tracingNo);
    item.mirrorDocument.byteLength = bytes.length;
    item.mirrorDocument.sha256 = sha256(bytes);
  }
  return manifest;
}

function upstreamSearchUrl({ symbol, pageNumber, fromDate, toDate }) {
  const url = new URL('https://search.codal.ir/api/search/v2/q');
  url.search = new URLSearchParams({
    Symbol: symbol,
    PageNumber: String(pageNumber),
    LetterType: '-1',
    Category: '-1',
    TracingNo: '-1',
    search: 'true',
    FromDate: fromDate,
    ToDate: toDate
  }).toString();
  return url.href;
}

function createRelayFetch({
  deniedSearchWindow = -1,
  deniedDocumentTracingNo = null,
  invalidSearchProvenanceWindow = -1,
  paginatedWindow = -1,
  cappedWindow = -1,
  mismatchedResponsePageWindow = -1,
  mismatchedDocumentLengthTracingNo = null
} = {}) {
  const calls = [];
  const fetchImpl = async (input, options = {}) => {
    const url = new URL(input);
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers.Authorization, 'Bearer ' + TOKEN);

    if (url.pathname === '/v1/codal/search') {
      const index = WINDOWS.findIndex(window =>
        window.fromDate === url.searchParams.get('fromDate') &&
        window.toDate === url.searchParams.get('toDate'));
      assert.notEqual(index, -1, 'every search must match a manifest event window');
      const pageNumber = Number(url.searchParams.get('pageNumber'));
      calls.push({ type: 'search', index, pageNumber, url: url.href });
      if (index === deniedSearchWindow) {
        return new Response(JSON.stringify({ error: 'CODAL_ACCESS_DENIED', upstreamStatus: 403 }), {
          status: 403,
          headers: { 'content-type': 'application/json' }
        });
      }
      const event = DEFAULT_MANIFEST.eventDocuments[index];
      const tracingNo = String(event.officialCodal.tracingNo);
      const letter = {
        Symbol: 'فولاد',
        Title: 'آگهی ثبت افزایش سرمایه',
        TracingNo: tracingNo,
        PublishDateTime: '1404/01/01',
        HasPdf: true,
        HasExcel: false,
        Url: 'https://codal.ir/Reports/Decision.aspx?LetterSerial=ABCDEFGH',
        AttachmentUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=DOCID-' + tracingNo
      };
      const headers = {
        'content-type': 'application/json',
        'x-sahamban-relay-transport': 'iran',
        'x-sahamban-relay-source': 'CODAL_DIRECT',
        'x-sahamban-relay-upstream-status': '200',
        'x-sahamban-relay-upstream-url': index === invalidSearchProvenanceWindow
          ? 'https://untrusted.example/api/search'
          : upstreamSearchUrl({
            symbol: 'فولاد',
            pageNumber,
            fromDate: url.searchParams.get('fromDate'),
            toDate: url.searchParams.get('toDate')
          })
      };
      const isPaginated = index === paginatedWindow || index === cappedWindow;
      const total = index === cappedWindow ? 4 : isPaginated ? 2 : 1;
      const pageLetter = pageNumber === 1 ? letter : {
        ...letter,
        Title: 'اطلاعیه تقسیم سود نقدی',
        TracingNo: '199900' + index + pageNumber,
        AttachmentUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=DOCID-199900' + index + pageNumber
      };
      const responsePage = index === mismatchedResponsePageWindow && pageNumber > 1 ? 1 : pageNumber;
      return new Response(JSON.stringify({ Total: total, Page: responsePage, Letters: [pageLetter] }), {
        status: 200,
        headers
      });
    }

    if (url.pathname === '/v1/codal/document') {
      const originalUrl = url.searchParams.get('url');
      const parsed = new URL(originalUrl);
      const tracingNo = parsed.searchParams.get('id')?.replace(/^DOCID-/, '');
      calls.push({ type: 'document', tracingNo, url: url.href });
      if (tracingNo === deniedDocumentTracingNo) {
        return new Response(JSON.stringify({ error: 'CODAL_RATE_LIMITED' }), {
          status: 429,
          headers: { 'content-type': 'application/json' }
        });
      }
      const bytes = pdfFor(tracingNo);
      return new Response(bytes, {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'content-length': String(bytes.length +
            (tracingNo === mismatchedDocumentLengthTracingNo ? 1 : 0)),
          'x-sahamban-relay-transport': 'iran',
          'x-sahamban-relay-source': 'CODAL_DIRECT',
          'x-sahamban-relay-upstream-status': '200',
          'x-sahamban-relay-upstream-url': originalUrl,
          'x-sahamban-relay-document-format': 'PDF',
          'x-sahamban-relay-document-sha256': sha256(bytes)
        }
      });
    }

    throw new Error('UNEXPECTED_RELAY_PATH: ' + url.pathname);
  };
  return { fetchImpl, calls };
}

test('runs the v165 search over all fourteen TSETMC event windows and verifies selected original PDF bytes', async () => {
  const manifest = manifestWithPdfBaselines();
  const { fetchImpl, calls } = createRelayFetch();
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    manifest,
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.eventWindowCount, 14);
  assert.equal(report.successfulWindowCount, 14);
  assert.equal(report.partialWindowCount, 0);
  assert.equal(report.failedWindowCount, 0);
  assert.equal(report.windowsWithCandidates, 14);
  assert.equal(report.candidatePoolCount, 14);
  assert.equal(report.selectedCandidateCount, 14);
  assert.equal(report.verifiedOriginalDocumentCount, 14);
  assert.equal(report.officialSearchCoverageComplete, true);
  assert.equal(report.candidateTransportComplete, true);
  assert.equal(report.eventWindowCoverageComplete, true);
  assert.equal(report.ok, true);
  assert.ok(report.eventWindows.every(window => window.expectedMirrorTracingNoFound));
  assert.ok(report.eventWindows.every(window => window.pages.length === 1));
  assert.ok(report.eventWindows.every(window => window.pages[0].pageNumber === 1));
  assert.ok(report.eventWindows.every(window => window.pages[0].responsePage === 1));
  assert.ok(report.eventWindows.every(window => window.pages[0].status === 'CODAL_SEARCH_PAGE_VERIFIED'));
  assert.ok(report.eventWindows.every(window => window.pages[0].httpStatus === 200));
  assert.ok(report.eventWindows.every(window => window.pages[0].contentType === 'application/json'));
  assert.ok(report.documents.every(document => document.originVerified));
  assert.ok(report.documents.every(document => document.httpStatus === 200));
  assert.ok(report.documents.every(document => document.mirrorComparison === 'EXACT_BYTE_MATCH_TO_TSETMC_MIRROR'));
  assert.ok(report.documents.every(document => document.candidateAssociationStatus === 'DATE_WINDOW_ONLY_UNVERIFIED'));
  assert.equal(report.legalEventMappingComplete, false);
  assert.equal(report.priceAdjustmentAllowed, false);
  assert.equal(report.totalReturnCandidate, null);
  assert.equal(report.attestationIssued, false);

  const searchCalls = calls.filter(call => call.type === 'search');
  const documentCalls = calls.filter(call => call.type === 'document');
  assert.equal(searchCalls.length, 14);
  assert.equal(documentCalls.length, 14);
  for (const call of searchCalls) {
    const request = new URL(call.url);
    const window = WINDOWS[call.index];
    assert.equal(request.searchParams.get('fromDate'), window.fromDate);
    assert.equal(request.searchParams.get('toDate'), window.toDate);
    assert.equal(request.searchParams.get('pageNumber'), '1');
  }
  assert.ok(calls.every(call => new URL(call.url).origin === ROOT));
});

test('fetches page two when CODAL reports multiple pages and preserves the exact date-window query', async () => {
  const { fetchImpl, calls } = createRelayFetch({ paginatedWindow: 0 });
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    manifest: manifestWithPdfBaselines(),
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.eventWindows[0].complete, true);
  assert.equal(report.eventWindows[0].pageCount, 2);
  assert.equal(report.eventWindows[0].pagesFetched, 2);
  assert.deepEqual(report.eventWindows[0].pages.map(page => page.pageNumber), [1, 2]);
  assert.deepEqual(report.eventWindows[0].pages.map(page => page.responsePage), [1, 2]);
  assert.ok(report.eventWindows[0].pages.every(page => page.fromDate === WINDOWS[0].fromDate));
  assert.ok(report.eventWindows[0].pages.every(page => page.toDate === WINDOWS[0].toDate));
  assert.ok(report.eventWindows[0].pages.every(page => page.upstreamUrl.startsWith('https://search.codal.ir/api/search/v2/q?')));
  assert.equal(calls.filter(call => call.type === 'search' && call.index === 0).length, 2);
  assert.equal(calls.filter(call => call.type === 'document').length, 14);
  assert.equal(report.expectedMirrorTracingNoFetchedCount, 14);
});

test('a CODAL response that repeats page one for a page-two request is incomplete', async () => {
  const { fetchImpl, calls } = createRelayFetch({
    paginatedWindow: 0,
    mismatchedResponsePageWindow: 0
  });
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    manifest: manifestWithPdfBaselines(),
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.eventWindows[0].complete, false);
  assert.equal(report.eventWindows[0].pagesFetched, 1);
  assert.deepEqual(report.eventWindows[0].pages.map(page => page.pageNumber), [1, 2]);
  assert.equal(report.eventWindows[0].pages[1].status, 'FAILED');
  assert.equal(report.eventWindows[0].pages[1].responsePage, undefined);
  assert.equal(report.eventWindows[0].pages[1].error, 'CODAL_METADATA_SCHEMA_OR_PAGE_INVALID');
  assert.equal(calls.filter(call => call.type === 'search' && call.index === 0).length, 2);
  assert.equal(report.candidateTransportComplete, false);
  assert.equal(report.priceAdjustmentAllowed, false);
});

test('stops at the three-page limit and marks a four-page window incomplete', async () => {
  const { fetchImpl, calls } = createRelayFetch({ cappedWindow: 0 });
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    manifest: manifestWithPdfBaselines(),
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.eventWindows[0].pageCount, 4);
  assert.equal(report.eventWindows[0].pagesFetched, 3);
  assert.deepEqual(report.eventWindows[0].pages.map(page => page.pageNumber), [1, 2, 3]);
  assert.equal(calls.filter(call => call.type === 'search' && call.index === 0).length, 3);
  assert.equal(calls.some(call => call.type === 'search' && call.index === 0 && call.pageNumber === 4), false);
  assert.equal(report.eventWindows[0].complete, false);
  assert.equal(report.partialWindowCount, 1);
  assert.equal(report.successfulWindowCount, 13);
  assert.equal(report.candidateTransportComplete, false);
  assert.equal(report.priceAdjustmentAllowed, false);
});

test('403 on one historical window remains a failed window; later windows continue without mirror fallback', async () => {
  const { fetchImpl, calls } = createRelayFetch({ deniedSearchWindow: 3 });
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.eventWindowCount, 14);
  assert.equal(report.successfulWindowCount, 13);
  assert.equal(report.failedWindowCount, 1);
  assert.equal(report.partialWindowCount, 0);
  assert.equal(report.ok, false);
  assert.equal(report.officialSearchCoverageComplete, false);
  assert.equal(report.candidateTransportComplete, false);
  assert.equal(report.eventWindows[3].status, 'WINDOW_FETCH_FAILED');
  assert.match(report.eventWindows[3].error, /HTTP_403_CODAL_ACCESS_DENIED/);
  assert.equal(calls.filter(call => call.type === 'search' && call.index === 3).length, 1);
  assert.equal(calls.filter(call => call.type === 'search').length, 14);
  assert.equal(calls.some(call => new URL(call.url).hostname.includes('tsetmc')), false);
  assert.equal(report.priceAdjustmentAllowed, false);
});

test('429 while fetching one original document is terminal and does not trigger a retry or mirror download', async () => {
  const deniedTracingNo = String(DEFAULT_MANIFEST.eventDocuments[0].officialCodal.tracingNo);
  const { fetchImpl, calls } = createRelayFetch({ deniedDocumentTracingNo: deniedTracingNo });
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.successfulWindowCount, 14);
  assert.equal(report.selectedCandidateCount, 14);
  assert.equal(report.verifiedOriginalDocumentCount, 13);
  assert.equal(report.candidateTransportComplete, false);
  const failed = report.documents.find(item => item.tracingNo === deniedTracingNo);
  assert.equal(failed.originVerified, false);
  assert.equal(failed.httpStatus, 429);
  assert.match(failed.reason, /HTTP_429_CODAL_RATE_LIMITED/);
  assert.equal(calls.filter(call => call.type === 'document' && call.tracingNo === deniedTracingNo).length, 1);
  assert.equal(calls.some(call => new URL(call.url).hostname.includes('tsetmc')), false);
  assert.equal(report.legalEventMappingComplete, false);
});

test('unverified upstream search provenance fails only its event window', async () => {
  const { fetchImpl, calls } = createRelayFetch({ invalidSearchProvenanceWindow: 5 });
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.successfulWindowCount, 13);
  assert.equal(report.failedWindowCount, 1);
  assert.equal(report.eventWindows[5].error, 'CODAL_RELAY_SEARCH_QUERY_PROVENANCE_MISMATCH');
  assert.equal(report.ok, false);
  assert.equal(calls.filter(call => call.type === 'search').length, 14);
  assert.equal(report.priceAdjustmentAllowed, false);
});


test('declared original-document length must equal the bytes actually received', async () => {
  const tracingNo = String(DEFAULT_MANIFEST.eventDocuments[0].officialCodal.tracingNo);
  const { fetchImpl, calls } = createRelayFetch({
    mismatchedDocumentLengthTracingNo: tracingNo
  });
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    manifest: manifestWithPdfBaselines(),
    fetchImpl,
    minimumIntervalMs: 0
  });

  const failed = report.documents.find(item => item.tracingNo === tracingNo);
  assert.equal(failed.originVerified, false);
  assert.equal(failed.status, 'ORIGINAL_DOCUMENT_SIZE_UNVERIFIED');
  assert.equal(failed.reason, 'CODAL_DOCUMENT_CONTENT_LENGTH_MISMATCH');
  assert.equal(failed.byteLength, pdfFor(tracingNo).length);
  assert.equal(failed.declaredByteLength, pdfFor(tracingNo).length + 1);
  assert.equal(calls.filter(call => call.type === 'document' && call.tracingNo === tracingNo).length, 1);
  assert.equal(report.priceAdjustmentAllowed, false);
});

test('official CODAL provenance does not erase a byte mismatch against the TSETMC mirror baseline', async () => {
  const { fetchImpl } = createRelayFetch();
  const report = await runVerification({
    relayRoot: ROOT,
    token: TOKEN,
    manifest: DEFAULT_MANIFEST,
    fetchImpl,
    minimumIntervalMs: 0
  });

  assert.equal(report.eventInput.source, 'TSETMC_DERIVED_HISTORICAL_REVIEW_MANIFEST');
  assert.equal(report.eventInput.manifestPath, 'release-evidence/2026-12-16-folad-event-document-review-manifest-v1.json');
  assert.equal(report.eventInput.manifestSha256, DEFAULT_MANIFEST_SHA256);
  assert.equal(report.eventInput.eventCount, 14);
  assert.equal(report.candidateTransportComplete, true);
  assert.equal(report.expectedMirrorTracingNoFoundCount, 14);
  assert.equal(report.expectedMirrorTracingNoFetchedCount, 14);
  assert.equal(report.verifiedOriginalDocumentCount, 14);
  assert.equal(report.mirrorExactMatchCount, 0);
  assert.equal(report.mirrorDiscrepancyCount, 14);
  assert.equal(report.mirrorByteConsistencyComplete, false);
  assert.equal(report.ok, false);
  assert.equal(report.status, 'OFFICIAL_CODAL_EVENT_DOCUMENTS_MIRROR_DISCREPANCY_REVIEW_REQUIRED');
  assert.equal(report.legalEventMappingComplete, false);
  assert.equal(report.priceAdjustmentAllowed, false);
});
