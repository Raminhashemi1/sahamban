'use strict';
/* Module 3 browser bridge: live, read-only TSETMC 0/1/2 history retrieval.
 * The pinned tse-client bundle calculates adjusted series. This module does not
 * attest CODAL events, authenticate TSETMC, or authorize trading. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root){root.SahambanDecisionTsetmcLiveV163=api;if(root.document)api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const CDN='https://cdn.jsdelivr.net/npm/tse-client@2.27.6/dist/tse.bundle.min.js';
 const API='https://cdn.tsetmc.com/api';
 const START_DATE='20200101';
 const clean=v=>String(v??'').normalize('NFKC').replace(/[\u200b-\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
 const validCode=v=>/^\d{8,25}$/.test(String(v??''));
 function dateKey(v){
  const s=String(v??'').trim();if(!/^\d{8}$/.test(s))return null;
  const y=+s.slice(0,4),m=+s.slice(4,6),d=+s.slice(6,8),dt=new Date(Date.UTC(y,m-1,d,12));
  return dt.getUTCFullYear()===y&&dt.getUTCMonth()+1===m&&dt.getUTCDate()===d?s:null;
 }
 function rowsFromArrays(item,symbol){
  if(!item||!Array.isArray(item.date)||!Array.isArray(item.close)||!Array.isArray(item.symbol)||
   !item.date.length||item.date.length!==item.close.length||item.date.length!==item.symbol.length||item.date.length>10000)
   throw Error('TSE_CLIENT_ARRAY_SHAPE_INVALID');
  if(item.symbol.some(x=>clean(x)!==clean(symbol)))throw Error('TSE_CLIENT_RETURNED_SYMBOL_MISMATCH');
  const seen=new Set(),rows=[];
  for(let i=0;i<item.date.length;i++){
   const date=dateKey(item.date[i]),close=Number(item.close[i]);
   if(!date||!Number.isFinite(close)||close<=0||seen.has(date))throw Error('TSE_CLIENT_DATE_OR_CLOSE_INVALID');
   seen.add(date);rows.push({date,close});
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date));return rows;
 }
 function rowsFromRaw(payload,insCode){
  if(!Array.isArray(payload)||!payload.length||payload.length>10000)throw Error('RAW_DAILY_HISTORY_EMPTY_OR_INVALID');
  const seen=new Set(),rows=[];
  for(const item of payload){
   const date=dateKey(item?.dEven),close=Number(item?.pClosing);
   if(!date||!Number.isFinite(close)||close<=0)throw Error('RAW_DAILY_HISTORY_ROW_INVALID');
   if(date<START_DATE)continue;
   if(item?.insCode!==undefined&&String(item.insCode)!==insCode)throw Error('RAW_DAILY_HISTORY_INSCODE_MISMATCH');
   if(seen.has(date))throw Error('RAW_DAILY_HISTORY_DUPLICATE_DATE');
   seen.add(date);rows.push({date,close});
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date));
  if(!rows.length)throw Error('RAW_DAILY_HISTORY_NO_ROWS_AFTER_START_DATE');
  return rows;
 }
 function compareRows(a,b){
  if(a.length!==b.length)return {ok:false,reason:'RAW_MODE_COVERAGE_MISMATCH',left:a.length,right:b.length};
  for(let i=0;i<a.length;i++){
   if(a[i].date!==b[i].date)return {ok:false,reason:'RAW_MODE_DATE_MISMATCH',index:i};
   if(a[i].close!==b[i].close)return {ok:false,reason:'RAW_MODE_CLOSE_MISMATCH',date:a[i].date,raw:a[i].close,mode0:b[i].close};
  }
  return {ok:true};
 }
 function compareCoverage(a,b){
  if(a.length!==b.length)return false;
  return a.every((row,i)=>row.date===b[i].date);
 }
 async function sha256(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  let digest;
  if(globalThis.crypto?.subtle)digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
  else if(typeof require==='function')digest=require('node:crypto').createHash('sha256').update(bytes).digest();
  else throw Error('WEBCRYPTO_UNAVAILABLE');
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function getJson(fetchImpl,url,timeoutMs=12000){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(url,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
    signal:controller.signal,headers:{Accept:'application/json'}});
   if(!response?.ok)throw Error('TSETMC_HTTP_'+String(response?.status??'UNKNOWN'));
   if(!/json/i.test(response.headers?.get?.('content-type')||''))throw Error('TSETMC_NON_JSON_RESPONSE');
   return await response.json();
  }finally{clearTimeout(timer);}
 }
 async function fetchSymbol({tseClient,symbol,fetchImpl=globalThis.fetch}={}){
  if(!tseClient||typeof tseClient.getInstruments!=='function'||typeof tseClient.getPrices!=='function')
   throw Error('TSE_CLIENT_UNAVAILABLE');
  const matches=(await tseClient.getInstruments()).filter(x=>clean(x?.Symbol)===clean(symbol));
  if(matches.length!==1)throw Error(matches.length?'TSETMC_SYMBOL_AMBIGUOUS':'TSETMC_SYMBOL_NOT_FOUND');
  const insCode=String(matches[0]?.InsCode??'');
  if(!validCode(insCode))throw Error('TSETMC_INSCODE_INVALID');
  const modes=[];
  for(const adjustPrices of [0,1,2]){
   const settings={adjustPrices,getAdjustInfo:true,getAdjustInfoOnly:false,startDate:START_DATE,
    daysWithoutTrade:false,mergeSimilarSymbols:false,cache:false};
   const result=await tseClient.getPrices([symbol],settings);
   if(result?.error)throw Error('TSE_CLIENT_MODE_'+adjustPrices+'_FAILED_'+String(result.error.code??'UNKNOWN'));
   if(!Array.isArray(result?.data)||result.data.length!==1)throw Error('TSE_CLIENT_MODE_'+adjustPrices+'_INSTRUMENT_COUNT_INVALID');
   const item=result.data[0],rows=rowsFromArrays(item,symbol);
   if(!item.adjustInfo||!Array.isArray(item.adjustInfo.events)||typeof item.adjustInfo.validGPLRatio!=='boolean')
    throw Error('TSE_CLIENT_ADJUST_INFO_MISSING_'+adjustPrices);
   if(item.adjustInfo.validGPLRatio!==true)throw Error('TSE_CLIENT_ADJUSTMENT_RATIO_INVALID_'+adjustPrices);
   modes.push({mode:adjustPrices,rows,events:item.adjustInfo.events});
  }
  const rawPayload=await getJson(fetchImpl,API+'/ClosingPrice/GetClosingPriceDailyList/'+insCode+'/0');
  const raw=rowsFromRaw(rawPayload?.closingPriceDaily,insCode);
  const rawCheck=compareRows(raw,modes[0].rows);
  if(!rawCheck.ok)throw Error(rawCheck.reason);
  if(!compareCoverage(modes[0].rows,modes[1].rows)||!compareCoverage(modes[0].rows,modes[2].rows))
   throw Error('ADJUSTED_MODE_DATE_COVERAGE_MISMATCH');
  const eventFingerprint=await sha256(modes[0].events);
  const payloadFingerprint=await sha256({symbol,insCode,startDate:START_DATE,raw,modes:modes.map(x=>({mode:x.mode,rows:x.rows,events:x.events}))});
  const history=modes[1].rows.map(x=>({date:x.date,close:x.close}));
  return {
   symbol,marketDate:history.at(-1).date,history,
   priceBasisStatus:'THREE_MODE_FETCHED_FOR_REVIEW',
   priceBasisEvidence:{
    provider:'TSETMC public endpoints + tse-client@2.27.6 browser bundle',
    instrument:{symbol,insCode,name:matches[0]?.Name??null},
    requestContract:{modes:[0,1,2],startDate:START_DATE,daysWithoutTrade:false,mergeSimilarSymbols:false,cache:false,getAdjustInfo:true},
    rows:{raw:raw.length,mode0:modes[0].rows.length,mode1:modes[1].rows.length,mode2:modes[2].rows.length,
     firstDate:history[0].date,lastDate:history.at(-1).date},
    checks:{rawModeExactMatch:true,threeModeDateCoverage:true,adjustmentRatioValid:true},
    adjustmentEvents:{count:modes[0].events.length,sha256:eventFingerprint,source:'TSE_CLIENT_ADJUST_INFO_UNVERIFIED'},
    sha256:payloadFingerprint,
    attestation:{codalReconciled:false,providerAuthenticated:false,priceBasisAttested:false,
     capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false},
    limitations:[
     'The adjusted series are calculations by tse-client, not three independently published TSETMC feeds.',
     'TSETMC public endpoints are reverse-engineered interfaces, not an authenticated or SLA-backed API.',
     'adjustInfo events have not been independently reconciled to original CODAL documents and legal effective dates.',
     'SHA-256 fingerprints identify retrieved content; they do not prove source authenticity.'
    ]
   }
  };
 }
 function loadClient(root){
  if(root.tse?.getInstruments&&root.tse?.getPrices)return Promise.resolve(root.tse);
  if(root.__sahambanTseClientLoadV163)return root.__sahambanTseClientLoadV163;
  root.__sahambanTseClientLoadV163=new Promise((resolve,reject)=>{
   const script=root.document.createElement('script');script.src=CDN;script.async=true;script.crossOrigin='anonymous';
   const timer=setTimeout(()=>{script.remove();reject(Error('TSE_CLIENT_CDN_TIMEOUT'));},15000);
   script.onload=()=>{clearTimeout(timer);root.tse?.getPrices?resolve(root.tse):reject(Error('TSE_CLIENT_GLOBAL_MISSING'));};
   script.onerror=()=>{clearTimeout(timer);reject(Error('TSE_CLIENT_CDN_LOAD_FAILED'));};
   root.document.head.append(script);
  }).catch(error=>{root.__sahambanTseClientLoadV163=null;throw error;});
  return root.__sahambanTseClientLoadV163;
 }
 function mount(root){
  const button=root.document.getElementById('decisionFetchHistoryV163');
  const status=root.document.getElementById('decisionFetchStatusV163');
  if(!button||!status||button.dataset.boundV163==='1')return;
  button.dataset.boundV163='1';
  button.addEventListener('click',async()=>{
   if(button.disabled)return;
   button.disabled=true;status.textContent='در حال آماده‌سازی دریافت‌کننده TSETMC؛ هنوز هیچ مبنای قیمتی تأیید نشده است.';
   try{
    const selector=root.document.getElementById('technicalSymbolV50');
    let symbols=selector?[...selector.options].map(x=>String(x.value||'').trim()).filter(Boolean):[];
    if(!symbols.length){
     const fallback=String(root.document.getElementById('marketSymbol')?.value||'').trim();
     if(fallback)symbols=[fallback];
    }
    symbols=[...new Set(symbols.map(x=>x.normalize('NFKC').trim()).filter(Boolean))].slice(0,20);
    if(!symbols.length)throw Error('ابتدا نمادها را در بخش تحلیل تکنیکال انتخاب کنید یا یک نماد در اتصال بورس وارد کنید.');
    const tseClient=await loadClient(root),quotes=[];
    for(const symbol of symbols){
     try{quotes.push(await fetchSymbol({tseClient,symbol,fetchImpl:root.fetch.bind(root)}));}
     catch(error){quotes.push({symbol,history:null,error:String(error?.message||error).slice(0,220),
      priceBasisStatus:'INSUFFICIENT_EVIDENCE',priceBasisEvidence:null});}
    }
    root.dispatchEvent(new root.CustomEvent('sahamban:three-mode-price-history-v163',{detail:{quotes}}));
    const passed=quotes.filter(q=>q.priceBasisStatus==='THREE_MODE_FETCHED_FOR_REVIEW').length;
    const faNumber=value=>new Intl.NumberFormat('fa-IR').format(value);
    const failures=quotes.filter(q=>q.priceBasisStatus!=='THREE_MODE_FETCHED_FOR_REVIEW').map(q=>q.symbol+': '+String(q.error||'INSUFFICIENT_EVIDENCE')).join(' | ');
    status.textContent='دریافت سه‌حالته برای '+faNumber(passed)+' نماد از '+faNumber(quotes.length)+' نماد انجام شد. این فقط دریافت و تطبیق اولیه است؛ CODAL هنوز تطبیق مستقل نشده و تمام سیگنال‌ها مسدود هستند.'+(failures?' علت نمادهای ناموفق: '+failures:'');
   }catch(error){status.textContent='دریافت تاریخچه سه‌حالته انجام نشد: '+String(error?.message||error).slice(0,300);}
   finally{button.disabled=false;}
  });
 }
 return Object.freeze({fetchSymbol,rowsFromArrays,rowsFromRaw,compareRows,compareCoverage,loadClient,mount,
  constants:Object.freeze({CDN,START_DATE,API})});
});
