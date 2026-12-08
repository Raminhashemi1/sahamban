'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=source.indexOf("$('watchSyncPortfolio').addEventListener('click',async()=>{");
const end=source.indexOf("\n$('watchCheck').addEventListener",start);
assert.ok(start>=0&&end>start,'watchlist sync handler must exist');
const handler=source.slice(start,end);
test('watchlist sync uses broker holdings directly when available, without requiring risk portfolio limits',()=>{
 assert.match(handler,/const brokerHoldings=readBrokerHoldingsForWatchSync\(\)/);
 assert.match(handler,/candidates=brokerHoldings\.map\(item=>\(\{symbol:item\.symbol,stop:null,target:null\}\)\)/);
 assert.match(handler,/sourceLabel='دارایی‌های کارگزاری'/);
 assert.match(handler,/else\{let raw=\$\('portfolioData'\)\.value\.trim\(\)/);
});
test('each broker symbol is resolved independently and unresolved items do not abort other symbols',()=>{
 assert.match(handler,/for\(let i=0;i<candidates\.length;i\+\+\)/);
 assert.match(handler,/resolveWatchInstrumentCode\(position,mappings\)/);
 assert.match(handler,/catch\(error\)\{const message=error\?\.message\|\|String\(error\)/);\n assert.match(handler,/ambiguous\.push\(\{symbol:position\.symbol,options\}\)/);
});
test('sync never invents risk limits and preserves existing watchlist entries',()=>{
 assert.match(handler,/stop:position\.stop\?\?null,target:position\.target\?\?null/);
 assert.match(handler,/const next=\[\.\.\.watchlist\]/);
 assert.match(handler,/if\(sameCode\)\{preserved\+\+;continue;\}/);
 assert.match(handler,/if\(next\.length>20\)throw Error/);
 assert.match(handler,/localStorage\.setItem\(WATCH_KEY,serialized\)/);
});
test('watchlist storage accepts only a pair of absent limits or a valid real pair',()=>{
 assert.match(source,/function watchHasValidLimits\(item\)/);
 assert.match(source,/if\(noStop&&noTarget\)return true/);
 assert.match(source,/if\(noStop\|\|noTarget\)return false/);
 assert.match(source,/watchHasValidLimits\(x\)/);
});
test('symbols without limits are displayed as unconfigured and can receive limits later',()=>{
 assert.match(source,/حدود: تعیین نشده؛ هشدار غیرفعال/);
 assert.match(source,/saveLimits\.textContent='ثبت حدود'/);
 assert.match(source,/حد ضرر و حد سود واقعی و معتبر/);
});
test('price checks do not evaluate alerts or speak for symbols without limits',()=>{
 const checkStart=source.indexOf("$('watchCheck').addEventListener");
 const checkEnd=source.indexOf("// پایش دوره‌ای",checkStart);
 const check=source.slice(checkStart,checkEnd);
 assert.match(check,/if\(!watchHasValidLimits\(x\)\|\|x\.stop===null\|\|x\.stop===undefined\)/);
 assert.match(check,/حدود تعیین نشده؛ هشدار صادر نمی‌شود/);
 assert.match(check,/continue;/);
 assert.match(check,/unconfiguredItems\.push/);
});
test('unconfigured symbols are reported separately from valid alerts',()=>{
 assert.match(source,/نمادهای بدون حدود ریسک: \$\{unconfiguredItems\.length\}/);
 assert.match(source,/--- نمادهای بدون حدود؛ بدون هشدار صوتی ---/);
});
test('broker holdings validation rejects malformed and duplicate symbols before sync',()=>{
 const helperStart=source.indexOf('function readBrokerHoldingsForWatchSync(){');
 const helperEnd=source.indexOf('\nfunction readSavedWatchMappings(){',helperStart);
 assert.ok(helperStart>=0&&helperEnd>helperStart);
 const helper=source.slice(helperStart,helperEnd);
 assert.match(helper,/record\.version/);
 assert.match(helper,/Array\.isArray\(record\.holdings\)/);
 assert.match(helper,/seen\.has\(key\)/);
 assert.match(helper,/Number\.isSafeInteger\(item\.quantity\)/);
});

test('an explicit user selection in the TSETMC results persists a per-device symbol-to-InsCode mapping',()=>{
 const start=source.indexOf("$('marketMatches').addEventListener('change',()=>{");
 const end=source.indexOf("\n$('marketHistory').addEventListener",start);
 assert.ok(start>=0&&end>start,'market result selection handler must exist');
 const handler=source.slice(start,end);
 assert.match(handler,/const symbol=\$\('marketSymbol'\)\.value\.trim\(\)/);
 assert.match(handler,/saved\[symbol\]=code/);
 assert.match(handler,/sahamban-instrument-mappings-v1/);
 assert.match(handler,/localStorage\.getItem\(key\)!==serialized/);
});

test('ambiguous holdings render a batch of explicit InsCode choices with metadata',()=>{
 assert.match(source,/async function getWatchInstrumentCandidates\(symbol\)/);
 assert.match(source,/function renderWatchInstrumentResolution\(items\)/);
 assert.match(source,/InsCode: '\+row\.insCode/);
 assert.match(source,/ذخیره انتخاب‌های تأییدشده و همگام‌سازی دوباره/);
 assert.match(source,/ambiguous\.push\(\{symbol:position\.symbol,options\}\)/);
});
test('batch resolution persists only explicit choices and reruns sync',()=>{
 const start=source.indexOf('function renderWatchInstrumentResolution(items){');
 const end=source.indexOf('async function resolveWatchInstrumentCode',start);
 const block=source.slice(start,end);
 assert.match(block,/selects\.filter\(x=>x\.value\)/);
 assert.match(block,/mappings\[select\.dataset\.symbol\]=select\.value/);
 assert.match(block,/localStorage\.setItem\(key,serialized\)/);
 assert.match(block,/\$\('watchSyncPortfolio'\)\.click\(\)/);
});
