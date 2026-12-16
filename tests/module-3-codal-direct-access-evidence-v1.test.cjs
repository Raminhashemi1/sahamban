'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const evidence = require('./fixtures/module-3-codal-direct-access-evidence-v1.json');

test('direct CODAL evidence records independent resolver success but TCP/TLS timeouts', () => {
  const x=evidence.observations.githubRunnerTransport;
  assert.deepEqual(x.codalIr.systemDnsA,['185.117.205.17']);
  assert.deepEqual(x.searchCodalIr.cloudflareDohA,['185.117.204.15']);
  assert.deepEqual(x.searchCodalIr.googleDohA,['185.117.204.15']);
  assert.equal(x.codalIr.tcp443,'CONNECT_TIMEOUT');
  assert.equal(x.codalIr.tls443,'CONNECT_TIMEOUT');
  assert.equal(x.searchCodalIr.tcp443,'CONNECT_TIMEOUT');
  assert.equal(x.searchCodalIr.tls443,'CONNECT_TIMEOUT');
  assert.equal(x.tsetmcCdn.tlsAuthorized,true);
  assert.equal(x.tsetmcCdn.tlsProtocol,'TLSv1.3');
});

test('all three official filing candidates timed out and no official PDF bytes were captured', () => {
  const x=evidence.observations.directOfficialCandidates;
  assert.deepEqual(x.tracingNumbers,['921899','921904','922050']);
  assert.equal(x.candidateCount,3);
  assert.equal(x.boundedGetRequests,18);
  assert.deepEqual(x.outcomes,{CONNECT_TIMEOUT:16,DNS:2});
  assert.deepEqual(x.errorCodes,{UND_ERR_CONNECT_TIMEOUT:16,EAI_AGAIN:1,ENOTFOUND:1});
  assert.equal(x.captures.length,3);
  assert.equal(x.captures.reduce((sum,item)=>sum+item.requests,0),18);
  assert.equal(x.capturedPdfBytes,0);
});

test('Cloudflare temporary worker request is an unclassified upstream error, not proof of HTTP denial', () => {
  const x=evidence.observations.cloudflareEphemeralWorker;
  assert.equal(x.deployment,'SUCCESS');
  assert.equal(x.officialSearchStatus,'UPSTREAM_NETWORK_ERROR');
  assert.equal(x.networkCategory,'UNKNOWN');
  assert.equal(x.errorCode,null);
  assert.equal(x.filingDownloadAttempted,false);
  assert.equal(x.subsequentCleanup,'TEMPORARY_WORKER_ALREADY_ABSENT');
});

test('historical mirror evidence remains separate from official CODAL provenance', () => {
  const x=evidence.observations.tsetmcMirrorReconciliation;
  assert.equal(x.preparedDataRows,1353);
  assert.equal(x.eventWindows,14);
  assert.equal(x.windowsWithCandidates,14);
  assert.equal(x.uniqueCandidateTracingNumbers,119);
  assert.equal(x.selectedCandidates,30);
  assert.equal(x.pdfAttachmentsCaptured,28);
  assert.equal(x.source,'TSETMC_CODAL_MIRROR');
  assert.equal(x.officialCodalOriginVerified,false);
});

test('latest live TSETMC three-mode fetch is available but total return remains blocked by the unresolved CODAL overlap', () => {
  const x=evidence.observations.module3LiveThreeMode;
  assert.equal(x.status,'THREE_MODE_FETCHED_FOR_REVIEW');
  assert.deepEqual(x.rows,{raw:1668,totalReturnCandidate:0,capitalOnlyAdjusted:1668});
  assert.equal(x.events.combinedCount,14);
  assert.equal(x.events.overlapCount,1);
  assert.equal(x.totalReturnAvailable,false);
  assert.equal(x.totalReturnUnavailableReason,'UNRESOLVED_CORPORATE_ACTION_OVERLAP_REQUIRES_CODAL');
  assert.equal(x.directCodal,false);
  assert.equal(x.codalSearchSource,'TSETMC_CODAL_MIRROR');
});

test('Iran relay pilot remains explicitly gated and was not deployed by CI', () => {
  const x=evidence.observations.iranRelayPilot;
  assert.equal(x.status,'NOT_RUN');
  assert.match(x.reason,/explicit approval phrase/);
});

test('final disposition fails closed and does not infer a specific network-block cause', () => {
  assert.match(evidence.conclusion,/OFFICIAL_CODAL_SOURCE_UNREACHABLE/);
  assert.equal(evidence.observations.githubRunnerTransport.responseStatuses.http403,0);
  assert.equal(evidence.observations.githubRunnerTransport.responseStatuses.http429,0);
  assert.equal(evidence.observations.githubRunnerTransport.responseStatuses.antiBotPageObserved,false);
  assert.match(evidence.interpretation.limitation,/Do not label the cause as geo-blocking or anti-bot/);
  assert.equal(evidence.disposition.officialCodalOriginVerified,false);
  assert.equal(evidence.disposition.originalReportVerified,false);
  assert.equal(evidence.disposition.legalEventVerified,false);
  assert.equal(evidence.disposition.priceAdjustmentAllowed,false);
  assert.equal(evidence.disposition.totalReturnCandidate,null);
  assert.equal(evidence.disposition.attestationIssued,false);
  assert.equal(evidence.disposition.productionChanged,false);
});
