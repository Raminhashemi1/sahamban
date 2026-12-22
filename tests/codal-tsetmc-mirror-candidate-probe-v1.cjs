'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const INSTRUMENT = Object.freeze({ symbol: 'فولاد', insCode: '46348559193224090' });
const CANDIDATES = Object.freeze([
  { tracingNo: '599752', expectedLetterType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '662313', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '662552', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS_CORRECTION' },
  { tracingNo: '664126', expectedLetterType: 'DIVIDEND_PAYMENT_SCHEDULE_CORRECTION' },
  { tracingNo: '749046', expectedLetterType: 'BOARD_CAPITAL_INCREASE_DECISIONS' },
  { tracingNo: '751160', expectedLetterType: 'BOARD_CAPITAL_INCREASE_DECISIONS_CORRECTION' },
  { tracingNo: '744404', expectedLetterType: 'CAPITAL_INCREASE_APPROVAL_EXTENSION' },
  { tracingNo: '779976', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '781292', expectedLetterType: 'DIVIDEND_PAYMENT_SCHEDULE_CORRECTION' },
  { tracingNo: '921899', expectedLetterType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '921904', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS_ORIGINAL' },
  { tracingNo: '922050', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS_CORRECTION' },
  { tracingNo: '944069', expectedLetterType: 'CAPITAL_INCREASE_DELAY_NOTICE' },
  { tracingNo: '948692', expectedLetterType: 'CAPITAL_INCREASE_REGISTRATION' },
  { tracingNo: '1003037', expectedLetterType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1004878', expectedLetterType: 'CAPITAL_INCREASE_REGISTRATION' },
  { tracingNo: '1059109', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1062023', expectedLetterType: 'DIVIDEND_PAYMENT_SCHEDULE_CORRECTION' },
  { tracingNo: '1154650', expectedLetterType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1168889', expectedLetterType: 'CAPITAL_INCREASE_REGISTRATION' },
  { tracingNo: '1215186', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1221663', expectedLetterType: 'ANNUAL_GENERAL_MEETING_SUMMARY_ORIGINAL' },
  { tracingNo: '1222184', expectedLetterType: 'ANNUAL_GENERAL_MEETING_SUMMARY_CORRECTION' },
  { tracingNo: '1314193', expectedLetterType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1319725', expectedLetterType: 'CAPITAL_INCREASE_REGISTRATION' },
  { tracingNo: '1388394', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1390163', expectedLetterType: 'DIVIDEND_PAYMENT_SCHEDULE_CORRECTION' },
  { tracingNo: '1502445', expectedLetterType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1502666', expectedLetterType: 'CAPITAL_INCREASE_REGISTRATION' },
  { tracingNo: '1580625', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '1582657', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS_CORRECTION' },
  { tracingNo: '1583983', expectedLetterType: 'DIVIDEND_PAYMENT_SCHEDULE_CORRECTION' }
]);
const API_HOSTS = Object.freeze(['https://cdn.tsetmc.com', 'https://cdn10.tsetmc.com']);
const EVENT_DATES = Object.freeze([{"date":"20200112","type":"SHARE_CHANGE"},{"date":"20200805","type":"PRICE_ADJUSTMENT"},{"date":"20210524","type":"SHARE_CHANGE"},{"date":"20210803","type":"PRICE_ADJUSTMENT"},{"date":"20220803","type":"PRICE_ADJUSTMENT"},{"date":"20220809","type":"SHARE_CHANGE"},{"date":"20230319","type":"SHARE_CHANGE"},{"date":"20230722","type":"PRICE_ADJUSTMENT"},{"date":"20240227","type":"SHARE_CHANGE"},{"date":"20240721","type":"PRICE_ADJUSTMENT"},{"date":"20250312","type":"SHARE_CHANGE"},{"date":"20250804","type":"PRICE_ADJUSTMENT"},{"date":"20260330","type":"SHARE_CHANGE"},{"date":"20260803","type":"PRICE_ADJUSTMENT"}]);
const EVENT_LOOKBACK_DAYS = 180;
const EVENT_LOOKAHEAD_DAYS = 60;
const MAX_WINDOW_CANDIDATES = 50;
const MAX_METADATA_BYTES = 12 * 1024 * 1024;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_ATTACHMENTS_PER_CANDIDATE = 1;
const MIN_REQUEST_INTERVAL_MS = 300;
let nextRequestAt = 0;
const TIMEOUT_MS = 12000;

function networkCategory(error) {
  const code = String(error?.cause?.code || error?.code || '').toUpperCase();
  if (['EAI_AGAIN', 'ENOTFOUND', 'EAI_FAIL', 'EAI_NODATA'].includes(code)) return 'DNS';
  if (/^(CERT_|ERR_TLS_|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT)/.test(code)) return 'TLS';
  if (['UND_ERR_CONNECT_TIMEOUT', 'ETIMEDOUT', 'ECONNABORTED', 'ABORT_ERR'].includes(code) ||
      error?.name === 'AbortError' || error?.name === 'TimeoutError') return 'CONNECT_TIMEOUT';
  if (code === 'ECONNREFUSED') return 'CONNECTION_REFUSED';
  if (['ECONNRESET', 'UND_ERR_SOCKET', 'EPIPE'].includes(code)) return 'CONNECTION_RESET';
  return 'UNKNOWN';
}

function safePath(value) {
  if (typeof value !== 'string' || value.length > 300 ||
      !/^\/api\/Codal\/(?:GetPreparedDataByInsCode\/\d{1,4}\/\d{8,25}|GetFileAttachmentByTracingNo\/\d{1,20}|GetAttachmentContentFileByTracingNoAndRowOrder\/\d{1,20}\/\d{1,6})$/.test(value)) {
    throw new Error('TSETMC_CODAL_PATH_REJECTED');
  }
  return value;
}

async function readBounded(response, maxBytes) {
  const declared = response.headers?.get?.('content-length');
  if (declared !== null && declared !== undefined) {
    if (!/^\d+$/.test(declared) || Number(declared) > maxBytes) throw new Error('TSETMC_RESPONSE_SIZE_LIMIT');
  }
  if (!response.body) {
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > maxBytes) throw new Error('TSETMC_RESPONSE_SIZE_LIMIT');
    return bytes;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      const chunk = Buffer.from(part.value);
      total += chunk.length;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error('TSETMC_RESPONSE_SIZE_LIMIT');
      }
      chunks.push(chunk);
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  if (!total) throw new Error('TSETMC_EMPTY_RESPONSE');
  return Buffer.concat(chunks, total);
}

async function request(pathname, {
  fetchImpl = globalThis.fetch,
  kind = 'json',
  timeoutMs = TIMEOUT_MS
} = {}) {
  const endpoint = safePath(pathname);
  const errors = [];
  for (let index = 0; index < API_HOSTS.length; index += 1) {
    const host = API_HOSTS[index];
    let response;
    try {
      const waitMs = Math.max(0, nextRequestAt - Date.now());
      if (waitMs > 0) await new Promise(resolve => setTimeout(resolve, waitMs));
      nextRequestAt = Date.now() + MIN_REQUEST_INTERVAL_MS;
      response = await fetchImpl(host + endpoint, {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          accept: kind === 'pdf' ? 'application/pdf, application/octet-stream;q=0.8' : 'application/json',
          'user-agent': 'Mozilla/5.0'
        }
      });
    } catch (error) {
      errors.push({ host, category: networkCategory(error), errorCode: String(error?.cause?.code || error?.code || '') || null });
      continue;
    }
    if ([401, 403, 429].includes(response.status)) {
      return { status: 'ACCESS_RESTRICTED', httpStatus: response.status, host, errors };
    }
    if (!response.ok) {
      errors.push({ host, category: 'HTTP', httpStatus: response.status });
      if (response.status < 500) return { status: 'HTTP_ERROR', httpStatus: response.status, host, errors };
      continue;
    }
    try {
      const bytes = await readBounded(response, kind === 'pdf' ? MAX_FILE_BYTES : MAX_METADATA_BYTES);
      if (kind === 'pdf') {
        const contentType = String(response.headers?.get?.('content-type') || '').split(';')[0].trim().toLowerCase();
        if (contentType !== 'application/pdf') return { status: 'UNVERIFIED_CONTENT_TYPE', host, contentType, byteCount: bytes.length };
        if (bytes.length < 5 || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
          return { status: 'UNVERIFIED_PDF_SIGNATURE', host, contentType, byteCount: bytes.length };
        }
        return { status: 'MIRROR_PDF_BYTES_CAPTURED', host, contentType, bytes };
      }
      const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase();
      if (!contentType.includes('json')) return { status: 'UNVERIFIED_CONTENT_TYPE', host, contentType, byteCount: bytes.length };
      let body;
      try { body = JSON.parse(bytes.toString('utf8')); } catch { return { status: 'UNVERIFIED_JSON', host, byteCount: bytes.length }; }
      return { status: 'JSON_CAPTURED', host, body };
    } catch (error) {
      if (error?.message === 'TSETMC_RESPONSE_SIZE_LIMIT') return { status: 'RESPONSE_SIZE_LIMIT', host };
      return { status: 'RESPONSE_READ_ERROR', host, networkCategory: networkCategory(error) };
    }
  }
  return { status: 'NETWORK_ERROR', errors };
}

function normalizePreparedRow(row) {
  const tracingNo = String(row?.tracingNo ?? '').trim();
  if (!/^\d{1,20}$/.test(tracingNo)) return null;
  return {
    tracingNo,
    symbol: String(row?.symbol ?? '').trim(),
    title: String(row?.title ?? '').trim(),
    publishDateTimeGregorian: String(row?.publishDateTime_Gregorian ?? row?.publishDateTime_DEven ?? ''),
    hasPdf: Number(row?.hasPDFReport) > 0,
    hasExcel: Number(row?.hasExcelReport) > 0,
    hasHtml: Number(row?.hasHtmlReport) > 0
  };
}


function shiftDate(value, days) {
  if (!/^\d{8}$/.test(String(value))) throw new Error('TSETMC_EVENT_DATE_INVALID');
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6));
  const day = Number(value.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
    throw new Error('TSETMC_EVENT_DATE_INVALID');
  }
  date.setUTCDate(date.getUTCDate() + days);
  return String(date.getUTCFullYear()).padStart(4, '0') +
    String(date.getUTCMonth() + 1).padStart(2, '0') +
    String(date.getUTCDate()).padStart(2, '0');
}

function dateKeyFromPublished(value) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(\d{4})[-/]?(\d{2})[-/]?(\d{2})/);
  if (!match) return null;
  const key = match.slice(1).join('');
  try { shiftDate(key, 0); return key; } catch { return null; }
}

function normalizeSymbol(value) {
  return String(value ?? '').normalize('NFKC')
    .replace(/[\s\u200c\u200e\u200f\ufeff]/g, '')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').toUpperCase();
}

function discoverEventWindowCandidates(preparedRows, {
  events = EVENT_DATES,
  lookbackDays = EVENT_LOOKBACK_DAYS,
  lookaheadDays = EVENT_LOOKAHEAD_DAYS,
  maxCandidates = MAX_WINDOW_CANDIDATES
} = {}) {
  if (!Array.isArray(preparedRows) || !Array.isArray(events) ||
      !Number.isInteger(lookbackDays) || lookbackDays < 0 || lookbackDays > 730 ||
      !Number.isInteger(lookaheadDays) || lookaheadDays < 0 || lookaheadDays > 365 ||
      !Number.isInteger(maxCandidates) || maxCandidates < 1 || maxCandidates > 50) {
    throw new Error('TSETMC_EVENT_DISCOVERY_INPUT_INVALID');
  }
  const exactIssuer = preparedRows.filter(row => normalizeSymbol(row?.symbol) === normalizeSymbol(INSTRUMENT.symbol));
  const windows = events.map(event => {
    const eventDate = String(event?.date ?? '');
    const fromDate = shiftDate(eventDate, -lookbackDays);
    const toDate = shiftDate(eventDate, lookaheadDays);
    const type = String(event?.type ?? '');
    if (!['SHARE_CHANGE', 'PRICE_ADJUSTMENT'].includes(type)) throw new Error('TSETMC_EVENT_TYPE_INVALID');
    const titlePattern = type === 'SHARE_CHANGE'
      ? /افزایش\s*سرمایه|ثبت.{0,16}سرمایه|تصمیمات.{0,40}مجمع.{0,20}فوق|مجمع.{0,20}فوق/i
      : /سود.{0,12}(?:نقدی|تقسیمی)|تقسیم.{0,12}سود|پرداخت.{0,12}سود|تصمیمات.{0,40}مجمع.{0,20}عادی|مجمع.{0,20}عادی.{0,20}سالیانه/i;
    const matches = exactIssuer.map(row => {
      const publishedDate = dateKeyFromPublished(row.publishDateTimeGregorian);
      if (!publishedDate || publishedDate < fromDate || publishedDate > toDate ||
          !titlePattern.test(row.title)) return null;
      const distanceDays = Math.abs((Date.UTC(+publishedDate.slice(0,4),+publishedDate.slice(4,6)-1,+publishedDate.slice(6,8)) -
        Date.UTC(+eventDate.slice(0,4),+eventDate.slice(4,6)-1,+eventDate.slice(6,8))) / 86400000);
      return {
        tracingNo: row.tracingNo, symbol: row.symbol, title: row.title,
        publishedDate, distanceDays,
        hasPdf: row.hasPdf, hasExcel: row.hasExcel, hasHtml: row.hasHtml,
        evidenceStatus: 'TEMPORAL_AND_TITLE_CANDIDATE_ONLY'
      };
    }).filter(Boolean).sort((a,b) => a.distanceDays-b.distanceDays || a.publishedDate.localeCompare(b.publishedDate));
    return {
      eventDate, eventType: type, fromDate, toDate,
      candidateCount: matches.length,
      candidates: matches.slice(0, maxCandidates)
    };
  });
  const uniqueTracingNos = [...new Set(windows.flatMap(w => w.candidates.map(c => c.tracingNo)))].sort();
  return {
    source: 'TSETMC_CODAL_MIRROR',
    issuerFilteredRows: exactIssuer.length,
    eventWindowCount: windows.length,
    windows,
    uniqueCandidateTracingNos: uniqueTracingNos,
    uniqueCandidateCount: uniqueTracingNos.length,
    officialCodalOriginVerified: false,
    legalEventVerified: false
  };
}

function normalizeAttachments(body, tracingNo) {
  const rows = body?.fileAttachment;
  if (!Array.isArray(rows) || rows.length > 100) throw new Error('TSETMC_ATTACHMENT_SCHEMA_INVALID');
  const valid = [];
  for (const row of rows) {
    const rowOrder = Number(row?.rowOrder);
    if (!Number.isSafeInteger(rowOrder) || rowOrder < 0 || rowOrder > 999999) continue;
    const rawExt = String(row?.fileExtension ?? '').replace(/^\./, '').toLowerCase();
    const name = String(row?.fileName ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180);
    const ext = rawExt || name.match(/\.([a-z0-9]{1,8})$/i)?.[1]?.toLowerCase() || '';
    if (!['pdf', 'xls', 'xlsx'].includes(ext)) continue;
    valid.push({ tracingNo, rowOrder, fileName: name || `attachment-${rowOrder}.${ext}`, extension: ext });
  }
  return valid.slice(0, MAX_ATTACHMENTS_PER_CANDIDATE);
}

async function run({
  outputDir = path.join(process.cwd(), 'test-artifacts', 'codal-tsetmc-mirror-candidates-v1'),
  fetchImpl = globalThis.fetch
} = {}) {
  fs.mkdirSync(outputDir, { recursive: true });
  const preparedPath = `/api/Codal/GetPreparedDataByInsCode/2000/${INSTRUMENT.insCode}`;
  const preparedResult = await request(preparedPath, { fetchImpl });
  let preparedRows = [];
  let preparedStatus = preparedResult.status;
  if (preparedResult.status === 'JSON_CAPTURED') {
    if (!Array.isArray(preparedResult.body?.preparedData) || preparedResult.body.preparedData.length > 2500) {
      preparedStatus = 'UNVERIFIED_PREPARED_DATA_SCHEMA';
    } else {
      preparedRows = preparedResult.body.preparedData.map(normalizePreparedRow).filter(Boolean);
    }
  }

  const eventWindowDiscovery = discoverEventWindowCandidates(preparedRows);

  const documents = [];
  for (const candidate of CANDIDATES) {
    const prepared = preparedRows.find(row => row.tracingNo === candidate.tracingNo) || null;
    const attachmentResult = await request(
      `/api/Codal/GetFileAttachmentByTracingNo/${candidate.tracingNo}`, { fetchImpl }
    );
    let attachments = [];
    let attachmentStatus = attachmentResult.status;
    if (attachmentResult.status === 'JSON_CAPTURED') {
      try { attachments = normalizeAttachments(attachmentResult.body, candidate.tracingNo); }
      catch { attachmentStatus = 'UNVERIFIED_ATTACHMENT_SCHEMA'; }
    }
    const files = [];
    for (const attachment of attachments.filter(x => x.extension === 'pdf')) {
      const fileResult = await request(
        `/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/${candidate.tracingNo}/${attachment.rowOrder}`,
        { fetchImpl, kind: 'pdf', timeoutMs: 20000 }
      );
      if (fileResult.status === 'MIRROR_PDF_BYTES_CAPTURED') {
        const sha256 = crypto.createHash('sha256').update(fileResult.bytes).digest('hex');
        const safeName = `codal-mirror-${candidate.tracingNo}-row-${attachment.rowOrder}.pdf`;
        fs.writeFileSync(path.join(outputDir, safeName), fileResult.bytes, { flag: 'w' });
        files.push({
          rowOrder: attachment.rowOrder,
          fileName: attachment.fileName,
          storedAs: safeName,
          sourceHost: fileResult.host,
          contentType: fileResult.contentType,
          byteCount: fileResult.bytes.length,
          sha256,
          signature: '%PDF-'
        });
      } else {
        files.push({
          rowOrder: attachment.rowOrder,
          fileName: attachment.fileName,
          status: fileResult.status,
          httpStatus: fileResult.httpStatus || null,
          networkCategory: fileResult.networkCategory || null
        });
      }
    }
    documents.push({
      tracingNo: candidate.tracingNo,
      expectedLetterType: candidate.expectedLetterType,
      preparedDataMatch: prepared,
      attachmentMetadataStatus: attachmentStatus,
      attachments,
      files
    });
  }

  const report = {
    schema: 'sahamban.module3.codal-tsetmc-mirror-candidate-probe.v1',
    checkedAt: new Date().toISOString(),
    scope: 'Read-only TSETMC CDN Codal mirror discovery for thirty-two selected CODAL tracing numbers across the fourteen TSETMC event windows; no authentication, no CAPTCHA interaction, no retries, bounded responses and file count.',
    instrument: INSTRUMENT,
    source: 'TSETMC_CODAL_MIRROR',
    sourceHosts: API_HOSTS,
    preparedDataStatus: preparedStatus,
    preparedDataRows: preparedRows.length,
    eventWindowDiscovery,
    candidateCount: CANDIDATES.length,
    documents,
    directCodal: false,
    officialCodalOriginVerified: false,
    originalReportVerified: false,
    legalEventVerified: false,
    priceAdjustmentAllowed: false,
    attestationIssued: false
  };
  fs.writeFileSync(path.join(outputDir, '..', 'codal-tsetmc-mirror-candidate-probe-v1.json'),
    JSON.stringify(report, null, 2) + '\n');
  console.log('CODAL_TSETMC_MIRROR_CANDIDATE_SUMMARY: ' + JSON.stringify({
    preparedDataStatus: preparedStatus,
    preparedDataRows: preparedRows.length,
    eventWindowCount: eventWindowDiscovery.eventWindowCount,
    eventWindowsWithCandidates: eventWindowDiscovery.windows.filter(w => w.candidateCount > 0).length,
    uniqueEventWindowCandidateCount: eventWindowDiscovery.uniqueCandidateCount,
    candidates: documents.map(x => ({
      tracingNo: x.tracingNo,
      metadataFound: Boolean(x.preparedDataMatch),
      attachmentMetadataStatus: x.attachmentMetadataStatus,
      pdfFilesCaptured: x.files.filter(f => f.signature === '%PDF-').length,
      fileStatuses: x.files.map(f => f.status || 'MIRROR_PDF_BYTES_CAPTURED')
    }))
  }));
  return report;
}

if (require.main === module) {
  run().catch(error => {
    console.error('CODAL_TSETMC_MIRROR_CANDIDATE_FATAL: ' + String(error?.name || 'Error'));
    process.exitCode = 1;
  });
}

module.exports = Object.freeze({
  INSTRUMENT, CANDIDATES, EVENT_DATES, EVENT_LOOKBACK_DAYS, EVENT_LOOKAHEAD_DAYS, MAX_WINDOW_CANDIDATES, MIN_REQUEST_INTERVAL_MS,
  API_HOSTS, MAX_METADATA_BYTES, MAX_FILE_BYTES,
  MAX_ATTACHMENTS_PER_CANDIDATE, networkCategory, safePath, readBounded,
  request, normalizePreparedRow, normalizeAttachments, shiftDate,
  dateKeyFromPublished, discoverEventWindowCandidates, run
});
