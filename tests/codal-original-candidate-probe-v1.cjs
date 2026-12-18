'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_PAGE_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 3;

const CANDIDATES = Object.freeze([
  {
    tracingNo: '921899',
    eventType: 'EXTRAORDINARY_GENERAL_MEETING_DECISIONS',
    pageUrl: 'https://codal.ir/Reports/Decision.aspx?LetterSerial=8YIDClFbo3ePgKAywImC5A%3D%3D&ct=0&ft=-1&let=22&rt=0',
    pdfUrl: 'https://codal.ir/DownloadFile.aspx?ft=1005&hs=8YIDClFbo3ePgKAywImC5A%3D%3D&let=22',
    minutesUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=DRLwcmSkxaOAd9n%2BpumK2A%3D%3D'
  },
  {
    tracingNo: '921904',
    eventType: 'ANNUAL_GENERAL_MEETING_DECISIONS',
    pageUrl: 'https://codal.ir/Reports/Decision.aspx?LetterSerial=mrtzW2jwxRIc2tDPLpJVxg%3D%3D&ct=0&ft=-1&let=20&rt=0',
    pdfUrl: 'https://codal.ir/DownloadFile.aspx?ft=1005&hs=mrtzW2jwxRIc2tDPLpJVxg%3D%3D&let=20',
    minutesUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=NfPp8NDziP3bmXn0JB67tA%3D%3D'
  },
  {
    tracingNo: '922050',
    eventType: 'ANNUAL_GENERAL_MEETING_DECISIONS_CORRECTION_LABEL_SECONDARY_CONFIRMED_LEGAL_PRECEDENCE_UNVERIFIED',
    pageUrl: 'https://codal.ir/Reports/Decision.aspx?LetterSerial=dUFz%2BszGGVoQmQ1nCyQYxw%3D%3D&ct=0&ft=-1&let=20&rt=0',
    pdfUrl: 'https://codal.ir/DownloadFile.aspx?ft=1005&hs=dUFz%2BszGGVoQmQ1nCyQYxw%3D%3D&let=20',
    minutesUrl: 'https://codal.ir/Reports/DownloadFile.aspx?id=I5bTOMTLjUXy9QPrFLTgsQ%3D%3D',
    relationNote: 'CodalPlus secondary archive explicitly labels 922050 as (اصلاحیه), published after original 921904; it reports 90m versus 45m rial board-attendance fee. The captured main reports also differ in other-matters text; the assembly-minutes PDFs are byte-identical. Treat as corrected-filing designation corroborated by secondary archive, while primary CODAL legal precedence remains unverified. Do not count as a second dividend event.'
  },
  {
    tracingNo: '984139',
    eventType: 'MONTHLY_ACTIVITY_REPORT_CORRECTION_POST_INCREASE_CAPITAL_CROSS_CHECK',
    filingType: 'MONTHLY_ACTIVITY_REPORT',
    pageUrl: 'https://codal.ir/Reports/Decision.aspx?LetterSerial=dF%2B38xjRdoEPJErCDuerhA%3D%3D&ct=0&ft=-1&let=58&rt=0',
    pdfUrl: 'https://codal.ir/DownloadFile.aspx?ft=1005&hs=dF%2B38xjRdoEPJErCDuerhA%3D%3D&let=58',
    periodEndJalali: '1401/06/31',
    reportedRegisteredCapitalMillionRial: 530000000,
    recordNote: 'Secondary Codal360 relay reports registered capital 530,000,000 million rial for the month ended 1401/06/31. This is a post-increase capital-status cross-check, not the registration notice or exact registration date.'
  }
]);

function officialHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === 'codal.ir' || host.endsWith('.codal.ir');
}

function safePath(url) {
  try {
    const u = new URL(url);
    return u.pathname;
  } catch {
    return null;
  }
}

function classifyNetworkError(error) {
  const code = String(error?.cause?.code || error?.code || '').toUpperCase();
  const name = String(error?.name || 'Error');
  if (['EAI_AGAIN', 'ENOTFOUND', 'EAI_FAIL', 'EAI_NODATA'].includes(code)) return 'DNS';
  if (/^(CERT_|ERR_TLS_|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT)/.test(code)) return 'TLS';
  if (['UND_ERR_CONNECT_TIMEOUT', 'ETIMEDOUT', 'ECONNABORTED', 'ABORT_ERR'].includes(code) ||
      name === 'AbortError' || name === 'TimeoutError') return 'CONNECT_TIMEOUT';
  if (code === 'ECONNREFUSED') return 'CONNECTION_REFUSED';
  if (['ECONNRESET', 'UND_ERR_SOCKET', 'EPIPE'].includes(code)) return 'CONNECTION_RESET';
  return 'UNKNOWN';
}

async function readBounded(response, maxBytes) {
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    const error = new Error('RESPONSE_SIZE_LIMIT');
    error.code = 'RESPONSE_SIZE_LIMIT';
    throw error;
  }
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      total += chunk.length;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        const error = new Error('RESPONSE_SIZE_LIMIT');
        error.code = 'RESPONSE_SIZE_LIMIT';
        throw error;
      }
      chunks.push(chunk);
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  return Buffer.concat(chunks, total);
}

async function probeUrl(url, {
  kind,
  tracingNo,
  fetchImpl = globalThis.fetch,
  timeoutMs = TIMEOUT_MS
} = {}) {
  let current;
  try { current = new URL(url); } catch {
    return { tracingNo, kind, status: 'INVALID_URL', originVerified: false };
  }
  if (current.protocol !== 'https:' || !officialHost(current.hostname)) {
    return { tracingNo, kind, status: 'INVALID_OFFICIAL_SOURCE', originVerified: false };
  }

  let redirectCount = 0;
  let response;
  try {
    while (true) {
      response = await fetchImpl(current.href, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: kind === 'pdf' ? 'application/pdf, application/octet-stream;q=0.8' : 'text/html' }
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers?.get?.('location');
      if (!location) {
        return { tracingNo, kind, status: 'REDIRECT_WITHOUT_LOCATION', httpStatus: response.status,
          originVerified: false, redirectCount };
      }
      const next = new URL(location, current);
      if (next.protocol !== 'https:' || !officialHost(next.hostname)) {
        return { tracingNo, kind, status: 'REDIRECT_OUTSIDE_OFFICIAL_DOMAIN', httpStatus: response.status,
          originVerified: false, redirectCount, finalHost: next.hostname };
      }
      if (redirectCount >= MAX_REDIRECTS) {
        return { tracingNo, kind, status: 'REDIRECT_LIMIT_EXCEEDED', httpStatus: response.status,
          originVerified: false, redirectCount };
      }
      current = next;
      redirectCount += 1;
    }
  } catch (error) {
    const code = String(error?.cause?.code || error?.code || '');
    return {
      tracingNo, kind, status: 'NETWORK_ERROR', originVerified: false,
      networkCategory: classifyNetworkError(error),
      errorName: String(error?.name || 'Error'),
      errorCode: code || null
    };
  }

  const base = {
    tracingNo, kind, httpStatus: response.status,
    contentType: String(response.headers?.get?.('content-type') || '').split(';')[0].trim().toLowerCase() || null,
    originVerified: officialHost(current.hostname),
    requestedPath: safePath(url),
    finalHost: current.hostname,
    finalPath: safePath(current.href),
    redirectCount
  };

  if (response.status === 403) return { ...base, status: 'HTTP_403_FORBIDDEN' };
  if (response.status === 429) return { ...base, status: 'HTTP_429_RATE_LIMITED' };
  if (response.status === 404) return { ...base, status: 'HTTP_404_NOT_FOUND' };
  if (response.status !== 200) {
    return { ...base, status: response.status >= 500 ? 'HTTP_5XX_UPSTREAM_ERROR' : 'HTTP_ERROR' };
  }

  const maxBytes = kind === 'pdf' ? MAX_PDF_BYTES : MAX_PAGE_BYTES;
  let bytes;
  try {
    bytes = await readBounded(response, maxBytes);
  } catch (error) {
    if (error?.code === 'RESPONSE_SIZE_LIMIT') return { ...base, status: 'RESPONSE_SIZE_LIMIT' };
    return { ...base, status: 'RESPONSE_BODY_READ_ERROR', errorName: String(error?.name || 'Error') };
  }

  if (kind === 'page') {
    return { ...base, status: base.contentType?.includes('html') ? 'HTTP_200_PAGE_HTML_UNVERIFIED' : 'HTTP_200_PAGE_CONTENT_UNVERIFIED',
      byteCount: bytes.length };
  }

  if (base.contentType !== 'application/pdf') {
    return { ...base, status: 'UNVERIFIED_CONTENT_TYPE', byteCount: bytes.length };
  }
  if (bytes.length < 5 || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return { ...base, status: 'UNVERIFIED_PDF_SIGNATURE', byteCount: bytes.length };
  }

  return {
    ...base,
    status: 'DIRECT_CODAL_PDF_BYTES_CAPTURED_CONTENT_UNVERIFIED',
    contentFormat: 'PDF',
    byteCount: bytes.length,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    pdfBytes: bytes,
    originalReportVerified: false,
    legalEventVerified: false
  };
}

async function run({ outputDir = path.join(process.cwd(), 'test-artifacts', 'codal-original-candidates-v1'),
  fetchImpl = globalThis.fetch } = {}) {
  fs.mkdirSync(outputDir, { recursive: true });
  const documents = [];
  for (const candidate of CANDIDATES) {
    const requests = [
      { kind: 'page', documentRole: 'decision_page', url: candidate.pageUrl },
      { kind: 'pdf', documentRole: 'main_report_pdf', url: candidate.pdfUrl },
      ...(candidate.minutesUrl ? [{ kind: 'pdf', documentRole: 'assembly_minutes', url: candidate.minutesUrl }] : [])
    ];
    for (const request of requests) {
      const result = await probeUrl(request.url, {
        kind: request.kind, tracingNo: candidate.tracingNo, fetchImpl
      });
      const { pdfBytes, ...metadata } = result;
      if (pdfBytes) {
        const suffix = request.documentRole === 'main_report_pdf' ? 'main-report' : 'assembly-minutes';
        const fileName = 'codal-' + candidate.tracingNo + '-' + suffix + '.pdf';
        fs.writeFileSync(path.join(outputDir, fileName), pdfBytes, { flag: 'w' });
        metadata.fileName = fileName;
      }
      documents.push({
        ...metadata,
        eventType: candidate.eventType,
        filingType: candidate.filingType || null,
        documentRole: request.documentRole,
        periodEndJalali: candidate.periodEndJalali || null,
        reportedRegisteredCapitalMillionRial: candidate.reportedRegisteredCapitalMillionRial || null,
        recordNote: candidate.recordNote || null,
        relationNote: candidate.relationNote || null
      });
      console.log('CODAL_ORIGINAL_CANDIDATE: ' + JSON.stringify(documents[documents.length - 1]));
    }
  }
  const capturedPdfs = documents.filter(x => x.status === 'DIRECT_CODAL_PDF_BYTES_CAPTURED_CONTENT_UNVERIFIED');
  const capturedPdfBytesTotal = capturedPdfs.reduce((sum, item) => sum + Number(item.byteCount || 0), 0);
  const report = {
    schema: 'sahamban.module3.codal-original-candidate-probe.v1',
    checkedAt: new Date().toISOString(),
    scope: 'Four pre-identified public CODAL filing records; eleven bounded read-only GET requests (decision page and main PDF for all records, plus assembly-minutes PDFs for the three meeting filings); no retries; same-domain HTTPS redirects only; no anti-bot bypass; no production mutation.',
    candidateCount: CANDIDATES.length,
    requestCount: documents.length,
    capturedPdfDocumentCount: capturedPdfs.length,
    capturedPdfBytesTotal,
    documents,
    postIncreaseCapitalStatusCrossCheck: {
      trackingNo: '984139',
      periodEndJalali: '1401/06/31',
      reportedRegisteredCapitalMillionRial: 530000000,
      recordType: 'MONTHLY_ACTIVITY_REPORT_NOT_REGISTRATION_NOTICE',
      directPdfCaptureRequired: true
    },
    recordRelationships: [{
      trackingNos: ['921904', '922050'],
      sameMeetingDateTimeJalali: '1401/05/11 10:00',
      baselineCaptureAssessment: {
        capturedAt: '2026-12-18',
        sameMeetingDateTime: true,
        coreDividendSummary: 'MATCHING',
        mainReportDifferences: ['BOARD_ATTENDANCE_FEE_45000000_VS_90000000_RIAL', 'OTHER_MATTERS_TEXT'],
        assemblyMinutesByteIdentical: true
      },
      relationship: 'CORRECTION_LABEL_SECONDARY_CONFIRMED_LEGAL_PRECEDENCE_UNVERIFIED',
      correctionDesignationSecondaryConfirmed: true,
      correctionChainVerified: false,
      countAsSeparateDividendEvents: false
    }],
    originalReportVerified: false,
    legalEventVerified: false,
    priceAdjustmentAllowed: false,
    attestationIssued: false
  };
  fs.writeFileSync(path.join(outputDir, '..', 'codal-original-candidate-probe-v1.json'),
    JSON.stringify(report, null, 2) + '\n');
  console.log('CODAL_ORIGINAL_CANDIDATE_SUMMARY: ' + JSON.stringify({
    candidateCount: report.candidateCount,
    requestCount: report.requestCount,
    capturedPdfDocumentCount: capturedPdfs.length,
    capturedPdfBytesTotal,
    statuses: documents.map(x => x.status)
  }));
  return report;
}

if (require.main === module) {
  run().catch(error => {
    console.error('CODAL_ORIGINAL_CANDIDATE_PROBE_FATAL: ' + String(error?.name || 'Error'));
    process.exitCode = 1;
  });
}

const MEETING_CANDIDATES = Object.freeze(CANDIDATES.slice(0, 3));

module.exports = Object.freeze({
  CANDIDATES, MEETING_CANDIDATES, MAX_PDF_BYTES, MAX_PAGE_BYTES, officialHost,
  classifyNetworkError, readBounded, probeUrl, run
});
