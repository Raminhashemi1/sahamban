import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EXPECTED_OFFICIAL_DOCUMENTS, verifyOfficialDocuments } from './verify-live-documents.mjs';

const TOKEN = 'relay-test-token-0123456789-abcdef';

function goodResponse(url, bytes) {
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': 'application/pdf',
      'x-sahamban-relay-transport': 'iran',
      'x-sahamban-relay-source': 'CODAL_DIRECT',
      'x-sahamban-relay-upstream-status': '200',
      'x-sahamban-relay-upstream-url': new URL(url).href,
      'x-sahamban-relay-document-format': 'PDF',
      'x-sahamban-relay-document-sha256': sha256
    }
  });
}

test('three official filing IDs bind to the exact mirror byte manifests', () => {
  assert.deepEqual(EXPECTED_OFFICIAL_DOCUMENTS.map(x => x.tracingNo), ['921899', '921904', '922050']);
  assert.deepEqual(EXPECTED_OFFICIAL_DOCUMENTS.map(x => x.expectedBytes), [1202066, 977483, 977483]);
  assert.deepEqual(EXPECTED_OFFICIAL_DOCUMENTS.map(x => x.expectedSha256), [
    'bc51a4b8c9dc2a0cd7ca5a9b43658bce0e0e00e61485de2e107dbfc91e0598f0',
    'dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803',
    'dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803'
  ]);
});

test('accepts a PDF only when official origin headers and exact mirror bytes agree', async () => {
  const bytes = Buffer.from('%PDF-1.7\nverified fixture');
  const hash = createHash('sha256').update(bytes).digest('hex');
  const documents = [{
    tracingNo: 'TEST1',
    role: 'test',
    url: 'https://codal.ir/Reports/DownloadFile.aspx?id=TEST12345678',
    expectedBytes: bytes.length,
    expectedSha256: hash
  }];
  let calledUrl;
  const result = await verifyOfficialDocuments({
    relayRoot: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    documents,
    fetchImpl: async (url, options) => {
      calledUrl = new URL(url);
      assert.equal(options.method, 'GET');
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers.Authorization, 'Bearer ' + TOKEN);
      return goodResponse(documents[0].url, bytes);
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.results[0].status, 'OFFICIAL_CODAL_BYTES_MATCH_TSETMC_MIRROR');
  assert.equal(result.results[0].sha256, hash);
  assert.equal(result.results[0].bytes.equals(bytes), true);
  assert.equal(calledUrl.origin, 'https://sahamban-codal-relay.liara.run');
  assert.equal(calledUrl.pathname, '/v1/codal/document');
  assert.equal(calledUrl.searchParams.get('url'), new URL(documents[0].url).href);
});

test('rejects a PDF whose bytes do not match the TSETMC mirror manifest', async () => {
  const bytes = Buffer.from('%PDF-1.7\nwrong fixture');
  const documents = [{
    tracingNo: 'TEST2',
    role: 'test',
    url: 'https://codal.ir/Reports/DownloadFile.aspx?id=TEST22345678',
    expectedBytes: bytes.length,
    expectedSha256: '0'.repeat(64)
  }];
  const result = await verifyOfficialDocuments({
    relayRoot: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    documents,
    fetchImpl: async () => goodResponse(documents[0].url, bytes)
  });
  assert.equal(result.ok, false);
  assert.equal(result.results[0].reason, 'MIRROR_SHA256_MISMATCH');
  assert.equal(result.results[0].actualSha256, createHash('sha256').update(bytes).digest('hex'));
});

test('rejects a response without official CODAL provenance even if its PDF hash matches', async () => {
  const bytes = Buffer.from('%PDF-1.7\nfixture');
  const hash = createHash('sha256').update(bytes).digest('hex');
  const document = {
    tracingNo: 'TEST3',
    role: 'test',
    url: 'https://codal.ir/Reports/DownloadFile.aspx?id=TEST32345678',
    expectedBytes: bytes.length,
    expectedSha256: hash
  };
  const result = await verifyOfficialDocuments({
    relayRoot: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    documents: [document],
    fetchImpl: async () => new Response(bytes, {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'x-sahamban-relay-transport': 'iran',
        'x-sahamban-relay-source': 'CODAL_DIRECT',
        'x-sahamban-relay-upstream-status': '200',
        'x-sahamban-relay-document-format': 'PDF',
        'x-sahamban-relay-document-sha256': hash
      }
    })
  });
  assert.equal(result.ok, false);
  assert.equal(result.results[0].reason, 'OFFICIAL_ORIGIN_PROVENANCE_HEADER_MISMATCH');
});

test('refuses non-CODAL URLs and weak relay credentials', async () => {
  const documents = [{
    tracingNo: 'TEST4', role: 'test',
    url: 'https://evil.example/Reports/DownloadFile.aspx?id=TEST42345678',
    expectedBytes: 10, expectedSha256: '0'.repeat(64)
  }];
  const result = await verifyOfficialDocuments({
    relayRoot: 'https://sahamban-codal-relay.liara.run',
    token: TOKEN,
    documents,
    fetchImpl: async () => { throw new Error('must not fetch'); }
  });
  assert.equal(result.ok, false);
  assert.equal(result.results[0].reason, 'OFFICIAL_CODAL_URL_NOT_ALLOWLISTED');
  await assert.rejects(() => verifyOfficialDocuments({
    relayRoot: 'https://sahamban-codal-relay.liara.run',
    token: 'short',
    documents,
    fetchImpl: async () => { throw new Error('must not fetch'); }
  }), /CODAL_RELAY_TOKEN_INVALID/);
});
