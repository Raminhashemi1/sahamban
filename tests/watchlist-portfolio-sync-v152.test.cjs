'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const vm=require('node:vm');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');
assert.match(html,/id="watchSyncPortfolio"/,'watchlist must expose portfolio sync action');
assert.match(html,/id="watchSyncStatus"/,'sync action must expose a visible result');
assert.match(app,/const WATCH_KEY='sahamban-watchlist-v6'/);
assert.match(app,/function readBrokerHoldingsForWatchSync\(\)/);
assert.match(app,/function chooseWatchSyncSource\(currentData,savedData,brokerHoldingsOrReader,demoData\)/);
assert.match(app,/function portfolioSyncFingerprint\(data\)/,'demo rows must be compared semantically, not only as raw text');
assert.match(app,/function watchHasConfiguredLimits\(item\)/,'blank-string thresholds must not count as configured limits');
assert.match(app,/const hasLimits=watchHasConfiguredLimits\(x\)/,'watchlist UI must show blank pairs as unconfigured');
assert.match(app,/if\(!watchHasConfiguredLimits\(x\)\)/,'watchlist checks must never alert on blank thresholds');
assert.match(app,/const brokerHoldings=typeof brokerHoldingsOrReader==='function'\?brokerHoldingsOrReader\(\):brokerHoldingsOrReader/);
assert.match(app,/chooseWatchSyncSource\(\$\('portfolioData'\)\.value,savedData,readBrokerHoldingsForWatchSync,portfolioDemo\)/,'broker holdings are supplied lazily as a fallback');
assert.doesNotMatch(app,/const brokerHoldings=readBrokerHoldingsForWatchSync\(\)/,'broker holdings must not be read before the risk portfolio source is selected');
assert.match(app,/if\(!existingHasLimits&&incomingHasLimits\)/,'existing watchlist rows receive risk limits when previously unconfigured');
assert.match(app,/نماد با حدود ریسک موجود تکمیل شد/,'sync summary reports limits added to existing rows');
assert.match(app,/sourceLabel='دارایی‌های کارگزاری'/);
assert.match(app,/function readSavedWatchMappings\(\)/);
assert.match(app,/Instrument\/GetInstrumentSearch/);
assert.match(app,/normalizeWatchSymbol\(item\.lVal18AFC\?\?''\)===key/,'instrument resolution must require exact symbol match');
assert.match(app,/exact\.length!==1/,'ambiguous instrument matches must not be auto-selected');
assert.match(app,/localStorage\.setItem\(WATCH_KEY,serialized\)/);
assert.match(app,/localStorage\.getItem\(WATCH_KEY\)!==serialized/,'watchlist write must be read-back verified');
assert.match(app,/if\(next\.length>20\)throw Error/);
assert.match(app,/watchHasValidLimits\(x\)/,'watchlist accepts only absent pairs or valid thresholds');
assert.match(app,/حدود: تعیین نشده؛ هشدار غیرفعال/);
assert.match(app,/saveLimits\.textContent='ثبت حدود'/,'users can configure real limits later');
assert.match(app,/حدود تعیین نشده؛ هشدار صادر نمی‌شود/,'unset thresholds must never trigger alerts');
assert.match(app,/unconfiguredItems/,'unconfigured symbols are reported separately');
assert.match(app,/فهرست هشدار تغییر نکرد/,'failed sync must leave the watchlist unchanged');
const appAsset=html.match(/<script src="\.\/app\.js\?v=([^"]+)"/)?.[1];
assert.ok(appAsset,'browser must load the app script');
assert.match(sw,/const CACHE='sahamban-static-v150-\d+'/,'service worker cache must be versioned and rotated');
assert.ok(!sw.includes("const CACHE='sahamban-static-v150-70'"),'service worker cache must not retain the previous cache key');
assert.ok(sw.includes('./app.js?v='+appAsset),'service worker precache must use the same app script');
const qualityAsset=html.match(/<script src="\.\/market-data-quality-v1\.js\?v=([^"]+)"/)?.[1];
assert.ok(qualityAsset,'browser must load the shared market-data validator');
assert.ok(sw.includes('./market-data-quality-v1.js?v='+qualityAsset),'service worker must precache the same shared market-data validator');
assert.match(app,/for\(let i=0;i<candidates\.length;i\+\+\)/,'each broker symbol must be attempted');
assert.match(app,/unresolved\.push\(position\.symbol/,'failed symbols must be isolated and reported');
console.log('watchlist broker sync without risk limits static checks passed');


const runtimeSource=app;
function extractFunction(name,nextName){
 const declaration=name==='resolveWatchInstrumentCode'?'async function ':'function ';
 const start=runtimeSource.indexOf(declaration+name+'(');
 assert.ok(start>=0,'missing '+name);
 const candidates=nextName==='watchSyncPortfolioEvent'?[runtimeSource.indexOf("$('watchSyncPortfolio').addEventListener",start)]:[runtimeSource.indexOf('function '+nextName+'(',start),runtimeSource.indexOf('async function '+nextName+'(',start)].filter(x=>x>=0);
 const end=candidates.length?Math.min(...candidates): -1;
 assert.ok(end>start,'missing next function '+nextName);
 return runtimeSource.slice(start,end);
}
function watchRuntime({storage={},searchRows=[]}={}){
 const store=new Map(Object.entries(storage));
 const context={
  localStorage:{
   getItem:key=>store.has(key)?store.get(key):null,
   setItem:(key,value)=>store.set(key,String(value))
  },
  Set,Map,Array,String,Number,Error,encodeURIComponent,
  tseFetch:async()=>({instrumentSearch:searchRows})
 };
 vm.createContext(context);
 vm.runInContext([
  "const WATCH_KEY='sahamban-watchlist-v6';",
  extractFunction('normalizeWatchSymbol','readBrokerHoldingsForWatchSync'),
  extractFunction('readBrokerHoldingsForWatchSync','readSavedWatchMappings'),
  extractFunction('readSavedWatchMappings','getWatchInstrumentCandidates'),
   extractFunction('resolveWatchInstrumentCode','watchSyncPortfolioEvent')
 ].join('\n'),context);
 return context;
}
test('runtime broker sync reader accepts valid v1/v2 holdings without importing limits',()=>{
 for(const version of [1,2]){
  const c=watchRuntime({storage:{'sahamban-broker-holdings-v1':JSON.stringify({version,holdings:[{symbol:'فولاد',quantity:10,buy:100,current:110}]})}});
  const rows=c.readBrokerHoldingsForWatchSync();
  assert.equal(rows.length,1);
  assert.equal(rows[0].symbol,'فولاد');
  assert.equal(rows[0].key,'فولاد');
 }
});
test('runtime broker sync reader fails closed on malformed, duplicate or unsafe holdings',()=>{
 const bad=[
  {version:3,holdings:[]},
  {version:1,holdings:[{symbol:'فولاد',quantity:0,buy:100,current:100}]},
  {version:1,holdings:[{symbol:'فولاد',quantity:1,buy:0,current:100}]},
  {version:1,holdings:[{symbol:'فولاد',quantity:1.5,buy:100,current:100}]},
  {version:1,holdings:[{symbol:'فولاد',quantity:1,buy:100,current:100},{symbol:' فولاد ',quantity:1,buy:100,current:100}]}
 ];
 for(const record of bad){
  const c=watchRuntime({storage:{'sahamban-broker-holdings-v1':JSON.stringify(record)}});
  assert.throws(()=>c.readBrokerHoldingsForWatchSync(),/پیش‌بررسی دارایی‌های کارگزاری ناموفق است/);
 }
});
test('runtime instrument resolution requires exact normalized symbol and valid InsCode',async()=>{
 const rows=[
  {lVal18AFC:'فولاد',insCode:'12345678'},
  {lVal18AFC:'فولاد ',insCode:'12345678'},
  {lVal18AFC:'فولاد مبارکه',insCode:'12345679'},
  {lVal18AFC:'فولاد',insCode:'bad'}
 ];
 const c=watchRuntime({searchRows:rows});
 assert.equal(await c.resolveWatchInstrumentCode({symbol:' فولاد '},{}),'12345678');
});
test('runtime instrument resolution refuses ambiguous matches and mismatched saved mapping',async()=>{
 const rows=[{lVal18AFC:'نماد',insCode:'12345678'},{lVal18AFC:'نماد',insCode:'22345678'}];
 const c=watchRuntime({searchRows:rows});
 await assert.rejects(()=>c.resolveWatchInstrumentCode({symbol:'نماد'},{}),/چند شناسه هم‌نام/);
 await assert.rejects(()=>c.resolveWatchInstrumentCode({symbol:'نماد'},{'نماد':'32345678'}),/با نتایج جست‌وجوی فعلی تطبیق ندارد/);
 assert.equal(await c.resolveWatchInstrumentCode({symbol:'نماد'},{'نماد':'22345678'}),'22345678');
});


function watchSyncHelpers(){
 const helperStart=runtimeSource.indexOf('function watchHasValidLimits(');
 const helperEnd=runtimeSource.indexOf("\ntry { const value=JSON.parse(localStorage.getItem(WATCH_KEY)",helperStart);
 assert.ok(helperStart>=0&&helperEnd>helperStart,'watchlist limit helpers must exist');
 const limitHelpers=runtimeSource.slice(helperStart,helperEnd);
 const parsePortfolio=data=>String(data).trim().split(/\r?\n/).map(line=>{
  const cells=line.split(',').map(value=>value.trim());
  if(cells.length!==6)throw Error('invalid synthetic portfolio row');
  const [symbol,qty,buy,current,stop,target]=cells;
  return {symbol,qty:Number(qty),buy:Number(buy),current:Number(current),stop:Number(stop),target:Number(target)};
 });
 const context={Set,Map,Array,String,Number,Error,parsePortfolio};
 vm.createContext(context);
 vm.runInContext([
  "const WATCH_KEY='sahamban-watchlist-v6';",
  limitHelpers,
  extractFunction('normalizeWatchSymbol','readBrokerHoldingsForWatchSync'),
  extractFunction('portfolioSyncFingerprint','chooseWatchSyncSource'),
  extractFunction('chooseWatchSyncSource','mergeWatchSyncItems'),
  extractFunction('mergeWatchSyncItems','readSavedWatchMappings')
 ].join('\n'),context);
 return context;
}
test('watchlist sync selects risk portfolios before lazily reading broker fallback',()=>{
 const c=watchSyncHelpers(),demo='فولاد,1000,5000,5400,4700,6500\nخودرو,2000,2800,2600,2350,3200';let brokerReads=0;
 const readBroker=()=>{brokerReads++;return [{symbol:'کارگزاری'}];};
 const current=c.chooseWatchSyncSource('فولاد,10,100,110,90,130','خودرو,20,50,60,40,80',readBroker,demo);
 assert.equal(current.type,'portfolio-current');
 assert.match(current.data,/فولاد/);
 assert.equal(brokerReads,0);
 const saved=c.chooseWatchSyncSource(demo,'خودرو,20,50,60,40,80',readBroker,demo);
 assert.equal(saved.type,'portfolio-saved');
 assert.match(saved.data,/خودرو/);
 assert.equal(brokerReads,0);
 const formattedDemo=' خودرو , 2000, 2800, 2600, 2350, 3200\n فولاد , 1000, 5000, 5400, 4700, 6500 ';
 assert.throws(()=>c.chooseWatchSyncSource(formattedDemo,'',[],demo),/سبد واقعی یا دارایی کارگزاری/);
 assert.throws(()=>c.chooseWatchSyncSource('',formattedDemo,[],demo),/سبد واقعی یا دارایی کارگزاری/);
 const broker=c.chooseWatchSyncSource(demo,'',readBroker,demo);
 assert.equal(broker.type,'broker');
 assert.equal(broker.holdings.length,1);
 assert.equal(brokerReads,1);
 const brokenReader=()=>{throw Error('malformed fallback broker data');};
 assert.equal(c.chooseWatchSyncSource('فولاد,10,100,110,90,130','',brokenReader,demo).type,'portfolio-current');
 assert.equal(c.chooseWatchSyncSource(demo,'خودرو,20,50,60,40,80',brokenReader,demo).type,'portfolio-saved');
 assert.throws(()=>c.chooseWatchSyncSource(demo,'',brokenReader,demo),/malformed fallback broker data/);
 assert.throws(()=>c.chooseWatchSyncSource(demo,'',[],demo),/اطلاعات نمونه/);
});
test('blank-string threshold pairs remain unconfigured and can be safely filled from portfolio limits',()=>{
 const c=watchSyncHelpers();
 const blank={stop:'',target:''};
 assert.equal(c.watchHasValidLimits(blank),true);
 assert.equal(c.watchHasConfiguredLimits(blank),false);
 const merged=c.mergeWatchSyncItems(
  [{name:'فولاد',code:'12345678',stop:'',target:''}],
  [{name:'فولاد',code:'12345678',stop:90,target:130}]
 );
 assert.equal(merged.updated,1);
 assert.equal(merged.preserved,0);
 assert.equal(merged.next[0].stop,90);
 assert.equal(merged.next[0].target,130);
});

test('watchlist sync fills missing limits but preserves user-configured limits and rejects code conflicts',()=>{
 const c=watchSyncHelpers();
 const result=c.mergeWatchSyncItems(
  [{name:'فولاد',code:'12345678',stop:null,target:null},{name:'خودرو',code:'22345678',stop:40,target:80}],
  [{name:'فولاد',code:'12345678',stop:90,target:130},{name:'خودرو',code:'22345678',stop:45,target:90},{name:'نماد',code:'32345678',stop:10,target:20},{name:'فولاد',code:'42345678',stop:90,target:130}]
 );
 assert.equal(result.updated,1);
 assert.equal(result.preserved,1);
 assert.equal(result.added,1);
 assert.equal(result.unresolved.length,1);
 assert.equal(result.next.length,3);
 assert.equal(result.next[0].stop,90);
 assert.equal(result.next[1].stop,40);
});
