'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');

const API = 'https://cdn.tsetmc.com/api';
const SYMBOL = 'ونوین';
const HEADERS = {
  Accept: 'application/json, application/pdf, application/octet-stream, */*',
  'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Referer: 'https://www.tsetmc.com/',
  Origin: 'https://www.tsetmc.com'
};
const MAX_JSON = 1024 * 1024;
const MAX_FILE = 15 * 1024 * 1024;
const report = {
  checkedAt: new Date().toISOString(),
  symbol: SYMBOL,
  source: 'TSETMC_CODAL_MIRROR',
  directCodal: false,
  originVerified: false,
  scope: 'One public issuer; compare both attachment metadata lookups and download up to two unambiguous PDF/XLS/XLSX attachments. No user or portfolio data.',
  status: 'RUNNING'
};
const norm = value => String(value ?? '').replace(/[\s\u200c\u200e\u200f\ufeff]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').toUpperCase();

async function readBounded(response, maxBytes) {
  const length = response.headers.get('content-length');
  if (length !== null && (!/^[0-9]+$/.test(length) || Number(length) > maxBytes)) return null;
  const reader = response.body?.getReader();
  if (!reader) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes.byteLength <= maxBytes ? bytes : null;
  }
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > maxBytes) { await reader.cancel().catch(() => {}); return null; }
      chunks.push(part.value);
    }
  } finally { try { reader.releaseLock(); } catch (_) {} }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
async function requestJson(path, label) {
  const response = await fetch(API + path, {
    method: 'GET', cache: 'no-store', headers: HEADERS, signal: AbortSignal.timeout(15000)
  });
  const contentType = response.headers.get('content-type') || '';
  if (!response.ok) throw Object.assign(new Error(label + '_HTTP_' + response.status), { step: label, httpStatus: response.status });
  if (!/json/i.test(contentType)) throw Object.assign(new Error(label + '_CONTENT_TYPE'), { step: label, contentType });
  const bytes = await readBounded(response, MAX_JSON);
  if (!bytes) throw Object.assign(new Error(label + '_TOO_LARGE'), { step: label });
  try { return { body: JSON.parse(new TextDecoder().decode(bytes)), httpStatus: response.status }; }
  catch (_) { throw Object.assign(new Error(label + '_INVALID_JSON'), { step: label }); }
}
function summarizeAttachments(value) {
  if (!Array.isArray(value)) return { schemaValid: false, count: 0, items: [] };
  const items = value.slice(0, 30).map(item => ({
    id: item?.id ?? null,
    rowOrder: Number.isSafeInteger(Number(item?.rowOrder)) ? Number(item.rowOrder) : null,
    fileName: String(item?.fileName || '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 160),
    fileExtension: String(item?.fileExtension || '').replace(/^\./, '').toLowerCase().slice(0, 12)
  }));
  const counts = new Map();
  for (const item of items) if (item.rowOrder !== null) counts.set(item.rowOrder, (counts.get(item.rowOrder) || 0) + 1);
  for (const item of items) item.ambiguousRowOrder = item.rowOrder === null || counts.get(item.rowOrder) > 1;
  return { schemaValid: true, count: value.length, items };
}
function detect(bytes) {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString() === '%PDF-') return 'pdf';
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return 'xlsx';
  if (bytes.length >= 8 && [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((v, i) => bytes[i] === v)) return 'xls';
  return null;
}
function finish(status, extra = {}) {
  Object.assign(report, extra);
  report.status = status;
  fs.mkdirSync('test-artifacts', { recursive: true });
  fs.writeFileSync('test-artifacts/codal-attachment-retrieval-v154.json', JSON.stringify(report, null, 2) + '\n');
  console.log('CODAL_ATTACHMENT_RETRIEVAL_STATUS: ' + status);
  console.log('CODAL_ATTACHMENT_RETRIEVAL_EVIDENCE: ' + JSON.stringify(report));
}
async function main() {
  try {
    const instrument = await requestJson('/Instrument/GetInstrumentSearch/' + encodeURIComponent(SYMBOL), 'instrumentSearch');
    const exact = (instrument.body?.instrumentSearch || []).find(item =>
      norm(item?.lVal18AFC || item?.lVal18) === norm(SYMBOL) && /^\d{8,25}$/.test(String(item?.insCode ?? '')));
    if (!exact) return finish('UNVERIFIED_EXACT_INSTRUMENT_NOT_FOUND', { instrumentSearchHttpStatus: instrument.httpStatus });
    const prepared = await requestJson('/Codal/GetPreparedDataByInsCode/50/' + exact.insCode, 'preparedData');
    const rows = (prepared.body?.preparedData || []).filter(item =>
      norm(item?.symbol) === norm(SYMBOL) && /^\d{1,20}$/.test(String(item?.tracingNo ?? '')) &&
      BigInt(String(item.tracingNo)) > 0n && /^\d{1,25}$/.test(String(item?.mainTableRowID ?? '')));
    if (!rows.length) return finish('UNVERIFIED_VALID_FILING_NOT_FOUND', { instrumentId: String(exact.insCode), preparedDataHttpStatus: prepared.httpStatus });
    const filing = rows[0];
    const tracingNo = String(filing.tracingNo);
    const mainTableRowID = String(filing.mainTableRowID);
    report.filing = {
      symbol: String(filing.symbol || ''),
      title: String(filing.title || '').slice(0, 240),
      tracingNo,
      mainTableRowID,
      publishDateTimeGregorian: filing.publishDateTime_Gregorian || null,
      hasExcelReport: filing.hasExcelReport ?? null,
      hasPDFReport: filing.hasPDFReport ?? null
    };
    report.instrumentSearchHttpStatus = instrument.httpStatus;
    report.preparedDataHttpStatus = prepared.httpStatus;
    report.instrumentId = String(exact.insCode);
    const sources = [
      ['mainTableRowID', '/Codal/GetFileAttachmentByMainTableRowId/' + mainTableRowID],
      ['tracingNo', '/Codal/GetFileAttachmentByTracingNo/' + tracingNo]
    ];
    const metadata = [];
    for (const [source, path] of sources) {
      try {
        const response = await requestJson(path, 'attachmentMetadata_' + source);
        const summary = summarizeAttachments(response.body?.fileAttachment);
        metadata.push({ source, httpStatus: response.httpStatus, ...summary });
      } catch (error) {
        metadata.push({ source, status: 'UNVERIFIED', httpStatus: error?.httpStatus ?? null, error: String(error.message).slice(0, 120) });
      }
    }
    report.attachmentMetadataComparisons = metadata;
    const candidates = metadata.filter(item => item.schemaValid)
      .flatMap(item => item.items.filter(x => !x.ambiguousRowOrder && x.rowOrder !== null &&
        ['pdf', 'xls', 'xlsx'].includes(x.fileExtension)).map(x => ({ ...x, metadataSource: item.source })));
    if (!candidates.length) return finish('AMBIGUOUS_OR_UNSUPPORTED_ATTACHMENT_METADATA');
    const downloadedAttachments = [];
    const failedAttachments = [];
    fs.mkdirSync('test-artifacts', { recursive: true });
    for (const chosen of candidates.slice(0, 2)) {
      const path = '/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/' + tracingNo + '/' + chosen.rowOrder;
      const attempts = [];
      let saved = false;
      const hosts = ['https://cdn.tsetmc.com/api', 'https://cdn10.tsetmc.com/api', 'https://cdn.tsetmc.com/api'];
      for (let hostIndex = 0; hostIndex < hosts.length; hostIndex++) {
        const host = hosts[hostIndex];
        try {
          const response = await fetch(host + path, {
            method: 'GET', cache: 'no-store', redirect: 'error', headers: { ...HEADERS, Accept: '*/*' }, signal: AbortSignal.timeout(20000)
          });
          const contentType = response.headers.get('content-type') || '';
          attempts.push({ host, httpStatus: response.status, contentType });
          if (!response.ok) {
            if ([401, 403, 429].includes(response.status)) { saved = true; break; }
            if (![500, 502, 503, 504].includes(response.status)) { saved = true; break; }
            continue;
          }
          const bytes = await readBounded(response, MAX_FILE);
          if (!bytes) {
            failedAttachments.push({ rowOrder: chosen.rowOrder, reason: 'ATTACHMENT_TOO_LARGE_OR_INVALID_LENGTH', attempts });
            saved = true;
            break;
          }
          const signature = detect(Buffer.from(bytes));
          if (signature !== chosen.fileExtension) {
            failedAttachments.push({ rowOrder: chosen.rowOrder, reason: 'ATTACHMENT_SIGNATURE_MISMATCH', bytes: bytes.length, detectedExtension: signature, attempts });
            saved = true;
            break;
          }
          const artifactName = 'codal-attachment-v154-sample-' + chosen.rowOrder + '.' + signature;
          fs.writeFileSync('test-artifacts/' + artifactName, Buffer.from(bytes));
          downloadedAttachments.push({
            rowOrder: chosen.rowOrder,
            fileName: chosen.fileName,
            bytes: bytes.length,
            sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
            detectedExtension: signature,
            sampleArtifact: artifactName,
            attempts
          });
          saved = true;
          break;
        } catch (error) {
          attempts.push({ host, errorName: error?.name || null, networkCode: error?.cause?.code || error?.code || null });
        }
      }
      if (!saved) failedAttachments.push({ rowOrder: chosen.rowOrder, reason: 'ATTACHMENT_DOWNLOAD_UPSTREAM_FAILED', attempts });
    }
    const selectedCount = candidates.slice(0, 2).length;
    const complete = selectedCount > 0 && downloadedAttachments.length === selectedCount && failedAttachments.length === 0;
    finish(complete ? 'ALL_SELECTED_ATTACHMENTS_RECEIVED' : downloadedAttachments.length ? 'PARTIAL_ATTACHMENT_FAILURE' : 'ATTACHMENT_DOWNLOAD_UPSTREAM_FAILED', {
      selectedAttachmentCount: selectedCount,
      downloadedAttachments,
      failedAttachments,
      note: 'TSETMC mirror bytes only; this does not authenticate direct CODAL origin or the financial figures.'
    });
    if (!complete) process.exitCode = 1;
  } catch (error) {
    finish('UNVERIFIED_NETWORK_OR_SCHEMA', {
      failedStep: error?.step || null,
      httpStatus: error?.httpStatus ?? null,
      contentType: error?.contentType || null,
      errorName: error?.name || null,
      networkCode: error?.cause?.code || error?.code || null,
      safeError: String(error?.message || error).slice(0, 160)
    });
  }
}
main().catch(error => finish('UNVERIFIED_DIAGNOSTIC_ERROR', { safeError: String(error?.message || error).slice(0, 160) }));
