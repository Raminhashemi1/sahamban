'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  validTracingNo, validRowOrder, safeFileName, normalizeAttachments, detectFile,
  proxyCodalAttachments, proxyCodalAttachment
} = require('../server/codal-attachments-api.mjs');

function json(body, status = 200, headers = { 'Content-Type': 'application/json' }) {
  return new Response(JSON.stringify(body), { status, headers });
}
function pdf() { return new TextEncoder().encode('%PDF-1.7\nCODAL TEST FIXTURE'); }

test('tracing numbers and attachment row orders are strictly validated', () => {
  for (const value of ['1', '1646290', '12345678901234567890']) assert.equal(validTracingNo(value), true);
  for (const value of ['', '0', '-1', '1.2', '1/2', 'x'.repeat(21), 123]) assert.equal(validTracingNo(value), false);
  for (const value of [0, '0', 1, '12', 999999]) assert.equal(validRowOrder(value), true);
  for (const value of [-1, '-1', '1.2', '1000000', 1.5, null, '']) assert.equal(validRowOrder(value), false);
});

test('attachment metadata is normalized, filename-safe and duplicate row orders are marked ambiguous', () => {
  const rows = normalizeAttachments([
    { id: 693628, rowOrder: 0, fileName: '"گزارش تفسیری.pdf"', fileExtension: 'pdf' },
    { id: 693629, rowOrder: 0, fileName: 'نسخه نهایی افشا.pdf', fileExtension: 'pdf' },
    { id: 3, rowOrder: 1, fileName: '../../escape.xlsx', fileExtension: 'xlsx' },
    { id: 4, rowOrder: 2, fileName: 'ignored.exe', fileExtension: 'exe' },
    { id: 5, rowOrder: -1, fileName: 'bad.pdf', fileExtension: 'pdf' }
  ]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].ambiguousRowOrder, true);
  assert.equal(rows[1].ambiguousRowOrder, true);
  assert.equal(rows[2].ambiguousRowOrder, false);
  assert.equal(rows[2].fileName, 'escape.xlsx');
  assert.equal(rows[0].fileName.endsWith('.pdf'), true);
  assert.equal(safeFileName('../../x.pdf', 'pdf'), 'x.pdf');
  assert.equal(safeFileName('"گزارش.pdf"', 'pdf'), 'گزارش.pdf');
});

test('metadata lookup uses the fixed TSETMC route and labels mirror provenance', async () => {
  let called = 0;
  const result = await proxyCodalAttachments('1646290', async (url, options) => {
    called++;
    assert.equal(url, 'https://cdn.tsetmc.com/api/Codal/GetFileAttachmentByTracingNo/1646290');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    assert.match(options.headers['User-Agent'], /^Mozilla\//);
    return json({ fileAttachment: [
      { id: 693628, rowOrder: 0, fileName: '"report.pdf"', fileExtension: 'pdf' },
      { id: 693629, rowOrder: 1, fileName: 'financial.xlsx', fileExtension: 'xlsx' }
    ] });
  });
  assert.equal(called, 1);
  assert.equal(result.status, 200);
  assert.equal(result.body.source, 'TSETMC_CODAL_MIRROR');
  assert.equal(result.body.directCodal, false);
  assert.equal(result.body.originVerified, false);
  assert.equal(result.body.attachments.length, 2);
  assert.equal(result.body.attachments[0].fileName, 'report.pdf');
});

test('invalid tracing number is rejected before any upstream request', async () => {
  let called = false;
  const result = await proxyCodalAttachments('0', async () => { called = true; });
  assert.equal(result.status, 400);
  assert.equal(result.body.error, 'INVALID_TRACING_NO');
  assert.equal(called, false);
});

test('metadata lookup retries the fixed secondary mirror after a transient 500', async () => {
  const urls = [];
  const result = await proxyCodalAttachments('1646290', async url => {
    urls.push(url);
    if (urls.length === 1) return new Response('upstream failure', { status: 500 });
    return json({ fileAttachment: [{ id: 1, rowOrder: 2, fileName: 'report.pdf', fileExtension: 'pdf' }] });
  });
  assert.equal(result.status, 200);
  assert.match(urls[0], /^https:\/\/cdn\.tsetmc\.com\//);
  assert.match(urls[1], /^https:\/\/cdn10\.tsetmc\.com\//);
});

test('metadata lookup retries the primary mirror after both mirror network attempts fail', async () => {
  const urls = [];
  const result = await proxyCodalAttachments('1646290', async url => {
    urls.push(url);
    if (urls.length === 1) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } });
    if (urls.length === 2) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
    return json({ fileAttachment: [{ id: 1, rowOrder: 2, fileName: 'report.pdf', fileExtension: 'pdf' }] });
  });
  assert.equal(result.status, 200);
  assert.match(urls[0], /^https:\/\/cdn\.tsetmc\.com\//);
  assert.match(urls[1], /^https:\/\/cdn10\.tsetmc\.com\//);
  assert.match(urls[2], /^https:\/\/cdn\.tsetmc\.com\//);
});

test('download resolves a unique row order, validates PDF bytes and preserves mirror provenance', async () => {
  const calls = [];
  const result = await proxyCodalAttachment('1646290', '1', async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/GetFileAttachmentByTracingNo/1646290')) {
      return json({ fileAttachment: [{ id: 1, rowOrder: 1, fileName: 'original.pdf', fileExtension: 'pdf' }] });
    }
    assert.equal(url, 'https://cdn.tsetmc.com/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/1646290/1');
    return new Response(pdf(), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
  });
  assert.equal(result.status, 200);
  assert.equal(result.fileName, 'original.pdf');
  assert.equal(result.contentType, 'application/pdf');
  assert.equal(result.source, 'TSETMC_CODAL_MIRROR');
  assert.equal(result.originVerified, false);
  assert.equal(Buffer.from(result.bytes).toString().slice(0, 5), '%PDF-');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.headers.Accept, '*/*');
});

test('ambiguous duplicate row orders are blocked rather than downloading the wrong attachment', async () => {
  let downloadCalled = false;
  const result = await proxyCodalAttachment('1646290', 0, async url => {
    if (url.includes('GetFileAttachmentByTracingNo')) {
      return json({ fileAttachment: [
        { id: 693628, rowOrder: 0, fileName: 'management.pdf', fileExtension: 'pdf' },
        { id: 693629, rowOrder: 0, fileName: 'final.pdf', fileExtension: 'pdf' }
      ] });
    }
    downloadCalled = true;
    return new Response(pdf());
  });
  assert.equal(result.status, 409);
  assert.equal(result.body.error, 'AMBIGUOUS_ATTACHMENT_ROW_ORDER');
  assert.equal(downloadCalled, false);
});

test('file signature mismatch is rejected and no bytes are returned', async () => {
  const result = await proxyCodalAttachment('1646290', 0, async url => {
    if (url.includes('GetFileAttachmentByTracingNo'))
      return json({ fileAttachment: [{ id: 1, rowOrder: 0, fileName: 'report.pdf', fileExtension: 'pdf' }] });
    return new Response('<html>not a PDF</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
  });
  assert.equal(result.status, 502);
  assert.equal(result.body.error, 'UPSTREAM_NOT_A_FILE');
});

test('PDF, XLS and XLSX magic bytes are distinguished', () => {
  assert.equal(detectFile(pdf()).extension, 'pdf');
  assert.equal(detectFile(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])).extension, 'xls');
  assert.equal(detectFile(Uint8Array.from([0x50, 0x4b, 0x03, 0x04])).extension, 'xlsx');
  assert.equal(detectFile(new TextEncoder().encode('<html>')), null);
});
