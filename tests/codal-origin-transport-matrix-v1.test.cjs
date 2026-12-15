'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyNetworkError, parseDohAddresses, safeError } = require('./codal-origin-transport-matrix-v1.cjs');

test('DNS-over-HTTPS parser accepts only unique IPv4 A answers', () => {
  assert.deepEqual(parseDohAddresses({ Answer: [
    { type: 1, data: '203.0.113.10' },
    { type: 28, data: '2001:db8::1' },
    { type: 1, data: '203.0.113.10' },
    { type: 1, data: 'not-an-ip' }
  ] }), ['203.0.113.10']);
  assert.deepEqual(parseDohAddresses({ Status: 3, Answer: [] }), []);
  assert.deepEqual(parseDohAddresses(null), []);
});

test('transport errors are separated into DNS, TLS, timeout, refusal and routing classes', () => {
  assert.equal(classifyNetworkError(Object.assign(new Error(), { code: 'EAI_AGAIN' })), 'DNS');
  assert.equal(classifyNetworkError(Object.assign(new Error(), { cause: { code: 'ENOTFOUND' } })), 'DNS');
  assert.equal(classifyNetworkError(Object.assign(new Error(), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' })), 'TLS');
  assert.equal(classifyNetworkError(Object.assign(new Error(), { code: 'UND_ERR_CONNECT_TIMEOUT' })), 'CONNECT_TIMEOUT');
  assert.equal(classifyNetworkError(Object.assign(new Error(), { code: 'ECONNREFUSED' })), 'CONNECTION_REFUSED');
  assert.equal(classifyNetworkError(Object.assign(new Error(), { code: 'ENETUNREACH' })), 'NETWORK_UNREACHABLE');
  assert.equal(classifyNetworkError(new TypeError('fetch failed')), 'FETCH_FAILED_UNCLASSIFIED');
});

test('diagnostic output retains safe error classes but never raw exception messages', () => {
  const result = safeError(new TypeError('fetch failed: private raw detail', { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } }));
  assert.deepEqual(result, {
    category: 'CONNECT_TIMEOUT',
    errorName: 'TypeError',
    errorCode: 'UND_ERR_CONNECT_TIMEOUT',
    causeCode: 'UND_ERR_CONNECT_TIMEOUT'
  });
  assert.equal(Object.hasOwn(result, 'message'), false);
});
