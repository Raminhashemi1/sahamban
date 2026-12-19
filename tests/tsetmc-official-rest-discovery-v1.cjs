'use strict';
// Read-only discovery of the official TSETMC REST API contract.
// It starts only from the publicly announced documentation URL and follows
// same-origin links exposed by that page. It does not guess endpoint paths.
const fs = require('node:fs');
const path = require('node:path');

const DOCS_URL = 'https://api.tsetmc.com/docs/';
const ORIGIN = new URL(DOCS_URL).origin;
const TIMEOUT_MS = 12000;
const MAX_DOC_BYTES = 2 * 1024 * 1024;
const MAX_ASSET_BYTES = 2 * 1024 * 1024;
const MAX_SPEC_BYTES = 8 * 1024 * 1024;
const MAX_ASSETS = 12;
const MAX_SPEC_CANDIDATES = 4;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function sameOriginUrl(raw, base = DOCS_URL) {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 2048) return null;
  try {
    const url = new URL(raw.trim().replace(/&amp;/g, '&'), base);
    if (url.protocol !== 'https:' || url.origin !== ORIGIN || url.username || url.password ||
        url.port || url.hash) return null;
    return url.href;
  } catch {
    return null;
  }
}

function extractLinkedAssets(html) {
  const found = new Set();
  const tags = String(html || '').matchAll(/<(?:script|link)\b[^>]*>/gi);
  for (const match of tags) {
    const tag = match[0];
    const attr = tag.match(/\b(?:src|href)\s*=\s*["']([^"']+)["']/i);
    if (!attr) continue;
    const url = sameOriginUrl(attr[1]);
    if (!url) continue;
    const pathname = new URL(url).pathname;
    if (/\.(?:js|json)$/i.test(pathname) || /swagger|openapi/i.test(pathname)) found.add(url);
    if (found.size >= MAX_ASSETS) break;
  }
  return [...found];
}

function extractSpecUrls(text, base = DOCS_URL) {
  const source = String(text || '');
  const found = new Set();
  const patterns = [
    /(?:url|specUrl|swaggerUrl|openapiUrl)\s*[:=]\s*["']([^"']+)["']/gi,
    /["']([^"'<>\s]*(?:swagger|openapi)[^"'<>\s]*\.json(?:\?[^"'<>\s]*)?)["']/gi
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const url = sameOriginUrl(match[1], base);
      if (url) found.add(url);
      if (found.size >= MAX_SPEC_CANDIDATES) return [...found];
    }
  }
  return [...found];
}

function classifyNetworkError(error) {
  const code = String(error?.cause?.code || error?.code || '').toUpperCase();
  const name = String(error?.name || 'Error');
  if (['EAI_AGAIN', 'ENOTFOUND', 'EAI_FAIL', 'EAI_NODATA'].includes(code)) return 'DNS';
  if (/^(CERT_|ERR_TLS_|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT)/.test(code)) return 'TLS';
  if (['UND_ERR_CONNECT_TIMEOUT', 'ETIMEDOUT', 'ECONNABORTED', 'ABORT_ERR'].includes(code) ||
      name === 'AbortError' || name === 'TimeoutError') return 'CONNECT_TIMEOUT';
  if (code === 'ECONNREFUSED') return 'CONNECTION_REFUSED';
  if (['ECONNRESET', 'UND_ERR_SOCKET', 'EPIPE'].includes(code)) return 'CONNECTION_RESET';
  return 'UNKNOWN';
}

async function readBounded(response, maxBytes) {
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw Object.assign(new Error('RESPONSE_SIZE_LIMIT'), { code: 'RESPONSE_SIZE_LIMIT' });
  if (!response.body) {
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > maxBytes) throw Object.assign(new Error('RESPONSE_SIZE_LIMIT'), { code: 'RESPONSE_SIZE_LIMIT' });
    return bytes;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      total += chunk.length;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw Object.assign(new Error('RESPONSE_SIZE_LIMIT'), { code: 'RESPONSE_SIZE_LIMIT' });
      }
      chunks.push(chunk);
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  return Buffer.concat(chunks, total);
}

async function fetchOfficial(rawUrl, {
  fetchImpl = globalThis.fetch,
  maxBytes = MAX_ASSET_BYTES
} = {}) {
  let current = sameOriginUrl(rawUrl);
  if (!current) return { status: 'REJECTED_NON_OFFICIAL_URL', url: null };
  let redirectCount = 0;
  while (true) {
    let response;
    const started = Date.now();
    try {
      response = await fetchImpl(current, {
        method: 'GET',
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Accept: 'text/html,application/json,application/javascript,*/*;q=0.5',
          'User-Agent': 'Mozilla/5.0 (compatible; SahambanReadOnlyDiscovery/1.0)'
        }
      });
    } catch (error) {
      return {
        status: 'NETWORK_ERROR',
        url: current,
        elapsedMs: Date.now() - started,
        networkCategory: classifyNetworkError(error),
        errorName: String(error?.name || 'Error'),
        errorCode: String(error?.cause?.code || error?.code || '') || null
      };
    }
    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get('location');
      const next = location ? sameOriginUrl(location, current) : null;
      if (!next) return { status: 'REDIRECT_OUTSIDE_ORIGIN_OR_INVALID', url: current, httpStatus: response.status, redirectCount };
      if (redirectCount >= 3) return { status: 'REDIRECT_LIMIT_EXCEEDED', url: current, httpStatus: response.status, redirectCount };
      current = next;
      redirectCount += 1;
      continue;
    }
    const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() || null;
    if (!response.ok) return { status: 'HTTP_ERROR', url: current, httpStatus: response.status, contentType, elapsedMs: Date.now() - started };
    let bytes;
    try {
      bytes = await readBounded(response, maxBytes);
    } catch (error) {
      return { status: error?.code === 'RESPONSE_SIZE_LIMIT' ? 'RESPONSE_SIZE_LIMIT' : 'RESPONSE_READ_ERROR',
        url: current, httpStatus: response.status, contentType, errorName: String(error?.name || 'Error') };
    }
    return {
      status: 'HTTP_200',
      url: current,
      httpStatus: response.status,
      contentType,
      byteCount: bytes.length,
      elapsedMs: Date.now() - started,
      text: bytes.toString('utf8')
    };
  }
}

function summarizeSpec(spec) {
  if (!spec || typeof spec !== 'object' || !spec.paths || typeof spec.paths !== 'object') return null;
  const relevant = [];
  for (const [route, pathItem] of Object.entries(spec.paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue;
    const pathParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const operation = pathItem[method];
      if (!operation || typeof operation !== 'object') continue;
      const tags = Array.isArray(operation.tags) ? operation.tags : [];
      const haystack = [route, operation.operationId, operation.summary, operation.description, ...tags]
        .filter(Boolean).join(' ').toLowerCase();
      if (!/(instrument|symbol|inscode|closing|quote|price|history|daily|market.?watch|trade)/i.test(haystack)) continue;
      const parameters = [...pathParams, ...(Array.isArray(operation.parameters) ? operation.parameters : [])]
        .map(parameter => ({
          name: parameter?.name || null,
          in: parameter?.in || null,
          required: Boolean(parameter?.required),
          type: parameter?.schema?.type || parameter?.type || null,
          description: String(parameter?.description || '').slice(0, 180),
          ref: parameter?.$ref || null
        }));
      relevant.push({
        method: method.toUpperCase(),
        path: route,
        operationId: operation.operationId || null,
        summary: String(operation.summary || '').slice(0, 240),
        tags,
        parameters
      });
    }
  }
  const instrumentSearch = relevant.filter(item => /instrument/i.test(item.path + ' ' + item.operationId + ' ' + item.summary) &&
    /search/i.test(item.path + ' ' + item.operationId + ' ' + item.summary));
  const quote = relevant.filter(item => /closing|quote|price/i.test(item.path + ' ' + item.operationId + ' ' + item.summary) &&
    !/history|daily/i.test(item.path + ' ' + item.operationId + ' ' + item.summary));
  const history = relevant.filter(item => /history|daily/i.test(item.path + ' ' + item.operationId + ' ' + item.summary));
  return {
    specVersion: spec.openapi || spec.swagger || null,
    apiTitle: spec.info?.title || null,
    apiVersion: spec.info?.version || null,
    servers: Array.isArray(spec.servers) ? spec.servers.map(server => server?.url).filter(Boolean).slice(0, 10) : [],
    pathCount: Object.keys(spec.paths).length,
    relevantOperationCount: relevant.length,
    instrumentSearch,
    quote,
    history,
    relevantOperations: relevant.slice(0, 100)
  };
}

async function discover({ fetchImpl = globalThis.fetch } = {}) {
  const requests = [];
  const docs = await fetchOfficial(DOCS_URL, { fetchImpl, maxBytes: MAX_DOC_BYTES });
  const docsMeta = { ...docs };
  delete docsMeta.text;
  requests.push(docsMeta);
  const report = {
    schema: 'sahamban.tsetmc.official-rest-discovery.v1',
    checkedAt: new Date().toISOString(),
    documentationUrl: DOCS_URL,
    origin: ORIGIN,
    scope: 'One public official documentation page, same-origin linked assets and at most four explicitly linked OpenAPI/Swagger specifications; bounded read-only GET only; no guessed API routes, no credentials, no orders, no deployment.',
    status: 'UNVERIFIED',
    requests,
    linkedAssets: [],
    specCandidates: [],
    apiContract: null,
    liveQuoteProbePerformed: false
  };
  if (docs.status !== 'HTTP_200') {
    report.status = 'OFFICIAL_DOCS_' + docs.status;
    return report;
  }
  const sourceTexts = [docs.text];
  report.pageTitle = (docs.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 200) || null;
  const assets = extractLinkedAssets(docs.text);
  report.linkedAssets = assets;
  for (const assetUrl of assets) {
    const result = await fetchOfficial(assetUrl, { fetchImpl, maxBytes: MAX_ASSET_BYTES });
    const metadata = { ...result };
    delete metadata.text;
    requests.push(metadata);
    if (result.status === 'HTTP_200' && /javascript|json|text\/plain/i.test(result.contentType || '')) sourceTexts.push(result.text);
  }
  const candidates = [...new Set(sourceTexts.flatMap(source => extractSpecUrls(source)))].slice(0, MAX_SPEC_CANDIDATES);
  report.specCandidates = candidates;
  if (!candidates.length) {
    report.status = 'DOCS_RECEIVED_SPEC_LINK_NOT_FOUND';
    return report;
  }
  for (const specUrl of candidates) {
    const result = await fetchOfficial(specUrl, { fetchImpl, maxBytes: MAX_SPEC_BYTES });
    const metadata = { ...result };
    delete metadata.text;
    requests.push(metadata);
    if (result.status !== 'HTTP_200') continue;
    let spec;
    try { spec = JSON.parse(result.text); } catch { continue; }
    const summary = summarizeSpec(spec);
    if (!summary) continue;
    report.specUrl = specUrl;
    report.apiContract = summary;
    report.status = summary.relevantOperationCount > 0
      ? 'OFFICIAL_SPEC_RECEIVED_RELEVANT_OPERATIONS_FOUND'
      : 'OFFICIAL_SPEC_RECEIVED_NO_RELEVANT_OPERATIONS';
    return report;
  }
  report.status = 'SPEC_CANDIDATES_UNAVAILABLE_OR_INVALID';
  return report;
}

async function main() {
  const report = await discover();
  fs.mkdirSync(path.join(process.cwd(), 'test-artifacts'), { recursive: true });
  fs.writeFileSync(path.join(process.cwd(), 'test-artifacts', 'tsetmc-official-rest-discovery-v1.json'),
    JSON.stringify(report, null, 2) + '\n');
  console.log('TSETMC_OFFICIAL_REST_DISCOVERY_STATUS: ' + report.status);
  console.log('TSETMC_OFFICIAL_REST_DISCOVERY: ' + JSON.stringify(report));
}

if (require.main === module) {
  main().catch(error => {
    console.error('TSETMC_OFFICIAL_REST_DISCOVERY_FATAL: ' + String(error?.name || 'Error'));
    process.exitCode = 1;
  });
}

module.exports = Object.freeze({
  DOCS_URL, ORIGIN, sameOriginUrl, extractLinkedAssets, extractSpecUrls,
  classifyNetworkError, readBounded, fetchOfficial, summarizeSpec, discover
});
