'use strict';

const fs = require('node:fs');
const dns = require('node:dns').promises;
const net = require('node:net');
const tls = require('node:tls');
const https = require('node:https');

const TIMEOUT_MS = 7000;
const MAX_BODY_BYTES = 256 * 1024;
const HOSTS = Object.freeze(['codal.ir', 'search.codal.ir', 'cdn.tsetmc.com']);
const API_URL = 'https://search.codal.ir/api/search/v2/q?Symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF&PageNumber=1&LetterType=-1&Category=-1&TracingNo=-1&search=true';

function classifyNetworkError(error) {
  const codes = new Set();
  const visited = new Set();
  function visit(value, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 4 || visited.has(value)) return;
    visited.add(value);
    if (typeof value.code === 'string') codes.add(value.code.toUpperCase());
    visit(value.cause, depth + 1);
    if (Array.isArray(value.errors)) for (const nested of value.errors.slice(0, 8)) visit(nested, depth + 1);
  }
  visit(error);
  const values = [...codes];
  if (values.some(x => ['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL', 'EAI_NODATA', 'ENODATA'].includes(x))) return 'DNS';
  if (values.some(x => /^(CERT_|ERR_TLS_|ERR_SSL_|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)/.test(x))) return 'TLS';
  if (values.some(x => ['UND_ERR_CONNECT_TIMEOUT', 'ETIMEDOUT', 'ECONNABORTED'].includes(x)) ||
      error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'CONNECT_TIMEOUT';
  if (values.includes('ECONNREFUSED')) return 'CONNECTION_REFUSED';
  if (values.some(x => ['ECONNRESET', 'UND_ERR_SOCKET', 'EPIPE'].includes(x))) return 'CONNECTION_RESET';
  if (values.some(x => ['ENETUNREACH', 'EHOSTUNREACH'].includes(x))) return 'NETWORK_UNREACHABLE';
  if (values.some(x => ['UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT'].includes(x))) return 'HTTP_TIMEOUT';
  if (error?.name === 'TypeError' && /fetch failed/i.test(String(error.message || ''))) return 'FETCH_FAILED_UNCLASSIFIED';
  return 'UNKNOWN';
}

function safeError(error) {
  const code = error?.cause?.code || error?.code || null;
  return {
    category: classifyNetworkError(error),
    errorName: /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(String(error?.name || '')) ? error.name : 'Error',
    errorCode: typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code.toUpperCase()) ? code.toUpperCase() : null,
    causeCode: typeof error?.cause?.code === 'string' && /^[A-Z0-9_]{1,64}$/.test(error.cause.code.toUpperCase())
      ? error.cause.code.toUpperCase() : null
  };
}

function parseDohAddresses(payload) {
  if (!payload || !Array.isArray(payload.Answer)) return [];
  return [...new Set(payload.Answer
    .filter(row => row && row.type === 1 && typeof row.data === 'string' && net.isIP(row.data) === 4)
    .map(row => row.data))].slice(0, 8);
}

async function timed(promise, timeoutMs = TIMEOUT_MS) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('PROBE_TIMEOUT'), { code: 'ETIMEDOUT' })), timeoutMs);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function systemDns(host) {
  const startedAt = Date.now();
  const attempts = await Promise.all([
    timed(dns.lookup(host, { all: true, verbatim: true })).then(addresses => ({ kind: 'lookup', ok: true, addresses }))
      .catch(error => ({ kind: 'lookup', ok: false, ...safeError(error) })),
    timed(dns.resolve4(host)).then(addresses => ({ kind: 'A', ok: true, addresses }))
      .catch(error => ({ kind: 'A', ok: false, ...safeError(error) })),
    timed(dns.resolve6(host)).then(addresses => ({ kind: 'AAAA', ok: true, addresses }))
      .catch(error => ({ kind: 'AAAA', ok: false, ...safeError(error) }))
  ]);
  const addresses = [...new Set(attempts.flatMap(item => item.ok
    ? (item.addresses || []).map(x => typeof x === 'string' ? x : x.address).filter(x => net.isIP(x) === 4)
    : []))].slice(0, 8);
  return { host, durationMs: Date.now() - startedAt, attempts, ipv4: addresses };
}

async function dohLookup(host, provider) {
  const endpoint = provider === 'cloudflare'
    ? 'https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(host) + '&type=A'
    : 'https://dns.google/resolve?name=' + encodeURIComponent(host) + '&type=A';
  const startedAt = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: 'application/dns-json' }
    });
    if (!response.ok) return { host, provider, ok: false, httpStatus: response.status, durationMs: Date.now() - startedAt, ipv4: [] };
    const body = await response.json();
    const ipv4 = parseDohAddresses(body);
    return { host, provider, ok: ipv4.length > 0, httpStatus: response.status, durationMs: Date.now() - startedAt,
      responseCode: Number.isInteger(body.Status) ? body.Status : null, ipv4 };
  } catch (error) {
    return { host, provider, ok: false, durationMs: Date.now() - startedAt, ...safeError(error), ipv4: [] };
  }
}

function tcpProbe(host, ip) {
  return new Promise(resolve => {
    const startedAt = Date.now();
    const socket = net.connect({ host: ip, port: 443 });
    let finished = false;
    const finish = result => {
      if (finished) return;
      finished = true;
      socket.destroy();
      resolve({ host, ip, durationMs: Date.now() - startedAt, ...result });
    };
    socket.setTimeout(TIMEOUT_MS, () => finish({ ok: false, category: 'CONNECT_TIMEOUT', errorCode: 'ETIMEDOUT' }));
    socket.once('connect', () => finish({ ok: true, remoteAddress: socket.remoteAddress || ip }));
    socket.once('error', error => finish({ ok: false, ...safeError(error) }));
  });
}

function tlsProbe(host, ip) {
  return new Promise(resolve => {
    const startedAt = Date.now();
    const socket = tls.connect({
      host: ip,
      port: 443,
      servername: host,
      rejectUnauthorized: true,
      checkServerIdentity: (_name, certificate) => tls.checkServerIdentity(host, certificate)
    });
    let finished = false;
    const finish = result => {
      if (finished) return;
      finished = true;
      socket.destroy();
      resolve({ host, ip, durationMs: Date.now() - startedAt, ...result });
    };
    socket.setTimeout(TIMEOUT_MS, () => finish({ ok: false, category: 'CONNECT_TIMEOUT', errorCode: 'ETIMEDOUT' }));
    socket.once('secureConnect', () => finish({
      ok: socket.authorized === true,
      authorized: socket.authorized === true,
      protocol: socket.getProtocol() || null,
      authorizationError: socket.authorized ? null : String(socket.authorizationError || 'TLS_NOT_AUTHORIZED').slice(0, 80)
    }));
    socket.once('error', error => finish({ ok: false, ...safeError(error) }));
  });
}

function boundedHttpsGet(host, ip, rawUrl) {
  return new Promise(resolve => {
    const url = new URL(rawUrl);
    const startedAt = Date.now();
    const options = {
      protocol: 'https:',
      hostname: host,
      port: 443,
      path: url.pathname + url.search,
      method: 'GET',
      servername: host,
      rejectUnauthorized: true,
      lookup: (_hostname, lookupOptions, callback) => {
        if (lookupOptions?.all) callback(null, [{ address: ip, family: 4 }]);
        else callback(null, ip, 4);
      },
      headers: {
        accept: 'application/json, application/xml;q=0.8',
        'user-agent': 'SahambanReadOnlyOriginDiagnostic/1.0'
      }
    };
    let settled = false;
    let size = 0;
    const chunks = [];
    const finish = result => {
      if (settled) return;
      settled = true;
      resolve({ host, ip, durationMs: Date.now() - startedAt, ...result });
    };
    const request = https.request(options, response => {
      const contentType = String(response.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      response.on('data', chunk => {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          request.destroy(Object.assign(new Error('RESPONSE_SIZE_LIMIT'), { code: 'RESPONSE_SIZE_LIMIT' }));
          return;
        }
        chunks.push(chunk);
      });
      response.once('end', () => {
        const bytes = Buffer.concat(chunks, size);
        let metadata = null;
        if (contentType.includes('json')) {
          try {
            const body = JSON.parse(bytes.toString('utf8'));
            metadata = {
              total: Number.isSafeInteger(body?.Total) ? body.Total : null,
              returnedLetters: Array.isArray(body?.Letters) ? body.Letters.length : null,
              schemaRecognized: Number.isSafeInteger(body?.Total) && Array.isArray(body?.Letters)
            };
          } catch { metadata = { schemaRecognized: false }; }
        }
        finish({
          ok: response.statusCode === 200,
          httpStatus: response.statusCode || null,
          contentType: contentType || null,
          bodyBytes: size,
          tlsAuthorized: response.socket.authorized === true,
          metadata
        });
      });
      response.once('error', error => finish({ ok: false, ...safeError(error) }));
    });
    request.setTimeout(TIMEOUT_MS, () => request.destroy(Object.assign(new Error('REQUEST_TIMEOUT'), { code: 'ETIMEDOUT' })));
    request.once('error', error => finish({ ok: false, ...safeError(error) }));
    request.end();
  });
}

async function systemFetch(rawUrl) {
  const startedAt = Date.now();
  try {
    const response = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: 'application/json, application/xml;q=0.8', 'user-agent': 'SahambanReadOnlyOriginDiagnostic/1.0' }
    });
    const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const reader = response.body?.getReader();
    let size = 0;
    const chunks = [];
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) {
          await reader.cancel().catch(() => {});
          return { ok: false, httpStatus: response.status, contentType, bodyBytes: size,
            category: 'RESPONSE_SIZE_LIMIT', durationMs: Date.now() - startedAt };
        }
        chunks.push(Buffer.from(value));
      }
    }
    const bytes = Buffer.concat(chunks, size);
    let metadata = null;
    if (contentType.includes('json')) {
      try {
        const body = JSON.parse(bytes.toString('utf8'));
        metadata = {
          total: Number.isSafeInteger(body?.Total) ? body.Total : null,
          returnedLetters: Array.isArray(body?.Letters) ? body.Letters.length : null,
          schemaRecognized: Number.isSafeInteger(body?.Total) && Array.isArray(body?.Letters)
        };
      } catch { metadata = { schemaRecognized: false }; }
    }
    return { ok: response.status === 200, httpStatus: response.status, contentType, bodyBytes: size,
      metadata, durationMs: Date.now() - startedAt };
  } catch (error) {
    return { ok: false, durationMs: Date.now() - startedAt, ...safeError(error) };
  }
}

async function runMatrix() {
  const system = {};
  const doh = {};
  for (const host of HOSTS) system[host] = await systemDns(host);
  for (const host of ['codal.ir', 'search.codal.ir']) {
    const [cloudflare, google] = await Promise.all([
      dohLookup(host, 'cloudflare'),
      dohLookup(host, 'google')
    ]);
    doh[host] = { cloudflare, google };
  }

  const transport = [];
  for (const host of HOSTS) {
    const systemIp = system[host].ipv4[0] || null;
    const dohIp = host === 'cdn.tsetmc.com' ? null :
      (doh[host]?.cloudflare?.ipv4?.[0] || doh[host]?.google?.ipv4?.[0] || null);
    const ip = systemIp || dohIp;
    if (!ip) {
      transport.push({ host, skipped: true, reason: 'NO_IPV4_FROM_AVAILABLE_RESOLVERS' });
      continue;
    }
    const [tcp, tlsResult] = await Promise.all([tcpProbe(host, ip), tlsProbe(host, ip)]);
    transport.push({ host, resolutionSource: systemIp ? 'SYSTEM_DNS' : 'DNS_OVER_HTTPS', tcp, tls: tlsResult });
  }

  const normalHttp = await systemFetch(API_URL);
  const altIp = doh['search.codal.ir']?.cloudflare?.ipv4?.[0] ||
    doh['search.codal.ir']?.google?.ipv4?.[0] || null;
  const dohHttp = altIp ? await boundedHttpsGet('search.codal.ir', altIp, API_URL) :
    { ok: false, skipped: true, reason: 'NO_IPV4_FROM_DOH' };

  const status = normalHttp.ok && normalHttp.metadata?.schemaRecognized
    ? 'DIRECT_CODAL_METADATA_VALIDATED'
    : dohHttp.ok && dohHttp.metadata?.schemaRecognized
      ? 'DIRECT_CODAL_METADATA_VALIDATED_VIA_DOH_RESOLUTION'
      : 'DIRECT_CODAL_METADATA_NOT_VALIDATED';
  return {
    schema: 'sahamban.codal-origin-transport-matrix.v1',
    checkedAt: new Date().toISOString(),
    scope: 'Read-only DNS, TCP, TLS and one bounded public CODAL search GET through system DNS plus at most one DNS-over-HTTPS-pinned GET. No document downloads, retries, authentication, anti-bot bypass, Worker deployment or production mutation.',
    hosts: HOSTS,
    systemDns: system,
    dnsOverHttps: doh,
    tcpTls: transport,
    officialSearch: { url: 'https://search.codal.ir/api/search/v2/q', systemDnsRequest: normalHttp, dohPinnedRequest: dohHttp },
    status,
    officialCodalOriginVerified: transport.some(x => x.host === 'search.codal.ir' && x.tls?.authorized === true) ||
      transport.some(x => x.host === 'codal.ir' && x.tls?.authorized === true),
    originalReportVerified: false,
    legalEventVerified: false,
    priceAdjustmentAllowed: false,
    attestationIssued: false
  };
}

if (require.main === module) {
  runMatrix().then(report => {
    fs.mkdirSync('test-artifacts', { recursive: true });
    fs.writeFileSync('test-artifacts/codal-origin-transport-matrix-v1.json', JSON.stringify(report, null, 2) + '\n');
    console.log('CODAL_ORIGIN_TRANSPORT_MATRIX: ' + JSON.stringify(report));
  }).catch(error => {
    const report = {
      schema: 'sahamban.codal-origin-transport-matrix.v1',
      checkedAt: new Date().toISOString(),
      status: 'DIAGNOSTIC_FAILED',
      error: safeError(error),
      officialCodalOriginVerified: false,
      originalReportVerified: false,
      legalEventVerified: false,
      priceAdjustmentAllowed: false,
      attestationIssued: false
    };
    fs.mkdirSync('test-artifacts', { recursive: true });
    fs.writeFileSync('test-artifacts/codal-origin-transport-matrix-v1.json', JSON.stringify(report, null, 2) + '\n');
    console.log('CODAL_ORIGIN_TRANSPORT_MATRIX: ' + JSON.stringify(report));
    process.exitCode = 1;
  });
}

module.exports = { classifyNetworkError, parseDohAddresses, safeError };
