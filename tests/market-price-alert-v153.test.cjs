'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');

const source=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const start=source.indexOf("$('marketQuote').addEventListener('click',async()=>{");
const end=source.indexOf("\nasync function verifyWatchQuote",start);
assert.ok(start>=0&&end>start,'single-symbol market quote alert handler must exist');
const handler=source.slice(start,end);

function createHarness(options){
 const elements=new Map();
 for(const [id,value] of Object.entries({
  marketCode:options.code??'12345678',liveStop:options.stop??'90',liveTarget:options.target??'120',
  marketSymbol:'فولاد',marketQuote:'',quoteStatus:''
 })){
  elements.set(id,{value,textContent:'',disabled:false,classList:{added:false,add(){this.added=true;},remove(){this.added=false;}},addEventListener(type,fn){if(type==='click')this._click=fn;}});
 }
 const requests=[],spoken=[],vibrations=[],normalizationOptions=[];
 const context={
  $:id=>elements.get(id),
  marketDateCheck:date=>({ok:true,text:'تاریخ بازار معتبر'}),
  fmt:value=>String(value),speak:value=>spoken.push(value),
  navigator:{vibrate:value=>vibrations.push(value)},
  async tseFetch(url){
   requests.push(url);
   if(url.startsWith('/ClosingPrice/GetClosingPriceInfo/'))return {closingPriceInfo:options.quote};
   if(url.startsWith('/ClosingPrice/GetClosingPriceDailyList/'))return {closingPriceDaily:[{date:options.historyDate??'20261225',close:options.historyClose??80,insCode:options.code??'12345678'}]};
   throw Error('unexpected market endpoint');
  },
  SahambanMarketDataQualityV1:{
   normalizeDate:value=>String(value??''),
   normalizeDailyHistory(rows,settings){
    normalizationOptions.push(settings);
    if(!Array.isArray(rows)||rows.length<(settings.minRows||1))throw Error('MARKET_HISTORY_TOO_SHORT');
    return {rows:rows.map(x=>({date:String(x.date),close:Number(x.close)})),rowCount:rows.length,reordered:false};
   }
  },
  SahambanMarketFreshnessV111:{
   classifyTehranQuoteFreshness:()=>({status:options.freshness??'FRESH',ageMinutes:5})
  }
 };
 vm.createContext(context);
 vm.runInContext("let quoteInFlight=false;\n"+handler,context,{timeout:1000});
 const button=elements.get('marketQuote');
 return {elements,requests,spoken,vibrations,normalizationOptions,context,button};
}


test('fresh identity-matched quote and same-date history can trigger the configured manual alert',async()=>{
 const h=createHarness({quote:{insCode:'12345678',pClosing:80,dEven:'20261225',lastHEven:110000},historyDate:'20261225',historyClose:80,freshness:'FRESH'});
 assert.equal(typeof h.button._click,'function');
 await h.button._click();
 assert.equal(h.requests.length,2);
 assert.equal(h.normalizationOptions[0].expectedInsCode,'12345678');
 assert.equal(h.spoken.length,1);
 assert.match(h.spoken[0],/فولاد/);
 assert.equal(h.vibrations.length,1);
 assert.equal(h.button.disabled,false);
 assert.equal(h.button.classList.added,true);
 assert.match(h.elements.get('quoteStatus').textContent,/تأییدشده/);
 assert.match(h.elements.get('quoteStatus').textContent,/عبور از حد پایین/);
});

test('mismatched quote InsCode fails closed before history comparison',async()=>{
 const h=createHarness({quote:{insCode:'99999999',pClosing:80,dEven:'20261225',lastHEven:110000}});
 await h.button._click();
 assert.equal(h.requests.length,1);
 assert.equal(h.spoken.length,0);
 assert.equal(h.vibrations.length,0);
 assert.match(h.elements.get('quoteStatus').textContent,/شناسه ابزار پاسخ قیمت با درخواست تطبیق ندارد/);
 assert.equal(h.button.classList.added,false);
});

test('one-day quote/history mismatch never triggers a price alert',async()=>{
 const h=createHarness({quote:{insCode:'12345678',pClosing:80,dEven:'20261225',lastHEven:110000},historyDate:'20261224',historyClose:80});
 await h.button._click();
 assert.equal(h.requests.length,2);
 assert.equal(h.spoken.length,0);
 assert.match(h.elements.get('quoteStatus').textContent,/یک روز بعد از آخرین رکورد تاریخچه/);
 assert.equal(h.button.classList.added,false);
});

test('stale session freshness prevents voice alert even when the quote matches history',async()=>{
 const h=createHarness({quote:{insCode:'12345678',pClosing:80,dEven:'20261225',lastHEven:110000},historyDate:'20261225',historyClose:80,freshness:'STALE'});
 await h.button._click();
 assert.equal(h.requests.length,2);
 assert.equal(h.spoken.length,0);
 assert.match(h.elements.get('quoteStatus').textContent,/تأییدنشده/);
 assert.match(h.elements.get('quoteStatus').textContent,/تازگی جلسه/);
 assert.equal(h.button.classList.added,false);
});

test('same-date price disagreement and invalid thresholds cannot trigger an alert',async()=>{
 const mismatch=createHarness({quote:{insCode:'12345678',pClosing:80,dEven:'20261225',lastHEven:110000},historyDate:'20261225',historyClose:100});
 await mismatch.button._click();
 assert.equal(mismatch.spoken.length,0);
 assert.match(mismatch.elements.get('quoteStatus').textContent,/اختلاف قیمت در یک تاریخ/);
 const invalid=createHarness({stop:'0',target:'120',quote:{insCode:'12345678',pClosing:80,dEven:'20261225',lastHEven:110000}});
 await invalid.button._click();
 assert.equal(invalid.requests.length,0);
 assert.equal(invalid.spoken.length,0);
 assert.match(invalid.elements.get('quoteStatus').textContent,/حد پایین و بالا/);
});
