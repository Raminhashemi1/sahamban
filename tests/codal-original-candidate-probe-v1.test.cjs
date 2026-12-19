'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  CANDIDATES, MAX_PDF_BYTES, officialHost, classifyNetworkError, probeUrl
} = require('./codal-original-candidate-probe-v1.cjs');
const capture = require('./fixtures/codal-original-candidate-capture-audit-v1.json');

const pdf = Buffer.from('%PDF-1.7\nminimal test fixture');

test('only HTTPS CODAL and subdomains are accepted as initial origins', () => {
  assert.equal(officialHost('codal.ir'), true);
  assert.equal(officialHost('www.codal.ir'), true);
  assert.equal(officialHost('notcodal.ir'), false);
  assert.equal(officialHost('codal.ir.attacker.example'), false);
});

test('four fixed CODAL records map to their own official LetterSerials and document URLs', () => {
  assert.deepEqual(CANDIDATES.map(x => x.tracingNo), ['921899', '921904', '922050', '984139']);
  const expected = {
    '921899': { letterSerial: 'mrtzW2jwxRIc2tDPLpJVxg==', letterType: '20', minutesId: 'NfPp8NDziP3bmXn0JB67tA==' },
    '921904': { letterSerial: '8YIDClFbo3ePgKAywImC5A==', letterType: '22', minutesId: 'DRLwcmSkxaOAd9n+pumK2A==' },
    '922050': { letterSerial: 'dUFz+szGGVoQmQ1nCyQYxw==', letterType: '20', minutesId: 'I5bTOMTLjUXy9QPrFLTgsQ==' },
    '984139': { letterSerial: 'dF+38xjRdoEPJErCDuerhA==', letterType: '58' }
  };
  for (const candidate of CANDIDATES) {
    const want = expected[candidate.tracingNo];
    const page = new URL(candidate.pageUrl);
    const pdf = new URL(candidate.pdfUrl);
    assert.equal(page.hostname, 'codal.ir');
    assert.equal(pdf.hostname, 'codal.ir');
    assert.equal(page.searchParams.get('LetterSerial'), want.letterSerial);
    assert.equal(page.searchParams.get('let'), want.letterType);
    assert.equal(pdf.searchParams.get('hs'), want.letterSerial);
    assert.equal(pdf.searchParams.get('let'), want.letterType);
    if (want.minutesId) {
      const minutes = new URL(candidate.minutesUrl);
      assert.equal(minutes.hostname, 'codal.ir');
      assert.equal(minutes.searchParams.get('id'), want.minutesId);
    } else {
      assert.equal(candidate.minutesUrl, undefined);
    }
  }
  assert.equal(CANDIDATES[3].filingType, 'MONTHLY_ACTIVITY_REPORT');
  assert.equal(CANDIDATES[3].periodEndJalali, '1401/06/31');
  assert.equal(CANDIDATES[3].reportedRegisteredCapitalMillionRial, 530000000);
  assert.match(CANDIDATES[3].recordNote, /not the registration notice/i);
  assert.equal(CANDIDATES[0].eventType, 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS');
  assert.equal(CANDIDATES[1].eventType, 'ANNUAL_GENERAL_MEETING_DECISIONS');
  assert.equal(CANDIDATES[2].eventType, 'ANNUAL_GENERAL_MEETING_DECISIONS_CORRECTION_LABEL_SECONDARY_CONFIRMED_LEGAL_PRECEDENCE_UNVERIFIED');
  assert.match(CANDIDATES[2].relationNote, /explicitly labels 922050 as \(اصلاحیه\)/i);
  assert.match(CANDIDATES[2].relationNote, /primary CODAL legal precedence remains unverified/i);
});

test('Folad CODAL tracking ledger preserves the correct 921899 and 921904 filing identities', () => {
  const csvPath = path.join(__dirname, '..', 'data', 'market', 'folad', '2022-08-codal-tracking-ledger.csv');
  const lines = fs.readFileSync(csvPath, 'utf8').trimEnd().split(/\r?\n/);
  const row = trackingNo => {
    const line = lines.find(value => value.startsWith(trackingNo + ','));
    assert.ok(line, 'missing tracking ledger row ' + trackingNo);
    return line.split(',');
  };
  const extraordinary = row('921899');
  assert.equal(extraordinary[21], 'mrtzW2jwxRIc2tDPLpJVxg==');
  assert.equal(extraordinary[23], 'https://codal.ir/Reports/Decision.aspx?LetterSerial=mrtzW2jwxRIc2tDPLpJVxg%3D%3D&ct=0&ft=-1&let=20&rt=0');
  assert.equal(extraordinary[24], 'https://codal.ir/DownloadFile.aspx?ft=1005&hs=mrtzW2jwxRIc2tDPLpJVxg%3D%3D&let=20');
  assert.equal(extraordinary[25], 'https://codal.ir/Reports/DownloadFile.aspx?id=NfPp8NDziP3bmXn0JB67tA%3D%3D');
  const annual = row('921904');
  assert.equal(annual[21], '8YIDClFbo3ePgKAywImC5A==');
  assert.equal(annual[23], 'https://codal.ir/Reports/Decision.aspx?LetterSerial=8YIDClFbo3ePgKAywImC5A%3D%3D&ct=0&ft=-1&let=22&rt=0');
  assert.equal(annual[24], 'https://codal.ir/DownloadFile.aspx?ft=1005&hs=8YIDClFbo3ePgKAywImC5A%3D%3D&let=22');
  assert.equal(annual[25], 'https://codal.ir/Reports/DownloadFile.aspx?id=DRLwcmSkxaOAd9n%2BpumK2A%3D%3D');
  assert.equal(extraordinary[26], 'true');
  assert.equal(extraordinary[27], '86c437f5dbf91c06dee593115928c6005dd2aa80f227703ffcb03e9e0175462d');
  assert.equal(annual[26], 'true');
  assert.equal(annual[27], '200b322075229e867e68eaf0ecdad577de99c5603f63beb6a1c805f498014138');
  const correction = row('922050');
  assert.equal(correction[26], 'true');
  assert.equal(correction[27], 'cc95e21f850abf6c3bddbe504f3efdb32f9bd7a5841b43ef1c71efee2c5a9cfd');
});

test('valid PDF bytes are hashed only after direct official HTTPS, MIME and signature checks', async () => {
  const result = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async (url, options) => {
      assert.equal(new URL(url).hostname, 'codal.ir');
      assert.equal(options.method, 'GET');
      assert.equal(options.redirect, 'manual');
      return new Response(pdf, { status: 200, headers: { 'content-type': 'application/pdf' } });
    }
  });
  assert.equal(result.status, 'DIRECT_CODAL_PDF_BYTES_CAPTURED_CONTENT_UNVERIFIED');
  assert.equal(result.originVerified, true);
  assert.equal(result.originalReportVerified, false);
  assert.equal(result.legalEventVerified, false);
  assert.equal(result.sha256, require('node:crypto').createHash('sha256').update(pdf).digest('hex'));
});

test('same-domain redirects are followed but off-domain redirects are never fetched', async () => {
  let calls = 0;
  const sameDomain = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) return new Response(null, { status: 302, headers: { location: 'https://www.codal.ir/Reports/file.pdf' } });
      return new Response(pdf, { status: 200, headers: { 'content-type': 'application/pdf' } });
    }
  });
  assert.equal(sameDomain.status, 'DIRECT_CODAL_PDF_BYTES_CAPTURED_CONTENT_UNVERIFIED');
  assert.equal(sameDomain.redirectCount, 1);
  assert.equal(calls, 2);

  calls = 0;
  const external = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async () => {
      calls += 1;
      return new Response(null, { status: 302, headers: { location: 'https://files.example.net/document.pdf' } });
    }
  });
  assert.equal(external.status, 'REDIRECT_OUTSIDE_OFFICIAL_DOMAIN');
  assert.equal(external.originVerified, false);
  assert.equal(calls, 1);
});

test('403 and 429 are recorded and never retried or bypassed', async () => {
  for (const [status, expected] of [[403, 'HTTP_403_FORBIDDEN'], [429, 'HTTP_429_RATE_LIMITED']]) {
    let calls = 0;
    const result = await probeUrl(CANDIDATES[0].pdfUrl, {
      kind: 'pdf', tracingNo: '921899',
      fetchImpl: async () => { calls += 1; return new Response('blocked', { status }); }
    });
    assert.equal(result.status, expected);
    assert.equal(calls, 1);
  }
});

test('404 is not represented as a successful empty search or missing legal event', async () => {
  const result = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async () => new Response('not found', { status: 404 })
  });
  assert.equal(result.status, 'HTTP_404_NOT_FOUND');
  assert.equal(result.originalReportVerified, undefined);
});

test('HTML challenge or wrong MIME never produces a PDF hash', async () => {
  const result = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async () => new Response('<html>blocked</html>', { status: 200, headers: { 'content-type': 'text/html' } })
  });
  assert.equal(result.status, 'UNVERIFIED_CONTENT_TYPE');
  assert.equal(result.sha256, undefined);
});

test('PDF MIME without PDF signature is rejected', async () => {
  const result = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async () => new Response('not a pdf', { status: 200, headers: { 'content-type': 'application/pdf' } })
  });
  assert.equal(result.status, 'UNVERIFIED_PDF_SIGNATURE');
  assert.equal(result.sha256, undefined);
});

test('DNS, TLS and connection timeout failures are classified without raw exception text', async () => {
  const dns = new TypeError('fetch failed', { cause: { code: 'EAI_AGAIN' } });
  assert.equal(classifyNetworkError(dns), 'DNS');
  const tls = Object.assign(new Error('TLS'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' });
  assert.equal(classifyNetworkError(tls), 'TLS');
  const timeout = Object.assign(new Error('timeout'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } });
  assert.equal(classifyNetworkError(timeout), 'CONNECT_TIMEOUT');

  const result = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async () => { throw dns; }
  });
  assert.equal(result.status, 'NETWORK_ERROR');
  assert.equal(result.networkCategory, 'DNS');
  assert.equal(result.errorCode, 'EAI_AGAIN');
  assert.equal(result.message, undefined);
});

test('response sizes above the configured limit fail closed', async () => {
  const result = await probeUrl(CANDIDATES[0].pdfUrl, {
    kind: 'pdf', tracingNo: '921899',
    fetchImpl: async () => new Response(new Uint8Array(0), {
      status: 200,
      headers: { 'content-type': 'application/pdf', 'content-length': String(MAX_PDF_BYTES + 1) }
    })
  });
  assert.equal(result.status, 'RESPONSE_SIZE_LIMIT');
  assert.equal(result.sha256, undefined);
});


test('reviewed local capture manifest records the swapped identities, duplicate minutes and unresolved legal gates', () => {
  assert.equal(capture.sourceBundle.zipIntegrity, 'PASS');
  assert.equal(capture.documents.length, 6);
  const mismatches = capture.documents.filter(item => item.identityDisposition === 'FILENAME_AND_CAPTURE_LABEL_MISMATCH');
  assert.deepEqual(mismatches.map(item => [item.capturedTracingNo, item.contentTracingNo]), [['921899','921904'],['921904','921899']]);
  assert.deepEqual(capture.duplicateBinaryGroups[0].files, ['codal-921899-assembly-minutes.pdf','codal-922050-assembly-minutes.pdf']);
  assert.equal(capture.observedDifferences.correctionDesignationSecondaryConfirmed, true);
  assert.equal(capture.observedDifferences.correctionChainVerified, false);
  assert.equal(capture.observedDifferences.separateDividendEvents, false);
  assert.equal(capture.legalFacts.extraordinaryMeeting.capitalIncreaseThousandBillionRial, 237);
  assert.equal(capture.legalFacts.annualMeeting.dpsRial, 1700);
  assert.equal(capture.limitations.priceAdjustmentAllowed, false);
  const mirrorProbe = capture.publicCrossChecks.tsetmcMirrorCandidateProbe;
  assert.equal(mirrorProbe.workflowRunId, 50366785796);
  assert.equal(mirrorProbe.artifactId, 17258696526);
  assert.equal(mirrorProbe.candidatesRequested, 32);
  assert.equal(mirrorProbe.preparedDataStatus, 'NETWORK_ERROR');
  assert.equal(mirrorProbe.preparedDataRows, 0);
  assert.equal(mirrorProbe.eventWindows, 14);
  assert.equal(mirrorProbe.eventWindowsWithCandidates, 0);
  assert.equal(mirrorProbe.attachmentMetadataNetworkErrorCount, 32);
  assert.equal(mirrorProbe.pdfFilesCaptured, 0);
  assert.equal(mirrorProbe.networkFailureDetailRetained, false);
  assert.equal(mirrorProbe.directCodal, false);
  assert.equal(mirrorProbe.officialCodalOriginVerified, false);
  assert.equal(mirrorProbe.legalRegistrationDateVerified, false);
  assert.ok(mirrorProbe.registrationCandidates.some(x => x.tracingNo === '948692' && x.status === 'NETWORK_ERROR'));
  assert.ok(mirrorProbe.registrationCandidates.some(x => x.tracingNo === '1004878' && x.status === 'NETWORK_ERROR'));
  assert.equal(mirrorProbe.repeat.workflowRunId, 50368305999);
  assert.equal(mirrorProbe.repeat.artifactId, 17259016757);
  assert.equal(mirrorProbe.repeat.preparedDataStatus, 'NETWORK_ERROR');
  assert.equal(mirrorProbe.repeat.candidatesRequested, 32);
  assert.equal(mirrorProbe.repeat.attachmentMetadataNetworkErrorCount, 32);
  assert.equal(mirrorProbe.repeat.pdfFilesCaptured, 0);
  assert.equal(mirrorProbe.repeat.sameOutcomeAsFirstRun, true);
  const noticeCandidates = capture.registrationDateResolution.secondaryRegistrationNoticeCandidates;
  assert.deepEqual(noticeCandidates.map(x => x.tracingNo), ['944069', '948692']);
  assert.equal(noticeCandidates[0].dateJalali, '1401/07/16');
  assert.equal(noticeCandidates[1].dateJalali, '1401/07/30');
  assert.equal(noticeCandidates.every(x => x.evidenceClass === 'SECONDARY_MIRROR_ARCHIVE_CANDIDATE_ONLY'), true);
  assert.equal(noticeCandidates.every(x => x.officialSearchMetadataCaptured === false && x.originalPdfCaptured === false), true);
  const capturePlan = capture.registrationDateResolution.registrationNoticeCapturePlan;
  assert.deepEqual(capturePlan.exactTracingNumberSearches, ['944069', '948692']);
  assert.equal(capturePlan.officialPdfTracingNo, '948692');
  assert.equal(capturePlan.executed, false);
  assert.equal(capturePlan.legalRegistrationDateVerified, false);
  assert.equal(capturePlan.explicitApprovalPhrase, 'RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST');
  const resolution = capture.registrationDateResolution;
  assert.equal(resolution.event.trackingNo, '921899');
  assert.equal(resolution.secondaryShareCountChange.dateJalali, '1401/05/18');
  assert.equal(resolution.secondaryShareCountChange.sourceField, 'تاریخ تغییر تعداد سهام');
  assert.equal(resolution.secondaryShareCountChange.legalRegistrationDateProven, false);
  assert.equal(resolution.secondaryShareCountChange.exDateProven, false);
  assert.equal(resolution.secondaryPriceAdjustment.dateJalali, '1401/05/12');
  assert.equal(resolution.secondaryPriceAdjustment.arithmeticMatch, true);
  assert.equal(resolution.secondaryPriceAdjustment.primaryTsetmcAttributionVerified, false);
  assert.equal(resolution.laterCapitalStatus.reportPeriodEndJalali, '1401/06/31');
  assert.equal(resolution.laterCapitalStatus.exactRegistrationDateProven, false);
  assert.equal(resolution.primaryEvidence.codalRegistrationNoticeCaptured, false);
  assert.equal(resolution.primaryEvidence.tsetmcPriceAdjustPayloadCaptured, false);
  assert.equal(resolution.primaryEvidence.tsetmcShareChangePayloadCaptured, false);
  assert.equal(resolution.primaryEvidence.searchMissIsProofOfAbsence, false);
  assert.equal(resolution.pdfTimingConstraint.sourceTrackingNo, '921899');
  assert.equal(resolution.pdfTimingConstraint.localZipMember, 'codal-921904-main-report.pdf');
  assert.equal(resolution.pdfTimingConstraint.pageNumber, 2);
  assert.match(resolution.pdfTimingConstraint.sourceText, /تا زمان برگزاری این مجمع/);
  assert.equal(resolution.pdfTimingConstraint.extraordinaryMeetingDateTimeJalali, '1401/05/11 09:00');
  assert.equal(resolution.pdfTimingConstraint.sha256, '86c437f5dbf91c06dee593115928c6005dd2aa80f227703ffcb03e9e0175462d');
  assert.equal(resolution.pdfTimingConstraint.referencedAnnualMeetingTrackingNo, '921904');
  assert.equal(resolution.pdfTimingConstraint.annualMeetingDateJalali, '1401/05/11');
  assert.equal(resolution.pdfTimingConstraint.annualMeetingScheduledStartTimeJalali, '10:00');
  assert.equal(resolution.pdfTimingConstraint.registrationNotBeforeAnnualMeeting, true);
  assert.equal(resolution.pdfTimingConstraint.annualMeetingEndTimeKnown, false);
  assert.equal(resolution.pdfTimingConstraint.exactRegistrationDateProvided, false);
  assert.equal(resolution.primaryTsetmcLivePacket.captureRunId, 49573025960);
  assert.equal(resolution.primaryTsetmcLivePacket.packetStatus, 'THREE_MODE_FETCHED_FOR_REVIEW');
  assert.equal(resolution.primaryTsetmcLivePacket.shareChange.dateJalali, '1401/05/18');
  assert.equal(resolution.primaryTsetmcLivePacket.shareChange.oldShares, 293000000000);
  assert.equal(resolution.primaryTsetmcLivePacket.shareChange.newShares, 530000000000);
  assert.equal(resolution.primaryTsetmcLivePacket.priceAdjustment.dateJalali, '1401/05/12');
  assert.equal(resolution.primaryTsetmcLivePacket.priceAdjustment.ratio, 0.8478066248880931);
  assert.equal(resolution.primaryTsetmcLivePacket.normalizedEventRowsCaptured, true);
  assert.equal(resolution.primaryTsetmcLivePacket.rawResponseBodyRetained, false);
  assert.equal(resolution.primaryTsetmcLivePacket.transport, 'ALLOWLISTED_CLOUDFLARE_WORKER_PROXY');
  assert.equal(resolution.primaryTsetmcLivePacket.artifactId, 16896636815);
  assert.equal(resolution.primaryTsetmcLivePacket.artifactZipByteCount, 4668);
  assert.equal(resolution.primaryTsetmcLivePacket.artifactZipSha256, 'aeaa9eb3d511a981b107a40a5381bc9092b5d6359ee7f265044108895f10cce3');
  assert.equal(resolution.primaryTsetmcLivePacket.extractedJsonByteCount, 49616);
  assert.equal(resolution.primaryTsetmcLivePacket.extractedJsonSha256, '825f19688f1ea78516b261efb253fd9b4504d40bd20b87509d049a48de76ac95');
  assert.equal(resolution.primaryTsetmcLivePacket.reviewPacketStatus, 'REVIEW_REQUIRED');
  assert.equal(resolution.primaryTsetmcLivePacket.codalSearchFailedWindowCount, 14);
  assert.equal(resolution.primaryTsetmcLivePacket.originalDocumentCandidateCount, 0);
  assert.equal(resolution.primaryTsetmcLivePacket.attestationStatus, 'NOT_ISSUED');
  assert.equal(resolution.secondaryPriceAdjustment.primaryTsetmcEventRowCaptured, true);
  assert.equal(resolution.secondaryPriceAdjustment.primaryTsetmcCauseAttributionVerified, false);
  assert.equal(resolution.primaryEvidence.tsetmcEventRowsCapturedFromAllowlistedWorker, true);
  assert.equal(resolution.primaryEvidence.rawTsetmcResponseBodyRetained, false);
  assert.equal(resolution.primaryTsetmcLivePacket.legalRegistrationDateProven, false);
  assert.equal(resolution.primaryTsetmcLivePacket.exDateProven, false);
  assert.equal(resolution.primaryEvidence.normalizedTsetmcEventRowsCaptured, true);
  assert.equal(resolution.disposition.marketShareCountChangeDateJalali, '1401/05/18');
  assert.equal(resolution.disposition.legalRegistrationDateJalali, null);
  assert.equal(resolution.disposition.doNotPromote1401_05_18ToLegalRegistrationDate, true);
  assert.equal(resolution.registrationNoticeCandidate2022.tracingNo, '948692');
  assert.equal(resolution.registrationNoticeCandidate2022.publishedDateJalali, '1401/07/30');
  assert.equal(resolution.registrationNoticeCandidate2022.title, 'آگهی ثبت افزایش سرمایه');
  assert.equal(resolution.registrationNoticeCandidate2022.pdfCaptured, false);
  assert.equal(resolution.registrationNoticeCandidate2022.exactRegistrationDateJalali, null);
  assert.equal(resolution.delayNoticeCandidate2022.tracingNo, '944069');
  assert.equal(resolution.delayNoticeCandidate2022.publishedDateJalali, '1401/07/16');
  assert.equal(resolution.mirrorReprobe2022.candidateCount, 32);
  assert.equal(resolution.mirrorReprobe2022.attachmentMetadataNetworkErrorCount, 32);
  assert.equal(resolution.mirrorReprobe2022.capturedPdfCount, 0);
  assert.equal(resolution.mirrorReprobe2022.secondAttempt.workflowRunId, 50368305999);
  assert.equal(resolution.mirrorReprobe2022.secondAttempt.artifactId, 17259016757);
  assert.equal(resolution.mirrorReprobe2022.secondAttempt.attachmentMetadataNetworkErrorCount, 32);
  assert.equal(resolution.mirrorReprobe2022.secondAttempt.capturedPdfCount, 0);
  assert.equal(resolution.mirrorReprobe2022.secondAttempt.artifactZipSha256, '83eaada2f281b2254314b48a115f9d3f7b9bb0c03659d5d29e93180a2b84f7cf');
  assert.equal(resolution.disposition.legalRegistrationDateJalali, null);
  assert.equal(resolution.disposition.registrationNoticeCandidatePublicationDateJalali, '1401/07/30');
  assert.equal(resolution.secondaryRegistrationNoticeCandidates.length, 2);
  assert.equal(resolution.secondaryRegistrationNoticeCandidates[0].tracingNo, '944069');
  assert.equal(resolution.secondaryRegistrationNoticeCandidates[0].dateJalali, '1401/07/16');
  assert.equal(resolution.secondaryRegistrationNoticeCandidates[0].originalPdfCaptured, false);
  assert.equal(resolution.secondaryRegistrationNoticeCandidates[1].tracingNo, '948692');
  assert.equal(resolution.secondaryRegistrationNoticeCandidates[1].dateJalali, '1401/07/30');
  assert.equal(resolution.secondaryRegistrationNoticeCandidates[1].originalPdfCaptured, false);
  assert.equal(resolution.secondaryRegistrationNoticeCandidates[1].capturePdfPlanned, true);
  const mirrorNoticeRecords = capture.publicCrossChecks.registrationNoticeCandidates.records;
  assert.deepEqual(mirrorNoticeRecords.map(x => x.tracingNo), ['944069', '948692']);
  assert.deepEqual(mirrorNoticeRecords.map(x => x.publishedDateJalali), ['1401/07/16', '1401/07/30']);
  assert.deepEqual(mirrorNoticeRecords.map(x => x.hasPdf), [false, true]);
  assert.equal(resolution.secondaryCandidateRegistrationWindow.evidenceClass, 'SECONDARY_METADATA_CANDIDATE_WINDOW_ONLY');
  assert.equal(resolution.disposition.registrationDateCandidateWindowJalali.after, '1401/07/16');
  assert.equal(resolution.disposition.registrationDateCandidateWindowJalali.onOrBefore, '1401/07/30');
  assert.equal(resolution.disposition.registrationNoticeCandidateTracingNo, '948692');
  assert.equal(resolution.disposition.registrationDelayNoticeCandidateTracingNo, '944069');
  assert.equal(resolution.disposition.legalRegistrationDateJalali, null);
  assert.equal(capture.publicCrossChecks.registrationNoticeCandidates.primaryOfficialCodalBytesCaptured, false);


  assert.equal(resolution.disposition.legalRegistrationDateJalali, null);
  assert.equal(resolution.disposition.effectiveExDateJalali, null);
  assert.equal(resolution.disposition.doNotPromote1401_05_18ToLegalRegistrationDate, true);
  assert.equal(resolution.disposition.priceAdjustmentAllowed, false);
  assert.equal(resolution.disposition.totalReturnApproved, false);
});


test('local capture bundle resolves the mislabeled 921899 and 921904 members by PDF content', () => {
  const resolved = capture.resolvedDocumentMapping;
  assert.equal(resolved.length, 3);
  const egm = resolved.find(item => item.trackingNo === '921899');
  const agm = resolved.find(item => item.trackingNo === '921904');
  assert.equal(egm.eventType, 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS');
  assert.equal(egm.letterSerial, 'mrtzW2jwxRIc2tDPLpJVxg==');
  assert.equal(egm.letterType, '20');
  assert.equal(egm.minutesAttachmentId, 'NfPp8NDziP3bmXn0JB67tA==');
  assert.equal(egm.mainReportFile, 'codal-921904-main-report.pdf');
  assert.equal(egm.minutesFile, 'codal-921904-assembly-minutes.pdf');
  assert.equal(agm.eventType, 'ANNUAL_GENERAL_MEETING_DECISIONS');
  assert.equal(agm.letterSerial, '8YIDClFbo3ePgKAywImC5A==');
  assert.equal(agm.letterType, '22');
  assert.equal(agm.minutesAttachmentId, 'DRLwcmSkxaOAd9n+pumK2A==');
  assert.equal(agm.mainReportFile, 'codal-921899-main-report.pdf');
  assert.equal(agm.minutesFile, 'codal-921899-assembly-minutes.pdf');
  assert.equal(agm.minutesSha256, resolved.find(item => item.trackingNo === '922050').minutesSha256);
});

test('secondary publication chronology and market clues do not promote unresolved legal dates or price adjustments', () => {
  const posts = capture.publicCrossChecks.codal360PublicationChronology.posts;
  assert.deepEqual(posts.map(item => item.trackingNo), ['921899','921904','922050']);
  assert.equal(posts[1].publishedAtJalali, '1401-05-11 23:39:48');
  assert.equal(posts[2].publishedAtJalali, '1401-05-12 16:14:46');
  assert.equal(capture.publicCrossChecks.codal360PublicationChronology.laterPostGapSeconds, 59698);
  assert.equal(capture.publicCrossChecks.codal360PublicationChronology.correctionChainProven, false);
  const codalUrls = capture.publicCrossChecks.codal360PublicationChronology.codalUrls;
  assert.deepEqual(codalUrls.map(item => item.trackingNo), ['921899','921904','922050']);
  assert.equal(codalUrls[0].letterSerial, 'mrtzW2jwxRIc2tDPLpJVxg==');
  assert.equal(codalUrls[0].pageUrl, 'https://codal.ir/Reports/Decision.aspx?LetterSerial=mrtzW2jwxRIc2tDPLpJVxg%3D%3D&ct=0&ft=-1&let=20&rt=0');
  assert.equal(codalUrls[1].letterSerial, '8YIDClFbo3ePgKAywImC5A==');
  assert.equal(codalUrls[2].letterSerial, 'dUFz+szGGVoQmQ1nCyQYxw==');
  assert.equal(new URL(codalUrls[0].pageUrl).searchParams.get('let'), '20');
  assert.equal(new URL(codalUrls[1].pageUrl).searchParams.get('let'), '22');
  assert.notEqual(codalUrls[1].letterSerial, codalUrls[2].letterSerial);
  assert.equal(capture.publicCrossChecks.codal360PublicationChronology.directCodalUrlsRecoveredFromRelay, true);
  const correction = capture.publicCrossChecks.codalPlusCorrectionLabel;
  assert.equal(correction.correctionDesignationSecondaryConfirmed, true);
  assert.equal(correction.original.trackingNo, '921904');
  assert.equal(correction.correction.trackingNo, '922050');
  assert.equal(correction.correction.codalLabel.includes('(اصلاحیه)'), true);
  assert.equal(correction.correction.boardAttendanceFeeRialPerMeeting, 90000000);
  assert.equal(correction.original.boardAttendanceFeeRialPerMeeting, 45000000);
  assert.equal(correction.legalPrecedenceVerified, false);
  assert.equal(correction.countAsSeparateDividendEvents, false);
  assert.equal(capture.publicCrossChecks.correctionDesignation.status, 'CORRECTION_DESIGNATION_SECONDARY_CONFIRMED_LEGAL_PRECEDENCE_UNVERIFIED');
  assert.equal(capture.publicCrossChecks.correctionDesignation.directCodalReportListFetched, false);
  const capitalStatus = capture.publicCrossChecks.capitalStatusAsOfSecondary;
  assert.equal(capitalStatus.trackingNo, '984139');
  assert.equal(capitalStatus.reportPeriodEndJalali, '1401/06/31');
  assert.equal(capitalStatus.registeredCapitalMillionRial, 530000000);
  assert.equal(capitalStatus.captureStatus, 'DIRECT_CAPTURE_ATTEMPTED_NETWORK_TIMEOUT');
  assert.equal(capitalStatus.captureAttempt.requests, 11);
  assert.equal(capitalStatus.captureAttempt.capturedPdfDocumentCount, 0);
  assert.equal(capitalStatus.captureAttempt.networkCategory, 'CONNECT_TIMEOUT');
  assert.equal(capture.publicCrossChecks.tsetmcDirectProbe.status, 'DIRECT_PROBE_ATTEMPTED_NETWORK_TIMEOUT');
  assert.deepEqual(capture.publicCrossChecks.tsetmcDirectProbe.captureAttempt.statuses, ['NETWORK_ERROR','NETWORK_ERROR']);
  assert.equal(capture.publicCrossChecks.tsetmcDirectProbe.noAdjustmentOrTotalReturnApproval, true);
  assert.equal(capture.publicCrossChecks.portfolioCorrectionSignal.publishedAtJalali, '1401/06/06 13:31:27');
  const approval = capture.publicCrossChecks.capitalIncreaseApprovalSecondary;
  assert.equal(approval.regulatorPermissionCode, 'DPM-IOP-01A-036');
  assert.equal(approval.correctedProposedIncreaseRial, 237000000000000);
  assert.equal(approval.officialCodalRegistrationNoticeCaptured, false);
  const market = capture.publicCrossChecks.marketDataSecondary;
  assert.equal(market.shareCountChange.dateJalali, '1401/05/18');
  assert.equal(market.shareCountChange.sharesBefore, 293000000000);
  assert.equal(market.shareCountChange.sharesAfter, 530000000000);
  assert.equal(market.shareCountChange.legalRegistrationDateProven, false);
  assert.equal(market.directTsetmcCorporateActionFeedVerified, true);
  assert.equal(market.directTsetmcEvidenceRunId, 49573025960);
  assert.equal(market.priceAdjustmentObservation.dateJalali, '1401/05/12');
  assert.equal(market.priceAdjustmentObservation.reportedFactor, 0.8478);
  assert.equal(market.priceAdjustmentObservation.causeIdentifiedBySource, false);
  assert.equal(market.priceAdjustmentObservation.primaryTsetmcEventVerified, true);
  assert.equal(market.priceAdjustmentObservation.primaryTsetmcCauseVerified, false);
  assert.equal(market.priceAdjustmentAllowed, false);
  assert.equal(capture.limitations.priceAdjustmentAllowed, false);
});
