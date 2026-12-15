'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const INSTRUMENT = Object.freeze({ symbol: 'فولاد', insCode: '46348559193224090' });
const CANDIDATES = Object.freeze([
  { tracingNo: '921899', expectedLetterType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS' },
  { tracingNo: '922050', expectedLetterType: 'ANNUAL_GENERAL_MEETING_DECISIONS' }
]);
const API_HOSTS = Object.freeze(['https://cdn.tsetmc.com', 'https://cdn10.tsetmc.com']);
const MAX_METADATA_BYTES = 12 * 1024 * 1024;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_ATTACHMENTS_PER_CANDIDATE = 2;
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
    scope: 'Read-only TSETMC CDN Codal mirror discovery for two fixed CODAL tracing numbers; no authentication, no CAPTCHA interaction, no retries, bounded responses and file count.',
    instrument: INSTRUMENT,
    source: 'TSETMC_CODAL_MIRROR',
    sourceHosts: API_HOSTS,
    preparedDataStatus: preparedStatus,
    preparedDataRows: preparedRows.length,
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
  INSTRUMENT, CANDIDATES, API_HOSTS, MAX_METADATA_BYTES, MAX_FILE_BYTES,
  MAX_ATTACHMENTS_PER_CANDIDATE, networkCategory, safePath, readBounded,
  request, normalizePreparedRow, normalizeAttachments, run
});
