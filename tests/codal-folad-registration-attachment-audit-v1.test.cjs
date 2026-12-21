'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { TARGETS, extractFacts, run } = require('./codal-folad-registration-attachment-audit-v1.cjs');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const sampleText = [
  'مجوز سازمان بورس و اوراق بهادار',
  'تاریخ مجمع عمومی فوق العاده: ۱۴۰۰/۰۱/۰۲',
  'تاریخ ثبت افزایش سرمایه: 1400/02/03',
  'تاریخ موثر از 1400/02/04',
  'سرمایه ثبت شده مبلغ 5,000,000,000 ریال',
  'آورده نقدی سهامداران مبلغ 1,250,000,000 ریال',
  'سود انباشته مبلغ 750,000,000 ریال',
  'تعداد سهام 12,500,000 سهم',
  'کد ملی: 0012345678 نام و نام خانوادگی: شخص نمونه',
  'تاریخ تولد: 1360/03/04'
].join('\n');
async function scenario({ failAt = -1, noTextAt = -1 } = {}) {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'folad-registration-audit-'));
  const calls = [];
  try {
    const report = await run({
      appName: 'sahamban-codal-relay',
      token: 'test-token-0123456789-abcdefghijklmnop',
      outputDir,
      capturePdf: async ({ sourceUrl }) => {
        const target = TARGETS.find(x => x.sourceUrl === sourceUrl);
        assert.ok(target);
        calls.push(sourceUrl);
        if (calls.length - 1 === failAt) throw new Error('CODAL_DOCUMENT_HTTP_403');
        const bytes = Buffer.from('%PDF-1.7 synthetic ' + calls.length);
        return { bytes, sha256: sha(bytes), reportedSha256Matches: true, transport: 'iran', relaySource: 'CODAL_DIRECT', upstreamStatus: '200', upstreamUrlMatches: true };
      },
      extractText: () => {
        if (calls.length - 1 === noTextAt) throw new Error('PDF_HAS_NO_SELECTABLE_TEXT');
        return sampleText;
      }
    });
    return { report, calls, files: fs.readdirSync(outputDir), saved: JSON.parse(fs.readFileSync(path.join(outputDir, 'capture.json'), 'utf8')) };
  } finally { fs.rmSync(outputDir, { recursive: true, force: true }); }
}

test('six exact CODAL registration attachments are fixed, official and uniquely identified', () => {
  assert.equal(TARGETS.length, 6);
  assert.deepEqual(TARGETS.map(x => x.tracingNo), ['32977', '32977', '32977', '32977', '176310', '232739']);
  assert.ok(TARGETS.every(x => new URL(x.sourceUrl).origin === 'https://codal.ir' && new URL(x.sourceUrl).pathname === '/Reports/DownloadFile.aspx'));
  assert.equal(new Set(TARGETS.map(x => x.sourceUrl)).size, 6);
  assert.ok(TARGETS.every(x => /^[a-f0-9]{64}$/.test(x.sourceIndexSha256)));
});

test('PII-minimized extractor keeps event dates and financial candidates but drops identity lines and raw text', () => {
  const facts = extractFacts(sampleText);
  assert.ok(facts.dateCandidates.some(x => x.jalaliDate === '1400/01/02' && x.tags.includes('agm_or_meeting')));
  assert.ok(facts.dateCandidates.some(x => x.jalaliDate === '1400/02/03' && x.tags.includes('capital_registration')));
  assert.ok(facts.amountCandidates.some(x => x.category === 'registered_or_proposed_capital_candidate' && x.valueDigits === '5000000000'));
  assert.ok(facts.amountCandidates.some(x => x.category === 'cash_or_receivables_rial_candidate' && x.valueDigits === '1250000000'));
  const serialized = JSON.stringify(facts);
  assert.ok(!serialized.includes('0012345678'));
  assert.ok(!serialized.includes('شخص نمونه'));
  assert.ok(!serialized.includes('1360/03/04'));
  assert.ok(!serialized.includes('تاریخ مجمع'));
});

test('all six PDFs are provenance/hash checked and only sanitized manifest is persisted', async () => {
  const x = await scenario();
  assert.equal(x.report.status, 'ALL_SIX_PDFS_CAPTURED_AND_TEXT_EXTRACTED');
  assert.equal(x.calls.length, 6);
  assert.equal(x.report.requests.length, 6);
  assert.deepEqual(x.files, ['capture.json']);
  assert.ok(x.report.requests.every(row => row.status === 'OFFICIAL_PDF_CAPTURED_TEXT_EXTRACTED'));
  assert.ok(x.report.requests.every(row => row.pdfBytesPersisted === false && row.rawTextPersisted === false && row.transportProvenanceVerified === true));
  assert.equal(x.report.rawPdfPersisted, false);
  assert.equal(x.report.rawTextPersisted, false);
  assert.equal(x.report.legalEffectiveDatesVerified, false);
  assert.equal(x.report.correctionPrecedenceVerified, false);
  assert.equal(x.report.priceAdjustmentAllowed, false);
  assert.equal(x.report.totalReturnApproved, false);
  const serialized = JSON.stringify(x.saved);
  assert.ok(!serialized.includes('0012345678'));
  assert.ok(!serialized.includes('شخص نمونه'));
  assert.ok(!serialized.includes('تاریخ مجمع'));
  assert.ok(!serialized.includes('%PDF-'));
});

test('a CODAL denial stops later requests and leaves the audit fail-closed', async () => {
  const x = await scenario({ failAt: 1 });
  assert.equal(x.calls.length, 2);
  assert.equal(x.report.status, 'PARTIAL_OR_UNVERIFIED_PDF_AUDIT');
  assert.equal(x.report.requests[1].errorCode, 'CODAL_DOCUMENT_HTTP_403');
  assert.equal(x.report.legalEffectiveDatesVerified, false);
  assert.equal(x.report.priceAdjustmentAllowed, false);
});

test('scanned or unselectable PDFs are hash-captured but never treated as reviewed', async () => {
  const x = await scenario({ noTextAt: 0 });
  assert.equal(x.report.status, 'PARTIAL_OR_UNVERIFIED_PDF_AUDIT');
  assert.equal(x.report.requests[0].status, 'PDF_CAPTURED_TEXT_EXTRACTION_FAILED');
  assert.equal(x.report.requests[0].errorCode, 'PDF_HAS_NO_SELECTABLE_TEXT');
  assert.ok(x.report.requests[0].sha256);
  assert.equal(x.report.requests[0].pdfBytesPersisted, false);
  assert.equal(x.report.rawPdfPersisted, false);
});
