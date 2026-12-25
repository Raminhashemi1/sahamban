'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('fundamental-trend-ui-v151.js','utf8');
const ids={
 input:'fundamentalTrendEvidenceFileV151',
 attestation:'fundamentalTrendOriginalAttestationV151',
 button:'fundamentalTrendReviewRunV151',
 status:'fundamentalTrendStatusV151',
 detail:'fundamentalTrendDetailV151'
};
function element(){
 return {textContent:'',disabled:false,checked:false,files:[],listeners:{},
  addEventListener(type,fn){this.listeners[type]=fn;}};
}
function boot(engine){
 const elements=Object.fromEntries(Object.entries(ids).map(([key])=>[key,element()]));
 const document={readyState:'complete',getElementById(id){return elements[Object.keys(ids).find(key=>ids[key]===id)]||null;}};
 const context=vm.createContext({document,SahambanFundamentalTrendV151:engine});
 new vm.Script(source,{filename:'fundamental-trend-ui-v151.js'}).runInContext(context);
 return {elements,context};
}
function select(elements,file){
 elements.input.files=[file];
 elements.input.listeners.change();
}
test('local JSON array is analyzed for its first report symbol and result is rendered as text',async()=>{
 const periods=[{symbol:'فولاد',period_end:'1404/03/31'},{symbol:'فولاد',period_end:'1405/03/31'}];
 let call;
 const {elements}=boot({analyzeFinancialTrends(rows,symbol){
  call={rows,symbol};
  return {status:'FUNDAMENTAL_TREND_READY_FOR_REVIEW',symbol,periods:rows,comparisons:[{status:'YEAR_OVER_YEAR_MATCHED_PERIODS'}]};
 }});
 elements.attestation.checked=true;
 select(elements,{name:'series.json',size:Buffer.byteLength(JSON.stringify(periods)),text:async()=>JSON.stringify(periods)});
 await elements.button.listeners.click();
 assert.equal(call.symbol,'فولاد');
 assert.equal(call.rows.length,2);
 assert.match(elements.status.textContent,/۲ دوره|2 دوره/);
 assert.match(elements.detail.textContent,/YEAR_OVER_YEAR_MATCHED_PERIODS/);
 assert.equal(elements.button.disabled,false);
});
test('versioned period-series envelope supplies the expected symbol explicitly',async()=>{
 const envelope={schema:'sahamban.fundamental.period-series.v1',symbol:'ونوین',periods:[{symbol:'ونوین'},{symbol:'ونوین'}]};
 let receivedSymbol=null;
 const {elements}=boot({analyzeFinancialTrends(rows,symbol){receivedSymbol=symbol;return {status:'INSUFFICIENT_EVIDENCE',errors:['TEST']};}});
 elements.attestation.checked=true;
 select(elements,{name:'series.json',size:200,text:async()=>JSON.stringify(envelope)});
 await elements.button.listeners.click();
 assert.equal(receivedSymbol,'ونوین');
 assert.match(elements.status.textContent,/کافی نیست/);
 assert.match(elements.detail.textContent,/INSUFFICIENT_EVIDENCE/);
});
test('original-document attestation is required before reading or analyzing the file',async()=>{
 let read=false,called=false;
 const {elements}=boot({analyzeFinancialTrends(){called=true;return {};}});
 select(elements,{name:'series.json',size:50,text:async()=>{read=true;return '[]';}});
 await elements.button.listeners.click();
 assert.equal(read,false);
 assert.equal(called,false);
 assert.match(elements.status.textContent,/تأیید/);
});
test('oversized and empty files fail before file content is read',async()=>{
 let reads=0;
 const {elements}=boot({analyzeFinancialTrends(){throw new Error('must not run');}});
 elements.attestation.checked=true;
 select(elements,{name:'large.json',size:512*1024+1,text:async()=>{reads++;return '[]';}});
 await elements.button.listeners.click();
 assert.equal(reads,0);
 assert.match(elements.status.textContent,/۵۱۲ کیلوبایت/);
 select(elements,{name:'empty.json',size:0,text:async()=>{reads++;return '[]';}});
 await elements.button.listeners.click();
 assert.equal(reads,0);
});
test('invalid JSON clears stale output and restores the run button',async()=>{
 const {elements}=boot({analyzeFinancialTrends(){throw new Error('must not run');}});
 elements.attestation.checked=true;
 elements.detail.textContent='old result';
 select(elements,{name:'broken.json',size:10,text:async()=>'{broken'});
 await elements.button.listeners.click();
 assert.equal(elements.detail.textContent,'');
 assert.match(elements.status.textContent,/تحلیل انجام نشد/);
 assert.equal(elements.button.disabled,false);
});
test('changing the selected file clears a previously displayed result',()=>{
 const {elements}=boot({analyzeFinancialTrends(){return {};}});
 elements.detail.textContent='stale';
 select(elements,{name:'new.json',size:2,text:async()=> '[]'});
 assert.equal(elements.detail.textContent,'');
 assert.match(elements.status.textContent,/فایل انتخاب شد/);
});
test('trend UI attaches no network, storage or HTML injection path',()=>{
 assert.doesNotMatch(source,/fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML/);
 assert.match(source,/detail\.textContent=JSON\.stringify/);
});
test('trend UI can be loaded without a document and exposes an explicit attach hook',()=>{
 const context=vm.createContext({});
 new vm.Script(source,{filename:'fundamental-trend-ui-v151.js'}).runInContext(context);
 assert.equal(typeof context.SahambanFundamentalTrendUIV151.attach,'function');
 assert.equal(context.SahambanFundamentalTrendUIV151.attach(),false);
});
