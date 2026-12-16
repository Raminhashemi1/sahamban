import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveRelayRoot } from './relay-runtime-config.mjs';

export const EXPECTED_OFFICIAL_DOCUMENTS = Object.freeze([
  Object.freeze({
    tracingNo: '921899',
    role: 'capital-increase-original',
    url: 'https://codal.ir/Reports/DownloadFile.aspx?id=DRLwcmSkxaOAd9n%2BpumK2A%3D%3D',
    expectedBytes: 1202066,
    expectedSha256: 'bc51a4b8c9dc2a0cd7ca5a9b43658bce0e0e00e61485de2e107dbfc91e0598f0'
  }),
  Object.freeze({
    tracingNo: '921904',
    role: 'annual-meeting-original',
    url: 'https://codal.ir/Reports/DownloadFile.aspx?id=NfPp8NDziP3bmXn0JB67tA%3D%3D',
    expectedBytes: 977483,
    expectedSha256: 'dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803'
  }),
  Object.freeze({
    tracingNo: '922050',
    role: 'annual-meeting-correction',
    url: 'https://codal.ir/Reports/DownloadFile.aspx?id=I5bTOMTLjUXy9QPrFLTgsQ%3D%3D',
    expectedBytes: 977483,
    expectedSha256: 'dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803'
  })
]);

function failed(document, reason) {
  return {
    tracingNo: document.tracingNo,
    role: document.role,
    status: 'FAILED',
    reason
  };
}

export async function verifyOfficialDocuments({
  relayRoot,
  token,
  documents = EXPECTED_OFFICIAL_DOCUMENTS,
  fetchImpl = globalThis.fetch,
  timeoutMs = 30000
} = {}) {
  let root;
  try { root = new URL(relayRoot); } catch { throw new Error('RELAY_ROOT_INVALID'); }
  if (root.protocol !== 'https:' || root.username || root.password || root.search || root.hash) {
    throw new Error('RELAY_ROOT_MUST_BE_HTTPS_ORIGIN');
  }
  if (typeof token !== 'string' || token.length < 32) throw new Error('CODAL_RELAY_TOKEN_INVALID');
  if (!Array.isArray(documents) || documents.length < 1) throw new Error('CODAL_DOCUMENT_LIST_INVALID');

  const results = [];
  for (const document of documents) {
    let officialUrl;
    try {
      officialUrl = new URL(document.url).href;
      const parsed = new URL(officialUrl);
      if (parsed.protocol !== 'https:' || !['codal.ir', 'www.codal.ir'].includes(parsed.hostname) ||
          parsed.pathname !== '/Reports/DownloadFile.aspx' || parsed.searchParams.size !== 1 ||
          !parsed.searchParams.has('id')) {
        results.push(failed(document, 'OFFICIAL_CODAL_URL_NOT_ALLOWLISTED'));
        continue;
      }
    } catch {
      results.push(failed(document, 'OFFICIAL_CODAL_URL_INVALID'));
      continue;
    }

    const requestUrl = new URL('/v1/codal/document', root);
    requestUrl.searchParams.set('url', officialUrl);
    let response;
    try {
      response = await fetchImpl(requestUrl, {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/pdf'
        }
      });
    } catch {
      results.push(failed(document, 'RELAY_REQUEST_FAILED'));
      continue;
    }

    if (response.status !== 200) {
      results.push(failed(document, 'RELAY_HTTP_' + response.status));
      continue;
    }

    const headers = response.headers;
    if (headers.get('x-sahamban-relay-transport') !== 'iran' ||
        headers.get('x-sahamban-relay-source') !== 'CODAL_DIRECT' ||
        headers.get('x-sahamban-relay-upstream-status') !== '200' ||
        headers.get('x-sahamban-relay-upstream-url') !== officialUrl) {
      results.push(failed(document, 'OFFICIAL_ORIGIN_PROVENANCE_HEADER_MISMATCH'));
      continue;
    }
    if ((headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== 'application/pdf' ||
        headers.get('x-sahamban-relay-document-format') !== 'PDF') {
      results.push(failed(document, 'PDF_CONTENT_TYPE_OR_FORMAT_UNVERIFIED'));
      continue;
    }

    let bytes;
    try { bytes = Buffer.from(await response.arrayBuffer()); }
    catch {
      results.push(failed(document, 'PDF_BODY_READ_FAILED'));
      continue;
    }
    if (bytes.length < 5 || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      results.push(failed(document, 'PDF_SIGNATURE_INVALID'));
      continue;
    }
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (headers.get('x-sahamban-relay-document-sha256') !== sha256) {
      results.push(failed(document, 'RELAY_SHA256_HEADER_MISMATCH'));
      continue;
    }
    if (bytes.length !== document.expectedBytes) {
      results.push({ ...failed(document, 'MIRROR_BYTE_COUNT_MISMATCH'), actualBytes: bytes.length });
      continue;
    }
    if (sha256 !== document.expectedSha256) {
      results.push({ ...failed(document, 'MIRROR_SHA256_MISMATCH'), actualSha256: sha256, actualBytes: bytes.length });
      continue;
    }

    results.push({
      tracingNo: document.tracingNo,
      role: document.role,
      status: 'OFFICIAL_CODAL_BYTES_MATCH_TSETMC_MIRROR',
      sourceUrl: officialUrl,
      byteCount: bytes.length,
      sha256,
      bytes
    });
  }

  return {
    ok: results.length === documents.length && results.every(result => result.status === 'OFFICIAL_CODAL_BYTES_MATCH_TSETMC_MIRROR'),
    source: 'CODAL_DIRECT_VIA_IRAN_RELAY',
    mirrorComparison: 'EXACT_BYTE_COUNT_AND_SHA256',
    documentCount: documents.length,
    results
  };
}

export async function runLiveVerification({
  relayRoot,
  token,
  outputDir = 'test-artifacts/codal-official-documents-v1',
  fetchImpl = globalThis.fetch
} = {}) {
  const report = await verifyOfficialDocuments({ relayRoot, token, fetchImpl });
  await mkdir(outputDir, { recursive: true });
  const sanitized = {
    schema: 'sahamban.module3.codal-official-document-byte-verification.v1',
    checkedAt: new Date().toISOString(),
    source: report.source,
    mirrorComparison: report.mirrorComparison,
    ok: report.ok,
    documentCount: report.documentCount,
    documents: report.results.map(({ bytes, ...metadata }) => metadata)
  };
  for (const result of report.results) {
    if (result.bytes) await writeFile(join(outputDir, 'codal-' + result.tracingNo + '.pdf'), result.bytes);
  }
  await writeFile(join(outputDir, 'codal-official-document-byte-verification-v1.json'),
    JSON.stringify(sanitized, null, 2) + '\n');
  for (const result of sanitized.documents) {
    console.log((result.status === 'OFFICIAL_CODAL_BYTES_MATCH_TSETMC_MIRROR' ? 'PASS' : 'FAIL') +
      ': CODAL ' + result.tracingNo + ' — ' + result.status + (result.reason ? ' (' + result.reason + ')' : ''));
  }
  console.log('CODAL_OFFICIAL_DOCUMENT_BYTE_VERIFICATION: ' + JSON.stringify({
    ok: sanitized.ok,
    documents: sanitized.documents.length,
    exactMatches: sanitized.documents.filter(x => x.status === 'OFFICIAL_CODAL_BYTES_MATCH_TSETMC_MIRROR').length
  }));
  return sanitized;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let relayRoot;
  try {
    relayRoot = resolveRelayRoot(process.env);
  } catch (error) {
    process.stderr.write(String(error?.message || error) + '\n');
    process.exit(1);
  }
  runLiveVerification({
    relayRoot,
    token: process.env.CODAL_RELAY_TOKEN
  }).then(report => {
    if (!report.ok) process.exitCode = 1;
  }).catch(error => {
    console.error('CODAL_OFFICIAL_DOCUMENT_VERIFICATION_FATAL: ' + String(error.message || error));
    process.exitCode = 1;
  });
}
