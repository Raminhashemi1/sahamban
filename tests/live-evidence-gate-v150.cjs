'use strict';

function evaluateLiveEvidence(report) {
  const checks = [];
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    checks.push({
      name: 'Module 3 live evidence artifact',
      ok: false,
      detail: 'Missing or unreadable evidence artifact'
    });
  } else {
    const tsetmc = report.tsetmc || {};
    const series = tsetmc.series || {};
    const events = tsetmc.events || {};
    const rawRows = Number(series.rawRows || 0);
    const capitalRows = Number(series.capitalOnlyRows || 0);
    const totalRows = Number(series.totalReturnRows || 0);

    checks.push({
      name: 'TSETMC raw price history',
      ok: rawRows > 0 && rawRows === Number(tsetmc.historyRange?.rowCount || 0),
      detail: String(rawRows) + ' rows'
    });
    checks.push({
      name: 'TSETMC capital-only adjusted history',
      ok: capitalRows > 0 && capitalRows === rawRows,
      detail: String(capitalRows) + '/' + String(rawRows) + ' rows'
    });
    checks.push({
      name: 'TSETMC total-return series and event reconciliation',
      ok: events.totalReturnAvailable === true && events.overlapCount === 0 &&
        totalRows > 0 && totalRows === rawRows,
      detail: String(totalRows) + '/' + String(rawRows) +
        ' rows; ' + String(events.overlapCount ?? 'unknown') + ' unresolved overlaps'
    });

    const codal = report.codalSearch || {};
    const windows = Array.isArray(codal.eventWindows) ? codal.eventWindows : [];
    const expectedWindows = Number(codal.eventWindowCount || 0);
    const completeWindows = windows.filter(item =>
      item.complete === true && item.status === 'DIRECT_CODAL_WINDOW_COMPLETE').length;
    checks.push({
      name: 'All official CODAL event windows',
      ok: codal.complete === true && codal.directCodal === true &&
        codal.originVerified === true && codal.fallbackUsed === false &&
        Number.isSafeInteger(expectedWindows) && expectedWindows > 0 &&
        windows.length === expectedWindows && completeWindows === expectedWindows &&
        codal.failedWindowCount === 0,
      detail: String(completeWindows) + '/' + String(expectedWindows) + ' windows complete'
    });

    const docs = report.originalDocuments || {};
    const results = Array.isArray(docs.results) ? docs.results : [];
    const selectedCount = Number(docs.selectedCandidateCount || 0);
    const expectedDocumentWindows = Number(docs.eventWindowCount || 0);
    const coveredWindows = Number(docs.coveredEventWindowCount || 0);
    checks.push({
      name: 'Selected official CODAL candidate documents (transport only)',
      ok: docs.candidateTransportComplete === true &&
        Number.isSafeInteger(selectedCount) && selectedCount > 0 &&
        docs.attemptedCount === selectedCount &&
        results.length === selectedCount &&
        results.every(item => item.originVerified === true) &&
        Number.isSafeInteger(expectedDocumentWindows) && expectedDocumentWindows > 0 &&
        coveredWindows === expectedDocumentWindows &&
        docs.eventWindowCoverageComplete === true &&
        docs.legalEventMappingComplete === false,
      detail: String(docs.verifiedSelectedDocumentCount ?? 0) + '/' +
        String(selectedCount) + ' selected documents verified; ' +
        String(coveredWindows) + '/' + String(expectedDocumentWindows) +
        ' event windows; ' + String(docs.candidatePoolCount ?? 0) +
        ' total candidates (not all downloaded)'
    });
  }

  const ok = checks.length > 0 && checks.every(check => check.ok);
  const summary = [
    '## Manual live evidence gate',
    '',
    '| Evidence | Result | Detail |',
    '|---|---|---|',
    ...checks.map(check => '| ' + check.name + ' | ' +
      (check.ok ? 'PASS' : 'BLOCKED') + ' | ' + check.detail.replaceAll('|', '/') + ' |'),
    '',
    report ? '**Attestation:** ' + String(report.attestation?.status || 'NOT_ISSUED') :
      '**Attestation:** evidence file unavailable',
    '',
    ok ?
      '**Verdict: source evidence checks passed.** Independent document/ratio review, trust-anchor configuration, and authorized signing remain separate requirements.' :
      '**Verdict: BLOCKED.** Live source evidence is incomplete; no price-basis attestation or trading authorization is permitted.'
  ].join(String.fromCharCode(10)) + String.fromCharCode(10);

  return { ok, checks, summary };
}

module.exports = { evaluateLiveEvidence };
