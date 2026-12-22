'use strict';
// Capture only the two exact official registration-notice PDFs discovered by
// the seven-window CODAL search. PDF bytes and OCR text stay in memory.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  extractFacts,
  extractDocumentTextInMemory,
  capturePdfWithRetry
} = require('./codal-folad-registration-attachment-audit-v1.cjs');

const TOKEN_MIN_LENGTH = 32;
const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
const MIN_PERSIAN_OCR_CONFIDENCE = 60;
const DISCOVERY = Object.freeze({
  runId: 51088094477,
  artifactId: 17560241459,
  artifactZipSha256: '4b2d6f639b02a1be2dc74dc7c925f21d54f0cc93eef357d4cbdd7b190dda6a86'
});
const TARGETS = Object.freeze([
  Object.freeze({
    tracingNo: '203229',
    role: 'registration_notice_for_176310',
    title: 'آگهی ثبت افزایش سرمایه',
    publishDateTime: '۱۳۹۳/۱۲/۲۳ ۱۰:۵۹:۰۲',
    relatedCommitmentTracingNo: '176310',
    searchWindow: Object.freeze({ fromDate: '1393/10/01', toDate: '1393/12/29' }),
    searchPageSha256: '830c764928dbfaf053411fedb91daf2764221de0bbeaa35c0f88e98fec4c57a8',
    searchReportedTotal: 11,
    sourceUrl: 'https://codal.ir/DownloadFile.aspx?hs=EOOObOOOjupiefZ0qE8hGGo1fqfQ%3d%3d&ft=1005&let=28'
  }),
  Object.freeze({
    tracingNo: '256562',
    role: 'registration_notice_for_232739',
    title: 'آگهی ثبت افزایش سرمایه',
    publishDateTime: '۱۳۹۵/۰۲/۰۵ ۰۸:۱۷:۴۵',
    relatedCommitmentTracingNo: '232739',
    searchWindow: Object.freeze({ fromDate: '1395/01/01', toDate: '1395/03/31' }),
    searchPageSha256: '753822ff604b26b1f451427143c58f76e87c0ecd1b957980c8c720946fbea5cf',
    searchReportedTotal: 12,
    sourceUrl: 'https://codal.ir/DownloadFile.aspx?hs=qLnvDPUP1UIFepvqzunQ9w%3d%3d&ft=1005&let=28'
  })
].map(item => Object.freeze({ ...item })));

function buildRelayRoot(appName) {
  if (typeof appName !== 'string' ||
      !/^sahamban-codal-relay(?:-[a-z0-9]{3,8})?$/.test(appName)) {
    throw new Error('LIARA_APP_NAME_INVALID');
  }
  return 'https://' + appName + '.liara.run';
}
function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}
function hasPdfHeader(bytes) {
  if (!Buffer.isBuffer(bytes)) return false;
  const offset = bytes.indexOf(Buffer.from('%PDF-', 'ascii'));
  return offset >= 0 && offset < 1024;
}
function assertTargetInventory() {
  const expected = [
    ['203229', '176310', '1393/10/01', '1393/12/29', 'EOOObOOOjupiefZ0qE8hGGo1fqfQ=='],
    ['256562', '232739', '1395/01/01', '1395/03/31', 'qLnvDPUP1UIFepvqzunQ9w==']
  ];
  if (TARGETS.length !== 2) throw new Error('TARGET_INVENTORY_INVALID');
  for (let i = 0; i < TARGETS.length; i++) {
    const target = TARGETS[i];
    const url = new URL(target.sourceUrl);
    const params = url.searchParams;
    if (target.tracingNo !== expected[i][0] ||
        target.relatedCommitmentTracingNo !== expected[i][1] ||
        target.searchWindow.fromDate !== expected[i][2] ||
        target.searchWindow.toDate !== expected[i][3] ||
        url.origin !== 'https://codal.ir' ||
        url.pathname !== '/DownloadFile.aspx' ||
        params.size !== 3 ||
        params.getAll('hs').length !== 1 ||
        params.getAll('ft').length !== 1 ||
        params.getAll('let').length !== 1 ||
        params.get('hs') !== expected[i][4] ||
        params.get('ft') !== '1005' ||
        params.get('let') !== '28') {
      throw new Error('TARGET_INVENTORY_INVALID');
    }
  }
}

async function run({
  appName = process.env.LIARA_APP_NAME,
  token = process.env.CODAL_RELAY_TOKEN,
  fetchImpl = globalThis.fetch,
  capturePdf,
  extractText = extractDocumentTextInMemory,
  maxCaptureAttempts = 3,
  wait,
  outputDir = path.join('test-artifacts', 'codal-folad-registration-notice-pdf-audit-v1')
} = {}) {
  const root = buildRelayRoot(appName);
  if (typeof token !== 'string' || token.length < TOKEN_MIN_LENGTH) {
    throw new Error('CODAL_RELAY_TOKEN_INVALID');
  }
  assertTargetInventory();
  fs.mkdirSync(outputDir, { recursive: true });

  const report = {
    schema: 'sahamban.codal.folad-registration-notice-pdf-audit.v1',
    checkedAt: new Date().toISOString(),
    symbol: 'فولاد',
    discovery: DISCOVERY,
    scope: 'Exactly two official CODAL registration-notice PDFs (203229 and 256562) identified by the completed seven-window search. PDF bytes and extracted text are processed in memory only; the manifest stores SHA-256, transport provenance, PII-minimized facts and OCR diagnostics only.',
    requests: [],
    downloadedDocumentCount: 0,
    rawPdfPersisted: false,
    rawDocumentPersisted: false,
    rawTextPersisted: false,
    onlySanitizedMetadataPersisted: true,
    legalRegistrationDatesVerified: false,
    effectiveDatesVerified: false,
    correctionPrecedenceVerified: false,
    priceAdjustmentAllowed: false,
    totalReturnApproved: false,
    status: 'INCOMPLETE'
  };
  let denied = false;
  for (const target of TARGETS) {
    if (denied) break;
    const row = {
      ...target,
      status: 'INCOMPLETE',
      pdfBytesPersisted: false,
      rawTextPersisted: false
    };
    report.requests.push(row);
    try {
      const captureOptions = {
        root,
        token,
        sourceUrl: target.sourceUrl,
        fetchImpl,
        timeoutMs: 30000
      };
      const retryOptions = { maxAttempts: maxCaptureAttempts };
      if (capturePdf) retryOptions.capturePdf = capturePdf;
      if (wait) retryOptions.wait = wait;
      const captureResult = await capturePdfWithRetry(captureOptions, retryOptions);
      const captured = captureResult.captured;
      row.captureAttempts = captureResult.attempts;
      if (!captured || !Buffer.isBuffer(captured.bytes) ||
          captured.bytes.length < 8 || captured.bytes.length > MAX_DOCUMENT_BYTES) {
        throw new Error('DOCUMENT_BYTES_UNVERIFIED');
      }
      if (captured.format !== 'PDF' || !hasPdfHeader(captured.bytes)) {
        throw new Error('DOCUMENT_FORMAT_UNVERIFIED');
      }
      const actualSha = sha256(captured.bytes);
      if (captured.sha256 !== actualSha || captured.reportedSha256Matches !== true) {
        throw new Error('DOCUMENT_SHA256_UNVERIFIED');
      }
      row.byteCount = captured.bytes.length;
      row.sha256 = actualSha;
      row.documentFormat = 'PDF';
      row.documentBytesPersisted = false;
      row.transportProvenanceVerified =
        captured.transport === 'iran' &&
        captured.relaySource === 'CODAL_DIRECT' &&
        captured.upstreamStatus === '200' &&
        captured.upstreamUrlMatches === true &&
        captured.sourceUrl === target.sourceUrl;
      if (!row.transportProvenanceVerified) {
        throw new Error('DOCUMENT_TRANSPORT_PROVENANCE_UNVERIFIED');
      }

      const extracted = extractText(captured.bytes, { details: true, format: 'PDF' });
      const extraction = typeof extracted === 'string' ? { text: extracted } : extracted;
      if (!extraction || typeof extraction.text !== 'string' || !extraction.text.trim()) {
        throw new Error('DOCUMENT_TEXT_EXTRACTION_FAILED');
      }
      const facts = extractFacts(extraction.text);
      row.pageCount = Number.isSafeInteger(extraction.pageCount)
        ? extraction.pageCount : facts.pageCount;
      row.extractionMethod = extraction.extractionMethod || 'PDF_TEXT_LAYER';
      row.ocrPages = Array.isArray(extraction.ocrPages) ? extraction.ocrPages : [];
      row.ocrPageMethods = Array.isArray(extraction.pageMethods)
        ? extraction.pageMethods
          .filter(item => item && /PERSIAN_OCR/.test(item.method || ''))
          .map(item => ({
            page: item.page,
            confidence: item.confidence,
            psm: item.psm,
            language: item.language,
            passes: item.passes,
            renderDpi: item.renderDpi,
            model: item.model,
            preprocessed: item.preprocessed
          }))
        : [];
      row.ocrMinimumConfidence = Number.isFinite(extraction.ocrMinimumConfidence)
        ? extraction.ocrMinimumConfidence : null;
      row.extractedTextCharacters = facts.extractedTextCharacters;
      row.documentHints = facts.flags;
      row.dateCandidates = facts.dateCandidates;
      row.amountCandidates = facts.amountCandidates;

      if (row.pageCount < 1) throw new Error('DOCUMENT_PAGE_COUNT_UNVERIFIED');
      if (row.ocrPages.length > 0 &&
          (!Number.isFinite(row.ocrMinimumConfidence) ||
           row.ocrMinimumConfidence < MIN_PERSIAN_OCR_CONFIDENCE)) {
        row.status = 'DOCUMENT_CAPTURED_OCR_BELOW_THRESHOLD';
      } else if (!facts.flags.registrationReference ||
                 !facts.flags.capitalIncreaseReference) {
        row.status = 'DOCUMENT_CAPTURED_TEXT_NOT_RECOGNIZED';
      } else {
        row.status = 'OFFICIAL_DOCUMENT_CAPTURED_TEXT_EXTRACTED';
      }
      // PDF bytes and extracted text are intentionally discarded after this iteration.
    } catch (error) {
      row.captureAttempts = Number.isSafeInteger(error?.captureAttempts)
        ? error.captureAttempts : 1;
      row.errorCode = String(error?.message || error)
        .replace(/[^A-Z0-9_]/g, '').slice(0, 120) || 'CAPTURE_FAILED';
      row.status = row.sha256
        ? 'DOCUMENT_CAPTURED_TEXT_EXTRACTION_FAILED'
        : 'DOCUMENT_CAPTURE_FAILED';
      if (/HTTP_(401|403|429)|ACCESS_DENIED|RATE_LIMITED/.test(row.errorCode)) {
        denied = true;
      }
    }
  }
  report.downloadedDocumentCount = report.requests.filter(row => /^[a-f0-9]{64}$/.test(row.sha256 || '')).length;
  report.status = report.requests.length === TARGETS.length &&
    report.requests.every(row => row.status === 'OFFICIAL_DOCUMENT_CAPTURED_TEXT_EXTRACTED')
    ? 'TWO_REGISTRATION_NOTICE_CANDIDATES_CAPTURED_AND_TEXT_EXTRACTED'
    : 'PARTIAL_OR_UNVERIFIED_REGISTRATION_NOTICE_AUDIT';
  fs.writeFileSync(
    path.join(outputDir, 'capture.json'),
    JSON.stringify(report, null, 2) + '\n',
    { flag: 'w' }
  );
  console.log('CODAL_FOLAD_REGISTRATION_NOTICE_PDF_AUDIT: ' + JSON.stringify(report));
  return report;
}

if (require.main === module) {
  run().then(report => {
    if (report.status !== 'TWO_REGISTRATION_NOTICE_CANDIDATES_CAPTURED_AND_TEXT_EXTRACTED') {
      process.exitCode = 1;
    }
  }).catch(error => {
    console.error(String(error?.message || error).replace(/[^A-Z0-9_]/g, '').slice(0, 120));
    process.exitCode = 1;
  });
}
module.exports = { DISCOVERY, TARGETS, assertTargetInventory, run };
