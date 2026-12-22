'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  REGISTRATION_WINDOWS,
  PRIOR_SEARCH_WINDOWS,
  PAGE_CAP,
  targets,
  classify,
  run
} = require('./codal-folad-registration-notice-discovery-v1.cjs');
const { WINDOWS } = require('./codal-folad-pre2020-discovery-v1.cjs');

async function scenario(mode = 'ok') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registration-notices-'));
  const calls = [];
  try {
    const report = await run({
      appName: 'sahamban-codal-relay',
      token: 'test-token-0123456789-abcdefghijklmnop',
      outputDir: dir,
      fetchImpl: async url => {
        const request = new URL(url);
        calls.push(request);
        assert.equal(request.pathname, '/v1/codal/search');
        assert.equal(request.searchParams.get('symbol'), 'فولاد');
        assert.equal(request.searchParams.has('tracingNo'), false);
        const windowIndex = REGISTRATION_WINDOWS.findIndex(item =>
          item.fromDate === request.searchParams.get('fromDate') &&
          item.toDate === request.searchParams.get('toDate'));
        assert.notEqual(windowIndex, -1);
        const window = REGISTRATION_WINDOWS[windowIndex];
        const page = Number(request.searchParams.get('pageNumber'));
        assert.ok(page >= 1 && page <= PAGE_CAP);
        if (mode === 'denied') return new Response('', { status: 429 });

        const id = String(100000 + windowIndex * 100 + page);
        const title = mode === 'commitment'
          ? 'تعهد ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی سالیانه'
          : 'آگهی ثبت افزایش سرمایه شرکت فولاد مبارکه اصفهان';
        const row = {
          TracingNo: mode === 'duplicate' ? '100000' : id,
          Symbol: mode === 'wrong' ? 'دیگر' : 'فولاد',
          Title: title,
          LetterSerial: Buffer.from('serial-' + id).toString('base64'),
          LetterType: 28,
          PublishDateTime: '1395/02/04 10:00:00',
          HasPdf: true,
          HasHtml: false
        };
        const payload = {
          Total: mode === 'cap' ? 100 : mode === 'duplicate' ? 2 : 1,
          Letters: [row]
        };
        const expected = targets(
          'https://sahamban-codal-relay.liara.run',
          window,
          page
        ).source;
        return new Response(JSON.stringify(payload), {
          headers: {
            'content-type': 'application/json',
            'x-sahamban-relay-transport': 'iran',
            'x-sahamban-relay-source': 'CODAL_DIRECT',
            'x-sahamban-relay-upstream-status': '200',
            'x-sahamban-relay-upstream-url': expected
          }
        });
      }
    });
    return { report, calls, files: fs.readdirSync(dir) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('seven bounded registration windows are exact, ordered and do not repeat prior CODAL windows', () => {
  assert.equal(REGISTRATION_WINDOWS.length, 7);
  assert.deepEqual(PRIOR_SEARCH_WINDOWS.map(x => [x.fromDate, x.toDate]), [
    ['1393/04/01', '1393/06/31'],
    ['1394/05/01', '1394/08/30']
  ]);
  assert.ok(REGISTRATION_WINDOWS.every(current =>
    WINDOWS.every(previous =>
      current.toDate < previous.fromDate || current.fromDate > previous.toDate)));
  for (let i = 1; i < REGISTRATION_WINDOWS.length; i++) {
    assert.ok(REGISTRATION_WINDOWS[i - 1].toDate < REGISTRATION_WINDOWS[i].fromDate);
  }
  assert.deepEqual(REGISTRATION_WINDOWS.slice(0, 4).map(x => x.followupForTracingNo), [
    '176310', '176310', '176310', '176310'
  ]);
  assert.deepEqual(REGISTRATION_WINDOWS.slice(4).map(x => x.followupForTracingNo), [
    '232739', '232739', '232739'
  ]);
});

test('registration notice and issuer commitment titles are classified separately', () => {
  assert.equal(classify('آگهی ثبت افزایش سرمایه شرکت فولاد مبارکه'), 'REGISTRATION_NOTICE_CANDIDATE');
  assert.equal(classify('تعهد ثبت افزایش سرمایه تا قبل از برگزاری مجمع'), 'ISSUER_COMMITMENT_CANDIDATE');
  assert.equal(classify('تصمیمات مجمع عمومی فوق العاده'), 'CAPITAL_ACTION_CANDIDATE');
  assert.equal(classify('تصمیمات مجمع عمومی عادی سالیانه'), 'ANNUAL_DECISION_CANDIDATE');
});

test('seven exact windows capture official search metadata without downloading PDFs or approving legal dates', async () => {
  const { report, calls, files } = await scenario('ok');
  assert.equal(report.status, 'SEVEN_BOUNDED_REGISTRATION_WINDOWS_COMPLETE');
  assert.equal(calls.length, 7);
  assert.deepEqual(files, ['capture.json']);
  assert.ok(report.windows.every(window => window.pages.every(page => !Object.hasOwn(page, 'file'))));
  const forbiddenKeys = new Set([
    'Letters', 'rawLetter', 'rawPayload', 'rawResponse', 'responseBody',
    'responseBytes', 'rawBytes', 'pdfBytes', 'extractedText', 'personalName', 'nationalId'
  ]);
  const assertSanitized = value => {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      assert.equal(forbiddenKeys.has(key), false, 'forbidden persisted field: ' + key);
      assertSanitized(child);
    }
  };
  assertSanitized(report);
  assert.equal(report.registrationNoticeCandidates.length, 7);
  assert.equal(report.issuerCommitmentCandidates.length, 0);
  assert.equal(report.registrationNoticeCandidates.every(x =>
    x.kind === 'REGISTRATION_NOTICE_CANDIDATE' &&
    x.pdfMetadataReady === true &&
    x.letterSerial &&
    x.letterType === 28 &&
    x.officialPdfUrl.startsWith('https://codal.ir/DownloadFile.aspx?') &&
    x.officialPdfUrl.includes('ft=1005') &&
    x.officialPdfUrl.includes('let=28') &&
    !Object.hasOwn(x, 'rawLetter')), true);
  assert.equal(report.pdfRequestsMade, false);
  assert.equal(report.downloadedDocumentCount, 0);
  for (const key of [
    'allHistoryCovered',
    'legalEffectiveDatesVerified',
    'correctionPrecedenceVerified',
    'priceAdjustmentAllowed',
    'totalReturnApproved'
  ]) assert.equal(report[key], false);
});

test('issuer commitments are not promoted to registration notices', async () => {
  const { report } = await scenario('commitment');
  assert.equal(report.status, 'SEVEN_BOUNDED_REGISTRATION_WINDOWS_COMPLETE');
  assert.equal(report.registrationNoticeCandidates.length, 0);
  assert.equal(report.issuerCommitmentCandidates.length, 7);
  assert.ok(report.issuerCommitmentCandidates.every(x =>
    x.kind === 'ISSUER_COMMITMENT_CANDIDATE'));
});

test('page caps, duplicate IDs and wrong issuer identity never claim complete discovery', async () => {
  for (const mode of ['cap', 'duplicate', 'wrong']) {
    const { report, calls } = await scenario(mode);
    assert.equal(report.status, 'PARTIAL_DISCOVERY');
    assert.ok(calls.length <= REGISTRATION_WINDOWS.length * PAGE_CAP);
  }
});

test('explicit upstream denial stops all further windows', async () => {
  const { report, calls } = await scenario('denied');
  assert.equal(report.status, 'PARTIAL_DISCOVERY');
  assert.equal(calls.length, 1);
  assert.equal(report.windows.length, 1);
});
