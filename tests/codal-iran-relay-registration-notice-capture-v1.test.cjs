'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  TARGETS,
  SEARCH_WINDOW,
  normalizeFa,
  normalizeLetter,
  buildSearchRelayUrl,
  buildExpectedUpstreamSearchUrl,
  buildOfficialPdfUrl,
  captureOfficialDocument,
  captureOfficialPdf,
  captureRegistrationNotice
} = require('./codal-iran-relay-registration-notice-capture-v1.cjs');

const TOKEN = 'test-relay-token-0123456789-abcdef';
const PDF = Buffer.from('%PDF-1.7 official registration notice fixture');
const PDF_SHA = crypto.createHash('sha256').update(PDF).digest('hex');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'codal-registration-notice-'));
}

function letterFor(tracingNo, overrides = {}) {
  const target = TARGETS.find(item => item.tracingNo === tracingNo);
  return {
    TracingNo: tracingNo,
    Symbol: 'فولاد',
    Title: target.titleIncludes + ' شرکت فولاد مبارکه اصفهان',
    LetterSerial: tracingNo === '948692' ? 'c2VyaWFsOTQ4Njky' : 'c2VyaWFsOTQ0MDY5',
    LetterType: 58,
    PublishDateTime: '1401/07/20 12:00:00',
    HasPDFReport: 1,
    ...overrides
  };
}

function searchResponse(tracingNo, overrides = {}) {
  const upstream = buildExpectedUpstreamSearchUrl(tracingNo).href;
  const body = JSON.stringify({ Total: 1, Letters: [letterFor(tracingNo, overrides.letter || {})] });
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-sahamban-relay-transport': 'iran',
      'x-sahamban-relay-source': 'CODAL_DIRECT',
      'x-sahamban-relay-upstream-status': '200',
      'x-sahamban-relay-upstream-url': overrides.upstreamUrl || upstream
    }
  });
}

function pdfResponse(sourceUrl, overrides = {}) {
  return new Response(PDF, {
    status: 200,
    headers: {
      'content-type': 'application/pdf',
      'x-sahamban-relay-transport': 'iran',
      'x-sahamban-relay-source': 'CODAL_DIRECT',
      'x-sahamban-relay-upstream-status': '200',
      'x-sahamban-relay-upstream-url': sourceUrl,
      'x-sahamban-relay-document-format': 'PDF',
      'x-sahamban-relay-document-sha256': PDF_SHA,
      ...overrides
    }
  });
}

test('fixed targets and Jalali search window are bounded to the two 1401 registration chronology filings', () => {
  assert.deepEqual(TARGETS.map(x => x.tracingNo), ['944069', '948692']);
  assert.equal(SEARCH_WINDOW.fromDate, '1401/07/01');
  assert.equal(SEARCH_WINDOW.toDate, '1401/07/30');
  assert.equal(TARGETS[0].capturePdf, false);
  assert.equal(TARGETS[1].capturePdf, true);
});

test('Persian title normalization and numeric HasPDFReport values are handled correctly', () => {
  assert.equal(normalizeFa('تصمیمات مجمع كيان يزد'), 'تصمیمات مجمع کیان یزد');
  assert.ok(normalizeFa('اطلاع‌رسانی در خصوص علت تأخیر در ثبت افزایش سرمایه').includes(normalizeFa(TARGETS[0].titleIncludes)));
  assert.equal(normalizeFa('آگهی ثبت افزایش سرمایه'), normalizeFa(TARGETS[1].titleIncludes));
  const letter = normalizeLetter({
    TracingNo: '948692',
    Symbol: 'فولاد',
    Title: 'آگهی ثبت افزایش سرمایه',
    LetterSerial: 'c2VyaWFsOTQ4Njky',
    LetterType: 58,
    HasPDFReport: 1
  });
  assert.equal(letter.hasPdf, true);
  assert.equal(normalizeLetter({ TracingNo: '948692', HasPDFReport: 0 }).hasPdf, false);
});

test('builds exact relay and official upstream URLs with fixed dates and tracing number', () => {
  const relay = buildSearchRelayUrl('https://sahamban-codal-relay.liara.run', '948692');
  assert.equal(relay.hostname, 'sahamban-codal-relay.liara.run');
  assert.equal(relay.searchParams.get('tracingNo'), '948692');
  assert.equal(relay.searchParams.get('fromDate'), SEARCH_WINDOW.fromDate);
  assert.equal(relay.searchParams.get('toDate'), SEARCH_WINDOW.toDate);
  const upstream = buildExpectedUpstreamSearchUrl('948692');
  assert.equal(upstream.hostname, 'search.codal.ir');
  assert.equal(upstream.pathname, '/api/search/v2/q');
  assert.equal(upstream.searchParams.get('TracingNo'), '948692');
  assert.equal(upstream.searchParams.get('Symbol'), 'فولاد');
  assert.throws(() => buildOfficialPdfUrl({ letterSerial: null, letterType: 58 }), /LETTER_SERIAL_OR_TYPE_MISSING/);
});

test('accepts documented HasPdf/PdfUrl response shape without guessing standalone serial or type', async () => {
  const dir = tempDir();
  try {
    let calls = 0;
    const relative = 'DownloadFile.aspx?hs=REG%2BSERIAL%2FABC%3D%3D&ft=1005&let=58';
    const report = await captureRegistrationNotice({
      appName: 'sahamban-codal-relay', token: TOKEN,
      outputDir: path.join(dir, 'pdfs'), reportPath: path.join(dir, 'capture.json'),
      fetchImpl: async requestUrl => {
        const url = new URL(requestUrl);
        if (url.pathname === '/v1/codal/search') {
          return searchResponse(url.searchParams.get('tracingNo'), { letter: {
            LetterSerial: undefined, LetterType: undefined, HasPDFReport: undefined,
            HasPdf: true, PdfUrl: relative
          } });
        }
        calls++;
        const source = url.searchParams.get('url');
        assert.equal(source, 'https://codal.ir/' + relative);
        return pdfResponse(source);
      }
    });
    assert.equal(calls, 1);
    assert.equal(report.status, 'REGISTRATION_NOTICE_PDF_CAPTURED');
    assert.equal(report.registrationNoticePdf.sha256, PDF_SHA);
    assert.equal(report.legalRegistrationDateVerified, false);
    assert.equal(report.adjustmentAllowed, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('rejects conflicting PDF flags, off-host URLs, duplicate parameters and conflicting serials', () => {
  assert.equal(normalizeLetter({ HasPdf: true, HasPDFReport: false }).hasPdf, null);
  const good = 'https://codal.ir/DownloadFile.aspx?hs=abc&ft=1005&let=58';
  for (const pdfUrl of [
    good.replace('codal.ir', 'example.com'), good + '&hs=other',
    good.replace('ft=1005', 'ft=1'), good.replace('let=58', 'let=0'),
    good.replace('hs=abc', 'hs='), good + '&extra=x'
  ]) {
    assert.throws(() => buildOfficialPdfUrl({ pdfUrl }), /PDF_URL_INVALID/);
  }
  assert.throws(() => buildOfficialPdfUrl({ pdfUrl: good, letterSerial: 'other', letterType: 58 }), /METADATA_CONFLICT/);
  assert.throws(() => buildOfficialPdfUrl({ pdfUrl: good, letterSerial: 'abc', letterType: 20 }), /METADATA_CONFLICT/);
});

test('captures a PDF whose header is valid but begins within the first 1024 bytes', async () => {
  const sourceUrl = 'https://codal.ir/Reports/DownloadFile.aspx?id=ABCDEFGH';
  const bytes = Buffer.concat([Buffer.alloc(64, 0x20), PDF]);
  const digest = crypto.createHash('sha256').update(bytes).digest('hex');
  const captured = await captureOfficialPdf({
    root: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    sourceUrl,
    timeoutMs: 1000,
    fetchImpl: async requestUrl => {
      const relayUrl = new URL(requestUrl);
      assert.equal(relayUrl.pathname, '/v1/codal/document');
      assert.equal(relayUrl.searchParams.get('url'), sourceUrl);
      return new Response(bytes, { status: 200, headers: {
        'content-type': 'application/pdf',
        'x-sahamban-relay-transport': 'iran',
        'x-sahamban-relay-source': 'CODAL_DIRECT',
        'x-sahamban-relay-upstream-status': '200',
        'x-sahamban-relay-upstream-url': sourceUrl,
        'x-sahamban-relay-document-format': 'PDF',
        'x-sahamban-relay-document-sha256': digest
      }});
    }
  });
  assert.equal(captured.byteCount, bytes.length);
  assert.equal(captured.sha256, digest);
  assert.deepEqual(captured.bytes, bytes);
});

test('captures official JPEG scan attachments only after relay provenance and SHA-256 checks', async () => {
  const sourceUrl = 'https://codal.ir/Reports/DownloadFile.aspx?id=ABCDEFGH';
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00]);
  const digest = crypto.createHash('sha256').update(bytes).digest('hex');
  const captured = await captureOfficialDocument({
    root: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    sourceUrl,
    timeoutMs: 1000,
    fetchImpl: async requestUrl => {
      const relayUrl = new URL(requestUrl);
      assert.equal(relayUrl.pathname, '/v1/codal/document');
      assert.equal(relayUrl.searchParams.get('url'), sourceUrl);
      return new Response(bytes, { status: 200, headers: {
        'content-type': 'image/jpeg',
        'x-sahamban-relay-transport': 'iran',
        'x-sahamban-relay-source': 'CODAL_DIRECT',
        'x-sahamban-relay-upstream-status': '200',
        'x-sahamban-relay-upstream-url': sourceUrl,
        'x-sahamban-relay-document-format': 'JPEG',
        'x-sahamban-relay-document-sha256': digest
      }});
    }
  });
  assert.equal(captured.format, 'JPEG');
  assert.equal(captured.contentType, 'image/jpeg');
  assert.equal(captured.byteCount, bytes.length);
  assert.equal(captured.sha256, digest);
  assert.deepEqual(captured.bytes, bytes);
  await assert.rejects(() => captureOfficialPdf({
    root: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    sourceUrl,
    timeoutMs: 1000,
    fetchImpl: async () => new Response(bytes, { status: 200, headers: {
      'content-type': 'image/jpeg',
      'x-sahamban-relay-transport': 'iran',
      'x-sahamban-relay-source': 'CODAL_DIRECT',
      'x-sahamban-relay-upstream-status': '200',
      'x-sahamban-relay-upstream-url': sourceUrl,
      'x-sahamban-relay-document-format': 'JPEG',
      'x-sahamban-relay-document-sha256': digest
    }})
  }), /CODAL_REGISTRATION_PDF_FORMAT_UNVERIFIED/);
});

test('maps transient relay fetch failures to bounded retryable codes without exposing raw exceptions', async () => {
  const args = {
    root: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    sourceUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=ABCDEFGH',
    timeoutMs: 1000,
    fetchImpl: async () => { throw new TypeError('fetch failed at https://private.invalid/path'); }
  };
  await assert.rejects(() => captureOfficialDocument(args), error => {
    assert.equal(error.message, 'CODAL_DOCUMENT_NETWORK_ERROR');
    assert.equal(error.retryable, true);
    assert.ok(!error.message.includes('private.invalid'));
    return true;
  });
  await assert.rejects(() => captureOfficialDocument({
    ...args,
    fetchImpl: async () => { const error = new Error('timeout details'); error.name = 'TimeoutError'; throw error; }
  }), error => {
    assert.equal(error.message, 'CODAL_DOCUMENT_TIMEOUT');
    assert.equal(error.retryable, true);
    return true;
  });
});

test('captures bounded format diagnostics without retrying a permanent unknown file type', async () => {
  const sourceUrl = 'https://codal.ir/Reports/DownloadFile.aspx?id=ABCDEFGH';
  const errorBody = {
    error: 'CODAL_DOCUMENT_FORMAT_UNRECOGNIZED',
    diagnostic: {
      upstreamContentType: 'application/octet-stream',
      byteCount: 19,
      signatureHex: '255044462d6e6f742d612d706466'
    }
  };
  await assert.rejects(() => captureOfficialPdf({
    root: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    sourceUrl,
    timeoutMs: 1000,
    fetchImpl: async () => new Response(JSON.stringify(errorBody), {
      status: 502, headers: { 'content-type': 'application/json' }
    })
  }), error => {
    assert.match(error.message, /CODAL_DOCUMENT_FORMAT_UNRECOGNIZED/);
    assert.deepEqual(error.diagnostic, errorBody.diagnostic);
    assert.equal(error.retryable, false);
    return true;
  });
});

test('captures exact CODAL metadata and one PDF only after upstream provenance and SHA-256 checks', async () => {
  const dir = tempDir();
  try {
    const requests = [];
    const report = await captureRegistrationNotice({
      appName: 'sahamban-codal-relay',
      token: TOKEN,
      outputDir: path.join(dir, 'pdfs'),
      reportPath: path.join(dir, 'capture.json'),
      timeoutMs: 1000,
      fetchImpl: async requestUrl => {
        const url = new URL(requestUrl);
        requests.push(url);
        if (url.pathname === '/v1/codal/search') {
          const tracingNo = url.searchParams.get('tracingNo');
          assert.equal(url.searchParams.get('fromDate'), '1401/07/01');
          assert.equal(url.searchParams.get('toDate'), '1401/07/30');
          return searchResponse(tracingNo);
        }
        if (url.pathname === '/v1/codal/document') {
          const sourceUrl = url.searchParams.get('url');
          const official = new URL(sourceUrl);
          assert.equal(official.hostname, 'codal.ir');
          assert.equal(official.pathname, '/DownloadFile.aspx');
          assert.equal(official.searchParams.get('ft'), '1005');
          assert.equal(official.searchParams.get('hs'), 'c2VyaWFsOTQ4Njky');
          assert.equal(official.searchParams.get('let'), '58');
          return pdfResponse(sourceUrl);
        }
        throw new Error('unexpected relay route');
      }
    });
    assert.equal(requests.length, 3);
    assert.deepEqual(report.searches.map(x => x.tracingNo), ['944069', '948692']);
    assert.equal(report.searchCoverageComplete, true);
    assert.equal(report.searchFailures.length, 0);
    assert.equal(report.registrationNotice.tracingNo, '948692');
    assert.equal(report.registrationNotice.status, 'OFFICIAL_CODAL_SEARCH_METADATA_CAPTURED');
    assert.equal(report.registrationNotice.hasPdf, true);
    assert.equal(report.registrationNoticePdf.byteCount, PDF.length);
    assert.equal(report.registrationNoticePdf.sha256, PDF_SHA);
    assert.equal(report.registrationNoticePdf.reportedSha256Matches, true);
    assert.equal(report.exactLegalRegistrationDateExtracted, false);
    assert.equal(report.legalRegistrationDateVerified, false);
    assert.equal(report.effectiveExDateVerified, false);
    assert.equal(report.adjustmentAllowed, false);
    assert.equal(report.totalReturnApproved, false);
    const saved = fs.readFileSync(path.join(dir, 'pdfs', 'codal-948692-registration-notice.pdf'));
    assert.deepEqual(saved, PDF);
    assert.equal(fs.readFileSync(path.join(dir, 'capture.json'), 'utf8').includes(TOKEN), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a failed delay-notice search does not prevent capture of the exact registration notice', async () => {
  const dir = tempDir();
  try {
    let documentCalls = 0;
    const report = await captureRegistrationNotice({
      appName: 'sahamban-codal-relay',
      token: TOKEN,
      outputDir: path.join(dir, 'pdfs'),
      reportPath: path.join(dir, 'capture.json'),
      timeoutMs: 1000,
      fetchImpl: async requestUrl => {
        const url = new URL(requestUrl);
        if (url.pathname === '/v1/codal/search') {
          const tracingNo = url.searchParams.get('tracingNo');
          if (tracingNo === '944069') {
            return searchResponse(tracingNo, { letter: { Title: 'عنوان نامرتبط' } });
          }
          return searchResponse(tracingNo);
        }
        if (url.pathname === '/v1/codal/document') {
          documentCalls++;
          return pdfResponse(url.searchParams.get('url'));
        }
        throw new Error('unexpected relay route');
      }
    });
    assert.equal(documentCalls, 1);
    assert.equal(report.searchCoverageComplete, false);
    assert.equal(report.searchFailures.length, 1);
    assert.equal(report.searches[0].status, 'SEARCH_FAILED');
    assert.equal(report.searches[0].tracingNo, '944069');
    assert.equal(report.registrationNotice.tracingNo, '948692');
    assert.equal(report.status, 'REGISTRATION_NOTICE_PDF_CAPTURED');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('registration search failure writes an incomplete manifest and never requests a PDF', async () => {
  const dir = tempDir();
  try {
    let documentCalls = 0;
    await assert.rejects(
      captureRegistrationNotice({
        appName: 'sahamban-codal-relay',
        token: TOKEN,
        outputDir: path.join(dir, 'pdfs'),
        reportPath: path.join(dir, 'capture.json'),
        timeoutMs: 1000,
        fetchImpl: async requestUrl => {
          const url = new URL(requestUrl);
          if (url.pathname === '/v1/codal/search') {
            const tracingNo = url.searchParams.get('tracingNo');
            return searchResponse(tracingNo, {
              letter: tracingNo === '948692' ? { Title: 'عنوان نامرتبط' } : {}
            });
          }
          if (url.pathname === '/v1/codal/document') {
            documentCalls++;
            return pdfResponse(url.searchParams.get('url'));
          }
          throw new Error('unexpected relay route');
        }
      }),
      /CODAL_REGISTRATION_NOTICE_METADATA_MISSING/
    );
    assert.equal(documentCalls, 0);
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'capture.json'), 'utf8'));
    assert.equal(manifest.status, 'INCOMPLETE');
    assert.equal(manifest.registrationNotice, null);
    assert.equal(manifest.searchCoverageComplete, false);
    assert.equal(manifest.error, 'CODAL_REGISTRATION_NOTICE_METADATA_MISSING');
    assert.equal(fs.readdirSync(path.join(dir, 'pdfs')).length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PDF provenance or SHA mismatch fails closed without saving the notice', async () => {
  for (const mode of ['provenance', 'sha']) {
    const dir = tempDir();
    try {
      await assert.rejects(
        captureRegistrationNotice({
          appName: 'sahamban-codal-relay',
          token: TOKEN,
          outputDir: path.join(dir, 'pdfs'),
          reportPath: path.join(dir, 'capture.json'),
          timeoutMs: 1000,
          fetchImpl: async requestUrl => {
            const url = new URL(requestUrl);
            if (url.pathname === '/v1/codal/search') {
              return searchResponse(url.searchParams.get('tracingNo'));
            }
            const overrides = mode === 'provenance'
              ? { 'x-sahamban-relay-transport': 'unknown' }
              : { 'x-sahamban-relay-document-sha256': '0'.repeat(64) };
            return pdfResponse(url.searchParams.get('url'), overrides);
          }
        }),
        mode === 'provenance' ? /CODAL_REGISTRATION_PDF_PROVENANCE_MISMATCH/ : /CODAL_REGISTRATION_PDF_SHA256_MISMATCH/
      );
      assert.equal(fs.readdirSync(path.join(dir, 'pdfs')).length, 0);
      const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'capture.json'), 'utf8'));
      assert.equal(manifest.status, 'INCOMPLETE');
      assert.ok(manifest.error);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('short token and untrusted relay app fail before any request', async () => {
  const dir = tempDir();
  try {
    let calls = 0;
    await assert.rejects(captureRegistrationNotice({
      appName: 'untrusted-app',
      token: TOKEN,
      fetchImpl: async () => { calls++; throw new Error('unexpected fetch'); },
      outputDir: path.join(dir, 'pdfs'),
      reportPath: path.join(dir, 'capture.json')
    }), /LIARA_APP_NAME_INVALID/);
    await assert.rejects(captureRegistrationNotice({
      appName: 'sahamban-codal-relay',
      token: 'short',
      fetchImpl: async () => { calls++; throw new Error('unexpected fetch'); },
      outputDir: path.join(dir, 'pdfs'),
      reportPath: path.join(dir, 'capture.json')
    }), /CODAL_RELAY_TOKEN_INVALID/);
    assert.equal(calls, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});


test('captureOfficialDocument accepts hash-verified official XLSX bytes in memory', async () => {
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00]);
  const digest = crypto.createHash('sha256').update(bytes).digest('hex');
  const sourceUrl = 'https://excel.codal.ir/service/Excel/GetAll/qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg%3D%3D/0';
  let requested;
  const captured = await captureOfficialDocument({
    root: 'https://sahamban-codal-relay.liara.run', token: TOKEN, sourceUrl, timeoutMs: 1000,
    fetchImpl: async url => {
      requested = new URL(url);
      return new Response(bytes, { status: 200, headers: {
        'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'x-sahamban-relay-transport': 'iran',
        'x-sahamban-relay-source': 'CODAL_DIRECT',
        'x-sahamban-relay-upstream-status': '200',
        'x-sahamban-relay-upstream-url': sourceUrl,
        'x-sahamban-relay-document-format': 'XLSX',
        'x-sahamban-relay-document-sha256': digest
      }});
    }
  });
  assert.equal(requested.pathname, '/v1/codal/document');
  assert.equal(requested.searchParams.get('url'), sourceUrl);
  assert.equal(captured.format, 'XLSX');
  assert.equal(captured.sha256, digest);
  assert.equal(captured.reportedSha256Matches, true);
  assert.deepEqual(captured.bytes, bytes);
});
