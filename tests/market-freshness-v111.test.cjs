'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { classifyTehranQuoteFreshness, parseTradeTime, tehranParts } =
  require('./market-freshness-v111.cjs');

const duringSession = new Date('2026-11-02T07:50:00.000Z'); // Monday 11:20 Tehran

assert.equal(tehranParts(duringSession).date, '20261102');
assert.equal(tehranParts(duringSession).time, '11:20:00');
assert.equal(parseTradeTime(111500).time, '11:15:00');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261102', lastTradeTime: 111500, now: duringSession
}).status, 'FRESH');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261101', lastTradeTime: 111500, now: duringSession
}).status, 'UNVERIFIED_STALE_SESSION_DATE');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261102', lastTradeTime: 105900, now: duringSession
}).status, 'UNVERIFIED_STALE_TRADE');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261102', lastTradeTime: null, now: duringSession
}).status, 'UNVERIFIED_MISSING_TRADE_TIME');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261102', lastTradeTime: 115500,
  now: new Date('2026-11-02T08:30:00.000Z') // Monday 12:00 Tehran
}).status, 'FRESH');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261102', lastTradeTime: 122900,
  now: new Date('2026-11-02T09:01:00.000Z') // Monday 12:31 Tehran
}).status, 'UNVERIFIED_OUTSIDE_SESSION');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261105', lastTradeTime: 111500,
  now: new Date('2026-11-05T07:50:00.000Z') // Thursday 11:20 Tehran
}).status, 'UNVERIFIED_OUTSIDE_SESSION');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261102', lastTradeTime: 112000,
  now: new Date('2026-11-02T07:50:00.000Z'), maxAgeMinutes: 0
}).status, 'FRESH');

assert.equal(classifyTehranQuoteFreshness({
  marketDate: '20261102', lastTradeTime: 112001,
  now: duringSession
}).status, 'UNVERIFIED_STALE_TRADE');

test('enforces exact 15-minute freshness and inclusive/exclusive Tehran session boundaries', () => {
  const at1130 = new Date('2026-11-02T08:00:00.000Z'); // Monday 11:30 Tehran
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 111500, now: at1130
  }).status, 'FRESH'); // exactly 15 minutes
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 111459, now: at1130
  }).status, 'UNVERIFIED_STALE_TRADE'); // 15 minutes and 1 second
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 113001, now: at1130
  }).status, 'UNVERIFIED_STALE_TRADE'); // future timestamp

  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 90000,
    now: new Date('2026-11-02T05:30:00.000Z') // exactly 09:00 Tehran
  }).status, 'FRESH');
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 90000,
    now: new Date('2026-11-02T05:29:59.000Z') // 08:59:59 Tehran
  }).status, 'UNVERIFIED_OUTSIDE_SESSION');
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 122900,
    now: new Date('2026-11-02T09:00:00.000Z') // exactly 12:30 Tehran
  }).status, 'UNVERIFIED_OUTSIDE_SESSION');
});

test('same freshness contract is exposed to the browser without a second implementation', () => {
  const source = fs.readFileSync(require.resolve('../market-freshness-v111.js'), 'utf8');
  const sandbox = { Intl, Date, Set, Number, String, TypeError };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  assert.equal(typeof sandbox.SahambanMarketFreshnessV111.classifyTehranQuoteFreshness, 'function');
  assert.equal(typeof sandbox.SahambanMarketFreshnessV111.parseTradeTime, 'function');
});

test('rejects last-trade times outside the regular Tehran session', () => {
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 85900, now: duringSession
  }).status, 'UNVERIFIED_TRADE_OUTSIDE_SESSION');
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: 123000,
    now: new Date('2026-11-02T08:30:00.000Z')
  }).status, 'UNVERIFIED_TRADE_OUTSIDE_SESSION');
});

console.log('PASS v111 market freshness: same-session date, last-trade age, outside-session and malformed/missing timestamps');
