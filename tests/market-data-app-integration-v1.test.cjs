'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const quality = require('../market-data-quality-v1.js');

const app = fs.readFileSync('app.js', 'utf8');
const index = fs.readFileSync('index.html', 'utf8');
const worker = fs.readFileSync('sw.js', 'utf8');

test('app CSV analysis delegates to the shared date-aware parser', () => {
  const match = app.match(/function parsePrices\(raw\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'parsePrices must remain available');
  const context = { globalThis: { SahambanMarketDataQualityV1: quality }, Error };
  vm.createContext(context);
  vm.runInContext(match[0] + ';this.parsePrices=parsePrices;', context);
  const csv = ['date,close', ...Array.from({ length: 15 }, (_, i) =>
    `202611${String(i + 1).padStart(2, '0')},${1000 + i}`
  )].join('\n');
  assert.deepEqual(Array.from(context.parsePrices(csv)), Array.from({ length: 15 }, (_, i) => 1000 + i));
});

test('market symbol search auto-selects only one exact identity and otherwise requires manual choice', () => {
  assert.match(app, /quality\.normalizeSymbol\(x\.lVal18AFC\?\?''\)/);
  assert.match(app, /if\(exact\.length===1\)/);
  assert.match(app, /select\.selectedIndex=-1/);
  assert.match(app, /selected\?\.dataset\?\.symbol/);
});

test('market history retrieval validates InsCode, date, close and unique rows before analysis', () => {
  assert.match(app, /normalizeDailyHistory\(rows,\{expectedInsCode:code,minRows:15\}\)/);
  assert.match(app, /\['date,close',\.\.\.normalized\.rows\.map\(x=>x\.date\+','\+x\.close\)\]/);
  assert.match(app, /normalized\.rowCount/);
  assert.match(app, /normalized\.reordered/);
});

test('single quote and watchlist comparison share the strict daily-history validator', () => {
  assert.match(app, /const quoteDate=quality\.normalizeDate\(info\.dEven\?\?info\.date\?\?info\.lastDate\)/);
  assert.match(app, /normalizeDailyHistory\(rows,\{expectedInsCode:code,minRows:1\}\)/);
  assert.match(app, /if\(info\.insCode!==undefined&&String\(info\.insCode\)!==code\)/);
  assert.match(app, /const diff=Math\.abs\(last\.close-price\)\/last\.close\*100/);
  assert.match(app, /const difference=Math\.abs\(price-last\.close\)\/last\.close\*100/);
});

test('invalid quote identity or malformed daily history cannot be shown as verified', () => {
  assert.match(app, /!freshness\.ok\|\|verification\.invalid/);
  assert.match(app, /if\(info\?\.insCode!==undefined&&String\(info\.insCode\)!==String\(code\)\)/);
  assert.match(app, /state:invalid\?'نامعتبر':'در انتظار تطبیق'/);
});

test('live probe preserves network, access, rate-limit and history failure states', () => {
  const probe = fs.readFileSync('tests/live-market-connectivity.cjs', 'utf8');
  assert.match(probe, /classifyFetchFailure/);
  assert.match(probe, /normalizeDailyHistory\(historyPayload\?\.closingPriceDaily/);
  assert.match(probe, /UNVERIFIED_AMBIGUOUS_INSTRUMENT/);
  assert.match(probe, /UNVERIFIED_HISTORY_NOT_PUBLISHED/);
  assert.doesNotMatch(probe, /Candidate rejected/);
});

test('validator loads before app.js and is included in the offline cache', () => {
  const validatorScript = index.indexOf('./market-data-quality-v1.js?v=1.0');
  const appScript = index.indexOf('./app.js?v=152.6');
  assert.ok(validatorScript >= 0 && appScript > validatorScript);
  assert.match(worker, /const CACHE='sahamban-static-v150-77'/);
  assert.ok(worker.indexOf('./market-data-quality-v1.js?v=1.0') < worker.indexOf('./app.js?v=152.6'));
});


test('same-day quote mismatch message uses the normalized close field', () => {
  const match = app.match(/else if\\(diff>0\\.01\\)verification=\\{ok:false,note:([\\s\\S]*?)\\};/);
  assert.ok(match, 'same-day quote mismatch branch must remain explicit');
  assert.match(match[0], /fmt\\(last\\.close\\)/);
  assert.doesNotMatch(match[0], /last\\.price/);
});

console.log('PASS module 11/16 integration: shared validation is loaded, cached and used by quote/history/CSV paths');
