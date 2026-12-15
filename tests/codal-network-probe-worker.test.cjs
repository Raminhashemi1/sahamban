'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

let modulePromise;
function load() {
  modulePromise ||= import('../server/codal-network-probe-worker.mjs');
  return modulePromise;
}
const token = 'probe-test-token-0123456789';

test('rejects unauthenticated, wrong-path and non-GET requests without upstream access', async () => {
  const { createCodalProbeWorker } = await load();
  let calls = 0;
  const worker = createCodalProbeWorker({ fetchImpl: async () => { calls++; throw Error('must not fetch'); } });
  const env = { PROBE_TOKEN: token };
  assert.equal((await worker.fetch(new Request('https://probe.invalid/probe'), env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://probe.invalid/probe', { headers: { Authorization: 'Bearer wrong' } }), env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://probe.invalid/ready', { headers: { Authorization: 'Bearer ' + token } }), env)).status, 200);
  assert.equal((await worker.fetch(new Request('https://probe.invalid/other', { headers: { Authorization: 'Bearer ' + token } }), env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://probe.invalid/probe', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }), env)).status, 405);
  assert.equal(calls, 0);
});

test('sends exactly one fixed, bounded official CODAL request and returns metadata only', async () => {
  const { createCodalProbeWorker } = await load();
  let requestedUrl = '';
  let options;
  const worker = createCodalProbeWorker({ fetchImpl: async (url, init) => {
    requestedUrl = url;
    options = init;
    return new Response(JSON.stringify({ Letters: [{ TracingNo: 'private-id', Title: 'title' }], Total: 1 }), {
      status: 200, headers: { 'Content-Type': 'application/json' }
    });
  }});
  const response = await worker.fetch(new Request('https://probe.invalid/probe', { headers: { Authorization: 'Bearer ' + token } }), { PROBE_TOKEN: token });
  const report = await response.json();
  const url = new URL(requestedUrl);
  assert.equal(response.status, 200);
  assert.equal(url.origin, 'https://search.codal.ir');
  assert.equal(url.pathname, '/api/search/v2/q');
  assert.equal(url.searchParams.get('Symbol'), 'فولاد');
  assert.equal(url.searchParams.get('PageNumber'), '1');
  assert.equal(url.searchParams.get('FromDate'), '1405/09/01');
  assert.equal(url.searchParams.get('ToDate'), '1405/09/24');
  assert.equal(options.redirect, 'error');
  assert.equal(report.status, 'DIRECT_CODAL_RESPONSE_VALID');
  assert.equal(report.returnedRows, 1);
  assert.equal(report.totalResults, 1);
  assert.equal(report.rawBodyRetained, false);
  assert.equal(JSON.stringify(report).includes('private-id'), false);
  assert.equal(JSON.stringify(report).includes('title'), false);
});

test('preserves access denial and rate limiting without retry or fallback', async () => {
  const { createCodalProbeWorker } = await load();
  for (const [status, expected] of [[403, 'UPSTREAM_ACCESS_DENIED'], [429, 'UPSTREAM_RATE_LIMITED']]) {
    let calls = 0;
    const worker = createCodalProbeWorker({ fetchImpl: async () => { calls++; return new Response('blocked', { status }); } });
    const report = await (await worker.fetch(new Request('https://probe.invalid/probe', { headers: { Authorization: 'Bearer ' + token } }), { PROBE_TOKEN: token })).json();
    assert.equal(report.status, expected);
    assert.equal(report.httpStatus, status);
    assert.equal(calls, 1);
  }
});

test('classifies nested DNS, connect timeout and TLS causes using allowlisted codes only', async () => {
  const { classifyNetworkError } = await load();
  assert.equal(classifyNetworkError(new TypeError('fetch failed', { cause: Object.assign(new Error('dns'), { code: 'EAI_AGAIN' }) })).networkCategory, 'DNS');
  assert.equal(classifyNetworkError(new TypeError('fetch failed', { cause: Object.assign(new Error('timeout'), { code: 'UND_ERR_CONNECT_TIMEOUT' }) })).networkCategory, 'CONNECT_TIMEOUT');
  assert.equal(classifyNetworkError(new TypeError('fetch failed', { cause: Object.assign(new Error('tls'), { code: 'CERT_HAS_EXPIRED' }) })).networkCategory, 'TLS');
  assert.equal(classifyNetworkError(new TypeError('fetch failed', { cause: new Error('getaddrinfo EAI_AGAIN host') })).networkCategory, 'DNS');
  assert.equal(classifyNetworkError(new TypeError('fetch failed')).networkCategory, 'FETCH_FAILED_UNCLASSIFIED');
  const unknown = classifyNetworkError(new TypeError('private exception text'));
  assert.equal(unknown.networkCategory, 'UNKNOWN');
  assert.equal(JSON.stringify(unknown).includes('private exception text'), false);
});

test('reports invalid content types and malformed payloads as unverified, never as empty search', async () => {
  const { createCodalProbeWorker } = await load();
  const cases = [
    [new Response('<html>challenge</html>', { headers: { 'Content-Type': 'text/html' } }), 'UPSTREAM_CONTENT_TYPE_UNVERIFIED'],
    [new Response('{bad json', { headers: { 'Content-Type': 'application/json' } }), 'UPSTREAM_INVALID_JSON'],
    [new Response(JSON.stringify({ Letters: [], Total: 0 }), { headers: { 'Content-Type': 'application/json' } }), 'DIRECT_CODAL_RESPONSE_VALID']
  ];
  for (const [upstream, expected] of cases) {
    const worker = createCodalProbeWorker({ fetchImpl: async () => upstream });
    const report = await (await worker.fetch(new Request('https://probe.invalid/probe', { headers: { Authorization: 'Bearer ' + token } }), { PROBE_TOKEN: token })).json();
    assert.equal(report.status, expected);
  }
});
