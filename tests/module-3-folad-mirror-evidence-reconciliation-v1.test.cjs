'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const evidence = require('./fixtures/module-3-folad-mirror-evidence-reconciliation-v1.json');

const close = (a,b,tol=1e-12) => Math.abs(a-b) <= tol;

test('mirror evidence packet has bounded, explicit provenance and complete event counts', () => {
  assert.equal(evidence.schema, 'sahamban.module3.folad.mirror-evidence-reconciliation.v1');
  assert.equal(evidence.instrument.insCode, '46348559193224090');
  assert.equal(evidence.tsetmc.historyRange.rows, 1667);
  assert.equal(evidence.discovery.eventWindows, 14);
  assert.equal(evidence.discovery.eventWindowsWithCandidates, 14);
  assert.equal(evidence.discovery.uniqueCandidateTracingNumbers, 119);
  assert.equal(evidence.discovery.selectedCandidateTracingNumbers, 30);
  assert.equal(evidence.discovery.pdfFilesCaptured, 28);
  assert.equal(evidence.tsetmc.capitalEvents.length, 7);
  assert.equal(evidence.tsetmc.dividendEvents.length, 7);
});

test('all seven mirror capital-minute amounts reproduce TSETMC share-change ratios exactly', () => {
  const events = evidence.tsetmc.capitalEvents;
  for (let i=0; i<events.length; i++) {
    const e=events[i];
    const calculated=e.oldShares/e.newShares;
    assert.ok(close(calculated,e.tsetmcRatio), e.date+' ratio mismatch');
    assert.equal(e.capitalBeforeBillionRial, e.oldShares/1_000_000);
    assert.equal(e.capitalAfterBillionRial, e.newShares/1_000_000);
    assert.ok(/^[a-f0-9]{64}$/.test(e.pdfSha256));
    if (i>0) assert.equal(events[i-1].newShares,e.oldShares,'capital chain must be continuous at '+e.date);
  }
  assert.equal(events[0].oldShares,130000000000);
  assert.equal(events.at(-1).newShares,1935000000000);
});

test('all seven mirror AGM dividends reproduce TSETMC price-adjustment ratios within 0.06 rial', () => {
  for (const e of evidence.tsetmc.dividendEvents) {
    const implied=e.rawClose*(1-e.tsetmcRatio);
    assert.ok(Math.abs(implied-e.dividendRialPerShare)<=0.06,
      e.date+' implied dividend '+implied+' differs from document amount '+e.dividendRialPerShare);
    assert.ok(/^[a-f0-9]{64}$/.test(e.pdfSha256));
  }
  const exact=evidence.tsetmc.dividendEvents.slice(1);
  for (const e of exact) {
    assert.ok(close((e.rawClose-e.dividendRialPerShare)/e.rawClose,e.tsetmcRatio));
  }
});

test('2022 six-day overlap is supported by two different meeting documents and two distinct factors', () => {
  const x=evidence.overlap2022;
  assert.equal(x.distanceCalendarDays,6);
  assert.notEqual(x.priceEventTracingNo,x.shareEventTracingNo);
  assert.equal(x.priceEventTracingNo,'921904');
  assert.equal(x.shareEventTracingNo,'921899');
  assert.equal(x.cashDividendRialPerShare,1700);
  assert.equal(x.oldShares,293000000000);
  assert.equal(x.newShares,530000000000);
  assert.ok(close((11170-1700)/11170,x.priceRatio));
  assert.ok(close(x.oldShares/x.newShares,x.shareRatio));
  assert.ok(close(x.priceRatio*x.shareRatio,x.candidateCombinedFactor));
  assert.equal(x.interpretation,'MIRROR_DOCUMENT_CONTENT_SUPPORTS_TWO_DISTINCT_CORPORATE_ACTIONS');
});

test('previously audited TSEDB price jumps map to two separate 2026 TSETMC events', () => {
  const x=evidence.historicalPriceJumpReconciliation;
  assert.equal(x.sourceWorkbook.sha256,'dd6e17886805c5f353a615ca60d302498fe961d10d58260cf850d45e83d02de5');
  assert.equal(x.sourceWorkbook.priceUnit,'RIAL');
  assert.equal(x.sourceWorkbook.closingPriceBasis,'RAW');
  assert.equal(x.sourceWorkbook.previousAuditVerified,true);
  assert.equal(x.sourceWorkbook.workbookReReadInCurrentTurn,false);
  const capital=x.transitions[0];
  assert.equal(capital.tracingNo,'1502445');
  assert.equal(capital.eventDateJalali,'1405/01/10');
  assert.ok(close(capital.oldShares/capital.newShares,capital.tsetmcRatio));
  assert.equal(capital.roundedCalculatedCloseRial,2604);
  assert.ok(capital.absoluteRoundingDifferenceRial<0.5);
  const dividend=x.transitions[1];
  assert.equal(dividend.tracingNo,'1582657');
  assert.equal(dividend.eventDateJalali,'1405/05/12');
  assert.equal(dividend.dividendRialPerShare,55);
  assert.ok(close((2604-55)/2604,dividend.tsetmcRatio));
  assert.ok(close(dividend.calculatedCloseRial,2549));
  assert.equal(dividend.matchType,'EXACT');
  assert.ok(close(x.combinedDiagnostic.factor,capital.tsetmcRatio*dividend.tsetmcRatio));
  assert.equal(x.combinedDiagnostic.roundedCalculatedCloseRial,2549);
  assert.equal(x.combinedDiagnostic.useAsSingleEventFactor,false);
  assert.equal(x.disposition.legalRegistrationDate2026CapitalIncreaseVerified,false);
  assert.equal(x.disposition.dividendExDateVerified,false);
  assert.equal(x.disposition.officialCodalOriginVerified,false);
  assert.equal(x.disposition.priceAdjustmentAllowed,false);
  assert.equal(x.disposition.totalReturnCandidate,null);
  assert.equal(x.disposition.attestationIssued,false);
  const registry=evidence.registryNotice2026;
  assert.equal(registry.tracingNo,'1502666');
  assert.equal(registry.registryOffice,'اداره ثبت شرکت‌ها و موسسات غیرتجاری اصفهان');
  assert.equal(registry.meetingDateJalali,'1404/12/23');
  assert.equal(registry.receiptDateJalali,'1404/12/24');
  assert.equal(registry.issueDateJalali,'1404/12/24');
  assert.equal(registry.issueTime,'12:35');
  assert.equal(registry.capitalBeforeBillionRial,1500000);
  assert.equal(registry.capitalAfterBillionRial,1935000);
  assert.equal(registry.pdfByteCount,320515);
  assert.equal(registry.pdfSha256,'6ac9c398b83cbb1a6ba66c913a7f3949849ea4bf97ce3f73239d367645cd1eed');
  assert.equal(registry.documentStatedLegalRegistrationDateJalali,'1404/12/24');
  assert.equal(registry.officialRegistryOriginIndependentlyVerified,false);
  assert.equal(registry.ssaaElectronicVerificationCompleted,false);
  assert.equal(registry.embeddedDigitalSignatureVerified,false);
  assert.equal(x.disposition.documentStatedLegalRegistrationDate2026,'1404/12/24');
  assert.equal(x.disposition.registryNotice2026OriginIndependentlyVerified,false);
});
test('attachment duplicate and blank-page anomalies remain explicit', () => {
  const a=evidence.attachmentAnomalies;
  assert.equal(a.duplicateHashPairs.length,2);
  assert.deepEqual(a.duplicateHashPairs[0].tracingNumbers,['921904','922050']);
  assert.deepEqual(a.duplicateHashPairs[1].tracingNumbers,['749046','751160']);
  assert.equal(a.blankPdf.tracingNo,'1580625');
  assert.equal(a.blankPdf.reviewStatus,'VISUALLY_BLANK_PAGE');
  assert.deepEqual(a.noPdfAttachments,['1221663','1222184']);
});

test('mirror evidence never silently upgrades to official CODAL or production attestation', () => {
  assert.equal(evidence.source.directCodal,false);
  assert.equal(evidence.source.officialCodalOriginVerified,false);
  assert.equal(evidence.source.originalReportVerified,false);
  assert.equal(evidence.overlap2022.officialCodalOriginVerified,false);
  assert.equal(evidence.disposition.totalReturnSeriesAvailable,false);
  assert.equal(evidence.disposition.totalReturnCandidate,null);
  assert.equal(evidence.disposition.capitalAdjustmentAllowed,false);
  assert.equal(evidence.disposition.attestationIssued,false);
  assert.equal(evidence.disposition.trustRegistry,'NOT_CONFIGURED');
});
