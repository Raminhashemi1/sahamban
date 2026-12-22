'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { DISCOVERY, TARGETS, assertTargetInventory, run } =
  require('./codal-folad-registration-notice-pdf-audit-v1.cjs');

const TOKEN = 'test-token-0123456789-abcdefghijklmnop';
const SAMPLE_TEXT = [
  'آگهی ثبت افزایش سرمایه',
  'تاریخ ثبت افزایش سرمایه: ۱۳۹۳/۱۲/۲۲',
  'تاریخ موثر از ۱۳۹۳/۱۲/۲۳',
  'سرمایه ثبت شده مبلغ 50,000,000,000 ریال',
  'تعداد سهام 50,000,000 سهم',
  'کد ملی: 0012345678 نام و نام خانوادگی: شخص نمونه',
  'تاریخ تولد: 1360/03/04'
].join('\n');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function scenario({ failAt = -1, lowConfidence = false } = {}) {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'folad-registration-notice-pdf-'));
  const calls = [];
  try {
    const report = await run({
      appName: 'sahamban-codal-relay',
      token: TOKEN,
      outputDir,
      capturePdf: async ({ sourceUrl }) => {
        const target = TARGETS.find(item => item.sourceUrl === sourceUrl);
        assert.ok(target, 'only the two fixed official URLs may be requested');
        calls.push(sourceUrl);
        const index = calls.length - 1;
        if (index === failAt) {
          const error = new Error('CODAL_DOCUMENT_HTTP_403');
          error.retryable = false;
          throw error;
        }
        const bytes = Buffer.from('%PDF-1.7 synthetic official notice ' + target.tracingNo);
        return {
          bytes,
          format: 'PDF',
          sha256: sha(bytes),
          reportedSha256Matches: true,
          sourceUrl,
          transport: 'iran',
          relaySource: 'CODAL_DIRECT',
          upstreamStatus: '200',
          upstreamUrlMatches: true
        };
      },
      extractText: () => ({
        text: SAMPLE_TEXT,
        pageCount: 2,
        extractionMethod: 'PDF_TEXT_LAYER',
        ocrPages: lowConfidence ? [1] : [],
        ocrMinimumConfidence: lowConfidence ? 59 : null,
        pageMethods: lowConfidence ? [{page:1,method:'PERSIAN_OCR',confidence:59}] : []
      })
    });
    const files = fs.readdirSync(outputDir);
    const saved = JSON.parse(fs.readFileSync(path.join(outputDir, 'capture.json'), 'utf8'));
    return { report, calls, files, saved };
  } finally {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
}

test('two fixed CODAL registration notices are uniquely identified from the completed search artifact', () => {
  assertTargetInventory();
  assert.equal(DISCOVERY.runId, 51088094477);
  assert.equal(DISCOVERY.artifactId, 17560241459);
  assert.deepEqual(TARGETS.map(item => item.tracingNo), ['203229', '256562']);
  assert.deepEqual(TARGETS.map(item => item.relatedCommitmentTracingNo), ['176310', '232739']);
  assert.ok(TARGETS.every(item => new URL(item.sourceUrl).origin === 'https://codal.ir'));
  assert.ok(TARGETS.every(item => new URL(item.sourceUrl).pathname === '/DownloadFile.aspx'));
});

test('captures only the two exact official PDFs, validates SHA/provenance and persists one sanitized manifest', async () => {
  const result = await scenario();
  assert.equal(result.report.status, 'TWO_REGISTRATION_NOTICE_CANDIDATES_CAPTURED_AND_TEXT_EXTRACTED');
  assert.equal(result.report.downloadedDocumentCount, 2);
  assert.deepEqual(result.calls, TARGETS.map(item => item.sourceUrl));
  assert.deepEqual(result.report.requests.map(item => item.tracingNo), ['203229', '256562']);
  assert.ok(result.report.requests.every(item =>
    item.status === 'OFFICIAL_DOCUMENT_CAPTURED_TEXT_EXTRACTED' &&
    item.documentFormat === 'PDF' &&
    item.transportProvenanceVerified === true &&
    item.pdfBytesPersisted === false &&
    item.rawTextPersisted === false &&
    item.documentHints.registrationReference === true &&
    item.documentHints.capitalIncreaseReference === true
  ));
  assert.ok(result.report.requests.every(item => item.dateCandidates.some(date => date.tags.includes('capital_registration'))));
  assert.ok(result.report.requests.every(item => item.amountCandidates.length > 0));
  assert.deepEqual(result.files, ['capture.json']);
  const serialized = JSON.stringify(result.saved);
  for (const forbidden of ['rawText','extractedText','pdfBytes','pdfBase64','personalName','nationalId']) {
    assert.equal(serialized.includes('"' + forbidden + '"'), false);
  }
  assert.equal(serialized.includes('0012345678'), false);
  assert.equal(serialized.includes('شخص نمونه'), false);
  assert.equal(serialized.includes('1360/03/04'), false);
  assert.equal(result.report.rawPdfPersisted, false);
  assert.equal(result.report.rawTextPersisted, false);
  assert.equal(result.report.onlySanitizedMetadataPersisted, true);
  assert.equal(result.report.legalRegistrationDatesVerified, false);
  assert.equal(result.report.effectiveDatesVerified, false);
  assert.equal(result.report.priceAdjustmentAllowed, false);
  assert.equal(result.report.totalReturnApproved, false);
});

test('a CODAL denial stops later document requests and keeps all acceptance gates closed', async () => {
  const result = await scenario({ failAt: 0 });
  assert.equal(result.calls.length, 1);
  assert.equal(result.report.requests.length, 1);
  assert.equal(result.report.status, 'PARTIAL_OR_UNVERIFIED_REGISTRATION_NOTICE_AUDIT');
  assert.equal(result.report.priceAdjustmentAllowed, false);
  assert.equal(result.report.totalReturnApproved, false);
});

test('low-confidence OCR cannot pass the two-document audit', async () => {
  const result = await scenario({ lowConfidence: true });
  assert.equal(result.report.status, 'PARTIAL_OR_UNVERIFIED_REGISTRATION_NOTICE_AUDIT');
  assert.ok(result.report.requests.every(item => item.status === 'DOCUMENT_CAPTURED_OCR_BELOW_THRESHOLD'));
  assert.equal(result.report.priceAdjustmentAllowed, false);
});

test('invalid app or short token fails before any CODAL request', async () => {
  let calls = 0;
  await assert.rejects(() => run({
    appName:'untrusted-app', token:TOKEN,
    capturePdf:async()=>{calls++;throw new Error('unexpected');}
  }), /LIARA_APP_NAME_INVALID/);
  await assert.rejects(() => run({
    appName:'sahamban-codal-relay', token:'short',
    capturePdf:async()=>{calls++;throw new Error('unexpected');}
  }), /CODAL_RELAY_TOKEN_INVALID/);
  assert.equal(calls,0);
});
