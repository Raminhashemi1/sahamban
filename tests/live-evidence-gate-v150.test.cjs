'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateLiveEvidence } = require('./live-evidence-gate-v150.cjs');

function completeReport() {
  return {
    tsetmc: {
      historyRange: { rowCount: 100 },
      series: { rawRows: 100, capitalOnlyRows: 100, totalReturnRows: 100 },
      events: { totalReturnAvailable: true, overlapCount: 0 }
    },
    codalSearch: {
      complete: true,
      directCodal: true,
      originVerified: true,
      fallbackUsed: false,
      eventWindowCount: 2,
      failedWindowCount: 0,
      eventWindows: [1, 2].map(() => ({
        complete: true,
        status: 'DIRECT_CODAL_WINDOW_COMPLETE'
      }))
    },
    originalDocuments: {
      complete: false,
      candidatePoolCount: 119,
      candidateCount: 119,
      selectedCandidateCount: 2,
      verifiedSelectedDocumentCount: 2,
      attemptedCount: 2,
      candidateTransportComplete: true,
      eventWindowCount: 2,
      coveredEventWindowCount: 2,
      eventWindowCoverageComplete: true,
      legalEventMappingComplete: false,
      results: [{ tracingNo: '1001', originVerified: true }, { tracingNo: '1002', originVerified: true }]
    },
    attestation: { status: 'NOT_ISSUED' }
  };
}

test('fails closed when the live evidence artifact is missing', () => {
  const result = evaluateLiveEvidence(null);
  assert.equal(result.ok, false);
  assert.equal(result.checks.length, 1);
  assert.equal(result.checks[0].ok, false);
});

test('accepts complete source transport evidence when selected CODAL candidates cover every event window', () => {
  const result = evaluateLiveEvidence(completeReport());
  assert.equal(result.ok, true);
  assert.equal(result.checks.length, 5);
  assert.match(result.summary, /source evidence checks passed/);
  assert.match(result.summary, /Independent document\/ratio review/);
});

test('rejects TSETMC status when total-return series is unavailable or overlaps remain', () => {
  const report = completeReport();
  report.tsetmc.series.totalReturnRows = 0;
  report.tsetmc.events.totalReturnAvailable = false;
  report.tsetmc.events.overlapCount = 1;
  const result = evaluateLiveEvidence(report);
  assert.equal(result.checks.find(x => x.name.includes('total-return')).ok, false);
  assert.equal(result.ok, false);
});

test('rejects missing, partial, mirror-sourced or mismatched CODAL windows', () => {
  for (const mutate of [
    report => { report.codalSearch.complete = false; },
    report => { report.codalSearch.directCodal = false; },
    report => { report.codalSearch.fallbackUsed = true; },
    report => { report.codalSearch.eventWindows[1].complete = false; },
    report => { report.codalSearch.eventWindowCount = 3; }
  ]) {
    const report = completeReport();
    mutate(report);
    const result = evaluateLiveEvidence(report);
    assert.equal(result.checks.find(x => x.name.includes('CODAL event windows')).ok, false);
    assert.equal(result.ok, false);
  }
});

test('rejects incomplete or unverified selected CODAL candidate transport', () => {
  for (const mutate of [
    report => { report.originalDocuments.candidateTransportComplete = false; },
    report => { report.originalDocuments.results[0].originVerified = false; },
    report => { report.originalDocuments.coveredEventWindowCount = 1; },
    report => { report.originalDocuments.eventWindowCoverageComplete = false; },
    report => { report.originalDocuments.legalEventMappingComplete = true; },
    report => { report.originalDocuments.attemptedCount = 1; }
  ]) {
    const report = completeReport();
    mutate(report);
    const result = evaluateLiveEvidence(report);
    assert.equal(result.checks.find(x => x.name.includes('candidate documents')).ok, false);
    assert.equal(result.ok, false);
  }
});

test('does not accept legacy all-candidate completion without explicit selected-window transport evidence', () => {
  const report = completeReport();
  delete report.originalDocuments.candidateTransportComplete;
  delete report.originalDocuments.selectedCandidateCount;
  delete report.originalDocuments.eventWindowCount;
  delete report.originalDocuments.coveredEventWindowCount;
  delete report.originalDocuments.eventWindowCoverageComplete;
  const result = evaluateLiveEvidence(report);
  assert.equal(result.checks.find(x => x.name.includes('candidate documents')).ok, false);
  assert.equal(result.ok, false);
});
