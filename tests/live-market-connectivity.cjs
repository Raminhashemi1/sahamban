'use strict';
// Live, read-only smoke test against the public TSETMC API.
// It uses one public instrument only and never reads browser storage or user holdings.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {classifyTehranQuoteFreshness}=require('./market-freshness-v111.cjs');

const API='https://cdn.tsetmc.com/api';
const symbol=process.env.SAHAMBAN_LIVE_MARKET_SYMBOL||'فولاد';
const outputName=symbol==='فولاد'?'live-market-v111.json':'live-market-v111-'+Buffer.from(symbol,'utf8').toString('hex')+'.json';
function recordOutcome(status,details={}){
 const output={
  status,checked_at:new Date().toISOString(),timezone:'Asia/Tehran',
  source:API,symbol,
  scope:'Read-only public quote diagnostic. A PASS requires the active Tehran session, the current Tehran market date, a trade within 15 minutes and matching daily history; this is not physical-device field acceptance.',
  ...details
 };
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/'+outputName,JSON.stringify(output,null,2)+'\n');
 console.log('LIVE_MARKET_STATUS: '+status);
}
const norm=s=>String(s??'').replace(/[\u200c\u200e\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
const number=v=>Number(v);
async function get(path){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(API+path,{method:'GET',cache:'no-store',signal:controller.signal,headers:{accept:'application/json','user-agent':'Mozilla/5.0'}});
  assert.equal(response.ok,true,'TSETMC HTTP '+response.status+' for '+path);
  assert.match(response.headers.get('content-type')||'',/json/i,'TSETMC response is not JSON');
  return await response.json();
 }finally{clearTimeout(timer);}
}
function tehranToday(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const p=Object.fromEntries(parts.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
 return p.year+p.month+p.day;
}
function dateAge(date){
 assert.match(date,/^\d{8}$/,'invalid market date '+date);
 const y=+date.slice(0,4),m=+date.slice(4,6),d=+date.slice(6,8);
 const stamp=new Date(Date.UTC(y,m-1,d));
 assert.equal(stamp.getUTCFullYear(),y,'invalid date year');
 assert.equal(stamp.getUTCMonth(),m-1,'invalid date month');
 assert.equal(stamp.getUTCDate(),d,'invalid date day');
 const today=tehranToday();
 const now=Date.UTC(+today.slice(0,4),+today.slice(4,6)-1,+today.slice(6,8));
 return (now-stamp.getTime())/86400000;
}
(async()=>{
 console.log('LIVE TEST: resolving public symbol '+symbol);
 const search=await get('/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol));
 assert.ok(Array.isArray(search?.instrumentSearch),'instrument search response shape invalid');
 const candidates=[...new Set(search.instrumentSearch.filter(x=>norm(x.lVal18AFC)===norm(symbol)&&/^\d{8,25}$/.test(String(x.insCode??''))).map(x=>String(x.insCode)))];
 assert.ok(candidates.length>0,'no exact instrument identity found for '+symbol);
 assert.ok(candidates.length<=5,'unexpectedly many exact instrument identities: '+candidates.length);
 const valid=[];
 const historyLag=[];
 for(const code of candidates){
  try{
   const info=(await get('/ClosingPrice/GetClosingPriceInfo/'+code))?.closingPriceInfo;
   const price=number(info?.pClosing),date=String(info?.dEven??'');
   if(!Number.isFinite(price)||price<=0)continue;
   const age=dateAge(date);
   if(age<0||age>7)continue;
   const history=(await get('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0'))?.closingPriceDaily;
   if(!Array.isArray(history))continue;
   const rows=history.filter(x=>String(x?.dEven??'')===date&&number(x?.pClosing)===price);
   const clean=history.filter(x=>/^\d{8}$/.test(String(x?.dEven??''))&&Number.isFinite(number(x?.pClosing))&&number(x.pClosing)>0);
   const unique=new Set(clean.map(x=>String(x.dEven)));
   const latestHistoryDate=clean.map(x=>String(x.dEven)).sort().at(-1)||null;
   if(rows.length===1&&clean.length>=15&&unique.size===clean.length){
    valid.push({code,price,date,age,historyCount:clean.length,lastTradeTime:info?.lastHEven,finalLastDate:info?.finalLastDate});
   }else if(rows.length===0&&clean.length>=1&&latestHistoryDate&&latestHistoryDate<date){
    historyLag.push({code,price,date,latestHistoryDate,historyCount:clean.length,lastTradeTime:info?.lastHEven,finalLastDate:info?.finalLastDate});
   }
  }catch(error){console.log('Candidate rejected '+code+': '+String(error.message||error));}
 }
 if(valid.length===0&&historyLag.length===1){
  const lag=historyLag[0];
  console.log('UNVERIFIED daily history publication lag: quote date '+lag.date+' is newer than latest history date '+lag.latestHistoryDate);
  recordOutcome('UNVERIFIED_HISTORY_NOT_PUBLISHED',{
   market_date:lag.date,price_rial:lag.price,last_trade_time:lag.lastTradeTime??null,
   latest_history_date:lag.latestHistoryDate,history_rows:lag.historyCount,
   finding:'Quote endpoint is newer than daily-history endpoint; do not merge or treat the history as current.'
  });
  return;
 }
 assert.equal(valid.length,1,'expected exactly one candidate with matching daily history and >=15 unique rows; got '+valid.length);
 const q=valid[0];
 const freshness=classifyTehranQuoteFreshness({
  marketDate:q.finalLastDate||q.date,
  lastTradeTime:q.lastTradeTime,
  now:new Date(),
  maxAgeMinutes:15
 });
 if(freshness.status!=='FRESH'){
  console.log('UNVERIFIED live freshness: '+freshness.status+' ('+freshness.reason+')');
  recordOutcome(freshness.status,{
   market_date:q.date,price_rial:q.price,age_tehran_calendar_days:q.age,
   history_rows:q.historyCount,last_trade_time:q.lastTradeTime??null,
   freshness
  });
  return;
 }
 console.log('PASS live quote: '+symbol+' '+q.price+' rial, market date '+q.date+', last trade '+freshness.lastTradeTime+' Tehran time');
 console.log('PASS live freshness: last trade is '+freshness.ageMinutes+' minutes old during the regular Tehran session');
 console.log('PASS live history: '+q.historyCount+' valid unique daily rows; closing price matches quote date');
 try{
  const flow=await get('/ClientType/GetClientType/'+q.code+'/'+q.date);
  const row=Array.isArray(flow?.clientType)?flow.clientType[0]:null;
  const fields=['buy_I_Volume','buy_N_Volume','sell_I_Volume','sell_N_Volume'];
  if(row&&fields.every(k=>Number.isFinite(number(row[k]))&&number(row[k])>=0)){
   console.log('PASS live investor-flow payload: individual/institutional buy/sell volume fields present');
  }else{
   console.log('INFO investor-flow row unavailable or incomplete for latest session; price/history test remains valid');
  }
 }catch(error){console.log('INFO investor-flow endpoint unavailable: '+String(error.message||error));}
 console.log('SUCCESS: read-only live TSETMC connectivity, freshness and data-integrity test');
 recordOutcome('AUTOMATED_QUOTE_CHECK_PASSED',{
  market_date:q.date,price_rial:q.price,age_tehran_calendar_days:q.age,
  last_trade_time:freshness.lastTradeTime,last_trade_age_minutes:freshness.ageMinutes,
  history_rows:q.historyCount
 });
})().catch(error=>{
 const cause=error?.cause;
 const code=cause?.code||error?.code;
 if(error?.name==='AbortError'||['UND_ERR_CONNECT_TIMEOUT','ECONNREFUSED','ENETUNREACH','EHOSTUNREACH','ENOTFOUND','ETIMEDOUT'].includes(code)){
  const timeout=error?.name==='AbortError';
  recordOutcome(timeout?'UNVERIFIED_NETWORK_TIMEOUT':'UNVERIFIED_NETWORK',{
   network_error_code:code||null,
   network_error_name:error?.name||null
  });
  console.log('SKIP live TSETMC test: GitHub Actions runner could not complete a request to the public market-data host'+(timeout?' before the 12-second request deadline':' ('+code+')')+'. This is an environment/network limitation, not a quote-validation pass or a confirmed market-data failure.');
  process.exitCode=0;
 }else{
  recordOutcome('AUTOMATED_QUOTE_CHECK_FAILED',{error_code:code||null,error_message:String(error?.message||error)});
  console.error('FAIL live TSETMC test:',error);
  process.exitCode=1;
 }
});
