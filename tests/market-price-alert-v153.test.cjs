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

async function runQuote({quote={insCode:'12345678',pClosing:80,dEven:'20261225',lastHEven:110000},
 historyDate='20261225',historyClose=80,freshness='FRESH',stop='90',target='120',code='12345678'}={}){
 const elements=new Map();
 for(const [id,value] of Object.entries({
  marketCode:code,liveStop:stop,liveTarget:target,marketSymbol:'فولاد',
  marketQuote:'',quoteStatus:''
 })){
  elements.set(id,{value,textContent:'',disabled:false,classList:{added:false,add(){this.added=true;},remove(){this.added=false;}},addEventListener(type,fn){if(type==='click')this._click=fn;}});
 }
 const requests=[],spoken=[],vibrations=[],normalizationOptions=[];
 const context={
  $:id=>elements.get(id),
  marketDateCheck:date=>({ok:true,text:'تاریخ بازار معتبر'}),
  fmt:value=>String(value),
  speak:value=>spoken.push(value),
  navigator:{vibrate:value=>vibrations.push(value)},
  async tseFetch(url){
   requests.push(url);
   if(url.startsWith('/ClosingPrice/GetClosingPriceInfo/'))return {closingPriceInfo:quote};
   if(url.startsWith('/ClosingPrice/GetClosingPriceDailyList/'))return {closingPriceDaily:[{date:historyDate,close:historyClose,insCode:code}]};
   throw Error('unexpected market endpoint');
  },
  SahambanMarketDataQualityV1:{
   normalizeDate:value=>String(value??''),
   normalizeDailyHistory(rows,options){
    normalizationOptions.push(options);
    if(!Array.isArray(rows)||rows.length<(options.minRows||1))throw Error('MARKET_HISTORY_TOO_SHORT');
    return {rows:rows.map(x=>({date:String(x.date),close:Number(x.close)})),rowCount:rows.length,reordered:false};
   }
  },
  SahambanMarketFreshnessV111:{
   classifyTehranQuoteFreshness:()=>({status:freshness,ageMinutes:freshness==='FRESH'?5:45})
  }
 };
 vm.createContext(context);
 vm.runInContext("let quoteInFlight=false;\n"+handler,context,{timeout:1000});
 const button=elements.get('marketQuote');
 assert.equal(typeof button.addEventListener,'undefined');
 // The handler installs the listener on the button during evaluation.
 const click=context.$('marketQuote')._click;
 if(typeof click!=='function')throw Error('click handler not registered');
 await click();
 return {elements,requests,spoken,vibrations,normalizationOptions,button};
}

function createHarness(options){
 const elements=new Map();
 for(const [id,value] of Object.entries({
  marketCode:options.code??'12345678',liveStop:options.stop??'90',liveTarget:options.target??'120',
  marketSymbol:'فولاد',marketQuote:'',quoteStatus:''
 })){
  elements.set(id,{value,textContent:'',disabled:false,classList:{added:false,add(){this.added=true;},remove(){this.added=false;}}});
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
 // addEventListener is provided on the fake element below by the corrected harness.
 return {elements,requests,spoken,vibrations,normalizationOptions,context,button};
}
