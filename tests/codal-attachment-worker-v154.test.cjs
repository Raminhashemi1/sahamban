'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

async function api() { return import('../server/worker-api.mjs'); }
const origin = 'https://raminhashemi1.github.io';
function env(limiter = { async limit() { return { success: true }; } }) {
  return { PWA_ORIGIN: origin, TSETMC_RATE_LIMITER: limiter };
}
function request(path, method = 'GET', requestOrigin = origin) {
  return new Request('https://worker.example' + path, {
    method,
    headers: {
      ...(requestOrigin ? { Origin: requestOrigin } : {}),
      'CF-Connecting-IP': '203.0.113.8'
    }
  });
}
function metadata() {
  return new Response(JSON.stringify({
    fileAttachment: [{ id: 8, rowOrder: 1, fileName: 'صورت مالی.pdf', fileExtension: 'pdf' }]
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
function fileBytes() { return new TextEncoder().encode('%PDF-1.7\nSAFE TEST FILE'); }

test('CODAL attachment routes require exact origin, GET and exact query parameters', async () => {
  const worker = (await api()).default;
  assert.equal((await worker.fetch(request('/api/v1/public/codal-attachments?tracingNo=123', 'GET', 'https://evil.invalid'), env())).status, 403);
  assert.equal((await worker.fetch(request('/api/v1/public/codal-attachments?tracingNo=1&tracingNo=2'), env())).status, 400);
  assert.equal((await worker.fetch(request('/api/v1/public/codal-attachment?tracingNo=1&rowOrder=0&host=evil.invalid'), env())).status, 400);
  assert.equal((await worker.fetch(request('/api/v1/public/codal-attachments?tracingNo=1', 'POST'), env())).status, 405);
  const preflight = await worker.fetch(new Request('https://worker.example/api/v1/public/codal-attachment', {
    method: 'OPTIONS', headers: { Origin: origin }
  }), env());
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'GET, OPTIONS');
});

test('attachment metadata route is rate limited and returns mirror provenance', async () => {
  const worker = (await api()).default;
  const denied = await worker.fetch(request('/api/v1/public/codal-attachments?tracingNo=1646290'), env({
    async limit(input) { assert.equal(input.key, 'codal:203.0.113.8'); return { success: false }; }
  }));
  assert.equal(denied.status, 429);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    assert.equal(url, 'https://cdn.tsetmc.com/api/Codal/GetFileAttachmentByTracingNo/1646290');
    return metadata();
  };
  try {
    const response = await worker.fetch(request('/api/v1/public/codal-attachments?tracingNo=1646290'), env());
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    const body = await response.json();
    assert.equal(body.source, 'TSETMC_CODAL_MIRROR');
    assert.equal(body.directCodal, false);
    assert.equal(body.originVerified, false);
    assert.equal(body.attachments[0].rowOrder, 1);
  } finally { globalThis.fetch = originalFetch; }
});

test('binary attachment route streams only validated PDF bytes with safe download headers', async () => {
  const worker = (await api()).default;
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push(url);
    if (url.endsWith('/GetFileAttachmentByTracingNo/1646290')) return metadata();
    assert.equal(url, 'https://cdn.tsetmc.com/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/1646290/1');
    return new Response(fileBytes(), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
  };
  try {
    const response = await worker.fetch(request('/api/v1/public/codal-attachment?tracingNo=1646290&rowOrder=1'), env());
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
    assert.equal(response.headers.get('Content-Type'), 'application/pdf');
    assert.match(response.headers.get('Content-Disposition'), /^attachment; filename\*=UTF-8''/);
    assert.equal(response.headers.get('X-Codal-Source'), 'TSETMC_CODAL_MIRROR');
    assert.equal(response.headers.get('X-Codal-Origin-Verified'), 'false');
    assert.equal(Buffer.from(await response.arrayBuffer()).toString().slice(0, 5), '%PDF-');
    assert.equal(calls.length, 2);
  } finally { globalThis.fetch = originalFetch; }
});

test('binary attachment route fails closed when row order is ambiguous', async () => {
  const worker = (await api()).default;
  const originalFetch = globalThis.fetch;
  let binaryRequested = false;
  globalThis.fetch = async url => {
    if (url.includes('GetFileAttachmentByTracingNo')) {
      return new Response(JSON.stringify({ fileAttachment: [
        { id: 8, rowOrder: 0, fileName: 'a.pdf', fileExtension: 'pdf' },
        { id: 9, rowOrder: 0, fileName: 'b.pdf', fileExtension: 'pdf' }
      ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    binaryRequested = true;
    return new Response(fileBytes());
  };
  try {
    const response = await worker.fetch(request('/api/v1/public/codal-attachment?tracingNo=1646290&rowOrder=0'), env());
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { error: 'AMBIGUOUS_ATTACHMENT_ROW_ORDER', matchCount: 2 });
    assert.equal(binaryRequested, false);
  } finally { globalThis.fetch = originalFetch; }
});
