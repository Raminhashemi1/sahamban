import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { resolveRelayRoot } from './relay-runtime-config.mjs';

const require = createRequire(import.meta.url);
const codalEventSearch = require('../module-3-codal-event-search-v165.js');
const codal = require('../codal-disclosure-v137.js');

const DEFAULT_MANIFEST_PATH = fileURLToPath(new URL(
  '../release-evidence/2026-12-16-folad-event-document-review-manifest-v1.json',
  import.meta.url
));
const DEFAULT_MANIFEST_BYTES = readFileSync(DEFAULT_MANIFEST_PATH);
export const DEFAULT_MANIFEST_SHA256 = createHash('sha256').update(DEFAULT_MANIFEST_BYTES).digest('hex');
export const DEFAULT_MANIFEST = JSON.parse(DEFAULT_MANIFEST_BYTES.toString('utf8'));

const MAX_EVENT_WINDOWS = 14;
const MAX_PAGES_PER_WINDOW = 3;
const MAX_DOCUMENTS = 14;
const MAX_SEARCH_BYTES = 2 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const SEARCH_TIMEOUT_MS = 15_000;
const DOCUMENT_TIMEOUT_MS = 30_000;
const MINIMUM_REQUEST_INTERVAL_MS = 2200;
const SEARCH_HOST = 'https://search.codal.ir';
const SEARCH_PATH = '/api/search/v2/q';

function failure(code, extra = {}) {
  const error = new Error(code);
  error.code = code;
  Object.assign(error, extra);
  return error;
}

function safeCode(value, fallback = 'UNKNOWN') {
  const code = String(value ?? '').toUpperCase();
  return /^[A-Z0-9_]{1,100}$/.test(code) ? code : fallback;
}

function classifyNetworkError(error) {
  const codes = new Set();
  const visited = new Set();
  function visit(value, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 4 || visited.has(value)) return;
    visited.add(value);
    if (typeof value.code === 'string') codes.add(value.code.toUpperCase());
    visit(value.cause, depth + 1);
    if (Array.isArray(value.errors)) {
      for (const nested of value.errors.slice(0, 8)) visit(nested, depth + 1);
    }
  }
  visit(error);
  const values = [...codes];
  if (values.some(code => ['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL', 'EAI_NODATA', 'ENODATA'].includes(code))) return 'DNS';
  if (values.some(code => /^(CERT_|ERR_TLS_|ERR_SSL_|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)/.test(code))) return 'TLS';
  if (values.some(code => ['UND_ERR_CONNECT_TIMEOUT', 'ETIMEDOUT', 'ECONNABORTED'].includes(code)) ||
      error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'CONNECT_TIMEOUT';
  if (values.includes('ECONNREFUSED')) return 'CONNECTION_REFUSED';
  if (values.some(code => ['ECONNRESET', 'UND_ERR_SOCKET', 'EPIPE'].includes(code))) return 'CONNECTION_RESET';
  if (values.some(code => ['ENETUNREACH', 'EHOSTUNREACH'].includes(code))) return 'NETWORK_UNREACHABLE';
  return 'FETCH_FAILED_UNCLASSIFIED';
}

function validateRelayRoot(value) {
  let root;
  try { root = new URL(value); } catch { throw failure('CODAL_RELAY_ROOT_INVALID'); }
  if (root.protocol !== 'https:' || root.username || root.password || root.port ||
      root.pathname !== '/' || root.search || root.hash) {
    throw failure('CODAL_RELAY_ROOT_MUST_BE_HTTPS_ORIGIN');
  }
  return root;
}

function validateManifest(manifest) {
  if (!manifest || manifest.schema !== 'sahamban.module3.folad.event-document-review-manifest.v1' ||
      manifest.instrument?.symbol !== 'فولاد' ||
      !Array.isArray(manifest.eventDocuments) ||
      manifest.eventDocuments.length !== MAX_EVENT_WINDOWS) {
    throw failure('FOLAD_EVENT_REVIEW_MANIFEST_INVALID');
  }
  const expectedTracingNos = manifest.eventDocuments.map(item =>
    String(item?.officialCodal?.tracingNo ?? ''));
  if (expectedTracingNos.some(value => !/^\d{1,20}$/.test(value)) ||
      new Set(expectedTracingNos).size !== MAX_EVENT_WINDOWS ||
      manifest.eventDocuments.some(item =>
        !Number.isSafeInteger(item?.mirrorDocument?.byteLength) ||
        item.mirrorDocument.byteLength < 1 ||
        !/^[a-f0-9]{64}$/.test(String(item?.mirrorDocument?.sha256 ?? '')))) {
    throw failure('FOLAD_EVENT_MIRROR_BASELINE_INVALID');
  }
  const events = manifest.eventDocuments.map(item => ({
    eventId: String(item?.eventId ?? ''),
    date: String(item?.tsetmc?.eventDate ?? '')
  }));
  const windows = codalEventSearch.buildEventDateWindows(events, {
    lookbackDays: 180,
    lookaheadDays: 60
  });
  if (windows.length !== MAX_EVENT_WINDOWS) {
    throw failure('FOLAD_EVENT_WINDOW_COUNT_MISMATCH');
  }
  return events;
}

function expectedSearchUrl(args) {
  const url = new URL(SEARCH_PATH, SEARCH_HOST);
  url.search = new URLSearchParams({
    Symbol: args.symbol,
    PageNumber: String(args.pageNumber),
    LetterType: '-1',
    Category: '-1',
    TracingNo: '-1',
    search: 'true',
    FromDate: args.fromDate,
    ToDate: args.toDate
  }).toString();
  return url;
}

function verifySearchProvenance(response, args) {
  if (response.redirected === true ||
      response.headers.get('x-sahamban-relay-transport') !== 'iran' ||
      response.headers.get('x-sahamban-relay-source') !== 'CODAL_DIRECT' ||
      response.headers.get('x-sahamban-relay-upstream-status') !== '200') {
    throw failure('CODAL_RELAY_SEARCH_PROVENANCE_UNVERIFIED');
  }
  const rawUrl = response.headers.get('x-sahamban-relay-upstream-url');
  let upstream;
  try { upstream = new URL(rawUrl); } catch { throw failure('CODAL_RELAY_SEARCH_UPSTREAM_URL_INVALID'); }
  const expected = {
    Symbol: args.symbol,
    PageNumber: String(args.pageNumber),
    LetterType: '-1',
    Category: '-1',
    TracingNo: '-1',
    search: 'true',
    FromDate: args.fromDate,
    ToDate: args.toDate
  };
  if (upstream.origin !== SEARCH_HOST || upstream.pathname !== SEARCH_PATH ||
      upstream.searchParams.size !== Object.keys(expected).length ||
      Object.entries(expected).some(([key, value]) =>
        upstream.searchParams.getAll(key).length !== 1 || upstream.searchParams.get(key) !== value)) {
    throw failure('CODAL_RELAY_SEARCH_QUERY_PROVENANCE_MISMATCH');
  }
  return upstream.href;
}

async function readBoundedBytes(response, limit, codePrefix) {
  const length = response.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > limit)) {
    throw failure(codePrefix + '_SIZE_INVALID');
  }
  const reader = response.body?.getReader?.();
  if (!reader) {
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > limit) throw failure(codePrefix + '_SIZE_INVALID');
    return bytes;
  }
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value?.byteLength || 0;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        throw failure(codePrefix + '_SIZE_INVALID');
      }
      chunks.push(Buffer.from(part.value));
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  if (!total) throw failure(codePrefix + '_EMPTY');
  return Buffer.concat(chunks, total);
}

function normalizeCandidateRows(parsed, symbol, pageNumber, sourceUrl) {
  if (!Number.isSafeInteger(parsed?.Total) || parsed.Total < 0 ||
      !Number.isSafeInteger(parsed?.Page) || parsed.Page !== pageNumber ||
      !Array.isArray(parsed.Letters) || parsed.Letters.length > 100) {
    throw failure('CODAL_METADATA_SCHEMA_OR_PAGE_INVALID');
  }
  const reviewed = codal.review(parsed, symbol);
  const rowsByTracing = new Map();
  for (const row of parsed.Letters) {
    const tracingNo = codal.ascii(row?.TracingNo).trim();
    if (/^\d{1,20}$/.test(tracingNo) && !rowsByTracing.has(tracingNo)) {
      rowsByTracing.set(tracingNo, row);
    }
  }
  const accepted = reviewed.items.map(item => {
    const row = rowsByTracing.get(item.tracingNo);
    return {
      symbol: item.symbol,
      title: item.title,
      tracingNo: item.tracingNo,
      published: item.published,
      hasPdf: item.hasPdf,
      hasExcel: item.hasExcel,
      reportUrl: codal.reportUrl(row?.Url),
      attachmentUrl: codal.reportUrl(row?.AttachmentUrl),
      excelUrl: codal.excelUrl(row?.ExcelUrl),
      originalUrl: item.originalUrl,
      metadataSource: 'CODAL_DIRECT',
      metadataSourceUrl: sourceUrl
    };
  });
  return {
    pageNumber,
    responsePage: parsed.Page,
    total: parsed.Total,
    returned: parsed.Letters.length,
    rejected: reviewed.rejected,
    accepted
  };
}

async function fetchCodalSearchPage({
  relayRoot,
  token,
  fetchImpl,
  waitForSlot,
  symbol,
  pageNumber,
  fromDate,
  toDate
}) {
  await waitForSlot();
  const requestUrl = new URL('/v1/codal/search', relayRoot);
  requestUrl.search = new URLSearchParams({
    symbol,
    pageNumber: String(pageNumber),
    fromDate,
    toDate
  }).toString();
  let response;
  try {
    response = await fetchImpl(requestUrl.toString(), {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/json, application/xml, text/xml;q=0.9'
      }
    });
  } catch (error) {
    throw failure('CODAL_RELAY_SEARCH_NETWORK_ERROR', {
      networkCategory: classifyNetworkError(error),
      causeCode: safeCode(error?.cause?.code || error?.code, 'UNKNOWN')
    });
  }
  if (response.status !== 200) {
    const body = await response.json().catch(() => ({}));
    const upstreamError = safeCode(body?.error, 'UPSTREAM_ERROR');
    throw failure('CODAL_RELAY_SEARCH_HTTP_' + response.status + '_' + upstreamError, {
      httpStatus: response.status,
      networkCategory: response.status === 403 ? 'HTTP_403' :
        response.status === 429 ? 'HTTP_429' : 'HTTP_ERROR'
    });
  }
  const sourceUrl = verifySearchProvenance(response, {
    symbol, pageNumber, fromDate, toDate
  });
  const contentType = response.headers.get('content-type') || '';
  if (!/(?:json|xml)/i.test(contentType)) throw failure('CODAL_SEARCH_CONTENT_TYPE_UNVERIFIED');
  const bytes = await readBoundedBytes(response, MAX_SEARCH_BYTES, 'CODAL_SEARCH_RESPONSE');
  const declaredSearchLength = response.headers.get('content-length');
  if (declaredSearchLength !== null && Number(declaredSearchLength) !== bytes.length) {
    throw failure('CODAL_SEARCH_CONTENT_LENGTH_MISMATCH');
  }
  const raw = bytes.toString('utf8');
  let parsed;
  try { parsed = codal.parsePayload(raw, contentType); }
  catch (error) { throw failure(safeCode(error?.message, 'CODAL_SEARCH_PAYLOAD_INVALID')); }
  return { ...normalizeCandidateRows(parsed, symbol, pageNumber, sourceUrl), sourceUrl, contentType };
}

function isDirectBinaryUrl(raw) {
  if (typeof raw !== 'string') return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return false;
    const host = url.hostname.toLowerCase();
    if (host === 'excel.codal.ir') {
      return /^\/service\/Excel\/GetAll\/[A-Za-z0-9%=_-]{8,256}\/\d{1,3}$/i.test(url.pathname) &&
        url.searchParams.size === 0;
    }
    if (host !== 'codal.ir' && host !== 'www.codal.ir') return false;
    if (/^\/DownloadFile\.aspx$/i.test(url.pathname)) return url.searchParams.size > 0;
    return /^\/Reports\/(?!Decision\.aspx$)/i.test(url.pathname) && url.searchParams.size > 0;
  } catch {
    return false;
  }
}

function documentFormat(bytes) {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('ascii') === '%PDF-') return 'PDF';
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b &&
      bytes[2] === 0x03 && bytes[3] === 0x04) return 'XLSX';
  if (bytes.length >= 8 &&
      [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((value, index) => bytes[index] === value)) return 'XLS';
  return null;
}

function expectedMirrorFor(candidate, manifest) {
  return manifest.eventDocuments.find(item =>
    String(item?.officialCodal?.tracingNo ?? '') === String(candidate.tracingNo)) || null;
}

function candidateDocumentUrl(candidate) {
  return [
    candidate?.attachmentUrl,
    candidate?.excelUrl,
    candidate?.reportUrl
  ].find(isDirectBinaryUrl) || null;
}

async function fetchOriginalCandidate({
  candidate,
  relayRoot,
  token,
  fetchImpl,
  waitForSlot,
  manifest
}) {
  const tracingNo = String(candidate?.tracingNo ?? '');
  const expected = expectedMirrorFor(candidate, manifest);
  const base = {
    tracingNo,
    title: candidate?.title ?? null,
    published: candidate?.published ?? null,
    candidateEventIds: Array.isArray(candidate?.candidateEventIds) ? candidate.candidateEventIds : [],
    candidateWindowIds: Array.isArray(candidate?.candidateWindowIds) ? candidate.candidateWindowIds : [],
    candidateAssociationStatus: candidate?.candidateAssociationStatus || 'DATE_WINDOW_ONLY_UNVERIFIED',
    expectedMirrorEventIds: expected ? [expected.eventId] : []
  };
  const originalUrl = candidateDocumentUrl(candidate);
  if (!originalUrl) {
    return { ...base, status: 'ORIGINAL_BINARY_URL_UNAVAILABLE', originVerified: false, reason: 'NO_ALLOWLISTED_PDF_OR_EXCEL_URL' };
  }

  await waitForSlot();
  const requestUrl = new URL('/v1/codal/document', relayRoot);
  requestUrl.searchParams.set('url', originalUrl);
  let response;
  try {
    response = await fetchImpl(requestUrl.toString(), {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(DOCUMENT_TIMEOUT_MS),
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/pdf, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream'
      }
    });
  } catch (error) {
    return {
      ...base,
      status: 'ORIGINAL_DOCUMENT_FETCH_FAILED',
      originVerified: false,
      originalUrl,
      reason: 'CODAL_RELAY_DOCUMENT_NETWORK_ERROR',
      networkCategory: classifyNetworkError(error),
      causeCode: safeCode(error?.cause?.code || error?.code, 'UNKNOWN')
    };
  }

  if (response.status !== 200) {
    const body = await response.json().catch(() => ({}));
    return {
      ...base,
      status: 'ORIGINAL_DOCUMENT_FETCH_FAILED',
      originVerified: false,
      originalUrl,
      httpStatus: response.status,
      reason: 'CODAL_RELAY_DOCUMENT_HTTP_' + response.status + '_' + safeCode(body?.error, 'UPSTREAM_ERROR'),
      networkCategory: response.status === 403 ? 'HTTP_403' :
        response.status === 429 ? 'HTTP_429' : 'HTTP_ERROR'
    };
  }

  if (response.redirected === true ||
      response.headers.get('x-sahamban-relay-transport') !== 'iran' ||
      response.headers.get('x-sahamban-relay-source') !== 'CODAL_DIRECT' ||
      response.headers.get('x-sahamban-relay-upstream-status') !== '200' ||
      response.headers.get('x-sahamban-relay-upstream-url') !== originalUrl) {
    return {
      ...base,
      status: 'ORIGINAL_DOCUMENT_PROVENANCE_UNVERIFIED',
      originVerified: false,
      originalUrl,
      reason: 'CODAL_RELAY_DOCUMENT_PROVENANCE_MISMATCH'
    };
  }

  let bytes;
  try { bytes = await readBoundedBytes(response, MAX_DOCUMENT_BYTES, 'CODAL_DOCUMENT'); }
  catch (error) {
    return {
      ...base,
      status: 'ORIGINAL_DOCUMENT_FETCH_FAILED',
      originVerified: false,
      originalUrl,
      reason: safeCode(error?.code || error?.message, 'CODAL_DOCUMENT_READ_FAILED')
    };
  }
  const declaredDocumentLength = response.headers.get('content-length');
  if (declaredDocumentLength !== null && Number(declaredDocumentLength) !== bytes.length) {
    return {
      ...base,
      status: 'ORIGINAL_DOCUMENT_SIZE_UNVERIFIED',
      originVerified: false,
      originalUrl,
      byteLength: bytes.length,
      declaredByteLength: /^\d+$/.test(declaredDocumentLength) ? Number(declaredDocumentLength) : null,
      reason: 'CODAL_DOCUMENT_CONTENT_LENGTH_MISMATCH'
    };
  }
  const format = documentFormat(bytes);
  const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const expectedContentType = format === 'PDF' ? 'application/pdf' :
    format === 'XLS' ? 'application/vnd.ms-excel' :
    format === 'XLSX' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : null;
  if (!format || !expectedContentType || contentType !== expectedContentType ||
      response.headers.get('x-sahamban-relay-document-format') !== format) {
    return {
      ...base,
      status: 'ORIGINAL_DOCUMENT_FORMAT_UNVERIFIED',
      originVerified: false,
      originalUrl,
      contentType: contentType || null,
      format,
      reason: 'CODAL_DOCUMENT_CONTENT_TYPE_OR_SIGNATURE_MISMATCH'
    };
  }

  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (response.headers.get('x-sahamban-relay-document-sha256') !== sha256) {
    return {
      ...base,
      status: 'ORIGINAL_DOCUMENT_HASH_UNVERIFIED',
      originVerified: false,
      originalUrl,
      contentType,
      format,
      byteLength: bytes.length,
      sha256,
      reason: 'CODAL_RELAY_DOCUMENT_SHA256_MISMATCH'
    };
  }

  const mirrorBytes = Number(expected?.mirrorDocument?.byteLength);
  const mirrorSha256 = String(expected?.mirrorDocument?.sha256 ?? '');
  const mirrorComparison = Number.isSafeInteger(mirrorBytes) &&
    /^[a-f0-9]{64}$/.test(mirrorSha256)
      ? bytes.length === mirrorBytes && sha256 === mirrorSha256
        ? 'EXACT_BYTE_MATCH_TO_TSETMC_MIRROR'
        : 'OFFICIAL_BYTES_DIFFER_FROM_TSETMC_MIRROR'
      : 'NO_TSETMC_MIRROR_BASELINE';
  return {
    ...base,
    status: 'ORIGINAL_DOCUMENT_BYTES_VERIFIED',
    httpStatus: 200,
    originVerified: true,
    originalUrl,
    retrievedAt: new Date().toISOString(),
    contentType,
    format,
    byteLength: bytes.length,
    sha256,
    mirrorComparison,
    mirrorByteLength: Number.isSafeInteger(mirrorBytes) ? mirrorBytes : null,
    mirrorSha256: /^[a-f0-9]{64}$/.test(mirrorSha256) ? mirrorSha256 : null,
    fileName: 'codal-' + tracingNo + '.' + format.toLowerCase(),
    bytes
  };
}

export async function runVerification({
  relayRoot,
  token,
  manifest = DEFAULT_MANIFEST,
  fetchImpl = globalThis.fetch,
  minimumIntervalMs = MINIMUM_REQUEST_INTERVAL_MS,
  now = Date.now,
  sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
} = {}) {
  const root = validateRelayRoot(relayRoot);
  if (typeof token !== 'string' || token.length < 32) throw failure('CODAL_RELAY_TOKEN_INVALID');
  const events = validateManifest(manifest);
  const waitForSlot = codalEventSearch.createMinimumIntervalGate({
    minimumIntervalMs,
    now,
    sleep
  });
  const pageEvidence = new Map();
  const trackedFetchPage = async args => {
    const relayRequest = new URL('/v1/codal/search', root);
    relayRequest.search = new URLSearchParams({
      symbol: args.symbol,
      pageNumber: String(args.pageNumber),
      fromDate: args.fromDate,
      toDate: args.toDate
    }).toString();
    const record = {
      pageNumber: args.pageNumber,
      fromDate: args.fromDate,
      toDate: args.toDate,
      relayRequestUrl: relayRequest.href
    };
    try {
      const page = await fetchCodalSearchPage({
        relayRoot: root,
        token,
        fetchImpl,
        waitForSlot,
        ...args
      });
      pageEvidence.set(args.windowId, [...(pageEvidence.get(args.windowId) || []), {
        ...record,
        status: 'CODAL_SEARCH_PAGE_VERIFIED',
        httpStatus: 200,
        upstreamUrl: page.sourceUrl,
        contentType: page.contentType,
        responsePage: page.responsePage,
        total: page.total,
        returned: page.returned,
        rejected: page.rejected
      }]);
      return page;
    } catch (error) {
      pageEvidence.set(args.windowId, [...(pageEvidence.get(args.windowId) || []), {
        ...record,
        status: 'FAILED',
        error: safeCode(error?.code || error?.message, 'CODAL_SEARCH_PAGE_FAILED'),
        httpStatus: Number.isSafeInteger(error?.httpStatus) ? error.httpStatus : null,
        networkCategory: typeof error?.networkCategory === 'string' ? error.networkCategory : null
      }]);
      throw error;
    }
  };
  const search = await codalEventSearch.searchEventWindows({
    symbol: manifest.instrument.symbol,
    events,
    lookbackDays: 180,
    lookaheadDays: 60,
    maxPagesPerWindow: MAX_PAGES_PER_WINDOW,
    fetchPage: trackedFetchPage
  });
  const candidateByTracing = new Map(search.eventCandidates.map(candidate =>
    [String(candidate.tracingNo), candidate]));
  const selectedByTracing = new Map();
  // Prefer the fourteen tracing numbers already identified in the mirror review,
  // but only when the independent direct CODAL search returns them in the event pool.
  for (const item of manifest.eventDocuments) {
    const tracingNo = String(item?.officialCodal?.tracingNo ?? '');
    const candidate = candidateByTracing.get(tracingNo);
    if (candidate && selectedByTracing.size < MAX_DOCUMENTS) selectedByTracing.set(tracingNo, candidate);
  }
  for (const candidate of codalEventSearch.selectCandidatesForDocumentFetch(search, MAX_DOCUMENTS)) {
    const tracingNo = String(candidate.tracingNo);
    if (!selectedByTracing.has(tracingNo) && selectedByTracing.size < MAX_DOCUMENTS) {
      selectedByTracing.set(tracingNo, candidate);
    }
  }
  const selected = [...selectedByTracing.values()];
  const documents = [];
  for (const candidate of selected) {
    documents.push(await fetchOriginalCandidate({
      candidate,
      relayRoot: root,
      token,
      fetchImpl,
      waitForSlot,
      manifest
    }));
  }
  const coverage = codalEventSearch.assessSelectedCandidateDocumentCoverage(
    search,
    selected,
    documents
  );
  const verifiedTracingNos = new Set(documents.filter(document => document.originVerified === true)
    .map(document => String(document.tracingNo)));
  const windows = search.eventWindows.map(window => {
    const expectedTracingNos = (window.eventIds || []).map(eventId =>
      manifest.eventDocuments.find(item => item.eventId === eventId)?.officialCodal?.tracingNo
    ).filter(Boolean).map(String);
    return {
      windowId: window.windowId,
      eventDate: window.eventDate,
      eventIds: window.eventIds,
      fromDate: window.fromDate,
      toDate: window.toDate,
      pages: pageEvidence.get(window.windowId) || [],
      status: window.status,
      complete: window.complete === true,
      pagesFetched: window.pagesFetched,
      pageCount: window.pageCount,
      totalResults: window.totalResults,
      candidateCount: window.candidateCount,
      candidateTracingNos: window.candidateTracingNos,
      expectedMirrorTracingNos: expectedTracingNos,
      expectedMirrorTracingNoFound: expectedTracingNos.some(tracingNo =>
        (window.candidateTracingNos || []).includes(String(tracingNo))),
      expectedMirrorTracingNoFetched: expectedTracingNos.some(tracingNo =>
        verifiedTracingNos.has(String(tracingNo))),
      error: window.error || null,
      networkCategory: window.networkCategory || null,
      networkDiagnostic: window.networkDiagnostic || null
    };
  });
  const successfulWindowCount = windows.filter(window => window.complete).length;
  const partialWindowCount = windows.filter(window =>
    !window.complete && Number(window.pagesFetched || 0) > 0).length;
  const failedWindowCount = windows.filter(window =>
    !window.complete && Number(window.pagesFetched || 0) === 0).length;
  const windowsWithCandidates = windows.filter(window => window.candidateCount > 0).length;
  const verifiedDocumentCount = documents.filter(document => document.originVerified === true).length;
  const expectedMirrorTracingNoFoundCount = windows.filter(window => window.expectedMirrorTracingNoFound).length;
  const expectedMirrorTracingNoFetchedCount = windows.filter(window => window.expectedMirrorTracingNoFetched).length;
  const mirrorExactMatchCount = documents.filter(document =>
    document.mirrorComparison === 'EXACT_BYTE_MATCH_TO_TSETMC_MIRROR').length;
  const mirrorDiscrepancyCount = documents.filter(document =>
    document.mirrorComparison === 'OFFICIAL_BYTES_DIFFER_FROM_TSETMC_MIRROR').length;
  const expectedEventDocumentsComplete =
    expectedMirrorTracingNoFoundCount === MAX_EVENT_WINDOWS &&
    expectedMirrorTracingNoFetchedCount === MAX_EVENT_WINDOWS;
  const mirrorByteConsistencyComplete =
    mirrorExactMatchCount === MAX_EVENT_WINDOWS && selected.length === MAX_EVENT_WINDOWS;
  const status = coverage.selectedCandidateTransportComplete && expectedEventDocumentsComplete &&
      mirrorByteConsistencyComplete
    ? 'OFFICIAL_CODAL_FOURTEEN_EVENT_DOCUMENTS_BYTE_VERIFIED_REVIEW_REQUIRED'
    : coverage.selectedCandidateTransportComplete && expectedEventDocumentsComplete
      ? 'OFFICIAL_CODAL_EVENT_DOCUMENTS_MIRROR_DISCREPANCY_REVIEW_REQUIRED'
      : 'OFFICIAL_CODAL_EVENT_WINDOW_DOCUMENT_TRANSPORT_INCOMPLETE';
  const ok = coverage.selectedCandidateTransportComplete &&
    expectedEventDocumentsComplete && mirrorByteConsistencyComplete;
  return {
    schema: 'sahamban.module3.folad.iran-relay-event-window-verification.v1',
    checkedAt: new Date().toISOString(),
    instrument: {
      symbol: manifest.instrument.symbol,
      insCode: manifest.instrument.insCode || null
    },
    eventInput: {
      source: 'TSETMC_DERIVED_HISTORICAL_REVIEW_MANIFEST',
      manifestPath: 'release-evidence/2026-12-16-folad-event-document-review-manifest-v1.json',
      manifestSchema: manifest.schema,
      manifestSha256: manifest === DEFAULT_MANIFEST ? DEFAULT_MANIFEST_SHA256 : null,
      eventCount: events.length,
      eventIds: events.map(event => event.eventId)
    },
    source: search.directCodal ? 'CODAL_DIRECT_VIA_IRAN_RELAY' : null,
    relayTransport: 'iran',
    directCodal: search.directCodal === true,
    officialSearchOriginVerified: search.originVerified === true,
    officialSearchCoverageComplete: search.complete === true,
    officialSearchStatus: search.status,
    fallbackUsed: false,
    searchPolicy: {
      basis: 'TSETMC_EVENT_DATE_WINDOWS',
      lookbackDays: 180,
      lookaheadDays: 60,
      maxPagesPerWindow: MAX_PAGES_PER_WINDOW,
      minimumRequestIntervalMs: minimumIntervalMs,
      queryFilters: ['Symbol', 'FromDate', 'ToDate', 'PageNumber', 'LetterType=-1', 'Category=-1', 'TracingNo=-1']
    },
    eventWindowCount: windows.length,
    successfulWindowCount,
    partialWindowCount,
    failedWindowCount,
    windowsWithCandidates,
    expectedMirrorTracingNoFoundCount,
    expectedMirrorTracingNoFetchedCount,
    eventWindows: windows,
    candidatePoolCount: search.eventCandidateCount,
    selectedCandidateCount: selected.length,
    verifiedOriginalDocumentCount: verifiedDocumentCount,
    mirrorExactMatchCount,
    mirrorDiscrepancyCount,
    expectedEventDocumentsComplete,
    mirrorByteConsistencyComplete,
    candidateTransportComplete: coverage.selectedCandidateTransportComplete,
    eventWindowCoverageComplete: coverage.eventWindowCoverageComplete,
    eventWindowCoverage: coverage.windows,
    documents,
    searchFailure: search.firstFailure,
    searchNetworkCategories: search.networkCategories,
    status,
    ok: ok === true,
    legalEventMappingComplete: false,
    contentReviewComplete: false,
    independentRatiosApproved: 0,
    priceAdjustmentAllowed: false,
    totalReturnCandidate: null,
    attestationIssued: false
  };
}

export async function runLiveVerification({
  relayRoot,
  token,
  outputDir = 'test-artifacts/codal-event-window-documents-v1',
  fetchImpl = globalThis.fetch
} = {}) {
  const report = await runVerification({ relayRoot, token, fetchImpl });
  await mkdir(outputDir, { recursive: true });
  const sanitizedDocuments = [];
  for (const document of report.documents) {
    const { bytes, ...metadata } = document;
    if (bytes) {
      await writeFile(join(outputDir, metadata.fileName), bytes);
      sanitizedDocuments.push({ ...metadata, artifactFile: metadata.fileName });
    } else {
      sanitizedDocuments.push(metadata);
    }
  }
  const sanitized = { ...report, documents: sanitizedDocuments };
  await writeFile(join(outputDir, 'codal-event-window-document-verification-v1.json'),
    JSON.stringify(sanitized, null, 2) + '\n');
  console.log('CODAL_IRAN_RELAY_EVENT_WINDOW_VERIFICATION: ' + JSON.stringify({
    ok: sanitized.ok,
    eventWindowCount: sanitized.eventWindowCount,
    successfulWindowCount: sanitized.successfulWindowCount,
    partialWindowCount: sanitized.partialWindowCount,
    failedWindowCount: sanitized.failedWindowCount,
    windowsWithCandidates: sanitized.windowsWithCandidates,
    candidatePoolCount: sanitized.candidatePoolCount,
    selectedCandidateCount: sanitized.selectedCandidateCount,
    verifiedOriginalDocumentCount: sanitized.verifiedOriginalDocumentCount,
    expectedMirrorTracingNoFoundCount: sanitized.expectedMirrorTracingNoFoundCount,
    expectedMirrorTracingNoFetchedCount: sanitized.expectedMirrorTracingNoFetchedCount,
    mirrorExactMatchCount: sanitized.mirrorExactMatchCount,
    mirrorDiscrepancyCount: sanitized.mirrorDiscrepancyCount,
    candidateTransportComplete: sanitized.candidateTransportComplete,
    legalEventMappingComplete: sanitized.legalEventMappingComplete,
    priceAdjustmentAllowed: sanitized.priceAdjustmentAllowed
  }));
  return sanitized;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let relayRoot;
  try {
    relayRoot = resolveRelayRoot(process.env);
  } catch (error) {
    process.stderr.write(String(error?.message || error) + '\n');
    process.exit(1);
  }
  runLiveVerification({
    relayRoot,
    token: process.env.CODAL_RELAY_TOKEN
  }).then(report => {
    if (!report.ok) process.exitCode = 1;
  }).catch(error => {
    console.error('CODAL_IRAN_RELAY_EVENT_WINDOW_FATAL: ' + safeCode(error?.code || error?.message, 'UNKNOWN'));
    process.exitCode = 1;
  });
}
