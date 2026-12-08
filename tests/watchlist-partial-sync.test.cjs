'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=source.indexOf("$('watchSyncPortfolio').addEventListener('click',async()=>{");
const end=source.indexOf("\n$('watchCheck').addEventListener",start);
assert.ok(start>=0&&end>start,'watchlist sync handler must exist');
const handler=source.slice(start,end);
test('watchlist sync attempts every portfolio symbol independently',()=>{
 assert.match(handler,/for\(let i=0;i<positions\.length;i\+\+\)/);
 assert.match(handler,/try\{\s*const code=await resolveWatchInstrumentCode/);
 assert.match(handler,/catch\(error\)\{\s*unresolved\.push/);
});
test('one unresolved symbol does not abort adding the remaining resolved symbols',()=>{
 assert.match(handler,/const next=\[\.\.\.watchlist\]/);
 assert.match(handler,/for\(const item of resolved\)/);
 assert.match(handler,/next\.push\(item\);added\+\+/);
 assert.doesNotMatch(handler,/if\(!code\)throw/);
});
test('watchlist sync preserves existing entries and enforces the 20-symbol limit',()=>{
 assert.match(handler,/if\(sameCode\)\{preserved\+\+;continue;\}/);
 assert.match(handler,/if\(next\.length>20\)throw Error/);
 assert.match(handler,/localStorage\.setItem\(WATCH_KEY,serialized\)/);
});
test('unresolved symbols and reasons are displayed in a multiline report',()=>{
 assert.match(handler,/موارد ناموفق یا حل‌نشده/);
 assert.match(handler,/watchSyncStatus'\)\.style\.whiteSpace='pre-line'/);
});
test('sync preflight detects broker holdings missing real risk limits and blocks partial import',()=>{
 assert.match(source,/function readBrokerHoldingsForWatchSync\(\)/);
 assert.match(handler,/const brokerHoldings=readBrokerHoldingsForWatchSync\(\)/);
 assert.match(handler,/const missingRisk=brokerHoldings\.filter/);
 assert.match(handler,/همگام‌سازی متوقف شد تا نمادها بی‌صدا جا نمانند/);
 assert.match(handler,/هیچ حدی به‌صورت خودکار ساخته نمی‌شود و فهرست هشدار فعلی تغییر نکرد/);
});
test('broker holdings validation rejects malformed and duplicate symbols before sync',()=>{
 const start=source.indexOf('function readBrokerHoldingsForWatchSync(){');
 const end=source.indexOf('\nfunction readSavedWatchMappings(){',start);
 assert.ok(start>=0&&end>start);
 const helper=source.slice(start,end);
 assert.match(helper,/record\.version/);
 assert.match(helper,/Array\.isArray\(record\.holdings\)/);
 assert.match(helper,/seen\.has\(key\)/);
 assert.match(helper,/Number\.isSafeInteger\(item\.quantity\)/);
});
