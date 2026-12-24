'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const quality = require('../market-data-quality-v1.js');

const app = fs.readFileSync('app.js', 'utf8');
const index = fs.readFileSync('index.html', 'utf8');
const worker = fs.readFileSync('sw.js', 'utf8');
const diagnostics = fs.readFileSync('market-connectivity-test.html', 'utf8');
const freshness = fs.readFileSync('market-freshness-v111.js', 'utf8');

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

test('changing the market symbol clears the prior InsCode and quote status', () => {
  const match = app.match(/\$\('marketSymbol'\)\.addEventListener\('input',\(\)=>\{[\s\S]*?\n\}\);/);
  assert.ok(match, 'marketSymbol input must invalidate the previous instrument selection');
  const handlers = {};
  let cleared = false;
  const nodes = {
    marketSymbol: { addEventListener: (event, handler) => { handlers[event] = handler; } },
    marketCode: { value: '46348559193224090' },
    marketMatches: { replaceChildren: () => { cleared = true; } },
    quoteStatus: { textContent: 'قیمت قبلی' },
    marketStatus: { textContent: '' }
  };
  const context = {
    $: id => nodes[id],
    tseStatus: message => { nodes.marketStatus.textContent = message; }
  };
  vm.createContext(context);
  vm.runInContext(match[0], context);
  handlers.input();
  assert.equal(nodes.marketCode.value, '');
  assert.equal(cleared, true);
  assert.match(nodes.quoteStatus.textContent, /قیمت قبلی دیگر به این نماد منتسب نیست/);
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
  assert.match(app, /!dateFreshness\.ok\|\|verification\.invalid/);
  assert.match(app, /if\(info\?\.insCode!==undefined&&String\(info\.insCode\)!==String\(code\)\)/);
  assert.match(app, /state:invalid\?'نامعتبر':'در انتظار تطبیق'/);
});

test('live probe preserves network, access, rate-limit and history failure states', () => {
  const probe = fs.readFileSync('tests/live-market-connectivity.cjs', 'utf8');
  assert.match(probe, /classifyFetchFailure/);
  assert.match(probe, /identifiedHistory\(historyPayload\?\.closingPriceDaily,code\)/);
  assert.match(probe, /normalizeDailyHistory\(rows,\{expectedInsCode:code,minRows:15\}\)/);
  assert.match(probe, /parseExactIdentityJson\(await response\.text\(\)\)/);
  const { identifiedHistory, quoteIdentityMatches } = require('./live-market-connectivity.cjs');
  const code = '46348559193224090';
  const rows = Array.from({length:15}, (_,i)=>({insCode:code,dEven:20261201+i,pClosing:6000}));
  assert.equal(identifiedHistory(rows,code).rowCount,15);
  for (const bad of [undefined,null,'0','46348559193224089',Number(code)]) {
    assert.equal(quoteIdentityMatches({insCode:bad},code),false);
    assert.throws(()=>identifiedHistory([{...rows[0],insCode:bad},...rows.slice(1)],code),/MARKET_HISTORY_INSCODE_MISMATCH/);
  }
  assert.match(probe, /UNVERIFIED_AMBIGUOUS_INSTRUMENT/);
  assert.match(probe, /UNVERIFIED_HISTORY_NOT_PUBLISHED/);
  assert.doesNotMatch(probe, /Candidate rejected/);
});

test('validator loads before app.js and is included in the offline cache', () => {
  const validatorScript = index.indexOf('./market-data-quality-v1.js?v=1.5');
  const freshnessScript = index.indexOf('./market-freshness-v111.js?v=111.3');
  const appScript = index.indexOf('./app.js?v=152.14');
  assert.ok(validatorScript >= 0 && freshnessScript > validatorScript && appScript > freshnessScript);
  assert.match(worker, /const CACHE='sahamban-static-v150-\d+'/);
  assert.ok(worker.indexOf('./market-data-quality-v1.js?v=1.5') < worker.indexOf('./market-freshness-v111.js?v=111.3'));
  assert.ok(worker.indexOf('./market-freshness-v111.js?v=111.3') < worker.indexOf('./app.js?v=152.14'));
  assert.match(freshness, /SahambanMarketFreshnessV111/);
});


test('same-day quote mismatch message uses the normalized close field', () => {
  const match = app.match(/else if\(diff>0\.01\)verification=\{ok:false,note:([\s\S]*?)\};/);
  assert.ok(match, 'same-day quote mismatch branch must remain explicit');
  assert.match(match[0], /fmt\(last\.close\)/);
  assert.doesNotMatch(match[0], /last\.price/);
});


test('Module 11 quote alerts require a current Tehran session and a trade within 15 minutes', () => {
  assert.match(app, /classifyTehranQuoteFreshness/);
  assert.match(app, /lastTradeTime:info\.lastHEven/);
  assert.match(app, /maxAgeMinutes:15/);
  assert.match(app, /if\(alertFreshnessOk&&verification\.ok/);
  assert.doesNotMatch(app, /if\(freshness\.ok&&verification\.ok/);
});

test('Module 11 browser diagnostic reuses the shared Tehran freshness validator', () => {
  assert.match(diagnostics, /market-freshness-v111\.js\?v=111\.3/);
  assert.match(diagnostics, /helper\.classifyTehranQuoteFreshness/);
  assert.match(diagnostics, /UNVERIFIED_TRADE_OUTSIDE_SESSION/);
  assert.doesNotMatch(diagnostics, /function tehranMarketNow\(\)/);
});
test('Module 11 watchlist alerts use the same fail-closed freshness contract', () => {
  const match = app.match(/async function verifyWatchQuote\(code,info,price\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'verifyWatchQuote must exist');
  assert.match(match[0], /classifyTehranQuoteFreshness/);
  assert.match(match[0], /maxAgeMinutes:15/);
  assert.match(match[0], /sessionFreshness\.status!=='FRESH'/);
});
test('Module 16 rejects a user-selected unit that conflicts with an explicit CSV header', () => {
  const match = app.match(/function validateHistoryUnitDeclaration\(\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'validateHistoryUnitDeclaration must exist');
  const values = {historyText:{value:'date,close_rial\n20261101,100'},historyUnit:{value:'UNKNOWN'}};
  const context = {globalThis:{SahambanMarketDataQualityV1:quality},$:id=>values[id],Error};
  vm.createContext(context);
  vm.runInContext(match[0]+';this.validateHistoryUnitDeclaration=validateHistoryUnitDeclaration;',context);
  context.validateHistoryUnitDeclaration();
  assert.equal(values.historyUnit.value,'RIAL');
  values.historyUnit.value='TOMAN';
  let error=null;
  try{context.validateHistoryUnitDeclaration();}catch(e){error=e;}
  assert.ok(error,'conflicting declared unit must be rejected');
  assert.match(error.message,/واحد انتخاب‌شده با سرستون صریح CSV سازگار نیست/);
});
test('Module 16 provenance summary distinguishes complete declarations from missing metadata', () => {
  const match = app.match(/function historyMetadata\(\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'historyMetadata must exist');
  let values = {historyUnit:{value:'RIAL'},historyBasis:{value:'RAW'},historySource:{value:'TSEDB export'}};
  const context = {$:id=>values[id],String,Boolean};
  vm.createContext(context);
  vm.runInContext(match[0]+';this.historyMetadata=historyMetadata;',context);
  const declared = context.historyMetadata();
  assert.equal(declared.complete,true);
  assert.match(declared.text,/اعلام‌شده، اما تأیید مستقل نشده/);
  values = {historyUnit:{value:'UNKNOWN'},historyBasis:{value:'UNKNOWN'},historySource:{value:''}};
  const incomplete = context.historyMetadata();
  assert.equal(incomplete.complete,false);
  assert.match(incomplete.text,/ناقص\/نامشخص/);
});
test('Module 16 clears stale analysis when input or provenance metadata changes', () => {
  assert.match(app, /function invalidateHistoryAnalysis\(\)/);
  assert.match(app, /addEventListener\('input',\(\)=>\{/);
  assert.match(app, /priceChart'\)\.replaceChildren\(\)/);
  assert.match(app, /addEventListener\(id==='historySource'\?'input':'change',invalidateHistoryAnalysis\)/);
});
test('Module 16 TSEDB import maps its recognized close field to RIAL/RAW without claiming origin or independence', () => {
  assert.match(app, /historyUnit'\)\.value=result\.unit\|\|'UNKNOWN'/);
  assert.match(app, /historyBasis'\)\.value=result\.basis\|\|'UNKNOWN'/);
  assert.match(app, /closeOutsideRangeCount[\s\S]{0,180}اثر حجم مبنا/);
  const match = app.match(/function historyMetadata\(\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'historyMetadata must exist');
  const values = {
    historyUnit: { value: 'RIAL' },
    historyBasis: { value: 'RAW' },
    historySource: { value: 'TSEDB XLSX: TSDBtablereport.xlsx (فولاد)' }
  };
  const context = { $: id => values[id], String, Boolean };
  vm.createContext(context);
  vm.runInContext(match[0] + ';this.historyMetadata=historyMetadata;', context);
  const metadata = context.historyMetadata();
  assert.equal(metadata.tseDbSchemaMapped, true);
  assert.equal(metadata.complete, true);
  assert.match(metadata.text, /مبدأ فایل و استقلال مرجع تأیید نشده/);
});

test('Module 16 analysis labels unit, price basis and source as unverified declarations', () => {
  assert.match(index, /id="historyUnit"/);
  assert.match(index, /id="historyBasis"/);
  assert.match(index, /id="historySource"/);
  assert.match(app, /function historyMetadata\(\)/);
  assert.match(app, /اعلام‌شده، اما تأیید مستقل نشده/);
  assert.match(app, /منبع\/فایل:/);
  assert.match(app, /این مشاهدات به‌تنهایی سیگنال معامله نیستند/);
});

console.log('PASS module 11/16 integration: shared validation is loaded, cached and used by quote/history/CSV paths');
