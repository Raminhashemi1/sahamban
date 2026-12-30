'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  SCHEMA,
  OFFICIAL_LISTING_URL,
  MAX_REDIRECTS,
  MAX_RESPONSE_BYTES,
  isAllowedHost,
  safeOfficialUrl,
  probeOfficialListing,
  parseArgs,
  exitCodeForReport,
  main
} = require('../tools/probe-tse-industry-listing-v1.cjs');

const HTML = '<!doctype html><html lang="fa"><head><title>فهرست صنایع بورس</title>' +
  '<link rel="canonical" href="https://new.tse.ir/listing.html">' +
  '<script src="/js/app.js"></script><script src="https://cdn.example.test/vendor.js"></script>' +
  '</head><body data-endpoint="/api/listing"><table><tr><th>نماد</th><th>شرکت</th><th>صنعت</th></tr>' +
  '<tr><td>فولاد</td><td>نام محرمانه آزمایشی</td><td>فلزات اساسی</td></tr></table></body></html>';

function response(status = 200, body = HTML, headers = {}) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', ...headers }
  });
}

function queuedFetch(responses, calls = []) {
  const queue = [...responses];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (queue.length === 0) throw new Error('UNEXPECTED_EXTRA_REQUEST');
    return queue.shift();
  };
  return { fetchImpl, calls };
}

test('pins the official historical TSE listing reference and a strict HTTPS host allowlist', () => {
  assert.equal(OFFICIAL_LISTING_URL, 'https://new.tse.ir/listing.html');
  assert.equal(isAllowedHost('new.tse.ir'), true);
  assert.equal(isAllowedHost('tse.ir'), true);
  assert.equal(isAllowedHost('www.tse.ir'), true);
  assert.equal(isAllowedHost('tse.ir.attacker.example'), false);
  assert.equal(isAllowedHost('new.tse.ir.'), false);
  assert.equal(safeOfficialUrl('https://new.tse.ir/listing.html').href, OFFICIAL_LISTING_URL);
  assert.equal(safeOfficialUrl('http://new.tse.ir/listing.html'), null);
  assert.equal(safeOfficialUrl('https://new.tse.ir.attacker.example/listing.html'), null);
  assert.equal(safeOfficialUrl('https://user@new.tse.ir/listing.html'), null);
  assert.equal(safeOfficialUrl('https://new.tse.ir:444/listing.html'), null);
});

test('parses only help or a no-argument one-shot probe invocation', () => {
  assert.deepEqual(parseArgs([]), { help: false });
  assert.deepEqual(parseArgs(['--help']), { help: true });
  assert.deepEqual(parseArgs(['-h']), { help: true });
  assert.throws(() => parseArgs(['--url', 'https://example.test']), /NO_ARGUMENTS_SUPPORTED/);
  assert.throws(() => parseArgs('--help'), /ARGUMENTS_ARRAY_REQUIRED/);
});

test('summarizes an HTML response without returning raw company or row values', async () => {
  const { fetchImpl, calls } = queuedFetch([response(200, HTML, {
    etag: '"listing-v1"',
    'last-modified': 'Wed, 30 Dec 2026 09:00:00 GMT',
    'cache-control': 'public, max-age=60'
  })]);
  const report = await probeOfficialListing({ fetchImpl });
  assert.equal(report.schema, SCHEMA);
  assert.equal(report.status, 'OFFICIAL_PAGE_CAPTURED_REVIEW_ONLY');
  assert.equal(report.sourceUrl, OFFICIAL_LISTING_URL);
  assert.equal(report.sourceStatus, 'OFFICIAL_TSE_LISTING_REFERENCE_ONLY_CURRENT_CONTENT_UNVERIFIED');
  assert.equal(report.response.status, 200);
  assert.equal(report.response.contentType, 'text/html; charset=utf-8');
  assert.equal(report.response.byteLength, Buffer.byteLength(HTML));
  assert.equal(report.response.bodySha256.length, 64);
  assert.equal(report.response.hashScope, 'FETCH_DECODED_ENTITY_BODY_BYTES');
  assert.equal(report.response.etag, '"listing-v1"');
  assert.equal(report.response.lastModified, 'Wed, 30 Dec 2026 09:00:00 GMT');
  assert.equal(report.page.title, 'فهرست صنایع بورس');
  assert.equal(report.page.language, 'fa');
  assert.equal(report.page.canonicalUrl, OFFICIAL_LISTING_URL);
  assert.equal(report.page.tableCount, 1);
  assert.equal(report.page.rowTagCount, 2);
  assert.deepEqual(report.page.tableHeaders, ['نماد', 'شرکت', 'صنعت']);
  assert.deepEqual(report.page.sameDomainScriptPaths, ['/js/app.js']);
  assert.deepEqual(report.page.externalScriptHosts, ['cdn.example.test']);
  assert.equal(report.page.hasIndustryKeyword, true);
  assert.equal(report.page.hasSymbolKeyword, true);
  assert.equal(report.page.hasCompanyKeyword, true);
  assert.equal(report.page.hasApiPathHint, true);
  assert.equal(report.requestPolicy.method, 'GET');
  assert.equal(report.requestPolicy.cookiesSent, false);
  assert.equal(report.requestPolicy.credentialsSent, false);
  assert.equal(report.requestPolicy.rawHtmlEmitted, false);
  assert.equal(report.requestPolicy.rawHtmlPersisted, false);
  assert.equal(report.automatedIngestionEnabled, false);
  assert.equal(report.historyAppendAllowed, false);
  assert.equal(report.peerUniverseEligible, false);
  assert.equal(report.tradingSignalsEnabled, false);
  assert.equal(JSON.stringify(report).includes('نام محرمانه آزمایشی'), false);
  assert.equal(JSON.stringify(report).includes('فلزات اساسی'), false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, OFFICIAL_LISTING_URL);
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.redirect, 'manual');
  assert.equal(calls[0].init.credentials, 'omit');
  assert.equal(calls[0].init.cache, 'no-store');
  assert.equal(calls[0].init.headers.Cookie, undefined);
  assert.equal(calls[0].init.headers.Authorization, undefined);
});

test('follows a same-domain HTTPS redirect and records only sanitized redirect URLs', async () => {
  const { fetchImpl, calls } = queuedFetch([
    response(302, '', { location: 'https://www.tse.ir/listing.html?session=do-not-report' }),
    response(200, HTML)
  ]);
  const report = await probeOfficialListing({ fetchImpl });
  assert.equal(report.status, 'OFFICIAL_PAGE_CAPTURED_REVIEW_ONLY');
  assert.equal(calls.length, 2);
  assert.equal(report.redirects.length, 1);
  assert.equal(report.redirects[0].to, 'https://www.tse.ir/listing.html');
  assert.equal(JSON.stringify(report.redirects).includes('session'), false);
});

test('rejects redirects outside the official TSE domain without making a second request', async () => {
  const { fetchImpl, calls } = queuedFetch([
    response(302, '', { location: 'https://attacker.example/listing.html' })
  ]);
  const report = await probeOfficialListing({ fetchImpl });
  assert.equal(report.status, 'UNSAFE_REDIRECT_TARGET');
  assert.equal(calls.length, 1);
});

test('rejects HTTPS-to-HTTP redirects and userinfo/port redirect targets', async () => {
  for (const location of [
    'http://new.tse.ir/listing.html',
    'https://user@new.tse.ir/listing.html',
    'https://new.tse.ir:444/listing.html'
  ]) {
    const { fetchImpl } = queuedFetch([response(302, '', { location })]);
    const report = await probeOfficialListing({ fetchImpl });
    assert.equal(report.status, 'UNSAFE_REDIRECT_TARGET');
  }
});

test('enforces the redirect limit', async () => {
  const redirects = Array.from({ length: MAX_REDIRECTS + 1 }, (_, index) =>
    response(302, '', { location: 'https://new.tse.ir/redirect-' + index }));
  const { fetchImpl, calls } = queuedFetch(redirects);
  const report = await probeOfficialListing({ fetchImpl });
  assert.equal(report.status, 'REDIRECT_LIMIT_EXCEEDED');
  assert.equal(calls.length, MAX_REDIRECTS + 1);
  assert.equal(report.redirects.length, MAX_REDIRECTS);
});

test('reports HTTP failures without treating an error page as a valid listing', async () => {
  const { fetchImpl } = queuedFetch([response(503, '<html><title>maintenance</title></html>')]);
  const report = await probeOfficialListing({ fetchImpl });
  assert.equal(report.status, 'HTTP_NON_SUCCESS');
  assert.equal(report.response.status, 503);
  assert.equal(report.page, null);
  assert.equal(exitCodeForReport(report), 1);
});

test('rejects a JSON response because the official listing page contract is not established as JSON', async () => {
  const { fetchImpl } = queuedFetch([
    new Response('{"Items":[]}', { status: 200, headers: { 'content-type': 'application/json' } })
  ]);
  const report = await probeOfficialListing({ fetchImpl });
  assert.equal(report.status, 'UNEXPECTED_CONTENT_TYPE');
  assert.equal(report.page, null);
  assert.equal(report.automatedIngestionEnabled, false);
});

test('rejects empty HTML and invalid UTF-8', async () => {
  const empty = await probeOfficialListing({ fetchImpl: async () => response(200, '') });
  assert.equal(empty.status, 'EMPTY_HTML_BODY');
  const invalid = await probeOfficialListing({
    fetchImpl: async () => new Response(Buffer.from([0xff, 0xfe]), {
      status: 200, headers: { 'content-type': 'text/html' }
    })
  });
  assert.equal(invalid.status, 'HTML_INVALID_UTF8');
});

test('enforces both declared and streamed response-size limits', async () => {
  const declared = await probeOfficialListing({
    maxBytes: 1024,
    fetchImpl: async () => response(200, '', { 'content-length': '1025' })
  });
  assert.equal(declared.status, 'RESPONSE_TOO_LARGE');
  const streamed = await probeOfficialListing({
    maxBytes: 1024,
    fetchImpl: async () => response(200, 'x'.repeat(1025))
  });
  assert.equal(streamed.status, 'RESPONSE_TOO_LARGE');
  assert.equal(MAX_RESPONSE_BYTES, 2 * 1024 * 1024);
});

test('fails closed on network errors and timeout', async () => {
  const network = await probeOfficialListing({
    fetchImpl: async () => { throw new TypeError('network unavailable'); }
  });
  assert.equal(network.status, 'NETWORK_REQUEST_FAILED');
  const timeout = await probeOfficialListing({
    timeoutMs: 1000,
    fetchImpl: async (_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      }, { once: true });
    })
  });
  assert.equal(timeout.status, 'NETWORK_TIMEOUT');
});

test('rejects an implementation that silently followed a redirect', async () => {
  const { fetchImpl } = queuedFetch([
    new Response(HTML, { status: 200, headers: { 'content-type': 'text/html' } })
  ]);
  const autoFollow = async (url, init) => {
    const result = await fetchImpl(url, init);
    Object.defineProperty(result, 'url', { value: 'https://attacker.example/redirected' });
    return result;
  };
  const report = await probeOfficialListing({ fetchImpl: autoFollow });
  assert.equal(report.status, 'AUTOMATIC_OR_UNSAFE_REDIRECT_DETECTED');
});

test('validates timeout and response-size overrides before making a request', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return response(); };
  assert.equal((await probeOfficialListing({ timeoutMs: 999, fetchImpl })).status, 'INVALID_TIMEOUT');
  assert.equal((await probeOfficialListing({ maxBytes: 1023, fetchImpl })).status, 'INVALID_RESPONSE_LIMIT');
  assert.equal(calls, 0);
});

test('CLI emits only the sanitized diagnostic and has no filesystem persistence code', async () => {
  let stdout = '';
  let stderr = '';
  const io = { stdout: { write: value => { stdout += value; } }, stderr: { write: value => { stderr += value; } } };
  const code = await main([], io, async () => response(200, HTML));
  assert.equal(code, 0);
  assert.equal(stderr, '');
  assert.equal(stdout.endsWith('\\n'), true);
  assert.equal(stdout.includes('نام محرمانه آزمایشی'), false);
  assert.equal(JSON.parse(stdout).status, 'OFFICIAL_PAGE_CAPTURED_REVIEW_ONLY');
  const source = fs.readFileSync(path.resolve(__dirname, '../tools/probe-tse-industry-listing-v1.cjs'), 'utf8');
  assert.equal(source.includes('writeFileSync'), false);
  assert.equal(source.includes('appendSnapshot'), false);
  assert.equal(source.includes('localStorage'), false);
});

test('CLI help is offline and invalid arguments do not trigger a network request', async () => {
  let calls = 0;
  let stdout = '';
  let stderr = '';
  const io = { stdout: { write: value => { stdout += value; } }, stderr: { write: value => { stderr += value; } } };
  assert.equal(await main(['--help'], io, async () => { calls += 1; return response(); }), 0);
  assert.match(stdout, /read-only GET/i);
  assert.equal(await main(['--url', 'https://example.test'], io, async () => { calls += 1; return response(); }), 2);
  assert.equal(calls, 0);
  assert.notEqual(stderr, '');
});
