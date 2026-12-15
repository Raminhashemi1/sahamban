'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const audit = require('./fixtures/module-3-folad-mirror-pdf-byte-audit-v1.json');
const reconciliation = require('./fixtures/module-3-folad-mirror-evidence-reconciliation-v1.json');

test('independent mirror PDF byte audit matches every reconciled event document', () => {
  assert.equal(audit.schema, 'sahamban.module3.folad.mirror-pdf-byte-audit.v1');
  assert.equal(audit.source, 'TSETMC_CODAL_MIRROR');
  assert.equal(audit.scope.selectedEventDocuments, 14);
  assert.equal(audit.documents.length, 14);
  assert.equal(audit.scope.allManifestByteCountsMatch, true);
  assert.equal(audit.scope.allManifestSha256Match, true);

  const expected = new Map([
    ...reconciliation.tsetmc.capitalEvents,
    ...reconciliation.tsetmc.dividendEvents
  ].map(event => [event.tracingNo, event]));

  assert.equal(expected.size, 14);
  const seen = new Set();
  for (const document of audit.documents) {
    assert.match(document.tracingNo, /^\\d{1,20}$/);
    assert.equal(seen.has(document.tracingNo), false, 'duplicate tracing number ' + document.tracingNo);
    seen.add(document.tracingNo);
    const event = expected.get(document.tracingNo);
    assert.ok(event, 'unexpected tracing number ' + document.tracingNo);
    assert.equal(document.file, event.pdf);
    assert.equal(document.bytes, event.pdfBytes);
    assert.equal(document.sha256, event.pdfSha256);
    assert.equal(document.pdfPages, event.pdfPages);
    assert.ok(event.reviewedPages.includes(document.reviewedPage));
    assert.equal(document.manifestByteCountMatch, true);
    assert.equal(document.manifestSha256Match, true);
    assert.match(document.sha256, /^[a-f0-9]{64}$/);
  }

  assert.equal(audit.documents.reduce((sum, item) => sum + item.bytes, 0), audit.scope.selectedPdfBytes);
  assert.equal(audit.documents.reduce((sum, item) => sum + item.pdfPages, 0), audit.scope.selectedPdfPages);
});

test('supplied 921904 page has strong visual correspondence without being mislabeled byte-identical', () => {
  const image = audit.imageCrossCheck921904;
  assert.match(image.suppliedImageSha256, /^[a-f0-9]{64}$/);
  assert.match(image.renderedPdfPageSha256, /^[a-f0-9]{64}$/);
  assert.notEqual(image.suppliedImageSha256, image.renderedPdfPageSha256);
  assert.ok(image.correlation > 0.90 && image.correlation <= 1);
  assert.ok(image.ssim > 0.90 && image.ssim <= 1);
  assert.ok(image.meanAbsolutePixelDifference >= 0);
  assert.equal(image.interpretation, 'STRONG_VISUAL_CORRESPONDENCE_NOT_BYTE_IDENTITY');
});

test('mirror audit cannot promote itself to official CODAL provenance or adjustment authorization', () => {
  assert.equal(audit.archive.sha256, 'e1588c346eff8813239f36a3570eef1d77caa8828fc4c496e32d624281fcb219');
  assert.equal(audit.archive.manifestSha256, '6926677cade5460689ab06c278449d7ea19460cd50997bbf300743b0804f82ea');
  assert.equal(audit.scope.originalCodalBytesCaptured, false);
  assert.equal(audit.scope.officialCodalOriginVerified, false);
  assert.equal(audit.disposition.officialCodalOriginVerified, false);
  assert.equal(audit.disposition.originalReportVerified, false);
  assert.equal(audit.disposition.legalEventVerified, false);
  assert.equal(audit.disposition.priceAdjustmentAllowed, false);
  assert.equal(audit.disposition.totalReturnCandidate, null);
  assert.equal(audit.disposition.attestationIssued, false);
});

test('audit archive and selected scope remain bounded and deterministic', () => {
  assert.equal(audit.archive.file, 'tsetmc-codal-mirror-candidates.zip');
  assert.equal(audit.archive.bytes, 22991627);
  assert.equal(audit.documents.length, 14);
  assert.equal(audit.scope.selectedPdfBytes, 15562130);
  assert.equal(audit.scope.selectedPdfPages, 36);
});
