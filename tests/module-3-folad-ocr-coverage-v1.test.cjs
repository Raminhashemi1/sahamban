'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const report = require('../release-evidence/2026-12-16-folad-mirror-ocr-coverage-v1.json');

test('all pages of all fourteen Folad mirror PDFs have OCR coverage', () => {
  assert.equal(report.schema, 'sahamban.module3.folad.mirror-ocr-coverage.v1');
  assert.equal(report.source.provider, 'TSETMC_CODAL_MIRROR');
  assert.equal(report.source.directCodal, false);
  assert.equal(report.coverage.documents, 14);
  assert.equal(report.documents.length, 14);
  assert.equal(report.coverage.totalPdfPages, 36);
  assert.equal(report.coverage.previouslyOcredPages, 21);
  assert.equal(report.coverage.newlyOcredPages, 15);
  assert.equal(report.coverage.totalOcredPages, 36);
  assert.equal(report.coverage.fullDocumentOcrComplete, 14);
  assert.equal(report.coverage.partialDocumentOcr, 0);
  assert.equal(report.coverage.allByteHashesRecomputed, true);
  assert.equal(report.coverage.allPdfManifestHashesMatch, true);
  assert.equal(report.coverage.allPdfPageCountsMatch, true);

  const seen = new Set();
  for (const doc of report.documents) {
    assert.match(doc.tracingNo, /^\d{1,20}$/);
    assert.match(doc.pdfSha256, /^[a-f0-9]{64}$/);
    assert.equal(doc.fullDocumentOcrComplete, true);
    assert.equal(doc.allOcredPages.length, doc.pdfPages);
    assert.deepEqual(doc.allOcredPages, Array.from({ length: doc.pdfPages }, (_, i) => i + 1));
    assert.deepEqual(
      [...doc.previouslyOcredPages, ...doc.newlyOcredPages].sort((a, b) => a - b),
      doc.allOcredPages
    );
    for (const page of doc.newlyOcredPages) {
      const key = doc.tracingNo + ':' + page;
      assert.equal(seen.has(key), false, 'duplicate newly OCRed page ' + key);
      seen.add(key);
    }
  }

  assert.equal(seen.size, 15);
  assert.equal(report.newPageOcrRecords.length, 15);
  for (const record of report.newPageOcrRecords) {
    assert.ok(seen.has(record.tracingNo + ':' + record.page));
    assert.ok(record.textCharacters > 0);
    assert.match(record.textSha256, /^[a-f0-9]{64}$/);
    assert.match(record.renderedPageSha256, /^[a-f0-9]{64}$/);
    assert.equal(record.dpi, 200);
    assert.equal(record.language, 'fas+eng');
  }
});

test('OCR completion does not authenticate CODAL origin or authorize price adjustment', () => {
  assert.equal(report.source.officialCodalOriginVerified, false);
  assert.equal(report.disposition.officialCodalOriginVerified, false);
  assert.equal(report.disposition.originalReportVerified, false);
  assert.equal(report.disposition.legalEventVerified, false);
  assert.equal(report.disposition.priceAdjustmentAllowed, false);
  assert.equal(report.disposition.totalReturnCandidate, null);
  assert.equal(report.disposition.attestationIssued, false);
});
