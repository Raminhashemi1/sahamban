import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  captureRegistrationNotice,
  buildExpectedUpstreamSearchUrl
} = require('../tests/codal-iran-relay-registration-notice-capture-v1.cjs');

const APP = 'sahamban-codal-relay-test';
const TOKEN = 'registration-relay-test-token-0123456789-abcdef';
const PDF = Buffer.from('%PDF-1.7\nregistration-notice-fixture\n', 'ascii');
const PDF_SHA = crypto.createHash('sha256').update(PDF).digest('hex');

function searchHeaders(tracingNo) {
  return {
    'content-type': 'application/json; charset=utf-8',
    'x-sahamban-relay-transport': 'iran',
    'x-sahamban-relay-source': 'CODAL_DIRECT',
    'x-sahamban-relay-upstream-status': '200',
    'x-sahamban-relay-upstream-url': buildExpectedUpstreamSearchUrl(tracingNo).href
  };
}
function letter(tracingNo, overrides = {}) {
  const base = tracingNo === '944069'
    ? {
        Symbol: 'فولاد',
        TracingNo: '944069',
        Title: 'اطلاع رسانی در خصوص علت تاخیر در ثبت افزایش سرمایه',
        PublishDateTime: '1401/07/16 09:06:30',
        LetterSerial: 'DELAY-SERIAL',
        LetterType: 58,
        HasPDFReport: false
      }
    : {
        Symbol: 'فولاد',
        TracingNo: '948692',
        Title: 'آگهی ثبت افزایش سرمایه',
        PublishDateTime: '1401/07/30 12:00:00',
        LetterSerial: 'REG+SERIAL/ABC==',
        LetterType: 58,
        HasPDFReport: true
      };
  return { ...base, ...overrides };
}
function fixtureFetch({ registrationOverrides = {}, documentHeaders = {}, documentBytes = PDF } = {}) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    const requestUrl = new URL(url);
    calls.push({ url: requestUrl, options });
    if (requestUrl.pathname === '/v1/codal/search') {
      const tracingNo = requestUrl.searchParams.get('tracingNo');
      assert.equal(requestUrl.searchParams.get('symbol'), 'فولاد');
      assert.equal(requestUrl.searchParams.get('fromDate'), '1401/07/01');
      assert.equal(requestUrl.searchParams.get('toDate'), '1401/07/30');
      const record = tracingNo === '948692'
        ? letter(tracingNo, registrationOverrides)
        : letter(tracingNo);
      if (registrationOverrides.omitLetterSerial) delete record.LetterSerial;
      if (registrationOverrides.omitLetterType) delete record.LetterType;
      return new Response(JSON.stringify({ Total: 1, Page: 1, Letters: [record] }), {
        status: 200,
        headers: searchHeaders(tracingNo)
      });
    }
    if (requestUrl.pathname === '/v1/codal/document') {
      const sourceUrl = requestUrl.searchParams.get('url');
      assert.ok(sourceUrl);
      const source = new URL(sourceUrl);
      assert.equal(source.hostname, 'codal.ir');
      assert.equal(source.pathname, '/DownloadFile.aspx');
      assert.equal(source.searchParams.get('ft'), '1005');
      assert.equal(source.searchParams.get('hs'), 'REG+SERIAL/ABC==');
      assert.equal(source.searchParams.get('let'), '58');
      return new Response(documentBytes, {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'x-sahamban-relay-transport': 'iran',
          'x-sahamban-relay-source': 'CODAL_DIRECT',
          'x-sahamban-relay-upstream-status': '200',
          'x-sahamban-relay-upstream-url': sourceUrl,
          'x-sahamban-relay-document-format': 'PDF',
          'x-sahamban-relay-document-sha256': PDF_SHA,
          ...documentHeaders
        }
      });
    }
    throw new Error('unexpected relay path ' + requestUrl.pathname);
  };
  return { fetchImpl, calls };
}

test('captures exact 944069 delay metadata and the 948692 registration PDF with provenance and hash', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codal-reg-notice-'));
  const outputDir = path.join(dir, 'pdf');
  const reportPath = path.join(dir, 'capture.json');
  const { fetchImpl, calls } = fixtureFetch();
  try {
    const result = await captureRegistrationNotice({
      appName: APP,
      token: TOKEN,
      fetchImpl,
      outputDir,
      reportPath
    });
    assert.equal(result.status, 'REGISTRATION_NOTICE_PDF_CAPTURED');
    assert.deepEqual(result.searches.map(item => item.tracingNo), ['944069', '948692']);
    assert.equal(result.searches[0].role, 'capital_increase_delay_notice');
    assert.equal(result.searches[0].publishDateTime, '1401/07/16 09:06:30');
    assert.equal(result.registrationNotice.tracingNo, '948692');
    assert.equal(result.registrationNotice.publishDateTime, '1401/07/30 12:00:00');
    assert.equal(result.registrationNoticePdf.fileName, 'codal-948692-registration-notice.pdf');
    assert.equal(result.registrationNoticePdf.sha256, PDF_SHA);
    assert.equal(result.registrationNoticePdf.byteCount, PDF.length);
    assert.equal(result.exactLegalRegistrationDateExtracted, false);
    assert.equal(result.legalRegistrationDateVerified, false);
    assert.equal(result.effectiveExDateVerified, false);
    assert.equal(calls.length, 3);
    const saved = fs.readFileSync(path.join(outputDir, 'codal-948692-registration-notice.pdf'));
    assert.deepEqual(saved, PDF);
    const persisted = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    assert.equal(persisted.registrationNoticePdf.sha256, PDF_SHA);
    assert.equal(Object.hasOwn(persisted.registrationNoticePdf, 'bytes'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fails closed if the exact registration tracing number returns a different title', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codal-reg-notice-title-'));
  const { fetchImpl, calls } = fixtureFetch({
    registrationOverrides: { Title: 'گزارش فعالیت ماهانه' }
  });
  try {
    await assert.rejects(() => captureRegistrationNotice({
      appName: APP,
      token: TOKEN,
      fetchImpl,
      outputDir: path.join(dir, 'pdf'),
      reportPath: path.join(dir, 'capture.json')
    }), /CODAL_REGISTRATION_NOTICE_METADATA_MISSING/);
    assert.equal(calls.filter(call => call.url.pathname === '/v1/codal/document').length, 0);
    const persisted = JSON.parse(fs.readFileSync(path.join(dir, 'capture.json'), 'utf8'));
    assert.equal(persisted.status, 'INCOMPLETE');
    assert.equal(persisted.error, 'CODAL_REGISTRATION_NOTICE_METADATA_MISSING');
    assert.equal(persisted.registrationNotice, null);
    assert.equal(persisted.searchCoverageComplete, false);
    assert.ok(persisted.searchFailures.some(failure => failure.tracingNo === '948692' && failure.status === 'SEARCH_FAILED' && failure.error === 'CODAL_TRACING_NUMBER_TITLE_MISMATCH'));
    assert.equal(persisted.registrationNoticePdf, null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fails closed if the registration search omits LetterSerial or LetterType', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codal-reg-notice-serial-'));
  const { fetchImpl, calls } = fixtureFetch({
    registrationOverrides: { omitLetterSerial: true, omitLetterType: true }
  });
  try {
    await assert.rejects(() => captureRegistrationNotice({
      appName: APP,
      token: TOKEN,
      fetchImpl,
      outputDir: path.join(dir, 'pdf'),
      reportPath: path.join(dir, 'capture.json')
    }), /CODAL_REGISTRATION_LETTER_SERIAL_OR_TYPE_MISSING/);
    assert.equal(calls.filter(call => call.url.pathname === '/v1/codal/document').length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('rejects a registration PDF with a bad signature even when relay provenance is valid', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codal-reg-notice-signature-'));
  const badBytes = Buffer.from('not a pdf');
  const { fetchImpl } = fixtureFetch({ documentBytes: badBytes });
  try {
    await assert.rejects(() => captureRegistrationNotice({
      appName: APP,
      token: TOKEN,
      fetchImpl,
      outputDir: path.join(dir, 'pdf'),
      reportPath: path.join(dir, 'capture.json')
    }), /CODAL_REGISTRATION_PDF_SIGNATURE_INVALID/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
