'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const api=require('../technical-indicators-v50.js');
const decisionApi=require('../decision-support-v129.js');
const testOnlyBasisVerifier=()=>true;
test('v50 parses and exposes a pure indicator API',()=>{new vm.Script(fs.readFileSync('technical-indicators-v50.js','utf8'));assert.equal(typeof api.sma,'function');assert.equal(typeof api.rsi,'function');assert.equal(typeof api.macd,'function');});
test('SMA aligns outputs and uses a rolling window',()=>{assert.deepEqual(api.sma([1,2,3,4,5],3),[null,null,2,3,4]);});
test('EMA seeds with the initial simple average',()=>{assert.deepEqual(api.ema([1,2,3,4],3),[null,null,2,3]);});
test('RSI handles rising, falling and flat series',()=>{assert.equal(api.rsi([1,2,3,4,5],3)[3],100);assert.equal(api.rsi([5,4,3,2,1],3)[3],0);assert.equal(api.rsi([5,5,5,5,5],3)[3],50);});
test('MACD validates periods and aligns signal/histogram',()=>{const r=api.macd(Array.from({length:50},(_,i)=>100+i));assert.equal(r.macd.length,50);assert.equal(r.signal.length,50);assert.equal(r.histogram.length,50);assert.equal(r.macd[24],null);assert.notEqual(r.signal[33],null);assert.ok(Number.isFinite(r.histogram[33]));assert.throws(()=>api.macd([1,2,3],12,12,9),/سریع/);});
test('invalid, empty and non-positive historical prices fail closed',()=>{assert.throws(()=>api.sma([],2),/حداقل/);assert.throws(()=>api.rsi([10,0,12],2),/مثبت/);assert.throws(()=>api.ema([1,2,3],0),/دوره/);assert.throws(()=>api.sma([1,Infinity,2],2),/معتبر/);assert.throws(()=>api.sma([1,null,2],2),/رکورد 2/);assert.throws(()=>api.sma([1,'',2],2),/رکورد 2/);assert.throws(()=>api.sma([1,true,2],2),/رکورد 2/);assert.deepEqual(api.sma(['1','2','3'],2),[null,1.5,2.5]);});
test('standard indicator boundaries are exact: RSI 15, MACD 26, signal 34',()=>{const closes=Array.from({length:34},(_,i)=>100+i);const r=api.calculate(closes);assert.equal(r.rsi[13],null);assert.equal(r.rsi[14],100);assert.equal(api.macd(closes.slice(0,25)).macd[24],null);const m26=api.macd(closes.slice(0,26));assert.ok(Number.isFinite(m26.macd[25]));assert.equal(m26.signal[25],null);const m33=api.macd(closes.slice(0,33));assert.equal(m33.signal[32],null);const m34=api.macd(closes);assert.ok(Number.isFinite(m34.signal[33]));assert.ok(Number.isFinite(m34.histogram[33]));});
test('short history remains unavailable instead of fabricating indicator values',()=>{assert.deepEqual(api.sma([10,11],3),[null,null]);assert.deepEqual(api.rsi([10,11],14),[null,null]);const m=api.macd([10,11,12]);assert.ok(m.macd.every(v=>v===null));assert.ok(m.signal.every(v=>v===null));});
test('indicator engine has no network or local storage side effects',()=>{const src=fs.readFileSync('technical-indicators-v50.js','utf8');assert.doesNotMatch(src,/\bfetch\s*\(/);assert.doesNotMatch(src,/localStorage\s*\./);});

test('v50 mobile panel is wired to the verified quote flow and offline cache',()=>{const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),pilot=fs.readFileSync('portfolio-pilot-v61.js','utf8'),ui=fs.readFileSync('technical-analysis-v50.js','utf8');assert.match(html,/id="technicalAnalysisV50"/);assert.match(html,/id="professionalRiskV49"/);assert.match(html,/professional-risk-v49\.js\?v=49/);assert.match(sw,/professional-risk-v49\.js\?v=49/);const appVersion=html.match(/app\.js\?v=(\d+)/)?.[1];assert.ok(appVersion);assert.ok(sw.includes('app.js?v='+appVersion));assert.match(html,/technical-indicators-v50\.js\?v=50/);assert.match(html,/technical-analysis-v50\.js\?v=50\.25/);assert.match(sw,/const CACHE='sahamban-static-v[0-9]+-[0-9]+'/);assert.match(sw,/technical-indicators-v50\.js\?v=50/);assert.match(sw,/portfolio-pilot-v51\.html/);assert.match(sw,/portfolio-pilot-v51\.js\?v=51\.1/);assert.match(sw,/technical-analysis-v50\.js\?v=50\.25/);assert.match(pilot,/sahamban:verified-historical-quotes-v50/);assert.match(pilot,/GetClosingPriceDailyList/);assert.match(pilot,/history\.slice\(-250\)/);assert.ok(pilot.includes("if(!/^\\d{8}$/.test(date)"));assert.match(ui,/SahambanTechnicalV50\.calculate/);assert.match(ui,/sahamban:verified-historical-quotes-v50/);assert.doesNotMatch(ui,/\bfetch\s*\(/);assert.doesNotMatch(ui,/localStorage\s*\./);});
test('historical analysis is not derived from imported file prices or demo rows',()=>{const html=fs.readFileSync('index.html','utf8'),ui=fs.readFileSync('technical-analysis-v50.js','utf8');assert.match(html,/قیمت‌های فایل کارگزاری به‌تنهایی برای تحلیل استفاده نمی‌شوند/);assert.match(ui,/تاریخچه معتبر برای این نماد/);assert.match(html,/برای تحلیل تاریخی دکمه زیر را جداگانه بزنید/);});

test('technical selector activates from visible portfolio symbols without treating imported prices as history',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const ui=fs.readFileSync('technical-analysis-v50.js','utf8');
 const elements={};
 class Element{
  constructor(){this.disabled=false;this.value='';this.textContent='';this.children=[];this.listeners={};}
  addEventListener(name,fn){this.listeners[name]=fn;}
  replaceChildren(){this.children=[];}
  append(child){this.children.push(child);}
 }
 const document={getElementById:id=>elements[id]||(elements[id]=new Element()),createElement:()=>new Element()};
 const handlers={};
 const window={SahambanTechnicalV50:api,SahambanDecisionV129:decisionApi,SahambanHistoryPriceBasisVerifier:testOnlyBasisVerifier,addEventListener:(name,fn)=>{handlers[name]=fn;}};
 vm.runInNewContext(ui,{document,window,Intl,Number,Array,Map,String});
 const selector=elements.technicalSymbolV50,result=elements.technicalResultV50,status=elements.technicalStatusV50;
 selector.disabled=true; // Mirror the HTML's initial disabled attribute.
 assert.equal(selector.disabled,true);
 handlers['sahamban:portfolio-symbols-v50']({detail:{symbols:['فولاد','خودرو','فولاد']}});
 assert.equal(selector.disabled,false);
 assert.deepEqual(selector.children.map(x=>x.value),['فولاد','خودرو']);
 assert.match(selector.children[0].textContent,/تاریخچه دریافت نشده/);
 assert.match(result.textContent,/تاریخچه معتبر/);
 assert.match(status.textContent,/هنوز تاریخچه/);
 handlers['sahamban:verified-historical-quotes-v50']({detail:{quotes:[{symbol:'فولاد',marketDate:'20260101',history:Array.from({length:40},(_,i)=>({date:new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10).replace(/-/g,''),close:100+i}))}]}});
 assert.equal(selector.disabled,false);
 assert.equal(selector.children[0].textContent,'فولاد');
 assert.match(result.textContent,/تعداد نقاط تاریخی معتبر/);
});

test('broker import visible rows publish symbol names to technical selector without sending prices',()=>{
 const fs=require('node:fs');
 const source=fs.readFileSync('broker-import.js','utf8');
 assert.match(source,/function publishVisibleSymbols\(items\)/);
 assert.match(source,/sahamban:portfolio-symbols-v50/);
 assert.match(source,/publishVisibleSymbols\(preview\.filter\(p=>!p\.issue\)\)/);
 assert.match(source,/publishVisibleSymbols\(preview\);/);
 assert.match(source,/detail:\{symbols\}/);
 assert.doesNotMatch(source,/sahamban:portfolio-symbols-v50[^\n]*price|sahamban:portfolio-symbols-v50[^\n]*current/);
});

test('MACD signal EMA accepts negative derived values while source prices stay positive',()=>{const falling=Array.from({length:60},(_,i)=>200-i*2);const result=api.calculate(falling);assert.ok(result.macd.macd.some(v=>Number.isFinite(v)&&v<0));assert.ok(result.macd.signal.some(v=>Number.isFinite(v)&&v<0));assert.throws(()=>api.ema([10,0,9],2),/مثبت/);});

test('RSI14 matches Wilder reference values on a published price sequence',()=>{
 const closes=[44.34,44.09,44.15,43.61,44.33,44.83,45.10,45.42,45.84,46.08,45.89,46.03,45.61,46.28,46.28,46.00,46.03,46.41,46.22,45.64,46.21];
 const result=api.rsi(closes,14);
 assert.ok(Math.abs(result[14]-70.4641350211)<1e-9);
 assert.ok(Math.abs(result[20]-62.88071831)<1e-8);
});
test('SMA20 first becomes available on the twentieth verified close',()=>{
 const closes=Array.from({length:20},(_,i)=>100+i);
 assert.equal(api.sma(closes.slice(0,19),20)[18],null);
 assert.equal(api.sma(closes,20)[19],109.5);
});

test('tagged daily history uses actual trading sessions without changing the raw liquidity series',()=>{
 const rows=Array.from({length:32},(_,i)=>({date:String(i),close:i<21?1000:3500+i,tradeActivity:i<21?'NO_TRADE':'TRADED'}));
 const original=JSON.stringify(rows),s=api.selectTradingHistory(rows);
 assert.equal(s.history.length,11);assert.equal(s.nonTradingRows,21);assert.equal(s.unknownRows,0);
 const indicators=api.calculate(s.history.map(x=>x.close));
 assert.ok(indicators.rsi.every(x=>x===null));assert.ok(indicators.sma.every(x=>x===null));assert.ok(indicators.macd.macd.every(x=>x===null));
 assert.equal(JSON.stringify(rows),original);
 const mixed=api.selectTradingHistory([{tradeActivity:'TRADED'},{tradeActivity:'UNKNOWN'},{},{tradeActivity:'NO_TRADE'}]);
 assert.equal(mixed.history.length,1);assert.equal(mixed.unknownRows,2);assert.equal(mixed.nonTradingRows,1);
 const legacy=api.selectTradingHistory([{close:10}]);assert.equal(legacy.tagged,false);assert.equal(legacy.unknownRows,1);
});
test('technical screen shows raw count and insufficient actual trading sessions for Vemelal-like history',()=>{
 const elements={},handlers={};
 class Element{constructor(){this.disabled=false;this.value='';this.textContent='';this.children=[];}addEventListener(){}replaceChildren(){this.children=[];}append(child){this.children.push(child);}}
 const document={getElementById:id=>elements[id]||(elements[id]=new Element()),createElement:()=>new Element()};
 const window={SahambanTechnicalV50:api,SahambanDecisionV129:decisionApi,SahambanHistoryPriceBasisVerifier:testOnlyBasisVerifier,addEventListener:(name,fn)=>{handlers[name]=fn;}};
 vm.runInNewContext(fs.readFileSync('technical-analysis-v50.js','utf8'),{document,window,Intl,Number,Array,Map,String});
 const history=Array.from({length:32},(_,i)=>({date:new Date(Date.UTC(2026,10,1+i)).toISOString().slice(0,10).replaceAll('-',''),close:i<21?1000:3500+i,tradeActivity:i<21?'NO_TRADE':'TRADED'}));
 handlers['sahamban:verified-historical-quotes-v50']({detail:{quotes:[{symbol:'وملل',marketDate:history.at(-1).date,history}]}});
 const result=elements.technicalResultV50.textContent;
 assert.match(result,/دارای معامله: ۱۱/);assert.match(result,/بدون معامله: ۲۱/);
 assert.match(result,/RSI14: نیازمند ۴ رکورد دیگر/);assert.match(result,/SMA20: نیازمند ۹ رکورد دیگر/);
 assert.equal(history.length,32);
});

test('technical panel blocks indicators without independent price-basis verification even when payload claims RAW',()=>{
 const elements={},handlers={};
 class Element{constructor(){this.disabled=false;this.value='';this.textContent='';this.children=[];this.listeners={};}addEventListener(name,fn){this.listeners[name]=fn;}replaceChildren(){this.children=[];}append(child){this.children.push(child);}}
 const document={getElementById:id=>elements[id]||(elements[id]=new Element()),createElement:()=>new Element()};
 const window={SahambanTechnicalV50:api,SahambanDecisionV129:decisionApi,addEventListener:(name,fn)=>{handlers[name]=fn;}};
 vm.runInNewContext(fs.readFileSync('technical-analysis-v50.js','utf8'),{document,window,Intl,Number,Array,Map,String});
 const history=Array.from({length:40},(_,i)=>({date:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10).replace(/-/g,''),close:100+i}));
 handlers['sahamban:verified-historical-quotes-v50']({detail:{quotes:[{symbol:'فولاد',marketDate:history.at(-1).date,history,historyPriceBasis:'RAW',historyPriceBasisEvidence:{status:'INDEPENDENTLY_ATTESTED',source:'untrusted-payload'}}]}});
 assert.match(elements.technicalResultV50.textContent,/مرجع مستقل تأیید نشده/);
 assert.match(elements.technicalStatusV50.textContent,/مبنای خام\/تعدیل‌شده/);
 assert.doesNotMatch(elements.technicalResultV50.textContent,/SMA20: قابل محاسبه/);
});
test('external screener and market sample UIs forward only the app-owned basis verifier',()=>{
 const external=fs.readFileSync('external-screener-ui-v130.js','utf8');
 const sample=fs.readFileSync('market-sample-ui-v131.js','utf8');
 assert.match(external,/screen\(input\.value,\{today:dateTehran\(\),verifyHistoryPriceBasis:window\.SahambanHistoryPriceBasisVerifier,onProgress:/);
 assert.match(sample,/sample\(\{today:today\(\),limit:6,verifyHistoryPriceBasis:window\.SahambanHistoryPriceBasisVerifier,onProgress:/);
 assert.match(sample,/SahambanRankV133\.rank\(out\.results,\{verifyHistoryPriceBasis:window\.SahambanHistoryPriceBasisVerifier\}\)/);
});
