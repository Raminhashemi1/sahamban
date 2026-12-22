'use strict';
// Live, read-only smoke test against the public TSETMC API.
// It uses one exact public instrument only and never reads browser storage or user holdings.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {classifyTehranQuoteFreshness}=require('./market-freshness-v111.cjs');
const marketQuality=require('../market-data-quality-v1.js');
const {exactCode,parseExactIdentityJson}=require('../tsetmc-exact-identity-v1.js');

const API='https://cdn.tsetmc.com/api';
const symbol='فولاد';
function recordOutcome(status,details={}){
 const output={
  status,checked_at:new Date().toISOString(),timezone:'Asia/Tehran',
  source:API,symbol,
  scope:'Read-only public quote diagnostic. A PASS requires the active Tehran session, the current Tehran market date, a trade within 15 minutes and matching unique daily history; this is not physical-device field acceptance.',
  ...details
 };
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/live-market-v111.json',JSON.stringify(output,null,2)+'\n');
 console.log('LIVE_MARKET_STATUS: '+status);
}
const norm=s=>String(s??'').replace(/[\u200c\u200e\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
const number=v=>Number(v);
// A matching URL or matching price cannot replace explicit response identity.
function resolveInstrument(rows,target){
 const matches=rows.filter(x=>norm(x?.lVal18AFC)===norm(target));
 if(!matches.length)return {status:'UNVERIFIED_NO_EXACT_INSTRUMENT'};
 if(matches.length!==1)return {status:'UNVERIFIED_AMBIGUOUS_INSTRUMENT',candidate_count:matches.length};
 const code=exactCode(matches[0].insCode);
 return code?{status:'IDENTIFIED',code}:{status:'UNVERIFIED_INSTRUMENT_IDENTITY_MISMATCH'};
}
function quoteIdentityMatches(info,code){
 return exactCode(code)!==null&&exactCode(info?.insCode)===exactCode(code);
}
function identifiedHistory(rows,code){
 if(!Array.isArray(rows)||!exactCode(code)||!rows.every(r=>quoteIdentityMatches(r,code)))
  throw Error('MARKET_HISTORY_INSCODE_MISMATCH');
 return marketQuality.normalizeDailyHistory(rows,{expectedInsCode:code,minRows:15});
}
async function get(path){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(API+path,{method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,headers:{accept:'application/json','user-agent':'Mozilla/5.0'}});
  if(!response.ok){
   const error=new Error('TSETMC_HTTP_'+response.status);
   error.code='TSETMC_HTTP_'+response.status;
   error.status=response.status;
   throw error;
  }
  if(!/json/i.test(response.headers.get('content-type')||'')){
   const error=new Error('TSETMC_NON_JSON_RESPONSE');
   error.code='TSETMC_NON_JSON_RESPONSE';
   throw error;
  }
  try{return parseExactIdentityJson(await response.text());}
  catch(_){
   const error=new Error('TSETMC_JSON_INVALID');
   error.code='TSETMC_JSON_INVALID';
   throw error;
  }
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
function dataError(error){
 return /^MARKET_HISTORY_/.test(String(error?.message||'')) ||
  ['TSETMC_QUOTE_SCHEMA_INVALID','TSETMC_QUOTE_DATA_INVALID'].includes(String(error?.message||''));
}
async function run(){
 console.log('LIVE TEST: resolving public symbol '+symbol);
 const search=await get('/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol));
 if(!Array.isArray(search?.instrumentSearch)){
  recordOutcome('UNVERIFIED_SEARCH_SCHEMA',{search_response_type:typeof search?.instrumentSearch});
  return;
 }
 const resolution=resolveInstrument(search.instrumentSearch,symbol);
 if(resolution.status!=='IDENTIFIED'){
  recordOutcome(resolution.status,{search_row_count:search.instrumentSearch.length,...resolution});
  return;
 }
 const code=resolution.code;
 const infoPayload=await get('/ClosingPrice/GetClosingPriceInfo/'+code);
 const info=infoPayload?.closingPriceInfo;
 if(!info||typeof info!=='object'||Array.isArray(info)){
  const error=new Error('TSETMC_QUOTE_SCHEMA_INVALID');
  throw error;
 }
 if(!quoteIdentityMatches(info,code)){
  recordOutcome('UNVERIFIED_INSTRUMENT_IDENTITY_MISMATCH',{instrument_code:code,response_ins_code:String(info.insCode)});
  return;
 }
 const price=number(info.pClosing??info.pc);
 if(!Number.isFinite(price)||price<=0){
  recordOutcome('UNVERIFIED_QUOTE_DATA_INVALID',{instrument_code:code,price_value:info.pClosing??info.pc??null});
  return;
 }
 const date=marketQuality.normalizeDate(info.dEven??info.date??info.lastDate);
 const age=dateAge(date);
 if(age<0||age>7){
  recordOutcome('UNVERIFIED_STALE_MARKET_DATE',{instrument_code:code,market_date:date,age_tehran_calendar_days:age,price_rial:price});
  return;
 }

 const historyPayload=await get('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0');
 const history=identifiedHistory(historyPayload?.closingPriceDaily,code);
 const sameDay=history.rows.filter(row=>row.date===date);
 if(sameDay.length===0){
  if(history.lastDate<date){
   recordOutcome('UNVERIFIED_HISTORY_NOT_PUBLISHED',{
    instrument_code:code,market_date:date,price_rial:price,last_trade_time:info.lastHEven??null,
    latest_history_date:history.lastDate,history_rows:history.rowCount,
    finding:'Quote endpoint is newer than the latest published daily-history row. Dates were not merged.'
   });
  }else{
   recordOutcome('UNVERIFIED_HISTORY_MISMATCH',{
    instrument_code:code,market_date:date,price_rial:price,
    latest_history_date:history.lastDate,history_rows:history.rowCount,
    finding:'Daily history contains a later date but no unique row for the quote date.'
   });
  }
  return;
 }
 if(sameDay.length!==1){
  recordOutcome('UNVERIFIED_HISTORY_MISMATCH',{
   instrument_code:code,market_date:date,matching_rows:sameDay.length,latest_history_date:history.lastDate
  });
  return;
 }
 if(sameDay[0].close!==price){
  recordOutcome('UNVERIFIED_HISTORY_MISMATCH',{
   instrument_code:code,market_date:date,quote_price_rial:price,
   history_price_rial:sameDay[0].close,latest_history_date:history.lastDate
  });
  return;
 }

 const freshness=classifyTehranQuoteFreshness({
  marketDate:date,lastTradeTime:info.lastHEven,now:new Date(),maxAgeMinutes:15
 });
 if(freshness.status!=='FRESH'){
  console.log('UNVERIFIED live freshness: '+freshness.status+' ('+freshness.reason+')');
  recordOutcome(freshness.status,{
   instrument_code:code,market_date:date,price_rial:price,age_tehran_calendar_days:age,
   history_rows:history.rowCount,last_trade_time:info.lastHEven??null,freshness
  });
  return;
 }
 console.log('PASS live quote: '+symbol+' '+price+' rial, market date '+date+', last trade '+freshness.lastTradeTime+' Tehran time');
 console.log('PASS live freshness: last trade is '+freshness.ageMinutes+' minutes old during the regular Tehran session');
 console.log('PASS live history: '+history.rowCount+' valid unique daily rows; closing price matches quote date');
 try{
  const flow=await get('/ClientType/GetClientType/'+code+'/'+date);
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
  instrument_code:code,market_date:date,price_rial:price,age_tehran_calendar_days:age,
  last_trade_time:freshness.lastTradeTime,last_trade_age_minutes:freshness.ageMinutes,
  history_rows:history.rowCount
 });
}
if(require.main===module)run().catch(error=>{
 const failure=marketQuality.classifyFetchFailure(error);
 const status=dataError(error)?'UNVERIFIED_MARKET_DATA_INVALID':failure.status;
 recordOutcome(status,{
  error_code:failure.code||error?.code||null,
  error_category:failure.category||'DATA_VALIDATION',
  http_status:failure.httpStatus||error?.status||null,
  error_name:error?.name||null,
  error_message:String(error?.message||error).slice(0,240)
 });
 if(dataError(error)){
  console.error('FAIL invalid TSETMC market-data payload:',error);
  process.exitCode=1;
 }else{
  console.log('SKIP live TSETMC verification: the public source did not provide a verifiable response. This is not a market-data pass or an empty search result.');
  process.exitCode=0;
 }
});

module.exports={resolveInstrument,quoteIdentityMatches,identifiedHistory};
