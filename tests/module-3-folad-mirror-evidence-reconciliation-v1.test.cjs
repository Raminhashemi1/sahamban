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


test('14-event original CODAL review manifest preserves mirror provenance and leaves legal approval pending', () => {
  const manifest = require('../release-evidence/2026-12-16-folad-event-document-review-manifest-v1.json');
  assert.equal(manifest.schema, 'sahamban.module3.folad.event-document-review-manifest.v1');
  assert.equal(manifest.instrument.symbol, evidence.instrument.symbol);
  assert.equal(manifest.instrument.insCode, evidence.instrument.insCode);
  assert.equal(manifest.instrument.issuerIdentity, null);
  assert.equal(manifest.provenance.currentEvidenceSource, 'TSETMC_CODAL_MIRROR');
  assert.equal(manifest.provenance.sourceFixtureGitBlobSha, 'd4a481a7127e6b59fcbf5fa54b61ba545428f734');
  assert.equal(manifest.provenance.officialCodalOriginVerified, false);
  assert.equal(manifest.provenance.originalReportVerified, false);
  assert.equal(manifest.provenance.legalEventMappingVerified, false);

  assert.deepEqual(manifest.scope, {
    eventDocumentCount: 14,
    capitalIncreaseEvents: 7,
    cashDividendEvents: 7,
    supplementalDocumentCount: 2,
    totalReviewDocuments: 16
  });
  assert.equal(manifest.eventDocuments.length, 14);
  assert.equal(manifest.supplementalDocuments.length, 2);

  const actualById = new Map(manifest.eventDocuments.map(item => [item.eventId, item]));
  assert.equal(actualById.size, 14);
  for (const event of evidence.tsetmc.capitalEvents) {
    const item = actualById.get('TSETMC_INSTRUMENT_SHARE_CHANGE:' + event.date);
    assert.ok(item, 'missing capital event ' + event.date);
    assert.equal(item.eventClass, 'SHARE_COUNT_CHANGE');
    assert.equal(item.expectedEconomicAction, 'CAPITAL_INCREASE');
    assert.equal(item.tsetmc.reportedRatio, event.tsetmcRatio);
    assert.equal(item.tsetmc.oldShares, event.oldShares);
    assert.equal(item.tsetmc.newShares, event.newShares);
    assert.equal(item.mirrorDocument.fileName, event.pdf);
    assert.equal(item.mirrorDocument.byteLength, event.pdfBytes);
    assert.equal(item.mirrorDocument.pageCount, event.pdfPages);
    assert.equal(item.mirrorDocument.sha256, event.pdfSha256);
    assert.deepEqual(item.mirrorDocument.reviewedPages, event.reviewedPages);
  }
  for (const event of evidence.tsetmc.dividendEvents) {
    const item = actualById.get('TSETMC_PRICE_ADJUST_LIST:' + event.date);
    assert.ok(item, 'missing dividend event ' + event.date);
    assert.equal(item.eventClass, 'PRICE_ADJUSTMENT');
    assert.equal(item.expectedEconomicAction, 'CASH_DIVIDEND');
    assert.equal(item.tsetmc.reportedRatio, event.tsetmcRatio);
    assert.equal(item.tsetmc.dividendRialPerShare, event.dividendRialPerShare);
    assert.equal(item.tsetmc.rawClose, event.rawClose);
    assert.equal(item.tsetmc.nextClose, event.nextClose);
    assert.equal(item.mirrorDocument.fileName, event.pdf);
    assert.equal(item.mirrorDocument.byteLength, event.pdfBytes);
    assert.equal(item.mirrorDocument.pageCount, event.pdfPages);
    assert.equal(item.mirrorDocument.sha256, event.pdfSha256);
    assert.deepEqual(item.mirrorDocument.reviewedPages, event.reviewedPages);
  }

  for (const item of manifest.eventDocuments) {
    assert.equal(item.officialCodal.tracingNo, item.mirrorDocument.fileName.match(/codal-mirror-(\\d+)-/)[1]);
    assert.equal(item.officialCodal.retrievalStatus, 'NOT_RETRIEVED');
    assert.equal(item.officialCodal.originVerified, false);
    assert.equal(item.officialCodal.sha256, null);
    assert.equal(item.legalReview.status, 'PENDING_ORIGINAL_CODAL');
    assert.equal(item.legalReview.effectiveDate, null);
    assert.equal(item.independentCalculation.approved, false);
    assert.equal(item.independentCalculation.ratio, null);
  }

  const schedules = evidence.tsetmc.supplementalDividendSchedules;
  for (let i = 0; i < schedules.length; i++) {
    const actual = manifest.supplementalDocuments[i];
    const expected = schedules[i];
    assert.equal(actual.tracingNo, expected.scheduleTracingNo);
    assert.equal(actual.relatedEventId, 'TSETMC_PRICE_ADJUST_LIST:' + expected.eventDate);
    assert.equal(actual.dividendRialPerShare, expected.dividendRialPerShare);
    assert.equal(actual.mirrorDocument.sha256, expected.pdfSha256);
    assert.equal(actual.officialCodal.originVerified, false);
  }

  assert.deepEqual(
    manifest.anomalies.duplicateAttachments.map(item => item.tracingNumbers),
    evidence.attachmentAnomalies.duplicateHashPairs.map(item => item.tracingNumbers)
  );
  assert.equal(manifest.anomalies.blankPdf.tracingNo, evidence.attachmentAnomalies.blankPdf.tracingNo);
  assert.deepEqual(
    manifest.anomalies.missingPdfAttachments.map(item => item.tracingNo),
    evidence.attachmentAnomalies.noPdfAttachments
  );
  assert.equal(manifest.knownOfficialUrlCandidates.length, 3);
  assert.deepEqual(manifest.knownOfficialUrlCandidates.map(item => item.tracingNo), ['921899', '921904', '922050']);
  assert.ok(manifest.knownOfficialUrlCandidates.every(item => item.originVerified === false && item.retrieved === false));
  assert.equal(actualById.get('TSETMC_INSTRUMENT_SHARE_CHANGE:20220809').officialCodal.pageUrl,
    manifest.knownOfficialUrlCandidates[0].pageUrl);
  assert.equal(actualById.get('TSETMC_PRICE_ADJUST_LIST:20220803').officialCodal.pageUrl,
    manifest.knownOfficialUrlCandidates[1].pageUrl);
  assert.equal(actualById.has('TSETMC_PRICE_ADJUST_LIST:20220803:922050'), false);

  assert.equal(manifest.directCodalAccessAudit.boundedGetRequests, 18);
  assert.equal(manifest.directCodalAccessAudit.connectTimeouts, 16);
  assert.equal(manifest.directCodalAccessAudit.dnsErrors, 2);
  assert.equal(manifest.directCodalAccessAudit.capturedOfficialPdfBytes, 0);
  assert.equal(manifest.acceptance.officialEventDocumentsVerified, 0);
  assert.equal(manifest.acceptance.legalEventMappingsApproved, 0);
  assert.equal(manifest.acceptance.independentRatiosApproved, 0);
  assert.equal(manifest.acceptance.totalReturnCandidate, null);
  assert.equal(manifest.acceptance.capitalAdjustmentAllowed, false);
  assert.equal(manifest.acceptance.attestationIssued, false);
  assert.equal(manifest.acceptance.tradingSignalsEnabled, false);
});

test('known official CODAL URL candidates pass only the static allowlist and are not represented as fetched documents', () => {
  const manifest = require('../release-evidence/2026-12-16-folad-event-document-review-manifest-v1.json');
  const attestor = require('../price-basis-attestor-v1.js');
  for (const candidate of manifest.knownOfficialUrlCandidates) {
    assert.equal(attestor.safeCodalUrl(candidate.pageUrl), candidate.pageUrl);
    assert.equal(attestor.safeCodalUrl(candidate.downloadUrl), candidate.downloadUrl);
    assert.equal(candidate.originVerified, false);
    assert.equal(candidate.retrieved, false);
  }
});

test('direct access transport failure is copied into the review manifest without inferring the cause', () => {
  const manifest = require('../release-evidence/2026-12-16-folad-event-document-review-manifest-v1.json');
  const direct = require('./fixtures/module-3-codal-direct-access-evidence-v1.json');
  const source = direct.observations.directOfficialCandidates;
  assert.deepEqual(manifest.directCodalAccessAudit.candidateTracingNumbers, source.tracingNumbers);
  assert.equal(manifest.directCodalAccessAudit.boundedGetRequests, source.boundedGetRequests);
  assert.equal(manifest.directCodalAccessAudit.connectTimeouts, source.outcomes.CONNECT_TIMEOUT);
  assert.equal(manifest.directCodalAccessAudit.dnsErrors, source.outcomes.DNS);
  assert.equal(manifest.directCodalAccessAudit.capturedOfficialPdfBytes, source.capturedPdfBytes);
  assert.match(manifest.directCodalAccessAudit.cause, /does not establish geo-blocking/);
});
