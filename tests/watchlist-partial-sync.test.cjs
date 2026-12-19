'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../app.js'),'utf8');
const start=source.indexOf("$('watchSyncPortfolio').addEventListener('click',async()=>{");
const end=source.indexOf("\n$('watchCheck').addEventListener",start);
assert.ok(start>=0&&end>start,'watchlist sync handler must exist');
const handler=source.slice(start,end);
test('watchlist sync prefers validated risk-portfolio limits and falls back to broker holdings only when needed',()=>{
 assert.match(handler,/chooseWatchSyncSource\(\$\('portfolioData'\)\.value,savedData,readBrokerHoldingsForWatchSync,portfolioDemo\)/);
 assert.doesNotMatch(handler,/readBrokerHoldingsForWatchSync\(\)/,'unused broker storage must not be read eagerly');
 assert.match(source,/function chooseWatchSyncSource\(currentData,savedData,brokerHoldingsOrReader,demoData\)/);
 assert.match(source,/if\(isRealPortfolio\(currentData\)\)/);
 assert.match(source,/if\(isRealPortfolio\(savedData\)\)/);
 assert.match(source,/const brokerHoldings=typeof brokerHoldingsOrReader==='function'\?brokerHoldingsOrReader\(\):brokerHoldingsOrReader/);
 assert.match(source,/if\(Array\.isArray\(brokerHoldings\)&&brokerHoldings\.length\)/);
 assert.match(source,/اطلاعات نمونه به فهرست هشدار منتقل نمی‌شود/);
 assert.match(handler,/sourceLabel='دارایی‌های کارگزاری'/);
 assert.match(handler,/source\.type==='broker'/);
 assert.match(handler,/source\.type==='portfolio-saved'/);
});
test('each broker symbol is resolved independently and unresolved items do not abort other symbols',()=>{
 assert.match(handler,/for\(let i=0;i<candidates\.length;i\+\+\)/);
 assert.match(handler,/resolveWatchInstrumentCode\(position,mappings\)/);
 assert.match(handler,/catch\(error\)\{const message=error\?\.message\|\|String\(error\)/);
 assert.match(handler,/ambiguous\.push\(\{symbol:position\.symbol,options\}\)/);
});
test('sync never invents risk limits and preserves existing watchlist entries',()=>{
 assert.match(handler,/stop:position\.stop\?\?null,target:position\.target\?\?null/);
 assert.match(handler,/const merged=mergeWatchSyncItems\(watchlist,resolved\)/);
 assert.match(source,/function mergeWatchSyncItems\(existing,resolved\)/);
 assert.match(source,/if\(!existingHasLimits&&incomingHasLimits\)/);
 assert.match(source,/sameCode\)\{[\s\S]*?preserved\+\+/);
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
 assert.match(source,/function watchHasConfiguredLimits\(item\)/);
 assert.match(source,/const hasLimits=watchHasConfiguredLimits\(x\)/);
 assert.match(source,/حدود: تعیین نشده؛ هشدار غیرفعال/);
 assert.match(source,/saveLimits\.textContent='ثبت حدود'/);
 assert.match(source,/حد ضرر و حد سود واقعی و معتبر/);
});
test('price checks do not evaluate alerts or speak for symbols without limits',()=>{
 const checkStart=source.indexOf("$('watchCheck').addEventListener");
 const checkEnd=source.indexOf("// پایش دوره‌ای",checkStart);
 const check=source.slice(checkStart,checkEnd);
 assert.match(check,/if\(!watchHasConfiguredLimits\(x\)\)/);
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
 assert.match(handler,/const selected=\$\('marketMatches'\)\.selectedOptions\?\.\[0\]/);
 assert.match(handler,/const symbol=selected\?\.dataset\?\.symbol\|\|''/);
 assert.match(handler,/saved\[quality\.normalizeSymbol\(symbol\)\]=code/);
 assert.doesNotMatch(handler,/const symbol=\$\('marketSymbol'\)\.value\.trim\(\)/);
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


function createWatchSyncHarness({
 portfolioData,
 savedData='',
 demoData=JSON.stringify([{symbol:'نمونه',qty:1,buy:100,current:100,stop:90,target:110}]),
 initialWatchlist=[],
 brokerRecord,
 searchResults={},
 failWatchWrite=false
}={}) {
 const storage=new Map([['sahamban-watchlist-v6',JSON.stringify(initialWatchlist)]]);
 if(brokerRecord!==undefined)storage.set('sahamban-broker-holdings-v1',typeof brokerRecord==='string'?brokerRecord:JSON.stringify(brokerRecord));
 const elements=new Map();
 const makeElement=tag=>({
  tagName:String(tag).toUpperCase(),value:'',textContent:'',style:{},children:[],dataset:{},listeners:{},disabled:false,
  addEventListener(type,fn){this.listeners[type]=fn;},
  appendChild(node){this.children.push(node);return node;},
  append(...nodes){this.children.push(...nodes);},
  replaceChildren(...nodes){this.children=[...nodes];this.textContent='';},
  setAttribute(name,value){this[name]=String(value);},
  click(){return this.listeners.click?.();}
 });
 const get=id=>{if(!elements.has(id))elements.set(id,makeElement(id));return elements.get(id);};
 get('portfolioData').value=String(portfolioData??'');
 const document={getElementById:get,createElement:makeElement,createTextNode:value=>({textContent:String(value)})};
 const localStorage={
  getItem(key){return storage.has(key)?storage.get(key):null;},
  setItem(key,value){if(failWatchWrite&&key==='sahamban-watchlist-v6')throw Error('synthetic quota failure');storage.set(key,String(value));}
 };
 const searchCalls=[];
 const context={
  document,localStorage,$:get,fmt:value=>String(value),portfolioDemo:demoData,
  portfolioSavedState:()=>({data:savedData}),
  parsePortfolio:data=>{const parsed=JSON.parse(data);if(!Array.isArray(parsed))throw Error('synthetic portfolio must be an array');return parsed;},
  tseFetch:async path=>{
   const symbol=decodeURIComponent(path.slice(path.lastIndexOf('/')+1));
   searchCalls.push(symbol);
   return {instrumentSearch:searchResults[symbol]??[]};
  }
 };
 vm.createContext(context);
 const blockStart=source.indexOf("const WATCH_KEY='sahamban-watchlist-v6';");
 const blockEnd=source.indexOf("$('watchCheck').addEventListener('click',async()=>{",blockStart);
 assert.ok(blockStart>=0&&blockEnd>blockStart,'watchlist runtime block boundaries must exist');
 vm.runInContext(source.slice(blockStart,blockEnd),context);
 return {
  elements,storage,searchCalls,
  get watchlist(){return JSON.parse(JSON.stringify(vm.runInContext('watchlist',context)));},
  run(){return get('watchSyncPortfolio').listeners.click();}
 };
}

test('runtime watchlist sync writes only independently resolved synthetic symbols and preserves existing limits',async()=>{
 const portfolio=[
  {symbol:'فولاد',qty:10,buy:100,current:110,stop:90,target:130},
  {symbol:'خودرو',qty:5,buy:50,current:55,stop:45,target:70},
  {symbol:'ناموجود',qty:2,buy:20,current:22,stop:18,target:26}
 ];
 const currentData=JSON.stringify(portfolio);
 const h=createWatchSyncHarness({
  portfolioData:currentData,
  initialWatchlist:[{name:'فولاد',code:'12345678',stop:80,target:140}],
  brokerRecord:'malformed-but-unused-broker-record',
  searchResults:{
   'فولاد':[{lVal18AFC:'فولاد',insCode:'12345678'}],
   'خودرو':[{lVal18AFC:'خودرو',insCode:'22345678'}],
   'ناموجود':[]
  }
 });
 h.elements;
 h.elements.get('portfolioData').value=currentData;
 await h.run();
 assert.deepEqual(h.watchlist,[
  {name:'فولاد',code:'12345678',stop:80,target:140},
  {name:'خودرو',code:'22345678',stop:45,target:70}
 ]);
 assert.equal(h.searchCalls.length,3);
 assert.match(h.elements.get('watchSyncStatus').textContent,/1 نماد نیازمند بررسی است/);
 assert.match(h.elements.get('watchSyncStatus').textContent,/ناموجود/);
 assert.match(h.elements.get('watchStatus').textContent,/سبد ریسک تغییر نکردند/);
 assert.equal(h.storage.get('sahamban-broker-holdings-v1'),'malformed-but-unused-broker-record');
 assert.equal(h.elements.get('portfolioData').value,currentData);
});

test('runtime broker fallback adds holdings without inventing stop or target limits',async()=>{
 const demoData=JSON.stringify([{symbol:'نمونه',qty:1,buy:100,current:100,stop:90,target:110}]);
 const brokerRecord={version:2,holdings:[{symbol:'کارگزاری',quantity:3,buy:100,current:110}]};
 const h=createWatchSyncHarness({
  portfolioData:demoData,demoData,brokerRecord,
  searchResults:{'کارگزاری':[{lVal18AFC:'کارگزاری',insCode:'32345678'}]}
 });
 await h.run();
 assert.deepEqual(h.watchlist,[{name:'کارگزاری',code:'32345678',stop:null,target:null}]);
 assert.match(h.elements.get('watchSyncStatus').textContent,/1 نماد بدون حدود ریسک ثبت شد/);
 assert.match(h.elements.get('watchStatus').textContent,/سبد ریسک تغییر نکردند/);
 assert.equal(h.storage.get('sahamban-broker-holdings-v1'),JSON.stringify(brokerRecord));
});

test('runtime watchlist sync rejects more than twenty source symbols before network or storage writes',async()=>{
 const demoData=JSON.stringify([{symbol:'نمونه',qty:1,buy:100,current:100,stop:90,target:110}]);
 const portfolio=Array.from({length:21},(_,i)=>({symbol:'نماد'+i,qty:1,buy:10,current:11,stop:9,target:13}));
 const h=createWatchSyncHarness({portfolioData:JSON.stringify(portfolio),demoData});
 await h.run();
 assert.equal(h.watchlist.length,0);
 assert.equal(h.searchCalls.length,0);
 assert.equal(h.storage.get('sahamban-watchlist-v6'),'[]');
 assert.match(h.elements.get('watchSyncStatus').textContent,/حداکثر ۲۰ نماد/);
});

test('runtime watchlist sync keeps the prior list when storage verification fails',async()=>{
 const demoData=JSON.stringify([{symbol:'نمونه',qty:1,buy:100,current:100,stop:90,target:110}]);
 const portfolioData=JSON.stringify([{symbol:'فولاد',qty:10,buy:100,current:110,stop:90,target:130}]);
 const h=createWatchSyncHarness({
  portfolioData,demoData,failWatchWrite:true,
  searchResults:{'فولاد':[{lVal18AFC:'فولاد',insCode:'12345678'}]}
 });
 await h.run();
 assert.deepEqual(h.watchlist,[]);
 assert.equal(h.storage.get('sahamban-watchlist-v6'),'[]');
 assert.match(h.elements.get('watchSyncStatus').textContent,/همگام‌سازی انجام نشد/);
});
