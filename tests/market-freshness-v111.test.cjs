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

test('applies the TSE continuous-session extension from 1405/10/08 (2026-12-29)', () => {
  const beforeExtension = classifyTehranQuoteFreshness({
    marketDate: '20261228', lastTradeTime: 122900,
    now: new Date('2026-12-28T09:01:00.000Z') // Monday 12:31 Tehran
  });
  assert.equal(beforeExtension.status, 'UNVERIFIED_OUTSIDE_SESSION');
  assert.equal(beforeExtension.regularSessionEndTime, '12:30:00');

  const oldSessionTrade = classifyTehranQuoteFreshness({
    marketDate: '20261228', lastTradeTime: 123000,
    now: new Date('2026-12-28T07:30:00.000Z') // Monday 11:00 Tehran
  });
  assert.equal(oldSessionTrade.status, 'UNVERIFIED_TRADE_OUTSIDE_SESSION');

  const at1230OnEffectiveDate = classifyTehranQuoteFreshness({
    marketDate: '20261229', lastTradeTime: 121500,
    now: new Date('2026-12-29T09:00:00.000Z') // Tuesday 12:30 Tehran
  });
  assert.equal(at1230OnEffectiveDate.status, 'FRESH');
  assert.equal(at1230OnEffectiveDate.regularSessionEndTime, '13:00:00');

  const at125959 = classifyTehranQuoteFreshness({
    marketDate: '20261229', lastTradeTime: 124500,
    now: new Date('2026-12-29T09:29:59.000Z') // Tuesday 12:59:59 Tehran
  });
  assert.equal(at125959.status, 'FRESH');

  const talTimestamp = classifyTehranQuoteFreshness({
    marketDate: '20261229', lastTradeTime: 131500,
    now: new Date('2026-12-29T09:29:59.000Z') // TAL is not continuous trading
  });
  assert.equal(talTimestamp.status, 'UNVERIFIED_TRADE_OUTSIDE_SESSION');

  const at1300 = classifyTehranQuoteFreshness({
    marketDate: '20261229', lastTradeTime: 130000,
    now: new Date('2026-12-29T09:30:00.000Z') // Tuesday exactly 13:00 Tehran
  });
  assert.equal(at1300.status, 'UNVERIFIED_OUTSIDE_SESSION');
});

test('rejects coercible non-decimal and non-primitive timestamps before freshness classification', () => {
  const invalid = [
    null, undefined, '', ' ', ' 111500', '111500 ', '111500\n',
    '1.115e5', '0x1b38c', '+111500', '111500.0', '0111500',
    [111500], ['111500'], { valueOf: () => 111500 }, new Number(111500),
    true, false, 111500n, Symbol('111500'), NaN, Infinity, -1, 111500.5
  ];
  for (const value of invalid) {
    assert.equal(parseTradeTime(value), null);
    assert.equal(classifyTehranQuoteFreshness({
      marketDate: '20261102', lastTradeTime: value, now: duringSession
    }).status, 'UNVERIFIED_MISSING_TRADE_TIME');
  }
  for (const value of [111500, '111500']) {
    assert.equal(parseTradeTime(value).time, '11:15:00');
    assert.equal(classifyTehranQuoteFreshness({
      marketDate: '20261102', lastTradeTime: value, now: duringSession
    }).status, 'FRESH');
  }
  assert.equal(parseTradeTime('090000').time, '09:00:00');
  assert.equal(parseTradeTime('90000').time, '09:00:00');
  assert.equal(classifyTehranQuoteFreshness({
    marketDate: '20261102', lastTradeTime: '000000', now: duringSession
  }).status, 'UNVERIFIED_TRADE_OUTSIDE_SESSION');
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
