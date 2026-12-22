import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createHandler, buildSearchUrl, officialDocumentUrl, documentFormat, pdfHeaderOffset } from './server.mjs';
import { verifyIranDockerApp, verifyLiaraAppStopped } from './liara-preflight.mjs';

const TOKEN = 'test-relay-token-0123456789-abcdef';

async function withServer(fetchImpl, run) {
  const server = createServer(createHandler({ token: TOKEN, fetchImpl }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try { await run('http://127.0.0.1:' + address.port); }
  finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}

test('health endpoint is public but reports no secrets', async () => {
  await withServer(async () => { throw new Error('no upstream expected'); }, async base => {
    const response = await fetch(base + '/healthz');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ok', service: 'sahamban-codal-iran-relay', version: 1,
      sourceSha256: createHash('sha256').update(readFileSync(new URL('./server.mjs', import.meta.url))).digest('hex')
    });
  });
});

test('rejects unauthenticated and browser-origin requests before upstream access', async () => {
  let calls = 0;
  await withServer(async () => { calls++; throw new Error('must not fetch'); }, async base => {
    const unauth = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF');
    assert.equal(unauth.status, 401);
    const browser = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF', {
      headers: { Authorization: 'Bearer ' + TOKEN, Origin: 'https://evil.example' }
    });
    assert.equal(browser.status, 403);
    assert.equal(calls, 0);
  });
});

test('builds only fixed official CODAL search URLs and validates date windows', () => {
  const good = buildSearchUrl(new URLSearchParams({
    symbol: 'فولاد', pageNumber: '1', fromDate: '1404/07/09', toDate: '1405/03/08'
  }));
  assert.ok(good);
  assert.equal(good.hostname, 'search.codal.ir');
  assert.equal(good.pathname, '/api/search/v2/q');
  assert.equal(good.searchParams.get('Symbol'), 'فولاد');
  assert.equal(good.searchParams.get('FromDate'), '1404/07/09');
  assert.equal(buildSearchUrl(new URLSearchParams({ symbol: 'فولاد', extra: '1' })), null);
  assert.equal(buildSearchUrl(new URLSearchParams({ symbol: 'فولاد', fromDate: '1405/09/20' })), null);
  assert.equal(buildSearchUrl(new URLSearchParams({ symbol: 'فولاد', fromDate: '1405/10/01', toDate: '1405/09/01' })), null);
  const exact = buildSearchUrl(new URLSearchParams({
    symbol: 'فولاد', tracingNo: '948692', fromDate: '1401/07/01', toDate: '1401/07/30'
  }));
  assert.ok(exact);
  assert.equal(exact.searchParams.get('TracingNo'), '948692');
  assert.equal(exact.searchParams.get('FromDate'), '1401/07/01');
  assert.equal(exact.searchParams.get('ToDate'), '1401/07/30');
  assert.equal(buildSearchUrl(new URLSearchParams({ symbol: 'فولاد', tracingNo: '94869' })), null);
  assert.equal(buildSearchUrl(new URLSearchParams({ symbol: 'فولاد', tracingNo: '94A692' })), null);
  assert.equal(buildSearchUrl(new URLSearchParams([['symbol', 'فولاد'], ['tracingNo', '948692'], ['tracingNo', '944069']])), null);
});

test('authenticated search returns validated original CODAL payload with relay provenance', async () => {
  const raw = JSON.stringify({ Total: 1, Page: 1, Letters: [{ Symbol: 'فولاد', TracingNo: '123456' }] });
  let calledUrl;
  await withServer(async (url, options) => {
    calledUrl = new URL(url);
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    return new Response(raw, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
  }, async base => {
    const response = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF', {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 200);
    assert.equal(calledUrl.hostname, 'search.codal.ir');
    assert.equal(response.headers.get('x-sahamban-relay-transport'), 'iran');
    assert.equal(response.headers.get('x-sahamban-relay-source'), 'CODAL_DIRECT');
    assert.deepEqual(await response.json(), JSON.parse(raw));
  });
});

test('official event search does not silently substitute TSETMC or follow redirects', async () => {
  await withServer(async () => new Response('', { status: 403 }), async base => {
    const response = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF', {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error: 'CODAL_ACCESS_DENIED', upstreamStatus: 403 });
  });
});

test('document route only accepts exact official CODAL URLs', async () => {
  assert.ok(officialDocumentUrl('https://www.codal.ir/Reports/Decision.aspx?LetterSerial=ABCDEFGH'));
  assert.ok(officialDocumentUrl('https://excel.codal.ir/service/Excel/GetAll/ABCDEFGH1234/0'));
  assert.equal(officialDocumentUrl('https://evil.example/Reports/Decision.aspx?LetterSerial=ABCDEFGH'), null);
  assert.equal(officialDocumentUrl('https://www.codal.ir/DownloadFile.aspx'), null);
  assert.equal(officialDocumentUrl('https://www.codal.ir@evil.example/Reports/Decision.aspx?x=1'), null);
});

test('recognizes a valid PDF header within the first 1024 bytes without accepting arbitrary prefixes', () => {
  const valid = Buffer.concat([Buffer.from('%PDF-1.7\\n'), Buffer.from('body')]);
  const prefixed = Buffer.concat([Buffer.alloc(512, 0x20), valid]);
  const outsideWindow = Buffer.concat([Buffer.alloc(1024, 0x20), valid]);
  assert.equal(documentFormat(valid), 'PDF');
  assert.equal(documentFormat(prefixed), 'PDF');
  assert.equal(pdfHeaderOffset(prefixed), 512);
  assert.equal(documentFormat(outsideWindow), null);
  assert.equal(pdfHeaderOffset(outsideWindow), -1);
});

test('recognizes official JPEG scans served from CODAL DownloadFile.aspx', async () => {
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00]);
  assert.equal(documentFormat(bytes), 'JPEG');
  await withServer(async (url, options) => {
    assert.equal(new URL(url).hostname, 'www.codal.ir');
    assert.ok(options.headers.Accept.includes('image/jpeg'));
    return new Response(bytes, { status: 200, headers: { 'content-type': 'image/pjpeg' } });
  }, async base => {
    const url = 'https://www.codal.ir/Reports/DownloadFile.aspx?id=ABCDEFGH';
    const response = await fetch(base + '/v1/codal/document?url=' + encodeURIComponent(url), {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/jpeg');
    assert.equal(response.headers.get('x-sahamban-relay-document-format'), 'JPEG');
    assert.equal(response.headers.get('x-sahamban-relay-document-sha256'), createHash('sha256').update(bytes).digest('hex'));
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  });
});

test('unsupported official document reports only bounded non-content format diagnostics', async () => {
  const bytes = Buffer.from('PK\\x03\\x04not-a-supported-document');
  await withServer(async () => new Response(bytes, {
    status: 200, headers: { 'content-type': 'application/octet-stream' }
  }), async base => {
    const url = 'https://www.codal.ir/Reports/DownloadFile.aspx?id=ABCDEFGH';
    const response = await fetch(base + '/v1/codal/document?url=' + encodeURIComponent(url), {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.equal(body.error, 'CODAL_DOCUMENT_FORMAT_UNRECOGNIZED');
    assert.deepEqual(body.diagnostic, {
      upstreamContentType: 'application/octet-stream',
      byteCount: bytes.length,
      signatureHex: bytes.subarray(0, 16).toString('hex')
    });
    assert.equal(JSON.stringify(body).includes('not-a-supported-document'), false);
  });
});

test('document route hashes actual PDF bytes and returns a bounded file', async () => {
  const bytes = Buffer.from('%PDF-1.7\nrelay-test');
  const expected = createHash('sha256').update(bytes).digest('hex');
  await withServer(async (url, options) => {
    assert.equal(new URL(url).hostname, 'www.codal.ir');
    assert.equal(options.redirect, 'error');
    return new Response(bytes, { status: 200, headers: { 'content-type': 'application/pdf' } });
  }, async base => {
    const url = 'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=ABCDEFGH';
    const response = await fetch(base + '/v1/codal/document?url=' + encodeURIComponent(url), {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-sahamban-relay-document-format'), 'PDF');
    assert.equal(response.headers.get('x-sahamban-relay-document-sha256'), expected);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  });
});

test('rejects HTML pretending to be an official document', async () => {
  await withServer(async () => new Response('<html>blocked</html>', {
    status: 200, headers: { 'content-type': 'text/html' }
  }), async base => {
    const url = 'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=ABCDEFGH';
    const response = await fetch(base + '/v1/codal/document?url=' + encodeURIComponent(url), {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'CODAL_DOCUMENT_CONTENT_TYPE_UNVERIFIED' });
  });
});

test('refuses to start without a sufficiently long private token', () => {
  assert.throws(() => createHandler({ token: 'too-short' }), /at least 32 characters/);
});

test('rejects non-GET requests before contacting CODAL', async () => {
  let calls = 0;
  await withServer(async () => { calls++; throw new Error('must not fetch'); }, async base => {
    const response = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET');
    assert.equal(calls, 0);
  });
});

test('rejects a CODAL search response marked as redirected', async () => {
  await withServer(async (url, options) => {
    assert.equal(options.redirect, 'error');
    const response = new Response(JSON.stringify({ Total: 0, Letters: [] }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
    Object.defineProperty(response, 'redirected', { value: true });
    Object.defineProperty(response, 'url', { value: 'https://evil.example/redirected' });
    return response;
  }, async base => {
    const response = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF', {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'CODAL_UPSTREAM_REDIRECT_REJECTED' });
  });
});

test('preserves CODAL rate limiting without attempting a mirror fallback', async () => {
  let calls = 0;
  await withServer(async () => {
    calls++;
    return new Response('rate limited', { status: 429 });
  }, async base => {
    const response = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF', {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 429);
    assert.deepEqual(await response.json(), { error: 'CODAL_RATE_LIMITED' });
    assert.equal(calls, 1);
  });
});

test('maps official CODAL upstream timeouts to a bounded 504 response', async () => {
  await withServer(async () => {
    const error = new Error('simulated timeout');
    error.name = 'AbortError';
    throw error;
  }, async base => {
    const response = await fetch(base + '/v1/codal/search?symbol=%D9%81%D9%88%D9%84%D8%A7%D8%AF', {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 504);
    assert.deepEqual(await response.json(), { error: 'CODAL_UPSTREAM_TIMEOUT' });
  });
});

test('rejects oversized official documents before buffering the body', async () => {
  await withServer(async () => new Response('%PDF-1.7', {
    status: 200,
    headers: { 'content-type': 'application/pdf', 'content-length': String(15 * 1024 * 1024 + 1) }
  }), async base => {
    const url = 'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=ABCDEFGH';
    const response = await fetch(base + '/v1/codal/document?url=' + encodeURIComponent(url), {
      headers: { Authorization: 'Bearer ' + TOKEN }
    });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'CODAL_DOCUMENT_SIZE_INVALID' });
  });
});


test('Liara preflight accepts only the exact Docker app on an available Iran plan', () => {
  const app = { Name: 'sahamban-codal-relay', Platform: 'docker', Plan: 'g2-small', Scale: 0 };
  const plans = [{ Plan: 'g2-small' }, { Plan: 'g2-medium' }];
  assert.deepEqual(verifyIranDockerApp([app], plans, 'sahamban-codal-relay'), {
    name: 'sahamban-codal-relay', plan: 'g2-small', scale: 0
  });
});

test('Liara preflight fails closed for missing, ambiguous, non-Docker or non-Iran apps', () => {
  const app = { Name: 'sahamban-codal-relay', Platform: 'docker', Plan: 'g2-small' };
  const iranPlans = [{ Plan: 'g2-small' }];
  assert.throws(() => verifyIranDockerApp([], iranPlans, app.Name), /LIARA_APP_NOT_FOUND/);
  assert.throws(() => verifyIranDockerApp([app, app], iranPlans, app.Name), /LIARA_APP_NOT_FOUND/);
  assert.throws(() => verifyIranDockerApp([{ ...app, Platform: 'node' }], iranPlans, app.Name), /LIARA_APP_PLATFORM_NOT_DOCKER/);
  assert.throws(() => verifyIranDockerApp([{ ...app, Plan: 'g2-germany' }], iranPlans, app.Name), /LIARA_APP_PLAN_NOT_VERIFIED_AS_IRAN/);
  assert.throws(() => verifyIranDockerApp([{ ...app, Scale: 1 }], iranPlans, app.Name), /LIARA_APP_MUST_BE_STOPPED_BEFORE_PILOT/);
  assert.throws(() => verifyIranDockerApp([{ ...app, Scale: undefined }], iranPlans, app.Name), /LIARA_APP_MUST_BE_STOPPED_BEFORE_PILOT/);
});


test('Liara cleanup verification requires the dedicated app scale to be zero', () => {
  assert.deepEqual(verifyLiaraAppStopped([{ Name: 'sahamban-codal-relay', Scale: 0 }], 'sahamban-codal-relay'), {
    name: 'sahamban-codal-relay', scale: 0
  });
  assert.throws(() => verifyLiaraAppStopped([{ Name: 'sahamban-codal-relay', Scale: 1 }], 'sahamban-codal-relay'), /LIARA_APP_STOP_NOT_CONFIRMED/);
  assert.throws(() => verifyLiaraAppStopped([], 'sahamban-codal-relay'), /LIARA_APP_NOT_FOUND/);
});

test('Liara preflight allows exactly one running dedicated instance solely for a controlled stop', () => {
  const name = 'sahamban-codal-relay';
  const app = { Name: name, Platform: 'docker', Plan: 'g2-small', Scale: 1 };
  const plans = [{ Plan: 'g2-small' }];
  const option = { allowSingleRunningInstanceForStop: true };
  assert.equal(verifyIranDockerApp([app], plans, name, option).scale, 1);
  assert.throws(() => verifyIranDockerApp([app], plans, name), /MUST_BE_STOPPED/);
  for (const Scale of [2, undefined, null, '', ' ', false, true]) {
    assert.throws(() => verifyIranDockerApp([{ ...app, Scale }], plans, name, option), /MUST_BE_STOPPED/);
    assert.throws(() => verifyLiaraAppStopped([{ Name: name, Scale }], name), /STOP_NOT_CONFIRMED/);
  }
  assert.throws(() => verifyIranDockerApp([{ ...app, Platform: 'node' }], plans, name, option), /NOT_DOCKER/);
  assert.throws(() => verifyIranDockerApp([{ ...app, Plan: 'other' }], plans, name, option), /NOT_VERIFIED_AS_IRAN/);
  assert.equal(verifyLiaraAppStopped([{ Name: name, Scale: '0' }], name).scale, 0);
});

test('fixed Folad TSETMC requests require auth, reject arbitrary targets, and preserve raw bytes', async () => {
  const raw = '{"closingPriceInfo":{"pClosing":5950,"insCode":"46348559193224090"}}';
  let calls = 0;
  await withServer(async (url, options) => {
    calls++;
    assert.equal(String(url), 'https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceInfo/46348559193224090');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    return new Response(raw, { status: 200, headers: { 'content-type': 'application/json' } });
  }, async base => {
    const route = base + '/v1/tsetmc/folad/';
    const headers = { Authorization: 'Bearer ' + TOKEN };
    assert.equal((await fetch(route + 'quote')).status, 401);
    assert.equal((await fetch(route + 'quote', { headers: {...headers, Origin: 'https://example.com'} })).status, 403);
    for (const target of ['quote?url=https://example.com', 'unknown', 'constructor', 'history?code=1']) {
      assert.equal((await fetch(route + target, { headers })).status, 400);
    }
    assert.equal(calls, 0);
    const response = await fetch(route + 'quote', { headers });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-sahamban-relay-source'), 'TSETMC_DIRECT');
    assert.equal(response.headers.get('x-sahamban-relay-payload-sha256'), createHash('sha256').update(raw).digest('hex'));
    assert.equal(await response.text(), raw);
    assert.equal(calls, 1);
  });
});

test('fixed TSETMC diagnostic never follows redirects or accepts non-JSON, oversized or denied payloads', async () => {
  for (const fixture of [
    { status: 403, body: '', expected: 403 },
    { status: 429, body: '', expected: 429 },
    { status: 302, body: '', expected: 502 },
    { status: 200, body: '<html>challenge</html>', type: 'text/html', expected: 502 },
    { status: 200, body: 'bad json', expected: 502 },
    { status: 200, body: '{}', length: String(2 * 1024 * 1024 + 1), expected: 502 }
  ]) {
    let calls = 0;
    await withServer(async () => {
      calls++;
      return new Response(fixture.body, { status: fixture.status, headers: {
        'content-type': fixture.type || 'application/json', ...(fixture.length ? {'content-length': fixture.length} : {})
      }});
    }, async base => {
      const response = await fetch(base + '/v1/tsetmc/folad/search', { headers: {Authorization:'Bearer '+TOKEN} });
      assert.equal(response.status, fixture.expected);
      assert.equal(calls, 1);
    });
  }
});

test('Folad follow-up routes are limited to instrument details and the exact archived market date', async () => {
  const calls = [];
  await withServer(async (url, options) => {
    calls.push(String(url));
    assert.equal(options.redirect, 'error');
    return new Response('{}', {status:200, headers:{'content-type':'application/json'}});
  }, async base => {
    const route = base+'/v1/tsetmc/folad/';
    const headers = {Authorization:'Bearer '+TOKEN};
    for (const role of ['instrument','daily-20261219','intraday-20261219']) {
      assert.equal((await fetch(route+role)).status,401);
      assert.equal((await fetch(route+role,{headers})).status,200);
    }
    for (const role of ['daily-20261221','daily-20261218','intraday-20261218','intraday-20261220','daily-20261219?date=20261220','instrument?code=1']) {
      assert.equal((await fetch(route+role,{headers})).status,400);
    }
    assert.deepEqual(calls,[
      'https://cdn.tsetmc.com/api/Instrument/GetInstrumentInfo/46348559193224090',
      'https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceDaily/46348559193224090/20261219',
      'https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceHistory/46348559193224090/20261219'
    ]);
  });
});

test('blank filing follow-up exposes only the two exact advertised pages as inert hashed bytes', async () => {
  const calls=[];
  const raw='<html><body>fixture</body></html>';
  await withServer(async (url,options)=>{
    calls.push(String(url));
    assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
    return new Response(raw,{headers:{'content-type':'text/html; charset=utf-8'}});
  },async base=>{
    const route=base+'/v1/codal/1502445/';
    const headers={Authorization:'Bearer '+TOKEN};
    assert.equal((await fetch(route+'decision')).status,401);
    assert.equal((await fetch(route+'decision',{headers:{...headers,Origin:'https://example.com'}})).status,403);
    for(const bad of ['constructor','other','decision?url=https://example.com']){
      assert.equal((await fetch(route+bad,{headers})).status,400);
    }
    for(const role of ['decision','attachments']){
      const response=await fetch(route+role,{headers});
      assert.equal(response.status,200);
      assert.equal(response.headers.get('content-type'),'application/octet-stream');
      assert.equal(response.headers.get('x-sahamban-relay-original-content-type'),'text/html');
      assert.equal(response.headers.get('x-sahamban-relay-payload-sha256'),createHash('sha256').update(raw).digest('hex'));
      assert.equal(await response.text(),raw);
    }
    assert.deepEqual(calls,['https://codal.ir/Reports/Decision.aspx?LetterSerial=tF9P6ksoYoJWPgsT7jNMEg%3d%3d&rt=0&let=22&ct=0&ft=-1','https://codal.ir/Reports/Attachment.aspx?LetterSerial=tF9P6ksoYoJWPgsT7jNMEg%3d%3d']);
  });
});

test('fixed HTML evidence rejects redirects, denial and unexpected content',async()=>{
  for(const [status,type,expected] of [[302,'text/html',502],[403,'text/html',403],[429,'text/html',429],[200,'application/json',502]]){
    await withServer(async()=>new Response('fixture',{status,headers:{'content-type':type}}),async base=>{
      const response=await fetch(base+'/v1/codal/1502445/decision',{headers:{Authorization:'Bearer '+TOKEN}});
      assert.equal(response.status,expected);
    });
  }
});


test('old attachment indexes are exactly the three advertised URLs; no arbitrary route or query', async()=>{
 const expected={"13632":"https://codal.ir/Reports/Attachment.aspx?LetterSerial=uYqTRFGCT1aQ27KtmhOOObOOODgw%3d%3d","13663":"https://codal.ir/Reports/Attachment.aspx?LetterSerial=uCAk69mXmmr0j7VzTOk37g%3d%3d","19587":"https://codal.ir/Reports/Attachment.aspx?LetterSerial=6UWqUQQQaQQQCDn2KGO8AKMgAAPg%3d%3d"};
 const calls=[];const raw='<html>fixture</html>';
 await withServer(async(url,options)=>{calls.push(String(url));assert.equal(options.redirect,'error');return new Response(raw,{headers:{'content-type':'text/html'}});},async base=>{
  const route=base+'/v1/codal/old-attachments/';const headers={Authorization:'Bearer '+TOKEN};
  assert.equal((await fetch(route+'13663')).status,401);
  assert.equal((await fetch(route+'13663',{headers:{...headers,Origin:'https://example.com'}})).status,403);
  for(const id of ['other','constructor','13663?url=https://example.com','13664'])assert.equal((await fetch(route+id,{headers})).status,400);
  assert.equal(calls.length,0);
  for(const id of ['13663','19587','13632']){
   const response=await fetch(route+id,{headers});assert.equal(response.status,200);assert.equal(response.headers.get('x-sahamban-relay-upstream-url'),expected[id]);assert.equal(response.headers.get('content-type'),'application/octet-stream');assert.equal(response.headers.get('x-sahamban-relay-payload-sha256'),createHash('sha256').update(raw).digest('hex'));assert.equal(await response.text(),raw);
  }
  assert.deepEqual(calls,['13663','19587','13632'].map(id=>expected[id]));
 });
});


test('Module 16 registration attachment indexes are exactly three previously identified CODAL URLs',async()=>{
 const expected={
  "32977":"https://codal.ir/Reports/Attachment.aspx?LetterSerial=OtpLh0jgrHExOL4o1IcXJw%3d%3d",
  "176310":"https://codal.ir/Reports/Attachment.aspx?LetterSerial=CISNncEQQQaQQQM37FqmQSu6hEWw%3d%3d",
  "232739":"https://codal.ir/Reports/Attachment.aspx?LetterSerial=gDkWQDMprhO4F52wJwPKwQ%3d%3d"
 };
 const calls=[];const raw='<html>fixed-registration-index</html>';
 await withServer(async(url,options)=>{
  calls.push(String(url));assert.equal(options.method,'GET');assert.equal(options.redirect,'error');
  return new Response(raw,{headers:{'content-type':'text/html'}});
 },async base=>{
  const route=base+'/v1/codal/registration-attachments/';const headers={Authorization:'Bearer '+TOKEN};
  assert.equal((await fetch(route+'32977')).status,401);
  assert.equal((await fetch(route+'32977',{headers:{...headers,Origin:'https://example.com'}})).status,403);
  for(const id of ['other','constructor','32977?url=https://evil.example','13663'])assert.equal((await fetch(route+id,{headers})).status,400);
  assert.equal(calls.length,0);
  for(const id of ['32977','176310','232739']){
   const response=await fetch(route+id,{headers});
   assert.equal(response.status,200);
   assert.equal(response.headers.get('x-sahamban-relay-upstream-url'),expected[id]);
   assert.equal(response.headers.get('content-type'),'application/octet-stream');
   assert.equal(response.headers.get('x-sahamban-relay-payload-sha256'),createHash('sha256').update(raw).digest('hex'));
   assert.equal(response.headers.get('content-disposition'),'attachment; filename="codal-registration-'+id+'.html"');
   assert.equal(await response.text(),raw);
  }
  assert.deepEqual(calls,['32977','176310','232739'].map(id=>expected[id]));
 });
});


test('historical trade evidence is one fixed symbol/date/summary selector, not arbitrary history access',async()=>{
 const calls=[];
 const raw='{"tradeHistory":[{"insCode":46348559193224090,"dEven":20261219,"hEven":121003,"pTran":6160}]}';
 await withServer(async(url,options)=>{calls.push(String(url));assert.equal(options.redirect,'error');return new Response(raw,{headers:{'content-type':'application/json'}});},async base=>{
  const route=base+'/v1/tsetmc/folad/';const headers={Authorization:'Bearer '+TOKEN};
  assert.equal((await fetch(route+'trades-20261219')).status,401);
  for(const id of ['trades-20261221','trades-20261219?date=20261220','trades-20261219?summary=false','trades-20261219/false'])assert.equal((await fetch(route+id,{headers})).status,400);
  const response=await fetch(route+'trades-20261219',{headers});assert.equal(response.status,200);assert.equal(await response.text(),raw);assert.equal(response.headers.get('x-sahamban-relay-payload-sha256'),createHash('sha256').update(raw).digest('hex'));
  assert.deepEqual(calls,['https://cdn.tsetmc.com/api/Trade/GetTradeHistory/46348559193224090/20261219/true']);
 });
});


test('current session targets are fixed to Folad and 20261220, with no arbitrary date/query',async()=>{
 const calls=[];
 await withServer(async(url,options)=>{calls.push(String(url));assert.equal(options.redirect,'error');return new Response('{}',{headers:{'content-type':'application/json'}});},async base=>{
  const route=base+'/v1/tsetmc/folad/',headers={Authorization:'Bearer '+TOKEN};
  for(const id of ['daily-20261221','trades-20261221','daily-20261220?date=20261221','trades-20261220?summary=false'])assert.equal((await fetch(route+id,{headers})).status,400);
  for(const id of ['daily-20261220','trades-20261220']){
   assert.equal((await fetch(route+id)).status,401);
   assert.equal((await fetch(route+id,{headers})).status,200);
  }
  assert.deepEqual(calls,['https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceDaily/46348559193224090/20261220','https://cdn.tsetmc.com/api/Trade/GetTradeHistory/46348559193224090/20261220/true']);
 });
});


test('market watch and current trades use fixed upstream query and exact Folad route',async()=>{
 const calls=[];
 await withServer(async(url,options)=>{calls.push(String(url));assert.equal(options.redirect,'error');return new Response('{}',{headers:{'content-type':'application/json'}});},async base=>{
  const route=base+'/v1/tsetmc/folad/',headers={Authorization:'Bearer '+TOKEN};
  for(const id of ['marketwatch-session?market=1','marketwatch-session?url=https://example.com','trades-current?insCode=1','trades-current/1'])assert.equal((await fetch(route+id,{headers})).status,400);
  for(const id of ['marketwatch-session','trades-current']){
   assert.equal((await fetch(route+id)).status,401);
   assert.equal((await fetch(route+id,{headers})).status,200);
  }
  assert.deepEqual(calls,['https://cdn.tsetmc.com/api/ClosingPrice/GetMarketWatch?market=0&industrialGroup=&paperTypes%5B0%5D=1&paperTypes%5B1%5D=2&paperTypes%5B2%5D=3&paperTypes%5B3%5D=4&paperTypes%5B4%5D=5&paperTypes%5B5%5D=6&paperTypes%5B6%5D=7&paperTypes%5B7%5D=8&paperTypes%5B8%5D=9&showTraded=false&withBestLimits=false&hEven=0&RefID=0','https://cdn.tsetmc.com/api/Trade/GetTrade/46348559193224090']);
 });
});


test('fixed MarketWatch distinguishes bounded payload failures without raising the cap or exposing upstream data', async () => {
  const cap=2*1024*1024;
  const fixtures=[
    {body:'{}',length:'invalid',error:'TSETMC_INVALID_CONTENT_LENGTH'},
    {body:'{}',length:String(cap+1),error:'TSETMC_ADVERTISED_SIZE_LIMIT'},
    {body:'',error:'TSETMC_EMPTY_BODY'},
    {body:' '.repeat(cap+1),error:'TSETMC_BODY_SIZE_LIMIT'}
  ];
  for (const f of fixtures) {
    await withServer(async () => new Response(f.body,{headers:{
      'content-type':'application/json',...(f.length===undefined?{}:{'content-length':f.length})
    }}),async base=>{
      const response=await fetch(base+'/v1/tsetmc/folad/marketwatch-session',{headers:{Authorization:'Bearer '+TOKEN}});
      assert.equal(response.status,502);
      assert.deepEqual(await response.json(),{error:f.error});
      assert.equal(response.headers.get('x-sahamban-relay-payload-sha256'),null);
    });
  }
  const exact='{}'+' '.repeat(cap-2);
  await withServer(async () => new Response(exact,{headers:{'content-type':'application/json','content-length':String(cap)}}),async base=>{
    const response=await fetch(base+'/v1/tsetmc/folad/marketwatch-session',{headers:{Authorization:'Bearer '+TOKEN}});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('x-sahamban-relay-payload-sha256'),createHash('sha256').update(exact).digest('hex'));
    assert.equal((await response.arrayBuffer()).byteLength,cap);
  });
});


test('fixed recent-history, detailed trade and old CODAL metadata targets prohibit arbitrary selectors',async()=>{
 const calls=[];
 await withServer(async(url,options)=>{calls.push(String(url));assert.equal(options.redirect,'error');return new Response('{}',{headers:{'content-type':'application/json'}});},async base=>{
  const route=base+'/v1/tsetmc/folad/',headers={Authorization:'Bearer '+TOKEN};
  const roles=['recent-history-12','trades-20261220-detail','codal-13663-attachment-metadata'];
  for(const role of roles){
   assert.equal((await fetch(route+role)).status,401);
   assert.equal((await fetch(route+role+'?x=1',{headers})).status,400);
   assert.equal((await fetch(route+role,{headers})).status,200);
  }
  for(const role of ['recent-history-13','trades-20261221-detail','codal-13664-attachment-metadata'])assert.equal((await fetch(route+role,{headers})).status,400);
  assert.deepEqual(calls,[
   'https://cdn.tsetmc.com/api/ClosingPrice/GetClosingPriceDailyList/46348559193224090/12',
   'https://cdn.tsetmc.com/api/Trade/GetTradeHistory/46348559193224090/20261220/false',
   'https://cdn.tsetmc.com/api/Codal/GetFileAttachmentByTracingNo/13663']);
 });
});
