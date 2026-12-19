'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  INSTRUMENT, DATE_FROM, DATE_TO, ORIGIN, TARGETS,
  classifyNetworkError, selectRelevantRows, fetchTarget
} = require('./tsetmc-folad-corporate-action-probe-v1.cjs');

test('Folad corporate-action probe is pinned to one public instrument and a bounded August 2022 window', () => {
  assert.deepEqual(INSTRUMENT, { symbol: 'فولاد', insCode: '46348559193224090' });
  assert.equal(DATE_FROM, '20220801');
  assert.equal(DATE_TO, '20220820');
  assert.equal(TARGETS.length, 2);
  assert.ok(TARGETS.every(x => new URL(x.url).origin === ORIGIN));
  assert.deepEqual(TARGETS.map(x => x.responseKey), ['priceAdjust', 'instrumentShareChange']);
});

test('share-change rows are filtered to the window and deduplicated by date and old/new shares', () => {
  const target = TARGETS.find(x => x.role === 'share_changes');
  const result = selectRelevantRows(target, { instrumentShareChange: [
    { dEven: 20220809, numberOfShareOld: 293000000000, numberOfShareNew: 530000000000 },
    { dEven: 20220809, numberOfShareOld: 293000000000, numberOfShareNew: 530000000000 },
    { dEven: 20220821, numberOfShareOld: 530000000000, numberOfShareNew: 800000000000 }
  ] });
  assert.equal(result.status, 'HTTP_200_RELEVANT_ROWS');
  assert.equal(result.totalRows, 3);
  assert.equal(result.relevantRows.length, 1);
  assert.equal(result.duplicateRowsRemoved, 1);
});

test('price-adjustment rows are filtered to the exact date window without guessing the cause', () => {
  const target = TARGETS.find(x => x.role === 'price_adjustments');
  const result = selectRelevantRows(target, { priceAdjust: [
    { dEven: 20220803, pClosing: 947, pClosingNotAdjusted: 1117 },
    { dEven: 20220731, pClosing: 900, pClosingNotAdjusted: 1000 }
  ] });
  assert.equal(result.status, 'HTTP_200_RELEVANT_ROWS');
  assert.deepEqual(result.relevantRows.map(x => x.dEven), [20220803]);
  assert.equal(result.relevantRows[0].pClosing, 947);
});

test('network failures are classified without raw exception messages', () => {
  assert.equal(classifyNetworkError(new TypeError('fetch failed', { cause: { code: 'EAI_AGAIN' } })), 'DNS');
  assert.equal(classifyNetworkError(Object.assign(new Error('TLS'), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' })), 'TLS');
  assert.equal(classifyNetworkError(Object.assign(new Error('timeout'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } })), 'CONNECT_TIMEOUT');
});

test('only the exact HTTPS TSETMC CDN origin is queried', async () => {
  const target = TARGETS[0];
  let calls = 0;
  const result = await fetchTarget({ ...target, url: 'https://cdn.tsetmc.com.evil.example/api/x' }, {
    fetchImpl: async () => { calls += 1; return new Response('{}'); }
  });
  assert.equal(result.status, 'REJECTED_NON_OFFICIAL_ORIGIN');
  assert.equal(calls, 0);
});

test('TSETMC endpoint response is bounded and a valid response retains source rows', async () => {
  const target = TARGETS[1];
  const body = JSON.stringify({ instrumentShareChange: [
    { dEven: 20220809, numberOfShareOld: 293000000000, numberOfShareNew: 530000000000 }
  ] });
  const result = await fetchTarget(target, {
    fetchImpl: async (url, options) => {
      assert.equal(url, target.url);
      assert.equal(options.method, 'GET');
      assert.equal(options.redirect, 'manual');
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
    }
  });
  assert.equal(result.status, 'HTTP_200_RELEVANT_ROWS');
  assert.equal(result.relevantRows[0].numberOfShareNew, 530000000000);
});
