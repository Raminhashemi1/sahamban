const CODAL_ENDPOINT = 'https://search.codal.ir/api/search/v2/q';
const ORIGIN = 'https://search.codal.ir';
const PATH = '/api/search/v2/q';
const SYMBOL = 'فولاد';
const FROM_DATE = '1405/09/01';
const TO_DATE = '1405/09/24';
const PAGE_NUMBER = 1;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const TIMEOUT_MS = 12000;

const NETWORK_CODES = new Map([
  ['ENOTFOUND', 'DNS'], ['EAI_AGAIN', 'DNS'], ['ENODATA', 'DNS'],
  ['UND_ERR_CONNECT_TIMEOUT', 'CONNECT_TIMEOUT'], ['ETIMEDOUT', 'CONNECT_TIMEOUT'],
  ['ECONNREFUSED', 'CONNECT_REFUSED'], ['ENETUNREACH', 'NETWORK_UNREACHABLE'],
  ['EHOSTUNREACH', 'NETWORK_UNREACHABLE'], ['ECONNRESET', 'CONNECTION_RESET'],
  ['UND_ERR_SOCKET', 'CONNECTION_RESET'], ['UND_ERR_HEADERS_TIMEOUT', 'HTTP_TIMEOUT'],
  ['UND_ERR_BODY_TIMEOUT', 'HTTP_TIMEOUT'], ['ERR_TLS_CERT_ALTNAME_INVALID', 'TLS'],
  ['CERT_HAS_EXPIRED', 'TLS'], ['DEPTH_ZERO_SELF_SIGNED_CERT', 'TLS'],
  ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'TLS'], ['SELF_SIGNED_CERT_IN_CHAIN', 'TLS'],
  ['UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'TLS'], ['ERR_SSL_WRONG_VERSION_NUMBER', 'TLS']
]);

function safeClass(value) {
  return typeof value === 'string' && /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(value) ? value : null;
}
function safeCode(value) {
  return typeof value === 'string' && /^[A-Z0-9_]{1,64}$/.test(value) ? value : null;
}
function constantTimeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}
export function classifyNetworkError(error) {
  const visited = new Set();
  const entries = [];
  function visit(value, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 4 || visited.has(value) || entries.length >= 8) return;
    visited.add(value);
    const code = safeCode(value.code);
    const message = typeof value.message === 'string' ? value.message.toLowerCase() : '';
    let messageCategory = null;
    if (/dns|name resolution|getaddrinfo|eai_again|enotfound|resolve.{0,30}host/.test(message)) messageCategory = 'DNS';
    else if (/connect.{0,20}timeout|connection.{0,20}timeout|timed out/.test(message)) messageCategory = 'CONNECT_TIMEOUT';
    else if (/tls|ssl|certificate/.test(message)) messageCategory = 'TLS';
    else if (/connection refused/.test(message)) messageCategory = 'CONNECT_REFUSED';
    else if (/connection reset|socket/.test(message)) messageCategory = 'CONNECTION_RESET';
    else if (/fetch failed/.test(message)) messageCategory = 'FETCH_FAILED_UNCLASSIFIED';
    entries.push({ name: safeClass(value.name), code, messageCategory });
    visit(value.cause, depth + 1);
    if (Array.isArray(value.errors)) for (const nested of value.errors.slice(0, 8)) visit(nested, depth + 1);
  }
  visit(error);
  const known = entries.find(entry => entry.code && NETWORK_CODES.has(entry.code));
  const messageMatch = entries.find(entry => entry.messageCategory && entry.messageCategory !== 'FETCH_FAILED_UNCLASSIFIED') || entries.find(entry => entry.messageCategory);
  return {
    networkCategory: known ? NETWORK_CODES.get(known.code) : messageMatch?.messageCategory || (error?.name === 'AbortError' || error?.name === 'TimeoutError' ? 'REQUEST_TIMEOUT' : 'UNKNOWN'),
    errorName: entries[0]?.name || null,
    errorCode: entries[0]?.code || null,
    causeName: entries[1]?.name || null,
    causeCode: entries[1]?.code || null
  };
}
async function boundedText(response, maximumBytes) {
  const length = response.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maximumBytes)) return null;
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > maximumBytes) {
        try { await reader.cancel(); } catch {}
        return null;
      }
      text += decoder.decode(part.value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}
function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
function createReport(status, extra = {}) {
  return {
    schema: 'sahamban.codal-cloudflare-ephemeral-probe.v1',
    checkedAt: new Date().toISOString(),
    status,
    scope: 'One fixed read-only official CODAL search request from an isolated temporary Cloudflare Worker. No filing download, raw response retention, mirror fallback, user data, or trading authorization.',
    symbol: SYMBOL,
    fromDate: FROM_DATE,
    toDate: TO_DATE,
    pageNumber: PAGE_NUMBER,
    sourceOrigin: ORIGIN,
    sourcePath: PATH,
    ...extra
  };
}
export function createCodalProbeWorker({ fetchImpl = fetch } = {}) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (url.pathname !== '/probe' && url.pathname !== '/ready') return new Response(null, { status: 404 });
      if (request.method !== 'GET') return new Response(null, { status: 405 });
      const token = typeof env?.PROBE_TOKEN === 'string' ? env.PROBE_TOKEN : '';
      const authorization = request.headers.get('Authorization') || '';
      if (!token || !constantTimeEqual(authorization, 'Bearer ' + token)) return new Response(null, { status: 404 });
      if (url.pathname === '/ready') return jsonResponse({ status: 'READY' });

      const endpoint = new URL(CODAL_ENDPOINT);
      endpoint.search = new URLSearchParams({
        Symbol: SYMBOL,
        PageNumber: String(PAGE_NUMBER),
        FromDate: FROM_DATE,
        ToDate: TO_DATE,
        LetterType: '-1',
        Category: '-1',
        TracingNo: '-1',
        search: 'true'
      }).toString();

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const response = await fetchImpl(endpoint.toString(), {
          method: 'GET',
          cache: 'no-store',
          redirect: 'error',
          credentials: 'omit',
          signal: controller.signal,
          headers: { Accept: 'application/json, application/xml, text/xml;q=0.9' }
        });
        const contentType = (response.headers.get('content-type') || '').slice(0, 160);
        if (response.status === 401 || response.status === 403) {
          return jsonResponse(createReport('UPSTREAM_ACCESS_DENIED', { httpStatus: response.status, contentType }), 200);
        }
        if (response.status === 429) {
          return jsonResponse(createReport('UPSTREAM_RATE_LIMITED', { httpStatus: 429, contentType }), 200);
        }
        if (response.status >= 300 && response.status < 400) {
          return jsonResponse(createReport('UPSTREAM_REDIRECT_REJECTED', { httpStatus: response.status, contentType }), 200);
        }
        if (!response.ok) {
          return jsonResponse(createReport('UPSTREAM_HTTP_ERROR', { httpStatus: response.status, contentType }), 200);
        }
        const isJson = /json/i.test(contentType);
        const isXml = /(?:application|text)\/(?:[\w.+-]*\+)?xml/i.test(contentType);
        if (!isJson && !isXml) {
          return jsonResponse(createReport('UPSTREAM_CONTENT_TYPE_UNVERIFIED', { httpStatus: response.status, contentType }), 200);
        }
        const raw = await boundedText(response, MAX_RESPONSE_BYTES);
        if (raw === null) {
          return jsonResponse(createReport('UPSTREAM_RESPONSE_TOO_LARGE', { httpStatus: response.status, contentType }), 200);
        }
        if (!raw.trim()) {
          return jsonResponse(createReport('UPSTREAM_EMPTY_RESPONSE', { httpStatus: response.status, contentType, responseBytes: 0 }), 200);
        }
        if (isJson) {
          let body;
          try { body = JSON.parse(raw); } catch {
            return jsonResponse(createReport('UPSTREAM_INVALID_JSON', { httpStatus: response.status, contentType, responseBytes: new TextEncoder().encode(raw).byteLength }), 200);
          }
          if (!body || !Array.isArray(body.Letters) || !Number.isFinite(Number(body.Total))) {
            return jsonResponse(createReport('UPSTREAM_INVALID_SCHEMA', { httpStatus: response.status, contentType, responseBytes: new TextEncoder().encode(raw).byteLength }), 200);
          }
          return jsonResponse(createReport('DIRECT_CODAL_RESPONSE_VALID', {
            httpStatus: response.status,
            contentType,
            responseBytes: new TextEncoder().encode(raw).byteLength,
            format: 'JSON',
            returnedRows: body.Letters.length,
            totalResults: Number(body.Total),
            rawBodyRetained: false
          }));
        }
        if (!/<(?:[\w.-]+:)?SearchReportListDto(?:\s|>)/i.test(raw) &&
            !/<(?:[\w.-]+:)?CodalLetterHeaderDto(?:\s|>)/i.test(raw)) {
          return jsonResponse(createReport('UPSTREAM_INVALID_XML_SCHEMA', { httpStatus: response.status, contentType, responseBytes: new TextEncoder().encode(raw).byteLength }), 200);
        }
        return jsonResponse(createReport('DIRECT_CODAL_RESPONSE_VALID', {
          httpStatus: response.status,
          contentType,
          responseBytes: new TextEncoder().encode(raw).byteLength,
          format: 'XML',
          rawBodyRetained: false
        }));
      } catch (error) {
        const diagnostics = classifyNetworkError(error);
        const status = diagnostics.networkCategory === 'REQUEST_TIMEOUT' ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_NETWORK_ERROR';
        return jsonResponse(createReport(status, diagnostics));
      } finally {
        clearTimeout(timer);
      }
    }
  };
}
export default createCodalProbeWorker();
