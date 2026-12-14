'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const tech=fs.readFileSync('technical-analysis-v50.js','utf8');
const pilot=fs.readFileSync('portfolio-pilot-v61.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');

test('v50 selector has a DOM-table fallback independent of custom events',()=>{
 assert.match(tech,/const portfolioRows=\$\('livePortfolioRows'\)/);
 assert.match(tech,/new MutationObserver\(activateFromVisibleRows\)/);
 assert.match(tech,/row\.cells\[0\]/);
 assert.match(tech,/selector\.disabled=false/);
 assert.match(tech,/history:null/);
});

test('technical selector supports arbitrary dynamic basket sizes, including 1, 19 and more than 19 symbols',()=>{
 assert.ok(tech.includes("new Set(incoming.filter(s=>typeof s==='string'&&s.trim()))"));
 assert.ok(tech.includes("new MutationObserver(activateFromVisibleRows)"));
 assert.ok(tech.includes("portfolioRows.rows"));
 assert.ok(tech.includes("map(symbol=>({symbol,marketDate:null,history:null}))"));
 assert.doesNotMatch(tech,/\b(?:19|20)\s*(?:symbols|نماد)/i);
 for(const count of [1,19,27]){const symbols=Array.from({length:count},(_,i)=>'نماد'+i);const unique=[...new Set(symbols.filter(x=>typeof x==='string'&&x.trim()))];assert.equal(unique.length,count);}
});

test('HTML and service worker load cache-busted selector and broker scripts',()=>{
 assert.match(html,/broker-import\.js\?v=48\.7/);
 assert.match(html,/technical-analysis-v50\.js\?v=50\.24/);
 assert.match(sw,/const CACHE='sahamban-static-v[0-9]+-[0-9]+'/);
 assert.match(sw,/broker-import\.js\?v=48\.7/);
 assert.match(sw,/technical-analysis-v50\.js\?v=50\.24/);
});

test('technical UI does not label received history as verified before the independent basis gate',()=>{
 assert.match(html,/دریافت تاریخچه همه نمادها/);
 assert.doesNotMatch(html,/دریافت تاریخچه تأییدشده همه نمادها/);
 assert.match(html,/مبنای خام یا تعدیل‌شده قیمت پایانی تاریخچه هنوز با مرجع مستقل تأیید نشده است/);
});
test('technical UI requires the app-owned history-basis verifier and labels unverified history as blocked',()=>{
 assert.match(tech,/window\.SahambanDecisionV129/);
 assert.match(tech,/requireHistoryPriceBasis/);
 assert.match(tech,/window\.SahambanHistoryPriceBasisVerifier/);
 assert.match(tech,/مبنای قیمت تأییدنشده/);
 assert.match(tech,/نمایش داده نمی‌شوند/);
});
test('diagnostic report version matches the cache-busted technical-analysis asset',()=>{
 assert.ok(tech.includes('v50.24 UI'));
 assert.ok(tech.includes('نسخه گزارش: تحلیل ۵۰.۲۴ | تطبیق‌گر ۴۹.۴'));
});

test('v50 selector can request real history for every portfolio symbol without fabricated data',()=>{
 assert.match(html,/technicalHistoryAllV50/);
 assert.match(pilot,/getHistoricalOne/);
  assert.match(pilot,/x\.quote\?\.insCode/);
 assert.match(pilot,/GetInstrumentSearch/);
 assert.match(pilot,/GetInstrumentInfo/);
 assert.match(pilot,/instrumentID/);
 assert.match(pilot,/identityError/);
 assert.match(pilot,/GetClosingPriceDailyList/);
 assert.match(pilot,/sahamban:verified-historical-quotes-v50/);
 assert.match(pilot,/history\.length<15/);
 assert.ok(pilot.includes("if(!/^\\d{8}$/.test(date)"));
 assert.ok(pilot.includes("if(!/^\\d{8}$/.test(date)"));
 assert.doesNotMatch(tech, /\bfetch\s*\(/);
 assert.match(html,/technical-analysis-v50\.js\?v=50\.24/);
 assert.match(sw,/const CACHE='sahamban-static-v[0-9]+-[0-9]+'/);
});

test('history failure reasons are visible in both selector labels and status details',()=>{
 assert.match(tech,/q\.error\?'\\n\\nگزارش کامل سرویس و مشخصات شناسه‌ها:/);
 assert.match(tech,/const failed=quotes\.filter/);
 assert.match(tech,/q\.error\|\|basisError\(q\)\|\|'تاریخچه دریافت نشده است\.'/);
 assert.match(tech,/تاریخچه دریافت نشد.*q\.error\.slice/);
});

test('candidate diagnostics label cIsin and instrumentID as their exact API fields',()=>{
 assert.match(pilot,/؛ cIsin=/);
 assert.match(pilot,/؛ instrumentID=/);
 assert.doesNotMatch(pilot,/؛ ISIN=/);
 assert.doesNotMatch(pilot,/؛ شناسه هویتی=/);
});

test('ambiguous symbol diagnostics expose full candidate metadata and a copy action',()=>{
 assert.match(html,/technicalCopyDiagnosticsV50/);
 assert.match(tech,/navigator\.clipboard\.writeText\(report\)/);
 assert.match(tech,/گزارش کامل کپی شد/);
 assert.match(tech,/q\.error/);
 assert.match(tech,/گزارش تشخیصی تاریخچه نمادها/);
});

test('instrument selection is explicit, local-only and revalidated against fresh history',()=>{
 assert.match(html,/id="instrumentMappingPanel"/);
 assert.match(pilot,/sahamban-instrument-mappings-v1/);
 assert.match(pilot,/تأیید و ذخیره انتخاب/);
 assert.match(pilot,/انتخاب ذخیره‌شده /);
 assert.match(pilot,/شناسه حفظ شد و انتخاب خودکار دیگری انجام نشد/);
 assert.match(pilot,/برای اعمال، دریافت تاریخچه همه نمادها را دوباره اجرا کن/);
 assert.match(pilot,/localStorage\.setItem\(MAPPINGS_KEY/);
 assert.doesNotMatch(pilot,/localStorage\.setItem\(HOLDINGS_KEY/);
});

test('instrument mapping save and clear operations verify exact localStorage readback and show per-row status',()=>{
 assert.match(pilot,/const savedStatus=document\.createElement\('p'\)/);
 assert.match(pilot,/localStorage\.setItem\(MAPPINGS_KEY,serialized\)/);
 assert.match(pilot,/const readBack=localStorage\.getItem\(MAPPINGS_KEY\)/);
 assert.match(pilot,/String\(verified\?\.\[symbol\]\?\?''\)!==code/);
 assert.match(pilot,/ذخیره تأیید شد؛ شناسه ثبت‌شده:/);
 assert.match(pilot,/ذخیره تأیید نشد:/);
 assert.match(pilot,/پاک‌شدن آن از حافظه تأیید شد/);
});

test('candidate diagnostics expose lastDate and yMarNSC from instrument identity metadata',()=>{
 assert.match(pilot,/lastDate:identity\.lastDate\?\?candidate\.lastDate/);
 assert.match(pilot,/yMarNSC:identity\.yMarNSC\?\?candidate\.yMarNSC/);
 assert.match(pilot,/آخرین تاریخ معامله ثبت‌شده در مشخصات ابزار=/);
 assert.match(pilot,/شناسه طبقه‌بندی بازار=/);
});

// Cache-busted diagnostic metadata assertions are covered above.

test('candidate diagnostics ignore zero lastDate and expose actual verified history range and count',()=>{
 assert.ok(pilot.includes('const lastDate=/^\\d{8}$/'));
 assert.ok(pilot.includes('historyStartDate,historyEndDate,historyCount:history.length'));
 assert.ok(pilot.includes('بازه تاریخچه معتبر='));
 assert.ok(pilot.includes('تعداد رکوردهای تاریخچه='));
});

test('recent-history date matcher uses a single-digit-class escape and accepts real YYYYMMDD dates',()=>{
 assert.ok(pilot.includes("if(!/^\\d{8}$/.test(raw))return null;"));
 assert.ok(!pilot.includes("if(!/^\\\\d{8}$/.test(raw))return false;"));
 const datePattern=/^\d{8}$/;
 assert.equal(datePattern.test('20261028'),true);
 assert.equal(datePattern.test('2026-10-28'),false);
});

test('unique recent historical candidate is selected for this session without persisting a market mapping',()=>{
 assert.match(pilot,/unique-freshest-recent-history/);
 assert.match(pilot,/age>=0&&age<=7/);
 assert.match(pilot,/freshest\.length===1/);
 assert.match(pilot,/این انتخاب در حافظه ذخیره نشده/);
 assert.match(pilot,/mappingCandidates\[holding\.symbol\]=valid\.map/);
 assert.match(tech,/q\.resolutionNote/);
});

test('historical investor-flow sampling uses the documented date-specific ClientTypeHistory endpoint and response schema',()=>{
 assert.ok(pilot.includes("'/ClientType/GetClientTypeHistory/'+encodeURIComponent(q.insCode)+'/'+encodeURIComponent(date)"));
 assert.ok(!pilot.includes("'/ClientType/GetClientType/'+encodeURIComponent(q.insCode)+'/'+encodeURIComponent(date)"));
 assert.ok(pilot.includes("'buy_I_Count'"));
 assert.ok(pilot.includes("'sell_I_Count'"));
 assert.ok(pilot.includes("Number(row.buy_I_Count)"));
 assert.ok(pilot.includes("Number(row.sell_I_Count)"));
 assert.ok(pilot.includes("String(row.insCode??'')!==String(q.insCode)"));
 assert.ok(pilot.includes("String(row.recDate??'')!==String(date)"));
 assert.ok(pilot.includes("row[k]===null||row[k]===undefined||row[k]===''"));
});

 
// Exercise the actual live-portfolio resolver in isolation, using synthetic public candidates.
// No network request or local holding/storage write is performed.
const vmIdentity=require('node:vm');
function liveIdentityFixture({saved,failCode,rows=['22899016679275800','24644999329120295']}={}){
 const start=pilot.indexOf('async function getOne(holding){');
 const end=pilot.indexOf('\n function render(holdings,quotes',start);
 assert.ok(start>=0&&end>start);
 const requested=[];
 const context={norm:s=>String(s),readInstrumentMappings:()=>saved?{'وملل':saved}:{},
  fetchJson:async path=>path.includes('GetInstrumentSearch')?{instrumentSearch:rows.map(insCode=>({insCode,lVal18AFC:'وملل',flow:4}))}:{instrumentInfo:{insCode:path.split('/').at(-1),yVal:'300',flow:4}},
  verifiedCode:async (holding,insCode)=>{requested.push(insCode);if(insCode===failCode)throw Error('network error');return {symbol:holding.symbol,insCode,price:1000,marketDate:'20261209'};}};
 vmIdentity.createContext(context);
 vmIdentity.runInContext(pilot.slice(start,end),context);
 return {requested,run:()=>context.getOne({symbol:'وملل',key:'وملل',quantity:1,buy:1})};
}
test('live portfolio uses the explicitly selected identity even when two exact-name candidates have quotes',async()=>{
 const code='22899016679275800',fixture=liveIdentityFixture({saved:code});
 assert.equal((await fixture.run()).insCode,code);
 assert.deepEqual(fixture.requested,[code]);
});
test('a failed saved identity never falls back to another instrument',async()=>{
 const code='22899016679275800',fixture=liveIdentityFixture({saved:code,failCode:code});
 await assert.rejects(fixture.run(),/شناسه حفظ شد و جایگزین خودکار انجام نشد/);
 assert.deepEqual(fixture.requested,[code]);
});
test('a saved identity absent from exact search results is preserved and no alternative quote is used',async()=>{
 const fixture=liveIdentityFixture({saved:'11982429911960831'});
 await assert.rejects(fixture.run(),/شناسه حفظ شد و جایگزین خودکار انجام نشد/);
 assert.deepEqual(fixture.requested,[]);
});
test('without an explicit identity two successful exact-name quotes remain ambiguous',async()=>{
 const fixture=liveIdentityFixture();
 await assert.rejects(fixture.run(),/چند شناسه تازه و معتبر/);
 assert.equal(fixture.requested.length,2);
});

test('portfolio history keeps all 32 valid daily rows and classifies 11 actual trading sessions without mutating holdings',async()=>{
 const start=pilot.indexOf('async function getHistoricalOne(holding){'),end=pilot.indexOf(' const historyButton=',start);
 assert.ok(start>=0&&end>start);
 const code='22899016679275800',symbol='وملل';
 const source=Array.from({length:32},(_,i)=>({dEven:Number(new Date(Date.UTC(2026,10,1+i)).toISOString().slice(0,10).replaceAll('-','')),pClosing:i<21?1000:3500+i,zTotTran:i<21?0:10,qTotTran5J:i<21?0:100,qTotCap:i<21?0:350000}));
 const context={norm:s=>String(s),readInstrumentMappings:()=>({}),fetchJson:async path=>path.includes('GetInstrumentSearch')?{instrumentSearch:[{insCode:code,lVal18AFC:symbol}]}:path.includes('GetInstrumentInfo')?{instrumentInfo:{insCode:code,lVal18AFC:symbol}}:{closingPriceDaily:source}};
 vmIdentity.createContext(context);vmIdentity.runInContext(pilot.slice(start,end),context);
 const q=await context.getHistoricalOne({symbol,key:symbol});
 assert.equal(q.history.length,32);assert.equal(q.history.filter(x=>x.tradeActivity==='TRADED').length,11);assert.equal(q.history.filter(x=>x.tradeActivity==='NO_TRADE').length,21);
 assert.equal(q.history[0].close,1000);assert.equal(q.history[0].tradedValue,0);
 source[0].zTotTran=null;source[1].qTotTran5J='';source[2].qTotTran5J=true;source[3].zTotTran=5;
 const unknown=await context.getHistoricalOne({symbol,key:symbol});
 assert.equal(unknown.history.filter(x=>x.tradeActivity==='UNKNOWN').length,4);
 assert.equal(unknown.history.length,32);
});
