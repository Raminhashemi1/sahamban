'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  buildRelayRoot,
  officialPdfUrl,
  boundedResponseBytes
} = require('./codal-iran-relay-document-capture-v1.cjs');

const TOKEN_MIN_LENGTH = 32;
const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const SEARCH_WINDOW = Object.freeze({ fromDate: '1401/07/01', toDate: '1401/07/30' });
const TARGETS = Object.freeze([
  Object.freeze({
    tracingNo: '944069',
    role: 'capital_increase_delay_notice',
    titleIncludes: 'تاخیر در ثبت افزایش سرمایه',
    capturePdf: false
  }),
  Object.freeze({
    tracingNo: '948692',
    role: 'capital_increase_registration_notice',
    titleIncludes: 'آگهی ثبت افزایش سرمایه',
    capturePdf: true
  })
]);

function normalizeFa(value) {
  return String(value || '').normalize('NFKC')
    .replace(/\u200c/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ى/g, 'ی')
    .replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
}
function valueOf(object, names) {
  for (const name of names) {
    const value = object?.[name];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return null;
}
function normalizeLetter(letter) {
  const tracingNo = String(valueOf(letter, ['TracingNo', 'tracingNo']) || '').trim();
  const symbol = String(valueOf(letter, ['Symbol', 'symbol']) || '').trim();
  const title = String(valueOf(letter, ['Title', 'title', 'LetterTitle', 'letterTitle']) || '').trim();
  const letterSerial = String(valueOf(letter, ['LetterSerial', 'letterSerial', 'letterSerialNo']) || '').trim();
  const letterTypeRaw = valueOf(letter, ['LetterType', 'letterType', 'LetterTypeId', 'letterTypeId', 'let']);
  const letterType = letterTypeRaw === null ? null : Number(letterTypeRaw);
  const publishDateTime = valueOf(letter, [
    'PublishDateTime', 'publishDateTime', 'PublishDateTimeJalali',
    'publishDateTimeJalali', 'PublishDateTime_Gregorian'
  ]);
  // Public CODAL response examples advertise HasPdf and PdfUrl, rather than standalone serial/type.
  const flags = ['HasPdf', 'hasPdf', 'HasPDFReport', 'hasPdfReport', 'HasPdfReport', 'hasPDFReport']
    .filter(key => letter?.[key] !== undefined && letter?.[key] !== null)
    .map(key => {
      const flag = letter[key];
      const normalized = typeof flag === 'string' ? flag.trim().toLowerCase() : flag;
      if ([true, 1, '1', 'true'].includes(normalized)) return true;
      if ([false, 0, '0', 'false'].includes(normalized)) return false;
      return null;
    });
  const hasPdf = flags.length && new Set(flags).size === 1 ? flags[0] : null;
  const pdfUrl = valueOf(letter, ['PdfUrl', 'pdfUrl']);
  return {
    tracingNo,
    symbol,
    title,
    letterSerial: letterSerial || null,
    letterType: Number.isSafeInteger(letterType) && letterType > 0 ? letterType : null,
    publishDateTime: publishDateTime === null ? null : String(publishDateTime),
    hasPdf,
    pdfUrl,
    rawLetter: letter
  };
}
function buildSearchRelayUrl(root, tracingNo, window = SEARCH_WINDOW) {
  const url = new URL('/v1/codal/search', root);
  url.searchParams.set('symbol', 'فولاد');
  url.searchParams.set('tracingNo', tracingNo);
  url.searchParams.set('fromDate', window.fromDate);
  url.searchParams.set('toDate', window.toDate);
  return url;
}
function buildExpectedUpstreamSearchUrl(tracingNo, window = SEARCH_WINDOW) {
  const url = new URL('https://search.codal.ir/api/search/v2/q');
  url.search = new URLSearchParams({
    Symbol: 'فولاد',
    PageNumber: '1',
    LetterType: '-1',
    Category: '-1',
    TracingNo: tracingNo,
    search: 'true',
    FromDate: window.fromDate,
    ToDate: window.toDate
  }).toString();
  return url;
}
function assertSearchProvenance(response, upstreamUrl, tracingNo) {
  if (response.redirected === true || response.status !== 200) {
    throw new Error('CODAL_SEARCH_HTTP_' + String(response.status));
  }
  if (response.headers.get('x-sahamban-relay-transport') !== 'iran' ||
      response.headers.get('x-sahamban-relay-source') !== 'CODAL_DIRECT' ||
      response.headers.get('x-sahamban-relay-upstream-status') !== '200' ||
      response.headers.get('x-sahamban-relay-upstream-url') !== upstreamUrl.href) {
    throw new Error('CODAL_SEARCH_PROVENANCE_MISMATCH');
  }
  const actual = new URL(response.headers.get('x-sahamban-relay-upstream-url'));
  if (actual.hostname !== 'search.codal.ir' ||
      actual.pathname !== '/api/search/v2/q' ||
      actual.searchParams.get('Symbol') !== 'فولاد' ||
      actual.searchParams.get('TracingNo') !== tracingNo) {
    throw new Error('CODAL_SEARCH_UPSTREAM_URL_MISMATCH');
  }
}
async function searchByTracingNo({ root, token, tracingNo, target, fetchImpl, timeoutMs, window = SEARCH_WINDOW, preserveRaw }) {
  const relayUrl = buildSearchRelayUrl(root, tracingNo, window);
  const expectedUpstreamUrl = buildExpectedUpstreamSearchUrl(tracingNo, window);
  const response = await fetchImpl(relayUrl.href, {
    method: 'GET',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/json'
    }
  });
  assertSearchProvenance(response, expectedUpstreamUrl, tracingNo);
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) throw new Error('CODAL_SEARCH_CONTENT_TYPE_UNVERIFIED');
  const rawBytes = await boundedResponseBytes(response);
  if (!rawBytes || rawBytes.length > 2 * 1024 * 1024) throw new Error('CODAL_SEARCH_BODY_TOO_LARGE');
  const raw = rawBytes.toString('utf8');
  if (Buffer.from(raw, 'utf8').compare(rawBytes) !== 0) throw new Error('CODAL_SEARCH_ENCODING_INVALID');
  if (preserveRaw) preserveRaw(rawBytes);
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error('CODAL_SEARCH_JSON_INVALID'); }
  if (!Array.isArray(data.Letters) || !Number.isFinite(Number(data.Total))) {
    throw new Error('CODAL_SEARCH_SCHEMA_INVALID');
  }
  const matches = data.Letters
    .map(normalizeLetter)
    .filter(letter => letter.tracingNo === tracingNo && letter.symbol === 'فولاد');
  if (matches.length !== 1) throw new Error('CODAL_TRACING_NUMBER_MATCH_COUNT_' + matches.length);
  const match = matches[0];
  if (target.capturePdf && match.hasPdf !== true) throw new Error('CODAL_REGISTRATION_NOTICE_PDF_NOT_ADVERTISED');
  if (!normalizeFa(match.title).includes(normalizeFa(target.titleIncludes))) {
    throw new Error('CODAL_TRACING_NUMBER_TITLE_MISMATCH');
  }
  return {
    tracingNo,
    role: target.role,
    resultCount: Number(data.Total),
    returnedLetterCount: data.Letters.length,
    title: match.title,
    symbol: match.symbol,
    publishDateTime: match.publishDateTime,
    letterSerial: match.letterSerial,
    letterType: match.letterType,
    hasPdf: match.hasPdf,
    pdfUrl: match.pdfUrl,
    rawSearchPayloadSha256: crypto.createHash('sha256').update(raw).digest('hex'),
    matchedLetter: match.rawLetter,
    upstreamUrl: response.headers.get('x-sahamban-relay-upstream-url'),
    status: 'OFFICIAL_CODAL_SEARCH_METADATA_CAPTURED'
  };
}
function buildOfficialPdfUrl(letter) {
  // Trust only the exact search record and the existing official-document host/path allowlist.
  // Never guess a serial or letter type; reject conflicting or duplicate query metadata.
  if (letter.pdfUrl !== null && letter.pdfUrl !== undefined) {
    const raw = letter.pdfUrl;
    if (typeof raw !== 'string' || raw.length > 2048 || /[\s\\\u0000-\u001f\u007f]/.test(raw)) {
      throw new Error('CODAL_REGISTRATION_PDF_URL_INVALID');
    }
    const absolute = /^\/?DownloadFile\.aspx\?/i.test(raw)
      ? 'https://codal.ir/' + raw.replace(/^\//, '') : raw;
    const checked = officialPdfUrl(absolute);
    if (!checked) throw new Error('CODAL_REGISTRATION_PDF_URL_INVALID');
    const url = new URL(checked);
    const params = url.searchParams;
    if (params.size !== 3 || ['hs', 'ft', 'let'].some(key => params.getAll(key).length !== 1) ||
        params.get('ft') !== '1005' || !params.get('hs') ||
        !/^[1-9][0-9]*$/.test(params.get('let')) || !Number.isSafeInteger(Number(params.get('let')))) {
      throw new Error('CODAL_REGISTRATION_PDF_URL_INVALID');
    }
    if ((letter.letterSerial && letter.letterSerial !== params.get('hs')) ||
        (letter.letterType !== null && letter.letterType !== undefined && letter.letterType !== Number(params.get('let')))) {
      throw new Error('CODAL_REGISTRATION_PDF_METADATA_CONFLICT');
    }
    return checked;
  }
  if (!letter.letterSerial || !Number.isSafeInteger(letter.letterType) || letter.letterType <= 0) {
    throw new Error('CODAL_REGISTRATION_LETTER_SERIAL_OR_TYPE_MISSING');
  }
  const url = new URL('https://codal.ir/DownloadFile.aspx');
  url.searchParams.set('ft', '1005');
  url.searchParams.set('hs', letter.letterSerial);
  url.searchParams.set('let', String(letter.letterType));
  const checked = officialPdfUrl(url.href);
  if (!checked) throw new Error('CODAL_REGISTRATION_PDF_URL_INVALID');
  return checked;
}
function hasPdfHeader(bytes) {
  if (!Buffer.isBuffer(bytes)) return false;
  const offset = bytes.indexOf(Buffer.from('%PDF-', 'ascii'));
  return offset >= 0 && offset < 1024;
}
function hasJpegHeader(bytes) {
  return Buffer.isBuffer(bytes) && bytes.length >= 4 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
function hasXlsxHeader(bytes) {
  return Buffer.isBuffer(bytes) && bytes.length >= 4 &&
    bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

async function captureOfficialDocument({ root, token, sourceUrl, fetchImpl, timeoutMs }) {
  const relayUrl = new URL('/v1/codal/document', root);
  relayUrl.searchParams.set('url', sourceUrl);
  let response;
  try {
    response = await fetchImpl(relayUrl.href, {
      method: 'GET',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/pdf, image/jpeg, image/pjpeg, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }
    });
  } catch (cause) {
    // Network and timeout failures are safe to retry; preserve only a bounded
    // machine code and never leak the runtime's raw exception or URL.
    const timeout = ['AbortError', 'TimeoutError'].includes(cause?.name);
    const network = cause?.name === 'TypeError';
    const error = new Error(timeout ? 'CODAL_DOCUMENT_TIMEOUT' :
      network ? 'CODAL_DOCUMENT_NETWORK_ERROR' : 'CODAL_DOCUMENT_FETCH_FAILED');
    error.retryable = timeout || network;
    throw error;
  }
  const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const transport = response.headers.get('x-sahamban-relay-transport');
  const relaySource = response.headers.get('x-sahamban-relay-source');
  const upstreamStatus = response.headers.get('x-sahamban-relay-upstream-status');
  const upstreamUrl = response.headers.get('x-sahamban-relay-upstream-url');
  const format = response.headers.get('x-sahamban-relay-document-format');
  const reportedSha = response.headers.get('x-sahamban-relay-document-sha256');
  if (response.redirected === true || response.status !== 200 || !response.ok) {
    // Preserve only the relay's bounded machine error code and upstream status.
    // This distinguishes a transient upstream/network failure from a permanent
    // missing/denied document without logging or retaining any response payload.
    let failureBody = null;
    try { failureBody = await response.json(); } catch {}
    const errorCode = typeof failureBody?.error === 'string' &&
      /^[A-Z0-9_]{1,80}$/.test(failureBody.error) ? failureBody.error : null;
    const upstreamStatus = failureBody?.upstreamStatus !== undefined &&
      Number.isSafeInteger(Number(failureBody.upstreamStatus)) &&
      Number(failureBody.upstreamStatus) > 0 ? Number(failureBody.upstreamStatus) : null;
    const suffix = [errorCode, upstreamStatus ? 'UPSTREAM_' + upstreamStatus : null]
      .filter(Boolean).join('_');
    const error = new Error('CODAL_REGISTRATION_PDF_HTTP_' + String(response.status) +
      (suffix ? '_' + suffix : ''));
    const diagnostic = failureBody?.diagnostic;
    if (diagnostic && typeof diagnostic === 'object') {
      const safe = {};
      if (typeof diagnostic.upstreamContentType === 'string' &&
          /^[a-z0-9.+-]{1,80}\/[a-z0-9.+-]{1,80}$/i.test(diagnostic.upstreamContentType)) {
        safe.upstreamContentType = diagnostic.upstreamContentType;
      }
      if (Number.isSafeInteger(diagnostic.byteCount) && diagnostic.byteCount >= 0 &&
          diagnostic.byteCount <= MAX_DOCUMENT_BYTES) safe.byteCount = diagnostic.byteCount;
      if (typeof diagnostic.signatureHex === 'string' &&
          /^[a-f0-9]{2,32}$/i.test(diagnostic.signatureHex)) safe.signatureHex = diagnostic.signatureHex.toLowerCase();
      error.diagnostic = safe;
    }
    error.retryable = [502, 503, 504].includes(response.status) &&
      (['CODAL_DOCUMENT_NETWORK_ERROR', 'CODAL_DOCUMENT_TIMEOUT'].includes(errorCode) ||
       (upstreamStatus !== null && upstreamStatus >= 500));
    throw error;
  }
  if (transport !== 'iran' || relaySource !== 'CODAL_DIRECT' ||
      upstreamStatus !== '200' || upstreamUrl !== sourceUrl) {
    throw new Error('CODAL_REGISTRATION_PDF_PROVENANCE_MISMATCH');
  }
  const expectedContentType = format === 'PDF' ? 'application/pdf' :
    format === 'JPEG' ? 'image/jpeg' :
    format === 'XLSX' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : null;
  if (!expectedContentType || contentType !== expectedContentType) {
    throw new Error('CODAL_REGISTRATION_DOCUMENT_CONTENT_TYPE_UNVERIFIED');
  }
  const bytes = await boundedResponseBytes(response);
  if (!bytes || bytes.length < 8 || bytes.length > MAX_DOCUMENT_BYTES) {
    throw new Error('CODAL_REGISTRATION_DOCUMENT_SIZE_INVALID');
  }
  if ((format === 'PDF' && !hasPdfHeader(bytes)) ||
      (format === 'JPEG' && !hasJpegHeader(bytes)) ||
      (format === 'XLSX' && !hasXlsxHeader(bytes))) {
    throw new Error('CODAL_REGISTRATION_DOCUMENT_SIGNATURE_INVALID');
  }
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  if (!/^[a-f0-9]{64}$/i.test(String(reportedSha || '')) || reportedSha.toLowerCase() !== sha256) {
    throw new Error('CODAL_REGISTRATION_PDF_SHA256_MISMATCH');
  }
  return {
    bytes,
    byteCount: bytes.length,
    sha256,
    reportedSha256Matches: true,
    sourceUrl,
    contentType,
    transport,
    relaySource,
    upstreamStatus,
    upstreamUrlMatches: true,
    format
  };
}

// The chronology notice path is intentionally PDF-only. The six-attachment
// audit uses captureOfficialDocument because CODAL also advertises JPEG scans.
async function captureOfficialPdf(args) {
  let captured;
  try {
    captured = await captureOfficialDocument(args);
  } catch (error) {
    const legacyPdfCode = {
      CODAL_REGISTRATION_DOCUMENT_CONTENT_TYPE_UNVERIFIED: 'CODAL_REGISTRATION_PDF_CONTENT_TYPE_UNVERIFIED',
      CODAL_REGISTRATION_DOCUMENT_SIZE_INVALID: 'CODAL_REGISTRATION_PDF_SIZE_INVALID',
      CODAL_REGISTRATION_DOCUMENT_SIGNATURE_INVALID: 'CODAL_REGISTRATION_PDF_SIGNATURE_INVALID'
    }[String(error?.message || '')];
    if (legacyPdfCode) throw new Error(legacyPdfCode);
    throw error;
  }
  if (captured.format !== 'PDF') throw new Error('CODAL_REGISTRATION_PDF_FORMAT_UNVERIFIED');
  return captured;
}
async function captureRegistrationNotice({
  appName,
  token,
  fetchImpl = globalThis.fetch,
  outputDir = path.join(process.cwd(), 'test-artifacts', 'codal-registration-notice-v1'),
  reportPath = path.join(process.cwd(), 'test-artifacts', 'codal-registration-notice-v1', 'capture.json'),
  timeoutMs = 30000
} = {}) {
  const root = buildRelayRoot(appName);
  if (typeof token !== 'string' || token.length < TOKEN_MIN_LENGTH) {
    throw new Error('CODAL_RELAY_TOKEN_INVALID');
  }
  fs.mkdirSync(outputDir, { recursive: true });
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  const manifest = {
    schema: 'sahamban.codal.registration-notice-capture.v1',
    checkedAt: new Date().toISOString(),
    relayApp: appName,
    scope: 'Two exact CODAL tracing-number searches (944069 delay notice and 948692 capital-increase registration notice) in 1401/07/01–1401/07/30, plus one official PDF GET for 948692; read-only, no retries, redirects rejected, 15 MiB PDF cap.',
    searchWindow: SEARCH_WINDOW,
    searches: [],
    searchFailures: [],
    searchCoverageComplete: false,
    registrationNotice: null,
    registrationNoticePdf: null,
    exactLegalRegistrationDateExtracted: false,
    legalRegistrationDateVerified: false,
    effectiveExDateVerified: false,
    adjustmentAllowed: false,
    totalReturnApproved: false,
    status: 'INCOMPLETE'
  };
  try {
    for (const target of TARGETS) {
      try {
        const result = await searchByTracingNo({
          root,
          token,
          tracingNo: target.tracingNo,
          target,
          fetchImpl,
          timeoutMs
        });
        manifest.searches.push(result);
        if (target.capturePdf) manifest.registrationNotice = result;
      } catch (error) {
        const failure = {
          tracingNo: target.tracingNo,
          role: target.role,
          status: 'SEARCH_FAILED',
          error: String(error?.message || error).slice(0, 240)
        };
        manifest.searches.push(failure);
        manifest.searchFailures.push(failure);
      }
    }
    manifest.searchCoverageComplete = manifest.searchFailures.length === 0;
    if (!manifest.registrationNotice) throw new Error('CODAL_REGISTRATION_NOTICE_METADATA_MISSING');
    const sourceUrl = buildOfficialPdfUrl(manifest.registrationNotice);
    const captured = await captureOfficialPdf({
      root,
      token,
      sourceUrl,
      fetchImpl,
      timeoutMs
    });
    const fileName = 'codal-948692-registration-notice.pdf';
    fs.writeFileSync(path.join(outputDir, fileName), captured.bytes, { flag: 'w' });
    manifest.registrationNoticePdf = {
      ...captured,
      bytes: undefined,
      fileName
    };
    manifest.status = 'REGISTRATION_NOTICE_PDF_CAPTURED';
    fs.writeFileSync(reportPath, JSON.stringify(manifest, null, 2) + '\n');
    return manifest;
  } catch (error) {
    manifest.error = String(error?.message || error).slice(0, 240);
    fs.writeFileSync(reportPath, JSON.stringify(manifest, null, 2) + '\n');
    throw error;
  }
}
async function main() {
  const report = await captureRegistrationNotice({
    appName: process.env.LIARA_APP_NAME,
    token: process.env.CODAL_RELAY_TOKEN
  });
  console.log('CODAL_REGISTRATION_NOTICE_CAPTURE: ' + JSON.stringify({
    status: report.status,
    searches: report.searches.map(item => item.tracingNo),
    registrationNoticeTracingNo: report.registrationNotice?.tracingNo,
    pdfByteCount: report.registrationNoticePdf?.byteCount,
    pdfSha256: report.registrationNoticePdf?.sha256
  }));
}
if (require.main === module) {
  main().catch(error => {
    console.error('CODAL_REGISTRATION_NOTICE_CAPTURE_FATAL: ' + String(error?.message || error).slice(0, 240));
    process.exitCode = 1;
  });
}
module.exports = Object.freeze({
  TOKEN_MIN_LENGTH,
  MAX_DOCUMENT_BYTES,
  SEARCH_WINDOW,
  TARGETS,
  normalizeFa,
  normalizeLetter,
  buildSearchRelayUrl,
  buildExpectedUpstreamSearchUrl,
  searchByTracingNo,
  buildOfficialPdfUrl,
  captureOfficialDocument,
  captureOfficialPdf,
  captureRegistrationNotice
});
