'use strict';

/*
 * Read-only CODAL attachment retrieval through the fixed public TSETMC CDN.
 * TSETMC is a mirror: bytes received here are not proof of direct CODAL origin
 * or authenticity. Never accept a caller-supplied host or URL.
 */
const MIRRORS = ['https://cdn.tsetmc.com', 'https://cdn10.tsetmc.com'];
const HEADERS = {
  Accept: 'application/json, application/pdf, application/octet-stream, */*',
  'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Referer: 'https://www.tsetmc.com/'
};
const MAX_METADATA_BYTES = 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;
const TRACING_NO = /^[0-9]{1,20}$/;
const EXTENSIONS = new Set(['pdf', 'xls', 'xlsx']);

function validTracingNo(value) {
  return typeof value === 'string' && TRACING_NO.test(value) && BigInt(value) > 0n;
}
function validRowOrder(value) {
  return (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 999999) ||
    (typeof value === 'string' && /^[0-9]{1,6}$/.test(value));
}
function safeFileName(value, extension) {
  let name = String(value ?? '').replace(/^[\"']+|[\"']+$/g, '').replace(/[\/\\]/g, '/').split('/').pop() || '';
  name = name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/[<>:\"|?*]/g, '_').trim().slice(0, 160);
  if (!name) name = 'codal-attachment.' + extension;
  if (!/\.[A-Za-z0-9]{1,8}$/.test(name)) name += '.' + extension;
  return name;
}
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
      total += part.value?.byteLength || 0;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(part.value);
    }
  } finally {
    try { reader.releaseLock(); } catch (_) {}
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
async function requestMirror(path, { fetchImpl = fetch, maxBytes, accept = HEADERS.Accept, json = false } = {}) {
  let last = null;
  const upstreamSequence = [MIRRORS[0], MIRRORS[1], MIRRORS[0]];
  for (let index = 0; index < upstreamSequence.length; index++) {
    const host = upstreamSequence[index];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetchImpl(host + path, {
        method: 'GET', cache: 'no-store', redirect: 'error', signal: controller.signal,
        headers: { ...HEADERS, Accept: accept }
      });
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok) {
        last = { status: 502, error: 'UPSTREAM_HTTP_ERROR', upstreamStatus: response.status, attempts: index + 1 };
        if (index < upstreamSequence.length - 1 && [500, 502, 503, 504].includes(response.status)) continue;
        return last;
      }
      if (json && !/json/i.test(contentType)) return { status: 502, error: 'UPSTREAM_CONTENT_TYPE_UNVERIFIED' };
      if (!json && /json|text\/html/i.test(contentType)) {
        return { status: 502, error: 'UPSTREAM_NOT_A_FILE', upstreamContentType: contentType.slice(0, 100) };
      }
      const bytes = await readBounded(response, maxBytes);
      if (bytes === null) return { status: 413, error: 'ATTACHMENT_TOO_LARGE' };
      if (!bytes.length) return { status: 502, error: 'UPSTREAM_EMPTY_RESPONSE' };
      return { status: 200, bytes, contentType, host };
    } catch (error) {
      last = {
        status: error?.name === 'AbortError' ? 504 : 502,
        error: error?.name === 'AbortError' ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_NETWORK_ERROR',
        attempts: index + 1
      };
      if (index < upstreamSequence.length - 1) continue;
      return last;
    } finally {
      clearTimeout(timer);
    }
  }
  return last || { status: 502, error: 'UPSTREAM_NETWORK_ERROR', attempts: MIRRORS.length };
}
function normalizeAttachments(value) {
  if (!Array.isArray(value) || value.length > 100) return null;
  const out = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || !validRowOrder(item.rowOrder)) continue;
    const rawName = String(item.fileName ?? '');
    const fromName = rawName.replace(/^[\"']+|[\"']+$/g, '').match(/\.([A-Za-z0-9]{1,8})$/)?.[1]?.toLowerCase() || '';
    const rawExtension = String(item.fileExtension ?? '').replace(/^\./, '').toLowerCase();
    const extension = EXTENSIONS.has(rawExtension) ? rawExtension : fromName;
    if (!EXTENSIONS.has(extension)) continue;
    const rowOrder = Number(item.rowOrder);
    const id = String(item.id ?? '');
    out.push({
      id: /^[0-9]{1,20}$/.test(id) ? id : null,
      rowOrder,
      fileName: safeFileName(rawName, extension),
      fileExtension: extension,
      supported: true
    });
  }
  const counts = new Map();
  for (const item of out) counts.set(item.rowOrder, (counts.get(item.rowOrder) || 0) + 1);
  return out.map(item => ({ ...item, ambiguousRowOrder: counts.get(item.rowOrder) > 1 }));
}
async function proxyCodalAttachments(tracingNo, fetchImpl = fetch) {
  if (!validTracingNo(tracingNo)) return { status: 400, body: { error: 'INVALID_TRACING_NO' } };
  const path = '/api/Codal/GetFileAttachmentByTracingNo/' + tracingNo;
  const result = await requestMirror(path, { fetchImpl, maxBytes: MAX_METADATA_BYTES, json: true });
  if (result.status !== 200) return { status: result.status, body: { error: result.error, ...(result.upstreamStatus ? { upstreamStatus: result.upstreamStatus } : {}) } };
  let body;
  try { body = JSON.parse(new TextDecoder().decode(result.bytes)); }
  catch (_) { return { status: 502, body: { error: 'UPSTREAM_INVALID_JSON' } }; }
  const attachments = normalizeAttachments(body?.fileAttachment);
  if (!attachments) return { status: 502, body: { error: 'UPSTREAM_ATTACHMENT_SCHEMA_INVALID' } };
  return {
    status: 200,
    body: {
      source: 'TSETMC_CODAL_MIRROR',
      directCodal: false,
      originVerified: false,
      tracingNo,
      attachments
    }
  };
}
function detectFile(bytes) {
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d)
    return { extension: 'pdf', contentType: 'application/pdf' };
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)
    return { extension: 'xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  if (bytes.length >= 8 && [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((v, i) => bytes[i] === v))
    return { extension: 'xls', contentType: 'application/vnd.ms-excel' };
  return null;
}
async function proxyCodalAttachment(tracingNo, rowOrder, fetchImpl = fetch) {
  if (!validTracingNo(tracingNo)) return { status: 400, body: { error: 'INVALID_TRACING_NO' } };
  if (!validRowOrder(rowOrder)) return { status: 400, body: { error: 'INVALID_ROW_ORDER' } };
  const metadata = await proxyCodalAttachments(tracingNo, fetchImpl);
  if (metadata.status !== 200) return metadata;
  const matches = metadata.body.attachments.filter(item => item.rowOrder === Number(rowOrder));
  if (!matches.length) return { status: 404, body: { error: 'ATTACHMENT_NOT_FOUND' } };
  if (matches.length !== 1 || matches[0].ambiguousRowOrder)
    return { status: 409, body: { error: 'AMBIGUOUS_ATTACHMENT_ROW_ORDER', matchCount: matches.length } };
  const attachment = matches[0];
  const path = '/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/' + tracingNo + '/' + Number(rowOrder);
  const result = await requestMirror(path, {
    fetchImpl, maxBytes: MAX_ATTACHMENT_BYTES, accept: '*/*', json: false
  });
  if (result.status !== 200) return { status: result.status, body: { error: result.error, ...(result.upstreamStatus ? { upstreamStatus: result.upstreamStatus } : {}) } };
  const detected = detectFile(result.bytes);
  if (!detected || detected.extension !== attachment.fileExtension)
    return { status: 422, body: { error: 'ATTACHMENT_FILE_SIGNATURE_MISMATCH' } };
  return {
    status: 200,
    bytes: result.bytes,
    fileName: attachment.fileName,
    contentType: detected.contentType,
    source: 'TSETMC_CODAL_MIRROR',
    originVerified: false
  };
}
export {
  validTracingNo, validRowOrder, safeFileName, normalizeAttachments, detectFile,
  proxyCodalAttachments, proxyCodalAttachment, MAX_ATTACHMENT_BYTES
};
