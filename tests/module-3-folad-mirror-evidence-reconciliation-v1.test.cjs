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

test('2022 mirror filing identity audit separates the dividend and capital increase while preserving 922050 metadata uncertainty', () => {
  const x=evidence.filingIdentityAudit;
  assert.equal(x.source,'TSETMC_CODAL_MIRROR');
  assert.equal(x.officialCodalOriginVerified,false);
  const capital=x.records.find(item=>item.tracingNo==='921899');
  const dividend=x.records.find(item=>item.tracingNo==='921904');
  const duplicate=x.records.find(item=>item.tracingNo==='922050');
  assert.equal(capital.eventRole,'CAPITAL_INCREASE');
  assert.equal(capital.capitalBeforeBillionRial,293000);
  assert.equal(capital.capitalAfterBillionRial,530000);
  assert.equal(dividend.eventRole,'CASH_DIVIDEND');
  assert.equal(dividend.cashDividendRialPerShare,1700);
  assert.equal(duplicate.byteIdenticalTo,'921904');
  assert.equal(duplicate.pdfSha256,dividend.pdfSha256);
  assert.match(duplicate.metadataDiscrepancy,/correction classification remains unverified/);
  assert.equal(x.eventSeparation.interpretation,'MIRROR_DOCUMENT_CONTENT_SUPPORTS_TWO_DISTINCT_CORPORATE_ACTIONS');
  assert.equal(x.eventSeparation.officialCodalOriginVerified,false);
});

test('2025 and 2026 issuer dividend-payment schedules independently corroborate the meeting-minute amounts', () => {
  const schedules=evidence.tsetmc.supplementalDividendSchedules;
  assert.equal(schedules.length,2);
  const expected=[
    {eventDate:'20250804',eventTracingNo:'1388394',scheduleTracingNo:'1390163',dividendRialPerShare:280},
    {eventDate:'20260803',eventTracingNo:'1582657',scheduleTracingNo:'1583983',dividendRialPerShare:55}
  ];
  for (let i=0;i<expected.length;i++) {
    const actual=schedules[i];
    assert.deepEqual({eventDate:actual.eventDate,eventTracingNo:actual.eventTracingNo,scheduleTracingNo:actual.scheduleTracingNo,dividendRialPerShare:actual.dividendRialPerShare},expected[i]);
    assert.ok(/^[a-f0-9]{64}$/.test(actual.pdfSha256));
    assert.ok(actual.pdfBytes>0);
    assert.deepEqual(actual.reviewedPages,[1]);
  }
  for (const schedule of schedules) {
    const event=evidence.tsetmc.dividendEvents.find(x=>x.date===schedule.eventDate);
    assert.ok(event,'missing price event '+schedule.eventDate);
    assert.equal(event.dividendRialPerShare,schedule.dividendRialPerShare);
  }
  assert.equal(evidence.mirrorContentReview.officialCodalOriginVerified,false);
});
