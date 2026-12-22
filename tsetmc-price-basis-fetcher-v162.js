'use strict';
/*
 * Read-only TSETMC three-basis fetch orchestration.
 *
 * The tse-client package calculates adjusted histories from its upstream data.
 * This module pins the request contract at call time, independently fetches
 * the raw daily-history and public price-adjustment endpoints, and cross-checks
 * the unadjusted tse-client series against raw daily history.
 *
 * This is a fetch/consistency layer, NOT provider authentication, CODAL
 * corporate-action verification, a trust anchor, or permission to trade.
 */
const {createHash}=require('node:crypto');
const {exactCode,readJsonResponse}=require('./tsetmc-exact-identity-v1.js');
const {buildTseClientThreeModeSeries}=require('./tse-client-three-mode-adapter-v161.js');

const API='https://cdn.tsetmc.com/api';
const MODES=Object.freeze([0,1,2]);
const fail=reason=>({
 status:'INSUFFICIENT_EVIDENCE',reason,series:null,evidence:null,
 providerAuthenticated:false,corporateActionsVerified:false,priceBasisAttested:false,
 capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false
});
const cleanSymbol=value=>String(value??'').normalize('NFKC')
 .replace(/[\u200b-\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const validInsCode=value=>typeof value==='string'&&exactCode(value)===value;
function dateKey(value){
 const s=String(value??'').trim();
 if(!/^\d{8}$/.test(s))return null;
 const y=Number(s.slice(0,4)),m=Number(s.slice(4,6)),d=Number(s.slice(6,8));
 const dt=new Date(Date.UTC(y,m-1,d,12));
 return dt.getUTCFullYear()===y&&dt.getUTCMonth()+1===m&&dt.getUTCDate()===d?s:null;
}
function hashJson(value){return createHash('sha256').update(JSON.stringify(value)).digest('hex');}
function normalizeRawRows(payload,insCode,startDate){
 if(!Array.isArray(payload)||payload.length===0||payload.length>10000)return {error:'INVALID_OR_EMPTY_RAW_DAILY_HISTORY'};
 const seen=new Set(),rows=[];
 for(const row of payload){
  const date=dateKey(row?.dEven),close=Number(row?.pClosing);
  if(!date||!Number.isFinite(close)||close<=0)return {error:'INVALID_RAW_DAILY_HISTORY_ROW'};
  if(date<startDate)continue;
  if(seen.has(date))return {error:'INVALID_RAW_DAILY_HISTORY_ROW'};
  if(row?.insCode!==undefined&&exactCode(row.insCode)!==insCode)return {error:'RAW_HISTORY_INSTRUMENT_MISMATCH'};
  seen.add(date);rows.push({date,close});
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date));
 return {rows};
}
function extractMode(result,mode,symbol){
 if(!result||result.error||!Array.isArray(result.data)||result.data.length!==1)return {error:'TSE_CLIENT_MODE_FETCH_FAILED'};
 const item=result.data[0];
 if(!item||!Array.isArray(item.date)||!Array.isArray(item.close)||item.date.length===0||
    item.date.length!==item.close.length||item.date.length>10000)return {error:'INVALID_TSE_CLIENT_MODE_ARRAYS'};
 if(!Array.isArray(item.symbol)||item.symbol.length===0||item.symbol.some(x=>cleanSymbol(x)!==cleanSymbol(symbol)))
  return {error:'TSE_CLIENT_MODE_SYMBOL_MISMATCH'};
 if(!item.adjustInfo||!Array.isArray(item.adjustInfo.events)||typeof item.adjustInfo.validGPLRatio!=='boolean')
  return {error:'TSE_CLIENT_ADJUSTMENT_METADATA_MISSING'};
 const dates=new Set(),rows=[];
 for(let i=0;i<item.date.length;i++){
  const date=dateKey(item.date[i]),close=Number(item.close[i]);
  if(!date||!Number.isFinite(close)||close<=0||dates.has(date))return {error:'INVALID_TSE_CLIENT_MODE_ROW'};
  dates.add(date);rows.push({date,close});
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date));
 return {rows,adjustInfo:item.adjustInfo,mode};
}
function compareDateCoverage(left,right){
 if(left.length!==right.length)return {ok:false,reason:'PRICE_HISTORY_DATE_COVERAGE_MISMATCH',leftCount:left.length,rightCount:right.length};
 for(let i=0;i<left.length;i++){
  if(left[i].date!==right[i].date)return {ok:false,reason:'PRICE_HISTORY_DATE_ALIGNMENT_MISMATCH',index:i,leftDate:left[i].date,rightDate:right[i].date};
 }
 return {ok:true};
}
function compareRows(left,right){
 const coverage=compareDateCoverage(left,right);
 if(!coverage.ok)return coverage;
 for(let i=0;i<left.length;i++){
  if(left[i].close!==right[i].close)return {ok:false,reason:'RAW_PRICE_HISTORY_VALUE_MISMATCH',date:left[i].date,rawClose:left[i].close,modeClose:right[i].close};
 }
 return {ok:true};
}
async function requestJson(fetchImpl,url,timeoutMs){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl(url,{method:'GET',cache:'no-store',signal:controller.signal,
   headers:{accept:'application/json','user-agent':'Sahamban read-only market-data verifier'}});
  if(!response||response.ok!==true)throw Error('TSETMC_HTTP_'+String(response?.status??'UNKNOWN'));
  const contentType=response.headers?.get?.('content-type')||'';
  if(!/json/i.test(contentType))throw Error('TSETMC_NON_JSON_RESPONSE');
  return await readJsonResponse(response);
 }finally{clearTimeout(timer);}
}
function failClosed(reason,details){
 return {...fail(reason),details:details??null};
}

/**
 * @param {object} input
 * @param {object} input.tseClient Injected tse-client-compatible object.
 * @param {string} input.symbol Exact display symbol.
 * @param {string} input.insCode Expected TSETMC instrument code.
 * @param {string} input.startDate Gregorian YYYYMMDD.
 * @param {boolean} [input.daysWithoutTrade=false]
 * @param {Function} [input.fetchImpl=globalThis.fetch]
 * @param {number} [input.timeoutMs=12000]
 */
async function fetchTsetmcThreeModeEvidence({
 tseClient,symbol,insCode,startDate,daysWithoutTrade=false,
 fetchImpl=globalThis.fetch,timeoutMs=12000
}={}){
 if(!tseClient||typeof tseClient.getInstruments!=='function'||typeof tseClient.getPrices!=='function')
  return fail('TSE_CLIENT_INTERFACE_UNAVAILABLE');
 if(!cleanSymbol(symbol)||cleanSymbol(symbol).length>80)return fail('INVALID_SYMBOL');
 if(!validInsCode(insCode))return fail('INVALID_INSTRUMENT_CODE');
 if(!dateKey(startDate)||startDate<'20010321')return fail('INVALID_START_DATE');
 if(typeof daysWithoutTrade!=='boolean')return fail('INVALID_DAYS_WITHOUT_TRADE');
 if(typeof fetchImpl!=='function')return fail('FETCH_UNAVAILABLE');
 if(!Number.isInteger(timeoutMs)||timeoutMs<100||timeoutMs>60000)return fail('INVALID_TIMEOUT');

 try{
  const instruments=await tseClient.getInstruments();
  if(!Array.isArray(instruments))return fail('INVALID_INSTRUMENT_DIRECTORY');
  const matches=instruments.filter(item=>cleanSymbol(item?.Symbol)===cleanSymbol(symbol));
  if(matches.length!==1)return fail('INSTRUMENT_SYMBOL_NOT_UNIQUE',{matches:matches.length});
  if(exactCode(matches[0]?.InsCode)!==insCode)return fail('INSTRUMENT_CODE_MISMATCH');

  const settingsFor=adjustPrices=>({
   adjustPrices,getAdjustInfo:true,getAdjustInfoOnly:false,
   startDate,daysWithoutTrade,mergeSimilarSymbols:false,cache:false
  });
  const modeResults=[];
  for(const mode of MODES){
   const result=await tseClient.getPrices([symbol],settingsFor(mode));
   if(result?.error)return fail('TSE_CLIENT_MODE_FETCH_FAILED',{mode,errorCode:result.error.code??null,errorTitle:result.error.title??null});
   modeResults.push(result);
  }

  const [rawPayload,adjustmentPayload]=await Promise.all([
   requestJson(fetchImpl,API+'/ClosingPrice/GetClosingPriceDailyList/'+insCode+'/0',timeoutMs),
   requestJson(fetchImpl,API+'/ClosingPrice/GetPriceAdjustList/'+insCode,timeoutMs)
  ]);
  const raw=normalizeRawRows(rawPayload?.closingPriceDaily,insCode,startDate);
  if(raw.error)return fail(raw.error);
  const modes=modeResults.map((result,index)=>extractMode(result,MODES[index],symbol));
  const bad=modes.find(x=>x.error);
  if(bad)return fail(bad.error);
  const rawModeCheck=compareRows(raw.rows,modes[0].rows);
  if(!rawModeCheck.ok)return fail(rawModeCheck.reason,rawModeCheck);

  const aligned01=compareDateCoverage(modes[0].rows,modes[1].rows);
  const aligned02=compareDateCoverage(modes[0].rows,modes[2].rows);
  if(!aligned01.ok||!aligned02.ok)return fail('ADJUSTED_MODE_DATE_COVERAGE_MISMATCH',{mode1:aligned01,mode2:aligned02});

  const priceAdjust=adjustmentPayload?.priceAdjust;
  if(!Array.isArray(priceAdjust))return fail('INVALID_PRICE_ADJUSTMENT_ENDPOINT_SHAPE');
  if(priceAdjust.length>2000)return fail('PRICE_ADJUSTMENT_EVENT_LIMIT_EXCEEDED');
  for(const event of priceAdjust){
   if(event?.insCode!==undefined&&exactCode(event.insCode)!==insCode)
    return fail('PRICE_ADJUSTMENT_INSTRUMENT_MISMATCH');
  }
  const normalized=buildTseClientThreeModeSeries({
   insCode,symbol,startDate,daysWithoutTrade,
   dailyHistory:raw.rows.map(row=>({dEven:row.date,pClosing:row.close})),
   noneResult:{request:{adjustPrices:0,symbol,insCode,cache:false,mergeSimilarSymbols:false,startDate,daysWithoutTrade},
    data:[{symbol:modes[0].rows.map(()=>symbol),date:modes[0].rows.map(x=>x.date),close:modes[0].rows.map(x=>x.close)}]},
   capitalPlusDividendsResult:{request:{adjustPrices:1,symbol,insCode,cache:false,mergeSimilarSymbols:false,startDate,daysWithoutTrade},
    data:[{symbol:modes[1].rows.map(()=>symbol),date:modes[1].rows.map(x=>x.date),close:modes[1].rows.map(x=>x.close)}]},
   capitalOnlyResult:{request:{adjustPrices:2,symbol,insCode,cache:false,mergeSimilarSymbols:false,startDate,daysWithoutTrade},
    data:[{symbol:modes[2].rows.map(()=>symbol),date:modes[2].rows.map(x=>x.date),close:modes[2].rows.map(x=>x.close)}]}
  });
  if(normalized.status!=='NORMALIZED_FOR_REVIEW')return fail('THREE_MODE_NORMALIZATION_FAILED',{reason:normalized.reason});

  const adjustInfo=modes.map(x=>({mode:x.mode,validGPLRatio:x.adjustInfo.validGPLRatio,eventCount:x.adjustInfo.events.length,
   eventsSha256:hashJson(x.adjustInfo.events)}));
  const publicAdjustList={eventCount:priceAdjust.length,sha256:hashJson(priceAdjust)};
  const evidence={
   provider:'TSETMC public endpoints + tse-client calculation library',
   instrument:{symbol,insCode,displayName:matches[0]?.Name??null},
   request:{startDate,daysWithoutTrade,cache:false,mergeSimilarSymbols:false,adjustPrices:[0,1,2]},
   history:{rowCount:raw.rows.length,firstDate:raw.rows[0].date,lastDate:raw.rows.at(-1).date,
    rawDailySha256:hashJson(raw.rows),rawModeExactMatch:true},
   modes:{noneAdjusted:modes[0].rows,capitalPlusDividends:modes[1].rows,capitalOnly:modes[2].rows},
   adjustmentMetadata:{tseClient:adjustInfo,publicPriceAdjustList:publicAdjustList,
    publicPriceAdjustListEmpty:priceAdjust.length===0,
    corroboration:'NOT_INDEPENDENTLY_VERIFIED'},
   checks:{rawModeMatchesDailyHistory:true,allModesShareDateCoverage:true},
   fingerprints:{payloadSha256:hashJson({insCode,symbol,startDate,daysWithoutTrade,raw:raw.rows,
    modes:modes.map(x=>x.rows),adjustInfo:adjustInfo,priceAdjust:priceAdjust})},
   limitations:[
    'TSETMC endpoints are public reverse-engineered interfaces, not an authenticated or SLA-backed API contract.',
    'tse-client adjusted series are library calculations, not three independently published TSETMC price feeds.',
    'A missing public price-adjustment list is not proof that no corporate action occurred.',
    'CODAL/source-document authenticity, legal effective dates and event completeness remain unverified.'
   ]
  };
  return {
   status:'THREE_MODE_FETCHED_FOR_REVIEW',reason:null,series:normalized.series,evidence,
   providerAuthenticated:false,corporateActionsVerified:false,priceBasisAttested:false,
   capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false,
   historyMutated:false,note:'Read-only live retrieval and raw/mode-0 consistency check only. No corporate-action attestation or trade authorization.'
  };
 }catch(error){
  return failClosed('TSETMC_FETCH_OR_VALIDATION_FAILED',{name:error?.name??'Error',message:String(error?.message??error).slice(0,240)});
 }
}

module.exports=Object.freeze({fetchTsetmcThreeModeEvidence,dateKey,compareRows,compareDateCoverage,normalizeRawRows});
