'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const codal = require('../codal-disclosure-v137.js');

test('browser attachment metadata uses only the fixed Worker route and rejects unsafe tracing IDs', async () => {
  let called = 0;
  await assert.rejects(codal.listAttachments('0', { fetchImpl: async () => { called++; } }), /INVALID_TRACING_NO/);
  assert.equal(called, 0);
  const result = await codal.listAttachments('۱۶۴۶۲۹۰', {
    fetchImpl: async (url, options) => {
      called++;
      assert.match(url, /^https:\/\/sahamban-pro-pilot\.rhashemi284\.workers\.dev\/api\/v1\/public\/codal-attachments\?/);
      assert.equal(new URL(url).searchParams.get('tracingNo'), '1646290');
      assert.equal(options.method, 'GET');
      assert.equal(options.cache, 'no-store');
      assert.equal(options.redirect, 'error');
      return new Response(JSON.stringify({
        source: 'TSETMC_CODAL_MIRROR', directCodal: false, originVerified: false,
        tracingNo: '1646290',
        attachments: [{ id: '1', rowOrder: 0, fileName: 'گزارش.pdf', fileExtension: 'pdf', supported: true, ambiguousRowOrder: false }]
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
  });
  assert.equal(called, 1);
  assert.equal(result.source, 'TSETMC_CODAL_MIRROR');
  assert.equal(result.directCodal, false);
  assert.equal(result.originVerified, false);
  assert.equal(result.attachments[0].rowOrder, 0);
});

test('browser attachment metadata rejects missing provenance and malformed rows', async () => {
  await assert.rejects(codal.listAttachments('123', {
    fetchImpl: async () => new Response(JSON.stringify({
      source: 'CODAL_DIRECT', directCodal: true, originVerified: true, tracingNo: '123', attachments: []
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }), /INVALID_ATTACHMENT_METADATA/);
  await assert.rejects(codal.listAttachments('123', {
    fetchImpl: async () => new Response(JSON.stringify({
      source: 'TSETMC_CODAL_MIRROR', directCodal: false, originVerified: false, tracingNo: '123',
      attachments: [{ rowOrder: -1, fileName: 'bad.pdf', fileExtension: 'pdf', ambiguousRowOrder: false }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }), /INVALID_ATTACHMENT_METADATA/);
});

test('browser binary download requires mirror provenance, safe filename and known file MIME', async () => {
  let called = 0;
  const result = await codal.downloadAttachment('1646290', 0, {
    fetchImpl: async (url, options) => {
      called++;
      assert.match(url, /^https:\/\/sahamban-pro-pilot\.rhashemi284\.workers\.dev\/api\/v1\/public\/codal-attachment\?/);
      const parsed = new URL(url);
      assert.equal(parsed.searchParams.get('tracingNo'), '1646290');
      assert.equal(parsed.searchParams.get('rowOrder'), '0');
      assert.equal(options.method, 'GET');
      return new Response(new TextEncoder().encode('%PDF-1.7\nfixture'), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': "attachment; filename*=UTF-8''%DA%AF%D8%B2%D8%A7%D8%B1%D8%B4.pdf",
          'X-Codal-Source': 'TSETMC_CODAL_MIRROR',
          'X-Codal-Origin-Verified': 'false'
        }
      });
    }
  });
  assert.equal(called, 1);
  assert.equal(result.fileName, 'گزارش.pdf');
  assert.equal(result.contentType, 'application/pdf');
  assert.equal(result.source, 'TSETMC_CODAL_MIRROR');
  assert.equal(result.originVerified, false);
  assert.equal(result.blob.size > 0, true);
});

test('browser binary download rejects missing mirror provenance, bad MIME and unsafe filenames', async () => {
  const headers = {
    'Content-Type': 'application/pdf',
    'Content-Disposition': "attachment; filename*=UTF-8''%2Fetc%2Fpasswd.pdf",
    'X-Codal-Source': 'TSETMC_CODAL_MIRROR',
    'X-Codal-Origin-Verified': 'false'
  };
  await assert.rejects(codal.downloadAttachment('123', 0, {
    fetchImpl: async () => new Response('%PDF-1.7', { status: 200, headers: { ...headers, 'X-Codal-Source': 'CODAL_DIRECT' } })
  }), /UNVERIFIED_ATTACHMENT_HEADERS/);
  await assert.rejects(codal.downloadAttachment('123', 0, {
    fetchImpl: async () => new Response('bad', { status: 200, headers: { ...headers, 'Content-Type': 'text/html' } })
  }), /UNSUPPORTED_ATTACHMENT_CONTENT_TYPE/);
  await assert.rejects(codal.downloadAttachment('123', 0, {
    fetchImpl: async () => new Response('%PDF-1.7', { status: 200, headers })
  }), /INVALID_ATTACHMENT_FILENAME/);
});
