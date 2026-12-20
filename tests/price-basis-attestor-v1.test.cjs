'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const attestationSchema = require('../schemas/price-basis-attestation-v1.schema.json');
const attestor = require('../price-basis-attestor-v1.js');

const NOW = '2026-12-14T10:00:00.000Z';
const SYMBOL = 'فولاد';
const INSCODE = '12345678901234567';
const CODAL_URL = 'https://codal.ir/Reports/Decision.aspx?LetterSerial=123456789';
const EXCEL_URL = 'https://excel.codal.ir/service/Excel/GetAll/OaYShM5Ay42fUq4E5eef5A%3D%3D/0';
const PDF_BYTES = Buffer.from('%PDF-1.4\nSYNTHETIC TEST FIXTURE ONLY\n');

function quoteFixture(overrides = {}) {
  const raw = [
    { date: '20200102', close: 1000 },
    { date: '20200103', close: 1010 },
    { date: '20200104', close: 900 }
  ];
  const total = [
    { date: '20200102', close: 900 },
    { date: '20200103', close: 909 },
    { date: '20200104', close: 900 }
  ];
  const capital = [
    { date: '20200102', close: 1000 },
    { date: '20200103', close: 1010 },
    { date: '20200104', close: 900 }
  ];
  return {
    symbol: SYMBOL,
    priceBasisStatus: 'THREE_MODE_FETCHED_FOR_REVIEW',
    priceBasisSeries: { raw, totalReturnCandidate: total, capitalOnlyAdjusted: capital },
    priceBasisEvidence: {
      instrument: { symbol: SYMBOL, insCode: INSCODE, name: 'Synthetic issuer; not a real market record' },
      events: {
        totalReturnAvailable: true,
        overlapCount: 0,
        overlaps: [],
        priceAdjustmentsInRange: [{ date: '20200104', ratio: 0.9, source: 'TSETMC_PRICE_ADJUST_LIST' }],
        shareChangesInRange: []
      }
    },
    ...overrides
  };
}

function eventFixture(overrides = {}) {
  return {
    eventId: 'synthetic-event-001',
    type: 'CASH_DIVIDEND',
    effectiveDate: '20200104',
    codalTracingNo: '123456789',
    pageReferences: ['page 2', 'table 1'],
    calculation: {
      method: 'REVIEWER_DOCUMENTED_NUMERATOR_OVER_DENOMINATOR',
      inputs: {
        numerator: 9,
        denominator: 10,
        numeratorEvidence: 'Synthetic CODAL page 2; test-only value',
        denominatorEvidence: 'Synthetic TSETMC reference; test-only value',
        codalSymbol: SYMBOL,
        codalIssuerIdentity: 'Synthetic issuer; not a real market record',
        codalTracingNo: '123456789',
        codalEffectiveDate: '20200104',
        tsetmcSource: 'TSETMC_PRICE_ADJUST_LIST'
      },
      outputRatio: 0.9,
      independentlyRecomputed: true
    },
    ...overrides
  };
}

async function documentFixture(overrides = {}) {
  return attestor.fetchOfficialCodalDocument({
    tracingNo: '123456789', originalUrl: CODAL_URL, fetchImpl: fetchFixture(), retrievedAt: NOW,
    ...overrides
  });
}

function reviewFixture(overrides = {}) {
  return {
    reviewerIdentity: 'Independent test reviewer',
    independentOfDataProvider: true,
    reviewedAt: NOW,
    approved: true,
    ...overrides
  };
}

function fetchFixture({ url = CODAL_URL, bytes = PDF_BYTES, redirected = false, ok = true, status = 200 } = {}) {
  return async requestedUrl => ({
    ok,
    status,
    url,
    redirected,
    headers: { get: () => 'application/pdf' },
    async arrayBuffer() { return Uint8Array.from(bytes).buffer; }
  });
}

function keyFixture() {
  const pair = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const fingerprintSha256 = attestor.sha256(pair.publicKey.export({ type: 'spki', format: 'der' }));
  const registry = {
    schema: attestor.TRUST_SCHEMA,
    status: 'CONFIGURED',
    algorithm: 'Ed25519',
    keys: [{
      keyId: 'synthetic-test-key-001',
      algorithm: 'Ed25519',
      publicKeyPem,
      fingerprintSha256,
      status: 'ACTIVE',
      validFrom: '2026-01-01T00:00:00.000Z',
      validUntil: '2027-01-01T00:00:00.000Z',
      revokedAt: null,
      scope: { symbols: [SYMBOL], insCodes: [INSCODE] }
    }]
  };
  return { ...pair, registry };
}

async function buildEnvelope({ quote = quoteFixture(), event = eventFixture(), docs, review = reviewFixture(), privateKey, keyId = 'synthetic-test-key-001' } = {}) {
  const checkedDocs = docs || [await documentFixture()];
  const payload = attestor.buildAttestationPayload({
    quote,
    events: [event],
    documents: checkedDocs,
    review,
    issuer: 'Synthetic independent attestor for tests only',
    policyVersion: 'test-policy-v1',
    issuedAt: NOW,
    attestationId: 'synthetic-attestation-0001',
    oracleVersion: 'synthetic-oracle-v1'
  });
  return attestor.signAttestation(payload, { keyId, privateKey });
}

test('canonical JSON is deterministic and rejects non-JSON values', () => {
  assert.equal(attestor.canonicalize({ z: 1, a: { y: 2, x: 3 } }), '{"a":{"x":3,"y":2},"z":1}');
  assert.equal(attestor.canonicalize({ a: 1, z: 2 }), attestor.canonicalize({ z: 2, a: 1 }));
  assert.throws(() => attestor.canonicalize({ x: undefined }), { code: 'UNDEFINED_CANONICAL_VALUE' });
  assert.throws(() => attestor.canonicalize({ x: Infinity }), { code: 'NON_FINITE_CANONICAL_NUMBER' });
});

test('only direct official CODAL report/download URLs are accepted', () => {
  assert.equal(attestor.safeCodalUrl(CODAL_URL), CODAL_URL);
  assert.throws(() => attestor.safeCodalUrl('https://example.com/Reports/Decision.aspx?LetterSerial=1'), { code: 'CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED' });
  assert.throws(() => attestor.safeCodalUrl('http://codal.ir/Reports/Decision.aspx?LetterSerial=1'), { code: 'INVALID_CODAL_URL' });
  assert.throws(() => attestor.safeCodalUrl('https://codal.ir/Reports/Decision.aspx'), { code: 'CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED' });
  assert.throws(() => attestor.safeCodalUrl('https://codal.ir.evil.test/Reports/Decision.aspx?LetterSerial=1'), { code: 'CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED' });
});

test('only the official CODAL Excel document service path is accepted', () => {
  assert.equal(attestor.safeCodalUrl(EXCEL_URL), EXCEL_URL);
  assert.throws(() => attestor.safeCodalUrl('https://excel.codal.ir/Reports/Decision.aspx?LetterSerial=1'), { code: 'CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED' });
  assert.throws(() => attestor.safeCodalUrl('https://excel.codal.ir/service/Excel/GetAll/short/0'), { code: 'CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED' });
  assert.throws(() => attestor.safeCodalUrl(EXCEL_URL + '?redirect=https://example.com'), { code: 'CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED' });
});

test('attestation event types match the two corporate-action types in the project scope', () => {
  const eventSchema = attestationSchema.$defs.payload.properties.events.items.properties.type.enum;
  assert.deepEqual(eventSchema, ['CAPITAL_INCREASE', 'CASH_DIVIDEND']);
});

test('official CODAL document fetch fingerprints a synthetic PDF and records provenance only', async () => {
  const doc = await attestor.fetchOfficialCodalDocument({
    tracingNo: '123456789', originalUrl: CODAL_URL, fetchImpl: fetchFixture(), retrievedAt: NOW
  });
  assert.equal(doc.originVerified, true);
  assert.equal(doc.format, 'PDF');
  assert.equal(doc.sha256, attestor.sha256(PDF_BYTES));
  assert.equal(doc.retrievedAt, NOW);
});

test('official CODAL Excel service document is fetched and fingerprinted as XLSX', async () => {
  const bytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]);
  const doc = await attestor.fetchOfficialCodalDocument({
    tracingNo: '123456789', originalUrl: EXCEL_URL,
    fetchImpl: fetchFixture({ url: EXCEL_URL, bytes }), retrievedAt: NOW
  });
  assert.equal(doc.originVerified, true);
  assert.equal(doc.format, 'XLSX');
  assert.equal(doc.sha256, attestor.sha256(bytes));
});

test('CODAL fetch rejects redirects even when the redirect target is another CODAL host', async () => {
  await assert.rejects(() => attestor.fetchOfficialCodalDocument({
    tracingNo: '123456789', originalUrl: CODAL_URL,
    fetchImpl: fetchFixture({ url: 'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=123456789', redirected: true }),
    retrievedAt: NOW
  }), { code: 'CODAL_REDIRECT_NOT_ALLOWED' });
});

test('CODAL fetch rejects non-official response origin, bad file signature and oversized file', async () => {
  await assert.rejects(() => attestor.fetchOfficialCodalDocument({
    tracingNo: '123456789', originalUrl: CODAL_URL,
    fetchImpl: fetchFixture({ url: 'https://example.com/file.pdf' }), retrievedAt: NOW
  }), { code: 'CODAL_URL_NOT_OFFICIAL_OR_NOT_ALLOWED' });
  await assert.rejects(() => attestor.fetchOfficialCodalDocument({
    tracingNo: '123456789', originalUrl: CODAL_URL,
    fetchImpl: fetchFixture({ bytes: Buffer.from('not a PDF') }), retrievedAt: NOW
  }), { code: 'CODAL_DOCUMENT_FORMAT_UNRECOGNIZED' });
  await assert.rejects(() => attestor.fetchOfficialCodalDocument({
    tracingNo: '123456789', originalUrl: CODAL_URL,
    fetchImpl: fetchFixture({ bytes: Buffer.alloc(attestor.MAX_DOCUMENT_BYTES + 1, 0x41) }), retrievedAt: NOW
  }), { code: 'CODAL_DOCUMENT_SIZE_INVALID' });
});

test('documented adjustment ratio is independently recomputed from explicit evidence inputs', () => {
  assert.equal(attestor.calculateDocumentedRatio(eventFixture().calculation), 0.9);
  assert.throws(() => attestor.calculateDocumentedRatio({ ...eventFixture().calculation, outputRatio: 0.91 }), { code: 'INDEPENDENT_CALCULATION_RESULT_MISMATCH' });
  assert.throws(() => attestor.calculateDocumentedRatio({ ...eventFixture().calculation, inputs: { ...eventFixture().calculation.inputs, denominator: 0 } }), { code: 'INDEPENDENT_CALCULATION_INPUTS_INVALID' });
});

test('attestation payload binds CODAL document hash, page references, three history fingerprints and TSETMC event', async () => {
  const doc = await documentFixture();
  const payload = attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture()], documents: [doc],
    review: reviewFixture(), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW,
    attestationId: 'synthetic-attestation-0001'
  });
  assert.equal(payload.instrument.symbol, SYMBOL);
  assert.equal(payload.instrument.insCode, INSCODE);
  assert.equal(payload.events[0].documentSha256, doc.sha256);
  assert.deepEqual(payload.events[0].pageReferences, ['page 2', 'table 1']);
  assert.equal(payload.reconciliation.allEventsCovered, true);
  assert.equal(payload.reconciliation.unresolvedOverlaps, 0);
  assert.equal(payload.reconciliation.missingDocuments, 0);
  assert.equal(payload.historyRange.rowCount, 3);
  assert.equal(payload.historyRange.rawSeriesSha256, attestor.sha256(quoteFixture().priceBasisSeries.raw));
});

test('payload creation fails closed on unresolved overlap and withheld total-return series', async () => {
  const doc = await documentFixture();
  const quote = quoteFixture();
  quote.priceBasisEvidence.events.overlaps = [{ shareDate: '20200104', matchingPriceAdjustments: ['20200104'] }];
  quote.priceBasisEvidence.events.overlapCount = 1;
  quote.priceBasisEvidence.events.totalReturnAvailable = false;
  quote.priceBasisSeries.totalReturnCandidate = null;
  assert.throws(() => attestor.buildAttestationPayload({
    quote, events: [eventFixture()], documents: [doc], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'UNRESOLVED_TSETMC_OVERLAP' });
});

test('payload creation fails when one TSETMC event is missing or not reconciled', async () => {
  const doc = await documentFixture();
  const quote = quoteFixture();
  quote.priceBasisEvidence.events.shareChangesInRange = [{
    date: '20200103', ratio: 0.5, oldShares: 1000, newShares: 2000, source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  assert.throws(() => attestor.buildAttestationPayload({
    quote, events: [eventFixture()], documents: [doc], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'UNRESOLVED_TSETMC_OVERLAP' });
});

test('attestation rejects hidden same-day overlaps even with cleared metadata', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const quote = quoteFixture();
  quote.priceBasisEvidence.events.shareChangesInRange = [{
    date: '20200104', ratio: 0.5, oldShares: 1000, newShares: 2000, source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  assert.equal(quote.priceBasisEvidence.events.overlapCount, 0);
  assert.throws(() => attestor.validateSeries(quote), { code: 'UNRESOLVED_TSETMC_OVERLAP' });
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote, now: NOW }).reason, 'UNRESOLVED_TSETMC_OVERLAP');
});

test('published schema exposes bounded evidence contract and mandatory ratio inputs', () => {
  const p = attestationSchema.$defs.payload.properties;
  const e = p.events.items.properties;
  assert.equal(p.instrument.properties.insCode.pattern, '^[0-9]{8,25}$');
  assert.equal(p.historyRange.properties.rowCount.maximum, 10000);
  assert.equal(p.events.minItems, 1);
  assert.equal(p.events.maxItems, 500);
  assert.equal(p.events.uniqueItems, true);
  assert.equal(p.sourceDocuments.maxItems, 100);
  assert.equal(p.sourceDocuments.uniqueItems, true);
  assert.equal(e.codalTracingNo.maxLength, 20);
  assert.equal(p.sourceDocuments.items.properties.tracingNo.maxLength, 20);
  assert.equal(e.calculation.properties.outputRatio.maximum, 1000);
  assert.equal(e.calculation.properties.inputs.required.length, 9);
  assert.deepEqual(e.calculation.properties.inputs.properties.tsetmcSource.enum,
    ['TSETMC_PRICE_ADJUST_LIST', 'TSETMC_INSTRUMENT_SHARE_CHANGE']);
  assert.equal(p.events.items.allOf[0].then.properties.type.const, 'CAPITAL_INCREASE');
});

test('signed payload enforces date strings, evidence identity, limits and unique event IDs', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const cases = [
    [p => { p.historyRange.from = 20200102; }, 'ATTESTATION_HISTORY_RANGE_INVALID'],
    [p => { p.historyRange.rowCount = 10001; }, 'ATTESTATION_HISTORY_RANGE_INVALID'],
    [p => { p.events[0].effectiveDate = 20200104; }, 'ATTESTATION_EVENT_INVALID'],
    [p => { p.events[0].calculation.inputs.codalEffectiveDate = '20200103'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events[0].calculation.inputs.codalTracingNo = '999'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events[0].calculation.inputs.codalSymbol = 'other'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events[0].calculation.inputs.codalIssuerIdentity = 'other'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events.push(structuredClone(p.events[0])); }, 'DUPLICATE_ATTESTATION_EVENT_ID'],
    [p => { p.events = Array(501).fill(p.events[0]); }, 'ATTESTATION_EVENTS_MISSING'],
    [p => { p.sourceDocuments = Array(101).fill(p.sourceDocuments[0]); }, 'ATTESTATION_SOURCE_DOCUMENTS_MISSING'],
    [p => { p.reconciliation.oracleVersion = 'a'.repeat(65); }, 'ATTESTATION_RECONCILIATION_INVALID'],
    [p => { p.review.reviewerIdentity = 'a'.repeat(161); }, 'ATTESTATION_INDEPENDENT_REVIEW_INVALID']
  ];
  for (const [mutate, code] of cases) {
    const payload = structuredClone(envelope.payload);
    mutate(payload);
    assert.throws(() => attestor.signAttestation(payload, { keyId: envelope.keyId, privateKey: keys.privateKey }), { code });
  }
});

test('share-count events cannot be attested as cash dividends', async () => {
  const keys = keyFixture();
  const quote = quoteFixture();
  const streams = quote.priceBasisEvidence.events;
  streams.priceAdjustmentsInRange = [];
  streams.shareChangesInRange = [{
    date: '20200104', ratio: 0.9, oldShares: 9000, newShares: 10000,
    source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  const event = eventFixture();
  event.calculation.inputs.tsetmcSource = 'TSETMC_INSTRUMENT_SHARE_CHANGE';
  await assert.rejects(() => buildEnvelope({ quote, event, privateKey: keys.privateKey }), {
    code: 'CODAL_EVENT_TYPE_SOURCE_MISMATCH'
  });
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const payload = structuredClone(envelope.payload);
  payload.events[0].calculation.inputs.tsetmcSource = 'TSETMC_INSTRUMENT_SHARE_CHANGE';
  assert.throws(() => attestor.signAttestation(payload, { keyId: envelope.keyId, privateKey: keys.privateKey }), {
    code: 'CODAL_EVENT_TYPE_SOURCE_MISMATCH'
  });
  event.type = 'CAPITAL_INCREASE';
  assert.doesNotThrow(() => attestor.reconcileEvents(quote, [event]));
});

test('review and attestation reject unsafe or inconsistent share-count evidence', () => {
  for (const invalid of [
    { oldShares: '1000' }, { oldShares: 1000.5 },
    { newShares: Number.MAX_SAFE_INTEGER + 1 },
    { newShares: 1000 }, { ratio: 0.6 }
  ]) {
    const quote = quoteFixture();
    quote.priceBasisEvidence.events.shareChangesInRange = [{
      date: '20200103', ratio: 0.5, oldShares: 1000, newShares: 2000,
      source: 'TSETMC_INSTRUMENT_SHARE_CHANGE', ...invalid
    }];
    assert.throws(() => attestor.buildCodalReviewPacket(quote), { code: 'TSETMC_REVIEW_PACKET_SHARE_COUNTS_INVALID' });
    assert.throws(() => attestor.validateSeries(quote), { code: 'TSETMC_EVENT_SHARE_COUNTS_INVALID' });
  }
});

test('attestation blocks hidden corporate action overlap in a long observed history gap', () => {
  const quote = quoteFixture();
  for (const series of Object.values(quote.priceBasisSeries)) {
    series[1].date = '20200201';
    series[2].date = '20200202';
  }
  const events = quote.priceBasisEvidence.events;
  events.priceAdjustmentsInRange[0].date = '20200104';
  events.shareChangesInRange = [{
    date: '20200125', ratio: 0.5, oldShares: 1000, newShares: 2000, source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  assert.throws(() => attestor.validateSeries(quote), { code: 'UNRESOLVED_TSETMC_OVERLAP' });
  // An intervening observation means the gap heuristic alone cannot block.
  for (const series of Object.values(quote.priceBasisSeries)) series[1].date = '20200115';
  assert.doesNotThrow(() => attestor.validateSeries(quote));
});

test('review, signing and verification reject corporate events outside the fingerprinted history', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  for (const date of ['20200101', '20200105']) {
    const quote = quoteFixture();
    quote.priceBasisEvidence.events.priceAdjustmentsInRange[0].date = date;
    assert.throws(() => attestor.buildCodalReviewPacket(quote), { code: 'TSETMC_REVIEW_PACKET_EVENT_INVALID' });
    await assert.rejects(() => buildEnvelope({ quote, privateKey: keys.privateKey }), { code: 'TSETMC_EVENT_OUTSIDE_HISTORY_RANGE' });
    assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote, now: NOW }).reason, 'TSETMC_EVENT_OUTSIDE_HISTORY_RANGE');
    const payload = structuredClone(envelope.payload);
    payload.events[0].effectiveDate = date;
    payload.events[0].calculation.inputs.codalEffectiveDate = date;
    assert.throws(() => attestor.signAttestation(payload, { privateKey: keys.privateKey, keyId: envelope.keyId }), { code: 'ATTESTATION_EVENT_OUTSIDE_HISTORY_RANGE' });
  }
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).verified, true);
});

test('payload creation fails on ratio mismatch, missing original document and unapproved human review', async () => {
  const doc = await documentFixture();
  const mismatch = eventFixture({ calculation: { ...eventFixture().calculation, inputs: { ...eventFixture().calculation.inputs, numerator: 8 }, outputRatio: 0.8 } });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [mismatch], documents: [doc], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'TSETMC_EVENT_RATIO_MISMATCH' });
  const wrongIssuer = eventFixture({ calculation: { ...eventFixture().calculation, inputs: { ...eventFixture().calculation.inputs, codalSymbol: 'نماد دیگر' } } });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [wrongIssuer], documents: [doc], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_ISSUER_OR_SYMBOL_MISMATCH' });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture()], documents: [], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_DOCUMENTS_REQUIRED' });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture()], documents: [doc],
    review: reviewFixture({ approved: false }), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'INDEPENDENT_REVIEW_APPROVAL_REQUIRED' });
});

test('payload creation rejects missing CODAL page references and source-document hash mismatch', async () => {
  const doc = await documentFixture();
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture({ pageReferences: [] })], documents: [doc],
    review: reviewFixture(), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_EVENT_REVIEW_FIELDS_INVALID' });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture({ documentSha256: '0'.repeat(64) })], documents: [doc],
    review: reviewFixture(), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_EVENT_DOCUMENT_HASH_MISMATCH' });
});

test('caller-supplied originVerified boolean is not accepted as fetched CODAL evidence', () => {
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture()], documents: [{
      tracingNo: '123456789', originalUrl: CODAL_URL, retrievedAt: NOW,
      sha256: attestor.sha256(PDF_BYTES), originVerified: true
    }], review: reviewFixture(), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_DOCUMENT_NOT_FETCHED_BY_ATTESTOR' });
});

test('Ed25519 test-only key signs and verifies a valid synthetic attestation', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const result = attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW });
  assert.equal(result.status, 'PRICE_BASIS_ATTESTED');
  assert.equal(result.verified, true);
  assert.equal(result.keyId, 'synthetic-test-key-001');
});

test('production NOT_CONFIGURED registry never trusts a test signature', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const result = attestor.verifyAttestation(envelope, {
    trustRegistry: require('../config/price-basis-trust-anchors.v1.json'), quote: quoteFixture(), now: NOW
  });
  assert.equal(result.status, 'NOT_CONFIGURED');
  assert.equal(result.verified, false);
});

test('signature tampering and wrong key are rejected', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const tampered = structuredClone(envelope);
  tampered.payload.issuer = 'Tampered issuer';
  assert.equal(attestor.verifyAttestation(tampered, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_SIGNATURE_INVALID');
  const other = keyFixture();
  const otherRegistry = { ...other.registry, keys: [{ ...other.registry.keys[0], keyId: envelope.keyId }] };
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: otherRegistry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_SIGNATURE_INVALID');
  const badFingerprint = structuredClone(keys.registry);
  badFingerprint.keys[0].fingerprintSha256 = '0'.repeat(64);
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: badFingerprint, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_FINGERPRINT_MISMATCH');
});

test('verification rejects expired, revoked, out-of-scope and unknown trust keys', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const expired = structuredClone(keys.registry);
  expired.keys[0].validUntil = '2026-12-13T23:59:59.000Z';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: expired, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_OUTSIDE_VALIDITY_WINDOW');
  // Reuse the existing test-only key and signed envelope; no production trust key.
  const laterApproval = structuredClone(keys.registry);
  laterApproval.keys[0].validFrom = '2026-12-15T00:00:00.000Z';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: laterApproval, quote: quoteFixture(), now: '2026-12-15T00:00:00.000Z' }).reason, 'ATTESTATION_ISSUED_OUTSIDE_TRUST_WINDOW');
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: '2026-12-14T09:59:59.999Z' }).reason, 'ATTESTATION_ISSUED_IN_FUTURE');
  const atActivation = structuredClone(keys.registry);
  atActivation.keys[0].validFrom = NOW;
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: atActivation, quote: quoteFixture(), now: NOW }).verified, true);
  for (const field of ['review', 'document']) {
    const payload = structuredClone(envelope.payload);
    if (field === 'review') payload.review.reviewedAt = '2026-12-14T10:00:00.001Z';
    else payload.sourceDocuments[0].retrievedAt = '2026-12-14T10:00:00.001Z';
    const signed = attestor.signAttestation(payload, { privateKey: keys.privateKey, keyId: envelope.keyId });
    assert.equal(attestor.verifyAttestation(signed, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_EVIDENCE_AFTER_ISSUANCE');
  }
  const revoked = structuredClone(keys.registry);
  revoked.keys[0].revokedAt = NOW;
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: revoked, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_NOT_ACTIVE');
  const outOfScope = structuredClone(keys.registry);
  outOfScope.keys[0].scope.symbols = ['نماد دیگر'];
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: outOfScope, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_SCOPE_MISMATCH');
  const unknown = structuredClone(keys.registry);
  unknown.keys[0].keyId = 'different-key-001';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: unknown, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_NOT_FOUND');
});

test('schema length limits are enforced for instrument identity fields', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const oversized = structuredClone(envelope);
  oversized.payload.instrument.symbol = 'x'.repeat(65);
  assert.equal(attestor.verifyAttestation(oversized, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_INSTRUMENT_INVALID');
});

test('verification binds attestation to exact symbol, insCode and three price-series fingerprints', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const wrongInstrument = quoteFixture();
  wrongInstrument.priceBasisEvidence.instrument.insCode = '99999999999999999';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: wrongInstrument, now: NOW }).reason, 'ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
  const changedHistory = quoteFixture();
  changedHistory.priceBasisSeries.raw[0].close = 1001;
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: changedHistory, now: NOW }).reason, 'ATTESTATION_QUOTE_FINGERPRINT_MISMATCH');
  // The signed schema requires exact decimal strings; a rounded Number cannot establish identity.
  const numericIdentity = quoteFixture();
  numericIdentity.priceBasisEvidence.instrument.insCode = Number(INSCODE);
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: numericIdentity, now: NOW }).reason, 'ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
  assert.throws(() => attestor.buildCodalReviewPacket(numericIdentity), { code: 'TSETMC_REVIEW_PACKET_INSTRUMENT_INVALID' });
  await assert.rejects(() => buildEnvelope({ quote: numericIdentity, privateKey: keys.privateKey }), { code: 'TSETMC_INSTRUMENT_IDENTITY_INVALID' });
  const numericPayload = structuredClone(envelope.payload);
  numericPayload.instrument.insCode = Number(INSCODE);
  assert.throws(() => attestor.signAttestation(numericPayload, { privateKey: keys.privateKey, keyId: envelope.keyId }), { code: 'ATTESTATION_INSTRUMENT_INVALID' });
  const wrongIssuer = quoteFixture();
  wrongIssuer.priceBasisEvidence.instrument.name = 'Different issuer';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: wrongIssuer, now: NOW }).reason, 'ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
});

test('createAttestation fetches CODAL source bytes and signs without storing a production key', async () => {
  const keys = keyFixture();
  const result = await attestor.createAttestation({
    quote: quoteFixture(),
    events: [eventFixture()],
    documentRequests: [{ tracingNo: '123456789', originalUrl: CODAL_URL }],
    review: reviewFixture(),
    issuer: 'Synthetic independent attestor',
    policyVersion: 'policy-v1',
    keyId: 'synthetic-test-key-001',
    privateKey: keys.privateKey,
    fetchImpl: fetchFixture(),
    issuedAt: NOW
  });
  assert.equal(result.documentEvidence[0].originVerified, true);
  assert.equal(result.envelope.payload.events[0].documentSha256, result.documentEvidence[0].sha256);
  assert.equal(attestor.verifyAttestation(result.envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).status, 'PRICE_BASIS_ATTESTED');
});

test('quote verifier adapter is false unless the full signature and quote verification pass', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const verify = attestor.createQuoteVerifier({ trustRegistry: keys.registry, envelope, now: NOW });
  assert.equal(verify(quoteFixture()), true);
  assert.equal(verify(quoteFixture({ symbol: 'نماد دیگر' })), false);
  const notConfigured = attestor.createQuoteVerifier({ trustRegistry: { schema: attestor.TRUST_SCHEMA, status: 'NOT_CONFIGURED', algorithm: 'Ed25519', keys: [] }, envelope, now: NOW });
  assert.equal(notConfigured(quoteFixture()), false);
});


test('review packet preserves TSETMC streams without inventing CODAL facts or an independent ratio', () => {
  const quote = quoteFixture();
  quote.priceBasisEvidence.events.shareChangesInRange = [{
    date: '20200104', ratio: 0.5, oldShares: 1000, newShares: 2000,
    source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  quote.priceBasisEvidence.events.overlaps = [{
    shareDate: '20200104', matchingPriceAdjustments: ['20200104'], matchCount: 1
  }];
  quote.priceBasisEvidence.events.overlapCount = 1;
  quote.priceBasisEvidence.events.totalReturnAvailable = false;
  quote.priceBasisSeries.totalReturnCandidate = null;

  const packet = attestor.buildCodalReviewPacket(quote, { generatedAt: NOW });
  assert.equal(packet.status, 'REVIEW_REQUIRED');
  assert.equal(packet.instrument.insCode, INSCODE);
  assert.equal(packet.eventCounts.priceAdjustments, 1);
  assert.equal(packet.eventCounts.shareChanges, 1);
  assert.equal(packet.eventCounts.unresolvedOverlaps, 1);
  assert.equal(packet.events.length, 2);
  assert.deepEqual(packet.events.map(event => event.tsetmc.source), [
    'TSETMC_PRICE_ADJUST_LIST', 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  ]);
  for (const event of packet.events) {
    assert.equal(event.codal.tracingNo, null);
    assert.equal(event.codal.eventType, null);
    assert.equal(event.codal.effectiveDate, null);
    assert.equal(event.codal.documentSha256, null);
    assert.equal(event.independentCalculation.numerator, null);
    assert.equal(event.independentCalculation.denominator, null);
    assert.equal(event.independentCalculation.ratio, null);
    assert.equal(event.independentCalculation.approved, false);
    assert.equal(event.reviewStatus, 'PENDING_CODAL_REVIEW');
    assert.equal(event.priceComparison.status, 'PENDING_INDEPENDENT_COMPARISON');
    assert.equal(event.priceComparison.seriesFingerprints.totalReturnCandidate, null);
    assert.equal(event.priceComparison.context.totalReturnCandidate, null);
  }
  assert.equal(packet.overlaps[0].resolutionStatus, 'PENDING_CODAL_DOCUMENT_REVIEW');
  assert.equal(packet.attestation.issued, false);
  assert.equal(packet.attestation.attestationAllowed, false);
  assert.ok(packet.attestation.blockers.includes('UNRESOLVED_TSETMC_EVENT_OVERLAP'));
});

test('review packet rejects malformed TSETMC event rows and inconsistent overlap references', () => {
  const malformed = quoteFixture();
  malformed.priceBasisEvidence.events.priceAdjustmentsInRange[0].ratio = 0;
  assert.throws(() => attestor.buildCodalReviewPacket(malformed), {
    code: 'TSETMC_REVIEW_PACKET_EVENT_INVALID'
  });

  const inconsistent = quoteFixture();
  inconsistent.priceBasisEvidence.events.overlaps = [{
    shareDate: '20200104', matchingPriceAdjustments: ['20200103'], matchCount: 1
  }];
  inconsistent.priceBasisEvidence.events.overlapCount = 1;
  assert.throws(() => attestor.buildCodalReviewPacket(inconsistent), {
    code: 'TSETMC_REVIEW_PACKET_OVERLAP_INVALID'
  });
});


test('attestor rejects impossible calendar timestamps and midnight rollover', async () => {
  const invalid = ['2026-02-29T10:00:00Z', '2026-04-31T10:00:00Z',
    '2026-01-01T24:00:00Z', '2026-01-01T10:60:00Z'];
  for (const time of invalid) {
    assert.throws(() => attestor.buildCodalReviewPacket(quoteFixture(), { generatedAt: time }),
      { code: 'TSETMC_REVIEW_PACKET_TIME_INVALID' });
    await assert.rejects(() => documentFixture({ retrievedAt: time }),
      { code: 'INVALID_DOCUMENT_RETRIEVAL_TIME' });
  }
  assert.equal(attestor.buildCodalReviewPacket(quoteFixture(),
    { generatedAt: '2024-02-29T13:30:00.000000001+03:30' }).status, 'REVIEW_REQUIRED');
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry,
    quote: quoteFixture(), now: invalid[0] }).reason, 'VERIFICATION_TIME_INVALID');
  const badRegistry = structuredClone(keys.registry);
  badRegistry.keys[0].validFrom = '2026-02-29T10:00:00Z';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: badRegistry,
    quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_OUTSIDE_VALIDITY_WINDOW');
});

test('signed temporal comparisons retain sub-millisecond precision and timezone equivalence', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const payload = structuredClone(envelope.payload);
  payload.issuedAt = '2026-12-14T10:00:00.000000001Z';
  const signed = attestor.signAttestation(payload, { keyId: envelope.keyId, privateKey: keys.privateKey });
  const verify = (env, now, trustRegistry = keys.registry) =>
    attestor.verifyAttestation(env, { trustRegistry, quote: quoteFixture(), now });
  assert.equal(verify(signed, NOW).reason, 'ATTESTATION_ISSUED_IN_FUTURE');
  assert.equal(verify(signed, '2026-12-14T13:30:00.000000001+03:30').verified, true);
  const registry = structuredClone(keys.registry);
  registry.keys[0].validFrom = '2026-12-14T10:00:00.000000001Z';
  assert.equal(verify(envelope, '2026-12-14T10:00:00.000000001Z', registry).reason,
    'ATTESTATION_ISSUED_OUTSIDE_TRUST_WINDOW');
  for (const field of ['review', 'document']) {
    const later = structuredClone(envelope.payload);
    if (field === 'review') later.review.reviewedAt = payload.issuedAt;
    else later.sourceDocuments[0].retrievedAt = payload.issuedAt;
    const lateSigned = attestor.signAttestation(later, { keyId: envelope.keyId, privateKey: keys.privateKey });
    assert.equal(verify(lateSigned, NOW).reason, 'ATTESTATION_EVIDENCE_AFTER_ISSUANCE');
  }
});
);
  assert.equal(p.historyRange.properties.rowCount.maximum, 10000);
  assert.equal(p.events.minItems, 1);
  assert.equal(p.events.maxItems, 500);
  assert.equal(p.events.uniqueItems, true);
  assert.equal(p.sourceDocuments.maxItems, 100);
  assert.equal(p.sourceDocuments.uniqueItems, true);
  assert.equal(e.codalTracingNo.maxLength, 20);
  assert.equal(p.sourceDocuments.items.properties.tracingNo.maxLength, 20);
  assert.equal(e.calculation.properties.outputRatio.maximum, 1000);
  assert.equal(e.calculation.properties.inputs.required.length, 9);
  assert.deepEqual(e.calculation.properties.inputs.properties.tsetmcSource.enum,
    ['TSETMC_PRICE_ADJUST_LIST', 'TSETMC_INSTRUMENT_SHARE_CHANGE']);
  assert.equal(p.events.items.allOf[0].then.properties.type.const, 'CAPITAL_INCREASE');
});

test('signed payload enforces date strings, evidence identity, limits and unique event IDs', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const cases = [
    [p => { p.historyRange.from = 20200102; }, 'ATTESTATION_HISTORY_RANGE_INVALID'],
    [p => { p.historyRange.rowCount = 10001; }, 'ATTESTATION_HISTORY_RANGE_INVALID'],
    [p => { p.events[0].effectiveDate = 20200104; }, 'ATTESTATION_EVENT_INVALID'],
    [p => { p.events[0].calculation.inputs.codalEffectiveDate = '20200103'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events[0].calculation.inputs.codalTracingNo = '999'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events[0].calculation.inputs.codalSymbol = 'other'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events[0].calculation.inputs.codalIssuerIdentity = 'other'; }, 'ATTESTATION_EVENT_IDENTITY_MISMATCH'],
    [p => { p.events.push(structuredClone(p.events[0])); }, 'DUPLICATE_ATTESTATION_EVENT_ID'],
    [p => { p.events = Array(501).fill(p.events[0]); }, 'ATTESTATION_EVENTS_MISSING'],
    [p => { p.sourceDocuments = Array(101).fill(p.sourceDocuments[0]); }, 'ATTESTATION_SOURCE_DOCUMENTS_MISSING'],
    [p => { p.reconciliation.oracleVersion = 'a'.repeat(65); }, 'ATTESTATION_RECONCILIATION_INVALID'],
    [p => { p.review.reviewerIdentity = 'a'.repeat(161); }, 'ATTESTATION_INDEPENDENT_REVIEW_INVALID']
  ];
  for (const [mutate, code] of cases) {
    const payload = structuredClone(envelope.payload);
    mutate(payload);
    assert.throws(() => attestor.signAttestation(payload, { keyId: envelope.keyId, privateKey: keys.privateKey }), { code });
  }
});

test('share-count events cannot be attested as cash dividends', async () => {
  const keys = keyFixture();
  const quote = quoteFixture();
  const streams = quote.priceBasisEvidence.events;
  streams.priceAdjustmentsInRange = [];
  streams.shareChangesInRange = [{
    date: '20200104', ratio: 0.9, oldShares: 9000, newShares: 10000,
    source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  const event = eventFixture();
  event.calculation.inputs.tsetmcSource = 'TSETMC_INSTRUMENT_SHARE_CHANGE';
  await assert.rejects(() => buildEnvelope({ quote, event, privateKey: keys.privateKey }), {
    code: 'CODAL_EVENT_TYPE_SOURCE_MISMATCH'
  });
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const payload = structuredClone(envelope.payload);
  payload.events[0].calculation.inputs.tsetmcSource = 'TSETMC_INSTRUMENT_SHARE_CHANGE';
  assert.throws(() => attestor.signAttestation(payload, { keyId: envelope.keyId, privateKey: keys.privateKey }), {
    code: 'CODAL_EVENT_TYPE_SOURCE_MISMATCH'
  });
  event.type = 'CAPITAL_INCREASE';
  assert.doesNotThrow(() => attestor.reconcileEvents(quote, [event]));
});

test('review and attestation reject unsafe or inconsistent share-count evidence', () => {
  for (const invalid of [
    { oldShares: '1000' }, { oldShares: 1000.5 },
    { newShares: Number.MAX_SAFE_INTEGER + 1 },
    { newShares: 1000 }, { ratio: 0.6 }
  ]) {
    const quote = quoteFixture();
    quote.priceBasisEvidence.events.shareChangesInRange = [{
      date: '20200103', ratio: 0.5, oldShares: 1000, newShares: 2000,
      source: 'TSETMC_INSTRUMENT_SHARE_CHANGE', ...invalid
    }];
    assert.throws(() => attestor.buildCodalReviewPacket(quote), { code: 'TSETMC_REVIEW_PACKET_SHARE_COUNTS_INVALID' });
    assert.throws(() => attestor.validateSeries(quote), { code: 'TSETMC_EVENT_SHARE_COUNTS_INVALID' });
  }
});

test('attestation blocks hidden corporate action overlap in a long observed history gap', () => {
  const quote = quoteFixture();
  for (const series of Object.values(quote.priceBasisSeries)) {
    series[1].date = '20200201';
    series[2].date = '20200202';
  }
  const events = quote.priceBasisEvidence.events;
  events.priceAdjustmentsInRange[0].date = '20200104';
  events.shareChangesInRange = [{
    date: '20200125', ratio: 0.5, oldShares: 1000, newShares: 2000, source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  assert.throws(() => attestor.validateSeries(quote), { code: 'UNRESOLVED_TSETMC_OVERLAP' });
  // An intervening observation means the gap heuristic alone cannot block.
  for (const series of Object.values(quote.priceBasisSeries)) series[1].date = '20200115';
  assert.doesNotThrow(() => attestor.validateSeries(quote));
});

test('review, signing and verification reject corporate events outside the fingerprinted history', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  for (const date of ['20200101', '20200105']) {
    const quote = quoteFixture();
    quote.priceBasisEvidence.events.priceAdjustmentsInRange[0].date = date;
    assert.throws(() => attestor.buildCodalReviewPacket(quote), { code: 'TSETMC_REVIEW_PACKET_EVENT_INVALID' });
    await assert.rejects(() => buildEnvelope({ quote, privateKey: keys.privateKey }), { code: 'TSETMC_EVENT_OUTSIDE_HISTORY_RANGE' });
    assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote, now: NOW }).reason, 'TSETMC_EVENT_OUTSIDE_HISTORY_RANGE');
    const payload = structuredClone(envelope.payload);
    payload.events[0].effectiveDate = date;
    payload.events[0].calculation.inputs.codalEffectiveDate = date;
    assert.throws(() => attestor.signAttestation(payload, { privateKey: keys.privateKey, keyId: envelope.keyId }), { code: 'ATTESTATION_EVENT_OUTSIDE_HISTORY_RANGE' });
  }
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).verified, true);
});

test('payload creation fails on ratio mismatch, missing original document and unapproved human review', async () => {
  const doc = await documentFixture();
  const mismatch = eventFixture({ calculation: { ...eventFixture().calculation, inputs: { ...eventFixture().calculation.inputs, numerator: 8 }, outputRatio: 0.8 } });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [mismatch], documents: [doc], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'TSETMC_EVENT_RATIO_MISMATCH' });
  const wrongIssuer = eventFixture({ calculation: { ...eventFixture().calculation, inputs: { ...eventFixture().calculation.inputs, codalSymbol: 'نماد دیگر' } } });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [wrongIssuer], documents: [doc], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_ISSUER_OR_SYMBOL_MISMATCH' });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture()], documents: [], review: reviewFixture(),
    issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_DOCUMENTS_REQUIRED' });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture()], documents: [doc],
    review: reviewFixture({ approved: false }), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'INDEPENDENT_REVIEW_APPROVAL_REQUIRED' });
});

test('payload creation rejects missing CODAL page references and source-document hash mismatch', async () => {
  const doc = await documentFixture();
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture({ pageReferences: [] })], documents: [doc],
    review: reviewFixture(), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_EVENT_REVIEW_FIELDS_INVALID' });
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture({ documentSha256: '0'.repeat(64) })], documents: [doc],
    review: reviewFixture(), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_EVENT_DOCUMENT_HASH_MISMATCH' });
});

test('caller-supplied originVerified boolean is not accepted as fetched CODAL evidence', () => {
  assert.throws(() => attestor.buildAttestationPayload({
    quote: quoteFixture(), events: [eventFixture()], documents: [{
      tracingNo: '123456789', originalUrl: CODAL_URL, retrievedAt: NOW,
      sha256: attestor.sha256(PDF_BYTES), originVerified: true
    }], review: reviewFixture(), issuer: 'Synthetic independent attestor', policyVersion: 'policy-v1', issuedAt: NOW
  }), { code: 'CODAL_DOCUMENT_NOT_FETCHED_BY_ATTESTOR' });
});

test('Ed25519 test-only key signs and verifies a valid synthetic attestation', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const result = attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW });
  assert.equal(result.status, 'PRICE_BASIS_ATTESTED');
  assert.equal(result.verified, true);
  assert.equal(result.keyId, 'synthetic-test-key-001');
});

test('production NOT_CONFIGURED registry never trusts a test signature', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const result = attestor.verifyAttestation(envelope, {
    trustRegistry: require('../config/price-basis-trust-anchors.v1.json'), quote: quoteFixture(), now: NOW
  });
  assert.equal(result.status, 'NOT_CONFIGURED');
  assert.equal(result.verified, false);
});

test('signature tampering and wrong key are rejected', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const tampered = structuredClone(envelope);
  tampered.payload.issuer = 'Tampered issuer';
  assert.equal(attestor.verifyAttestation(tampered, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_SIGNATURE_INVALID');
  const other = keyFixture();
  const otherRegistry = { ...other.registry, keys: [{ ...other.registry.keys[0], keyId: envelope.keyId }] };
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: otherRegistry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_SIGNATURE_INVALID');
  const badFingerprint = structuredClone(keys.registry);
  badFingerprint.keys[0].fingerprintSha256 = '0'.repeat(64);
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: badFingerprint, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_FINGERPRINT_MISMATCH');
});

test('verification rejects expired, revoked, out-of-scope and unknown trust keys', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const expired = structuredClone(keys.registry);
  expired.keys[0].validUntil = '2026-12-13T23:59:59.000Z';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: expired, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_OUTSIDE_VALIDITY_WINDOW');
  // Reuse the existing test-only key and signed envelope; no production trust key.
  const laterApproval = structuredClone(keys.registry);
  laterApproval.keys[0].validFrom = '2026-12-15T00:00:00.000Z';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: laterApproval, quote: quoteFixture(), now: '2026-12-15T00:00:00.000Z' }).reason, 'ATTESTATION_ISSUED_OUTSIDE_TRUST_WINDOW');
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: '2026-12-14T09:59:59.999Z' }).reason, 'ATTESTATION_ISSUED_IN_FUTURE');
  const atActivation = structuredClone(keys.registry);
  atActivation.keys[0].validFrom = NOW;
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: atActivation, quote: quoteFixture(), now: NOW }).verified, true);
  for (const field of ['review', 'document']) {
    const payload = structuredClone(envelope.payload);
    if (field === 'review') payload.review.reviewedAt = '2026-12-14T10:00:00.001Z';
    else payload.sourceDocuments[0].retrievedAt = '2026-12-14T10:00:00.001Z';
    const signed = attestor.signAttestation(payload, { privateKey: keys.privateKey, keyId: envelope.keyId });
    assert.equal(attestor.verifyAttestation(signed, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_EVIDENCE_AFTER_ISSUANCE');
  }
  const revoked = structuredClone(keys.registry);
  revoked.keys[0].revokedAt = NOW;
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: revoked, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_NOT_ACTIVE');
  const outOfScope = structuredClone(keys.registry);
  outOfScope.keys[0].scope.symbols = ['نماد دیگر'];
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: outOfScope, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_SCOPE_MISMATCH');
  const unknown = structuredClone(keys.registry);
  unknown.keys[0].keyId = 'different-key-001';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: unknown, quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_NOT_FOUND');
});

test('schema length limits are enforced for instrument identity fields', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const oversized = structuredClone(envelope);
  oversized.payload.instrument.symbol = 'x'.repeat(65);
  assert.equal(attestor.verifyAttestation(oversized, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).reason, 'ATTESTATION_INSTRUMENT_INVALID');
});

test('verification binds attestation to exact symbol, insCode and three price-series fingerprints', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const wrongInstrument = quoteFixture();
  wrongInstrument.priceBasisEvidence.instrument.insCode = '99999999999999999';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: wrongInstrument, now: NOW }).reason, 'ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
  const changedHistory = quoteFixture();
  changedHistory.priceBasisSeries.raw[0].close = 1001;
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: changedHistory, now: NOW }).reason, 'ATTESTATION_QUOTE_FINGERPRINT_MISMATCH');
  // The signed schema requires exact decimal strings; a rounded Number cannot establish identity.
  const numericIdentity = quoteFixture();
  numericIdentity.priceBasisEvidence.instrument.insCode = Number(INSCODE);
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: numericIdentity, now: NOW }).reason, 'ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
  assert.throws(() => attestor.buildCodalReviewPacket(numericIdentity), { code: 'TSETMC_REVIEW_PACKET_INSTRUMENT_INVALID' });
  await assert.rejects(() => buildEnvelope({ quote: numericIdentity, privateKey: keys.privateKey }), { code: 'TSETMC_INSTRUMENT_IDENTITY_INVALID' });
  const numericPayload = structuredClone(envelope.payload);
  numericPayload.instrument.insCode = Number(INSCODE);
  assert.throws(() => attestor.signAttestation(numericPayload, { privateKey: keys.privateKey, keyId: envelope.keyId }), { code: 'ATTESTATION_INSTRUMENT_INVALID' });
  const wrongIssuer = quoteFixture();
  wrongIssuer.priceBasisEvidence.instrument.name = 'Different issuer';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry, quote: wrongIssuer, now: NOW }).reason, 'ATTESTATION_QUOTE_INSTRUMENT_MISMATCH');
});

test('createAttestation fetches CODAL source bytes and signs without storing a production key', async () => {
  const keys = keyFixture();
  const result = await attestor.createAttestation({
    quote: quoteFixture(),
    events: [eventFixture()],
    documentRequests: [{ tracingNo: '123456789', originalUrl: CODAL_URL }],
    review: reviewFixture(),
    issuer: 'Synthetic independent attestor',
    policyVersion: 'policy-v1',
    keyId: 'synthetic-test-key-001',
    privateKey: keys.privateKey,
    fetchImpl: fetchFixture(),
    issuedAt: NOW
  });
  assert.equal(result.documentEvidence[0].originVerified, true);
  assert.equal(result.envelope.payload.events[0].documentSha256, result.documentEvidence[0].sha256);
  assert.equal(attestor.verifyAttestation(result.envelope, { trustRegistry: keys.registry, quote: quoteFixture(), now: NOW }).status, 'PRICE_BASIS_ATTESTED');
});

test('quote verifier adapter is false unless the full signature and quote verification pass', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const verify = attestor.createQuoteVerifier({ trustRegistry: keys.registry, envelope, now: NOW });
  assert.equal(verify(quoteFixture()), true);
  assert.equal(verify(quoteFixture({ symbol: 'نماد دیگر' })), false);
  const notConfigured = attestor.createQuoteVerifier({ trustRegistry: { schema: attestor.TRUST_SCHEMA, status: 'NOT_CONFIGURED', algorithm: 'Ed25519', keys: [] }, envelope, now: NOW });
  assert.equal(notConfigured(quoteFixture()), false);
});


test('review packet preserves TSETMC streams without inventing CODAL facts or an independent ratio', () => {
  const quote = quoteFixture();
  quote.priceBasisEvidence.events.shareChangesInRange = [{
    date: '20200104', ratio: 0.5, oldShares: 1000, newShares: 2000,
    source: 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  }];
  quote.priceBasisEvidence.events.overlaps = [{
    shareDate: '20200104', matchingPriceAdjustments: ['20200104'], matchCount: 1
  }];
  quote.priceBasisEvidence.events.overlapCount = 1;
  quote.priceBasisEvidence.events.totalReturnAvailable = false;
  quote.priceBasisSeries.totalReturnCandidate = null;

  const packet = attestor.buildCodalReviewPacket(quote, { generatedAt: NOW });
  assert.equal(packet.status, 'REVIEW_REQUIRED');
  assert.equal(packet.instrument.insCode, INSCODE);
  assert.equal(packet.eventCounts.priceAdjustments, 1);
  assert.equal(packet.eventCounts.shareChanges, 1);
  assert.equal(packet.eventCounts.unresolvedOverlaps, 1);
  assert.equal(packet.events.length, 2);
  assert.deepEqual(packet.events.map(event => event.tsetmc.source), [
    'TSETMC_PRICE_ADJUST_LIST', 'TSETMC_INSTRUMENT_SHARE_CHANGE'
  ]);
  for (const event of packet.events) {
    assert.equal(event.codal.tracingNo, null);
    assert.equal(event.codal.eventType, null);
    assert.equal(event.codal.effectiveDate, null);
    assert.equal(event.codal.documentSha256, null);
    assert.equal(event.independentCalculation.numerator, null);
    assert.equal(event.independentCalculation.denominator, null);
    assert.equal(event.independentCalculation.ratio, null);
    assert.equal(event.independentCalculation.approved, false);
    assert.equal(event.reviewStatus, 'PENDING_CODAL_REVIEW');
    assert.equal(event.priceComparison.status, 'PENDING_INDEPENDENT_COMPARISON');
    assert.equal(event.priceComparison.seriesFingerprints.totalReturnCandidate, null);
    assert.equal(event.priceComparison.context.totalReturnCandidate, null);
  }
  assert.equal(packet.overlaps[0].resolutionStatus, 'PENDING_CODAL_DOCUMENT_REVIEW');
  assert.equal(packet.attestation.issued, false);
  assert.equal(packet.attestation.attestationAllowed, false);
  assert.ok(packet.attestation.blockers.includes('UNRESOLVED_TSETMC_EVENT_OVERLAP'));
});

test('review packet rejects malformed TSETMC event rows and inconsistent overlap references', () => {
  const malformed = quoteFixture();
  malformed.priceBasisEvidence.events.priceAdjustmentsInRange[0].ratio = 0;
  assert.throws(() => attestor.buildCodalReviewPacket(malformed), {
    code: 'TSETMC_REVIEW_PACKET_EVENT_INVALID'
  });

  const inconsistent = quoteFixture();
  inconsistent.priceBasisEvidence.events.overlaps = [{
    shareDate: '20200104', matchingPriceAdjustments: ['20200103'], matchCount: 1
  }];
  inconsistent.priceBasisEvidence.events.overlapCount = 1;
  assert.throws(() => attestor.buildCodalReviewPacket(inconsistent), {
    code: 'TSETMC_REVIEW_PACKET_OVERLAP_INVALID'
  });
});


test('attestor rejects impossible calendar timestamps and midnight rollover', async () => {
  const invalid = ['2026-02-29T10:00:00Z', '2026-04-31T10:00:00Z',
    '2026-01-01T24:00:00Z', '2026-01-01T10:60:00Z'];
  for (const time of invalid) {
    assert.throws(() => attestor.buildCodalReviewPacket(quoteFixture(), { generatedAt: time }),
      { code: 'TSETMC_REVIEW_PACKET_TIME_INVALID' });
    await assert.rejects(() => documentFixture({ retrievedAt: time }),
      { code: 'INVALID_DOCUMENT_RETRIEVAL_TIME' });
  }
  assert.equal(attestor.buildCodalReviewPacket(quoteFixture(),
    { generatedAt: '2024-02-29T13:30:00.000000001+03:30' }).status, 'REVIEW_REQUIRED');
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: keys.registry,
    quote: quoteFixture(), now: invalid[0] }).reason, 'VERIFICATION_TIME_INVALID');
  const badRegistry = structuredClone(keys.registry);
  badRegistry.keys[0].validFrom = '2026-02-29T10:00:00Z';
  assert.equal(attestor.verifyAttestation(envelope, { trustRegistry: badRegistry,
    quote: quoteFixture(), now: NOW }).reason, 'TRUST_KEY_OUTSIDE_VALIDITY_WINDOW');
});

test('signed temporal comparisons retain sub-millisecond precision and timezone equivalence', async () => {
  const keys = keyFixture();
  const envelope = await buildEnvelope({ privateKey: keys.privateKey });
  const payload = structuredClone(envelope.payload);
  payload.issuedAt = '2026-12-14T10:00:00.000000001Z';
  const signed = attestor.signAttestation(payload, { keyId: envelope.keyId, privateKey: keys.privateKey });
  const verify = (env, now, trustRegistry = keys.registry) =>
    attestor.verifyAttestation(env, { trustRegistry, quote: quoteFixture(), now });
  assert.equal(verify(signed, NOW).reason, 'ATTESTATION_ISSUED_IN_FUTURE');
  assert.equal(verify(signed, '2026-12-14T13:30:00.000000001+03:30').verified, true);
  const registry = structuredClone(keys.registry);
  registry.keys[0].validFrom = '2026-12-14T10:00:00.000000001Z';
  assert.equal(verify(envelope, '2026-12-14T10:00:00.000000001Z', registry).reason,
    'ATTESTATION_ISSUED_OUTSIDE_TRUST_WINDOW');
  for (const field of ['review', 'document']) {
    const later = structuredClone(envelope.payload);
    if (field === 'review') later.review.reviewedAt = payload.issuedAt;
    else later.sourceDocuments[0].retrievedAt = payload.issuedAt;
    const lateSigned = attestor.signAttestation(later, { keyId: envelope.keyId, privateKey: keys.privateKey });
    assert.equal(verify(lateSigned, NOW).reason, 'ATTESTATION_EVIDENCE_AFTER_ISSUANCE');
  }
});
