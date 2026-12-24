'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const attestor = require('../price-basis-attestor-v1.js');
const { createPriceBasisVerifier } = require('../server/price-basis-attestation-verifier.cjs');
const { recordProspectiveRun: record, VERSION } = require('../server/prospective-signal-ledger.cjs');
const fixed = require('../server/fixed-rule-evaluator.cjs');
const schema = fs.readFileSync('server/d1-schema.sql', 'utf8');

const day = '20261104';
const stamp = '2026-11-04T11:00:00.000Z';
const symbols = ['AAA', 'BBB', 'CCC'];
const insCodes = {
  AAA: '10000000000000001',
  BBB: '10000000000000002',
  CCC: '10000000000000003'
};
const PDF_BYTES = Buffer.from('%PDF-1.4\nSYNTHETIC TEST FIXTURE ONLY\n');

function keyFixture() {
  const pair = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const fingerprintSha256 = attestor.sha256(
    pair.publicKey.export({ type: 'spki', format: 'der' })
  );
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
      scope: { symbols, insCodes: Object.values(insCodes) }
    }]
  };
  return { ...pair, registry };
}

function historyFixture() {
  const rows = Array.from({ length: 60 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 7, 1 + i)).toISOString().slice(0, 10).replaceAll('-', ''),
    close: 100 + i
  }));
  rows[59] = { date: day, close: 159 };
  return rows;
}

function quoteFixture(symbol) {
  const history = historyFixture();
  const raw = history.map(row => ({ ...row }));
  const eventDate = raw[30].date;
  return {
    symbol,
    history,
    priceBasisStatus: 'THREE_MODE_FETCHED_FOR_REVIEW',
    priceBasisSeries: {
      raw,
      totalReturnCandidate: raw.map(row => ({ date: row.date, close: row.close * 0.9 })),
      capitalOnlyAdjusted: raw.map(row => ({ date: row.date, close: row.close * 0.95 }))
    },
    priceBasisEvidence: {
      instrument: {
        symbol,
        insCode: insCodes[symbol],
        name: 'Synthetic ' + symbol + ' issuer'
      },
      events: {
        totalReturnAvailable: true,
        overlapCount: 0,
        overlaps: [],
        priceAdjustmentsInRange: [{
          date: eventDate,
          ratio: 0.9,
          source: 'TSETMC_PRICE_ADJUST_LIST'
        }],
        shareChangesInRange: []
      }
    }
  };
}

async function signedSnapshot(symbol, index, keys) {
  const quote = quoteFixture(symbol);
  const tracingNo = String(123456789 + index);
  const originalUrl = 'https://codal.ir/Reports/Decision.aspx?LetterSerial=' + tracingNo;
  const document = await attestor.fetchOfficialCodalDocument({
    tracingNo,
    originalUrl,
    retrievedAt: stamp,
    fetchImpl: async requestedUrl => ({
      ok: true,
      status: 200,
      url: requestedUrl,
      redirected: false,
      async arrayBuffer() {
        return Uint8Array.from(PDF_BYTES).buffer;
      }
    })
  });

  const eventDate = quote.priceBasisEvidence.events.priceAdjustmentsInRange[0].date;
  const issuerIdentity = quote.priceBasisEvidence.instrument.name;
  const event = {
    eventId: 'synthetic-' + symbol + '-event-001',
    type: 'CASH_DIVIDEND',
    effectiveDate: eventDate,
    codalTracingNo: tracingNo,
    pageReferences: ['page 2', 'table 1'],
    calculation: {
      method: 'REVIEWER_DOCUMENTED_NUMERATOR_OVER_DENOMINATOR',
      inputs: {
        numerator: 9,
        denominator: 10,
        numeratorEvidence: 'Synthetic CODAL page 2; test-only value',
        denominatorEvidence: 'Synthetic TSETMC reference; test-only value',
        codalSymbol: symbol,
        codalIssuerIdentity: issuerIdentity,
        codalTracingNo: tracingNo,
        codalEffectiveDate: eventDate,
        tsetmcSource: 'TSETMC_PRICE_ADJUST_LIST'
      },
      outputRatio: 0.9,
      independentlyRecomputed: true
    }
  };
  const payload = attestor.buildAttestationPayload({
    quote,
    events: [event],
    documents: [document],
    review: {
      reviewerIdentity: 'Synthetic independent test reviewer',
      independentOfDataProvider: true,
      reviewedAt: stamp,
      approved: true
    },
    issuer: 'Synthetic independent attestor for tests only',
    policyVersion: 'test-policy-v1',
    issuedAt: stamp,
    attestationId: 'synthetic-attestation-' + symbol + '-0001',
    oracleVersion: 'synthetic-oracle-v1'
  });
  quote.priceBasisAttestation = attestor.signAttestation(payload, {
    keyId: 'synthetic-test-key-001',
    privateKey: keys.privateKey
  });
  return quote;
}

async function harness() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON');
  sql.exec(schema);
  const keys = keyFixture();
  const snapshots = [];
  for (let i = 0; i < symbols.length; i++) {
    snapshots.push(await signedSnapshot(symbols[i], i, keys));
  }

  const db = {
    prepare(source) {
      return {
        bind(...params) {
          return { source, params };
        }
      };
    },
    async batch(stmts) {
      sql.exec('BEGIN');
      try {
        const results = stmts.map(item => {
          const out = sql.prepare(item.source).run(...item.params);
          return { success: true, meta: { changes: out.changes } };
        });
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    }
  };
  const options = {
    marketDate: day,
    capturedAt: stamp,
    sourceId: 'official-test-source',
    universe: [...symbols],
    snapshots,
    verifyMarketData: async () => true,
    // Synthetic Ed25519 trust anchor; never used by the production config.
    verifyPriceBasis: createPriceBasisVerifier({ trustRegistry: keys.registry }),
    makeId: () => 'run-1'
  };
  const count = table => sql.prepare('SELECT count(*) n FROM ' + table).get().n;
  return { sql, db, options, count, keys };
}

test('all selected symbols including WAIT are recorded; changes and deletion refused', async () => {
  const h = await harness();
  const result = await record(h.db, h.options);
  assert.equal(result.ruleVersion, VERSION);
  assert.equal(result.evaluatedCount, 3);
  assert.equal(result.predictiveSkillValidated, false);
  assert.equal(h.count('prospective_signal_events'), 3);

  const rows = h.sql.prepare(
    'SELECT signal_code,length(history_digest) n FROM prospective_signal_events ORDER BY symbol'
  ).all();
  const expected = fixed.evaluate(h.options.snapshots[0], {
    today: day,
    maxAgeDays: 0,
    verifyHistoryPriceBasis: () => true
  });
  assert.ok(rows.every(row => row.signal_code === expected.code));
  assert.equal(
    h.sql.prepare('SELECT rule_source_digest FROM prospective_signal_runs').get().rule_source_digest,
    fixed.ruleSourceSha256
  );
  assert.ok(rows.every(row => row.n === 64));
  assert.throws(
    () => h.sql.prepare("UPDATE prospective_signal_events SET signal_code='WAIT'").run(),
    /PROSPECTIVE_IMMUTABLE/
  );
  assert.throws(
    () => h.sql.prepare('DELETE FROM prospective_signal_runs').run(),
    /PROSPECTIVE_IMMUTABLE/
  );
});

test('missing history is recorded as unavailable rather than excluded', async () => {
  const h = await harness();
  h.options.snapshots[1].history = [];
  const result = await record(h.db, h.options);
  assert.equal(result.unavailableCount, 1);
  const row = h.sql.prepare(
    "SELECT status,signal_code FROM prospective_signal_events WHERE symbol='BBB'"
  ).get();
  assert.equal(row.status, 'DATA_UNAVAILABLE');
  assert.equal(row.signal_code, null);
});

test('untrusted source, incomplete universe, and next-day captures never write', async () => {
  for (const alter of [
    options => ({ ...options, verifyMarketData: async () => false }),
    options => ({ ...options, verifyMarketData: null }),
    options => ({ ...options, verifyPriceBasis: async () => false }),
    options => ({ ...options, verifyPriceBasis: null }),
    options => ({ ...options, capturedAt: '2026-11-05T11:00:00.000Z' }),
    options => ({ ...options, snapshots: options.snapshots.slice(1) }),
    options => ({ ...options, universe: ['AAA', 'AAA', 'CCC'] }),
    options => ({
      ...options,
      snapshots: [options.snapshots[0], options.snapshots[0], options.snapshots[2]]
    })
  ]) {
    const h = await harness();
    await assert.rejects(record(h.db, alter(h.options)));
    assert.equal(h.count('prospective_signal_events'), 0);
  }
});

test('tampered signatures and histories not bound to the signed raw series never write', async () => {
  const mutations = [
    snapshot => { snapshot.priceBasisAttestation.payload.issuer = 'Tampered issuer'; },
    snapshot => { snapshot.priceBasisSeries.raw[0].close += 1; },
    snapshot => { snapshot.history[0].close += 1; }
  ];
  for (const mutate of mutations) {
    const h = await harness();
    mutate(h.options.snapshots[0]);
    await assert.rejects(record(h.db, h.options), /PRICE_BASIS_NOT_VERIFIED/);
    assert.equal(h.count('prospective_signal_runs'), 0);
    assert.equal(h.count('prospective_signal_events'), 0);
  }
});

test('production NOT_CONFIGURED trust anchors reject synthetic signatures by default', async () => {
  const h = await harness();
  const productionOptions = { ...h.options };
  delete productionOptions.verifyPriceBasis;
  await assert.rejects(record(h.db, productionOptions), /PRICE_BASIS_NOT_VERIFIED/);
  assert.equal(h.count('prospective_signal_runs'), 0);
  assert.equal(h.count('prospective_signal_events'), 0);
});

test('browser-supplied and injected fake scores cannot override the server-fixed rule engine', async () => {
  const h = await harness();
  h.options.snapshots.forEach(snapshot => {
    snapshot.code = 'GUARANTEED_PROFIT';
    snapshot.score = 100;
  });
  h.options.calculateDecision = async () => ({ code: 'GUARANTEED_PROFIT', score: 100 });
  const result = await record(h.db, h.options);
  assert.equal(result.unavailableCount, 0);
  assert.equal(result.evaluatedCount, 3);
  assert.equal(result.ruleSourceSha256, fixed.ruleSourceSha256);
  const codes = h.sql.prepare('SELECT signal_code FROM prospective_signal_events')
    .all().map(row => row.signal_code);
  assert.ok(codes.every(code => code !== 'GUARANTEED_PROFIT'));
});

test('duplicate backfilled same-day record rolls back; original history cannot be overwritten', async () => {
  const h = await harness();
  await record(h.db, h.options);
  await assert.rejects(record(h.db, { ...h.options, makeId: () => 'run-2' }), /ATOMIC_PROSPECTIVE_RECORD_FAILED/);
  assert.equal(h.count('prospective_signal_runs'), 1);
  assert.equal(h.count('prospective_signal_events'), 3);
});

test('failure within a batch rolls back all observations and parent record', async () => {
  const h = await harness();
  const batch = h.db.batch;
  h.db.batch = async statements => {
    statements.splice(
      2,
      0,
      h.db.prepare('INSERT INTO deliberately_missing_table VALUES(1)').bind()
    );
    return batch(statements);
  };
  await assert.rejects(record(h.db, h.options), /ATOMIC_PROSPECTIVE_RECORD_FAILED/);
  assert.equal(h.count('prospective_signal_runs'), 0);
  assert.equal(h.count('prospective_signal_events'), 0);
});

test('missing or rejected price-basis verifier never writes prospective signals', async () => {
  for (const alter of [
    options => ({ ...options, verifyPriceBasis: null }),
    options => ({ ...options, verifyPriceBasis: async () => false })
  ]) {
    const h = await harness();
    await assert.rejects(record(h.db, alter(h.options)), /PRICE_BASIS/);
    assert.equal(h.count('prospective_signal_runs'), 0);
    assert.equal(h.count('prospective_signal_events'), 0);
  }
});
