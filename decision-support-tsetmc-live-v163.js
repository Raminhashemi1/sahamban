'use strict';
/* Direct HTTPS TSETMC bridge for Module 3. No third-party runtime library.
 * Three provisional series are assembled from raw prices, price-adjust events,
 * and share-change events. CODAL reconciliation and trade authorization remain absent. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root){root.SahambanDecisionTsetmcLiveV163=api;if(root.document)api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const API='https://cdn.tsetmc.com/api';
 const START_DATE='20200101';
 const identityApi=typeof module==='object'&&module.exports?require('./tsetmc-exact-identity-v1.js'):globalThis.SahambanTsetmcExactIdentityV1;
 const exactCode=value=>identityApi?.exactCode(value)??null;
 const codalEventSearchApi=typeof globalThis!=='undefined'&&globalThis.SahambanCodalEventSearchV165
  ?globalThis.SahambanCodalEventSearchV165
  :(typeof require==='function'?require('./module-3-codal-event-search-v165.js'):null);
 const clean=v=>String(v??'').normalize('NFKC').replace(/[\u200b-\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
 function dateKey(v){
  const s=String(v??'').trim();if(!/^\d{8}$/.test(s))return null;
  const y=+s.slice(0,4),m=+s.slice(4,6),d=+s.slice(6,8),dt=new Date(Date.UTC(y,m-1,d,12));
  return dt.getUTCFullYear()===y&&dt.getUTCMonth()+1===m&&dt.getUTCDate()===d?s:null;
 }
 function roundHalfEven2(value){
  if(!Number.isFinite(value))throw Error('ADJUSTED_PRICE_NOT_FINITE');
  const scaled=value*100,lower=Math.floor(scaled),fraction=scaled-lower;
  let rounded;
  if(Math.abs(fraction-0.5)<1e-8)rounded=lower%2===0?lower:lower+1;
  else rounded=Math.round(scaled);
  return rounded/100;
 }
 function normalizeRaw(payload,insCode){
  if(!Array.isArray(payload)||!payload.length||payload.length>10000)throw Error('RAW_HISTORY_EMPTY_OR_INVALID');
  const seen=new Set(),rows=[];
  for(const item of payload){
   const date=dateKey(item?.dEven),close=Number(item?.pClosing);
   if(!date||!Number.isFinite(close)||close<=0)throw Error('RAW_HISTORY_ROW_INVALID');
   if(date<START_DATE)continue;
   if(item?.insCode!==undefined&&exactCode(item.insCode)!==insCode)throw Error('RAW_HISTORY_INSCODE_MISMATCH');
   if(seen.has(date))throw Error('RAW_HISTORY_DUPLICATE_DATE');
   seen.add(date);rows.push({date,close});
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date));
  return rows;
 }
 function normalizePriceAdjustments(payload,insCode){
  if(!Array.isArray(payload)||payload.length>5000)throw Error('PRICE_ADJUSTMENTS_INVALID');
  const byKey=new Map();
  for(const item of payload){
   if(item?.insCode!==undefined&&exactCode(item.insCode)!==insCode)throw Error('PRICE_ADJUSTMENT_INSCODE_MISMATCH');
   const date=dateKey(item?.dEven),adjusted=Number(item?.pClosing),raw=Number(item?.pClosingNotAdjusted);
   if(!date||!Number.isFinite(adjusted)||!Number.isFinite(raw)||adjusted<=0||raw<=0)
    throw Error('PRICE_ADJUSTMENT_ROW_INVALID');
   const ratio=adjusted/raw;
   if(!Number.isFinite(ratio)||ratio<=0||ratio>1000)throw Error('PRICE_ADJUSTMENT_RATIO_INVALID');
   const key=date;
   const previous=byKey.get(key);
   if(previous&&Math.abs(previous.ratio-ratio)>1e-10)throw Error('CONFLICTING_PRICE_ADJUSTMENTS_SAME_DATE');
   byKey.set(key,{date,ratio,source:'TSETMC_PRICE_ADJUST_LIST'});
  }
  return [...byKey.values()].sort((a,b)=>a.date.localeCompare(b.date));
 }
 function normalizeShareChanges(payload,insCode){
  if(!Array.isArray(payload)||payload.length>5000)throw Error('SHARE_CHANGES_INVALID');
  const seen=new Set(),events=[];
  for(const item of payload){
   if(item?.insCode!==undefined&&exactCode(item.insCode)!==insCode)throw Error('SHARE_CHANGE_INSCODE_MISMATCH');
   const date=dateKey(item?.dEven),oldShares=Number(item?.numberOfShareOld),newShares=Number(item?.numberOfShareNew);
   if(!date||!Number.isFinite(oldShares)||!Number.isFinite(newShares)||oldShares<1000||newShares<1000)
    throw Error('INVALID_OR_PLACEHOLDER_SHARE_CHANGE');
   if(oldShares===newShares)continue;
   const key=[date,oldShares,newShares].join('|');
   if(seen.has(key))continue;
   seen.add(key);
   const ratio=oldShares/newShares;
   if(!Number.isFinite(ratio)||ratio<=0||ratio>1000)throw Error('SHARE_CHANGE_RATIO_INVALID');
   events.push({date,ratio,oldShares,newShares,source:'TSETMC_INSTRUMENT_SHARE_CHANGE'});
  }
  const dateCounts=new Map();
  for(const event of events)dateCounts.set(event.date,(dateCounts.get(event.date)||0)+1);
  if([...dateCounts.values()].some(count=>count>1))throw Error('MULTIPLE_SHARE_CHANGE_EVENTS_SAME_DATE');
  return events.sort((a,b)=>a.date.localeCompare(b.date));
 }
 function dayDistance(left,right){
  const a=dateKey(left),b=dateKey(right);if(!a||!b)throw Error('EVENT_DATE_INVALID');
  const toUtc=s=>Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8));
  return Math.abs(toUtc(a)-toUtc(b))/86400000;
 }
 // Boundaries are observational, not legal ex-dates. Unknown trade counts
 // remain possible trading boundaries; only explicit zero counts are skipped.
 function observedTradeBoundaries(rawPayload,raw){
  const countByDate=new Map(rawPayload.map(row=>[dateKey(row?.dEven),row?.zTotTran]));
  return raw.filter(row=>countByDate.get(row.date)!==0).map(row=>row.date);
 }
 function observedWindow(date,boundaries){
  let lo=0,hi=boundaries.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(boundaries[mid]<date)lo=mid+1;else hi=mid;}
  return lo>0&&lo<boundaries.length?{priorDate:boundaries[lo-1],nextDate:boundaries[lo]}:null;
 }
 function combineTotalReturnEvents(priceEvents,shareEvents,windowDays=7,boundaries=[]){
  const overlaps=[];
  const priceWindows=new Map(priceEvents.map(price=>[price.date,observedWindow(price.date,boundaries)]));
  for(const share of shareEvents){
   const shareWindow=observedWindow(share.date,boundaries);
   const sameWindow=price=>{
    const pw=priceWindows.get(price.date);
    return !!(shareWindow&&pw&&shareWindow.priorDate===pw.priorDate&&shareWindow.nextDate===pw.nextDate);
   };
   const matches=priceEvents.filter(price=>dayDistance(price.date,share.date)<=windowDays||sameWindow(price));
   if(matches.length){
    const priceAdjustmentComponents=matches.map(price=>({
     date:price.date,ratio:price.ratio,distanceDays:dayDistance(price.date,share.date)
    }));
    // This factor is diagnostic only. Temporal proximity does not establish
    // legal identity, and the total-return series remains withheld below.
    const candidateCombinedFactor=priceAdjustmentComponents.reduce(
     (factor,item)=>factor*item.ratio,share.ratio
    );
    const shareCountIncreasePercent=Number.isFinite(share.oldShares)&&share.oldShares>0&&
     Number.isFinite(share.newShares)?(share.newShares/share.oldShares-1)*100:null;
    const extended=matches.filter(price=>dayDistance(price.date,share.date)>windowDays);
    overlaps.push({
     ...(extended.length?{observedWindow:{...shareWindow,matchingPriceAdjustments:extended.map(price=>price.date),status:'OBSERVED_GAP_ONLY_NOT_LEGAL_IDENTITY'}}:{}),
     shareDate:share.date,matchingPriceAdjustments:matches.map(x=>x.date),
     matchCount:matches.length,method:'UNRESOLVED_OVERLAP_RETAIN_ALL_EVENTS_CODAL_REQUIRED',
     shareRatio:share.ratio,shareCountIncreasePercent,priceAdjustmentComponents,
     candidateCombinedFactor:Number.isFinite(candidateCombinedFactor)?candidateCombinedFactor:null,
     resolutionStatus:'UNRESOLVED_TEMPORAL_PROXIMITY_ONLY',
     legalIdentityStatus:'REQUIRES_ORIGINAL_CODAL'
    });
   }
  }
  const events=[...priceEvents,...shareEvents].sort((a,b)=>a.date.localeCompare(b.date)||
   String(a.source).localeCompare(String(b.source)));
  return {events,overlaps};
 }
 function adjustRows(raw,events){
  return raw.map(row=>{
   let factor=1;
   for(const event of events)if(event.date>row.date)factor*=event.ratio;
   return {date:row.date,close:roundHalfEven2(row.close*factor)};
  });
 }
 function compareRawRows(a,b){
  if(a.length!==b.length)return {ok:false,reason:'RAW_MODE_COVERAGE_MISMATCH'};
  for(let i=0;i<a.length;i++)if(a[i].date!==b[i].date||a[i].close!==b[i].close)
   return {ok:false,reason:'RAW_MODE_VALUE_OR_DATE_MISMATCH',date:a[i].date};
  return {ok:true};
 }
 async function sha256(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  if(globalThis.crypto?.subtle){
   const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
   return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  }
  if(typeof require==='function')return require('node:crypto').createHash('sha256').update(bytes).digest('hex');
  return null;
 }
 async function getJson(fetchImpl,url,timeoutMs=12000){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(url,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
    signal:controller.signal,headers:{Accept:'application/json'}});
   if(!response?.ok)throw Error('TSETMC_HTTP_'+String(response?.status??'UNKNOWN'));
   if(!/json/i.test(response.headers?.get?.('content-type')||''))throw Error('TSETMC_NON_JSON_RESPONSE');
   if(!identityApi)throw Error('TSETMC_EXACT_IDENTITY_PARSER_UNAVAILABLE');
   return await identityApi.readJsonResponse(response);
  }finally{clearTimeout(timer);}
 }
 async function fetchSymbol({symbol,fetchImpl=globalThis.fetch}={}){
  if(typeof fetchImpl!=='function')throw Error('FETCH_UNAVAILABLE');
  if(!clean(symbol)||clean(symbol).length>80)throw Error('INVALID_SYMBOL');
  const search=await getJson(fetchImpl,API+'/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol));
  if(!Array.isArray(search?.instrumentSearch))throw Error('INSTRUMENT_SEARCH_SHAPE_INVALID');
  const matches=search.instrumentSearch.filter(x=>clean(x?.lVal18AFC)===clean(symbol));
  if(matches.length!==1)throw Error(matches.length?'TSETMC_SYMBOL_AMBIGUOUS':'TSETMC_SYMBOL_NOT_FOUND');
  const insCode=exactCode(matches[0].insCode);
  if(!insCode)throw Error('TSETMC_INSTRUMENT_CODE_INVALID');
  const [rawPayload,priceAdjustPayload,shareChangePayload]=await Promise.all([
   getJson(fetchImpl,API+'/ClosingPrice/GetClosingPriceDailyList/'+insCode+'/0'),
   getJson(fetchImpl,API+'/ClosingPrice/GetPriceAdjustList/'+insCode),
   getJson(fetchImpl,API+'/Instrument/GetInstrumentShareChange/'+insCode)
  ]);
  const raw=normalizeRaw(rawPayload?.closingPriceDaily,insCode);
  const priceEvents=normalizePriceAdjustments(priceAdjustPayload?.priceAdjust,insCode);
  const shareEvents=normalizeShareChanges(shareChangePayload?.instrumentShareChange,insCode);
  const firstDate=raw[0].date,lastDate=raw.at(-1).date;
  if([...priceEvents,...shareEvents].some(event=>event.date>lastDate))throw Error('CORPORATE_ACTION_AFTER_LAST_PRICE_DATE');
  const priceEventsInRange=priceEvents.filter(event=>event.date>=firstDate);
  const shareEventsInRange=shareEvents.filter(event=>event.date>=firstDate);
  if(Boolean(priceEventsInRange.length)!==Boolean(shareEventsInRange.length))
   throw Error('ONE_CORPORATE_ACTION_STREAM_EMPTY_IN_RANGE');
  const boundaries=observedTradeBoundaries(rawPayload.closingPriceDaily,raw);
  const combined=combineTotalReturnEvents(priceEventsInRange,shareEventsInRange,7,boundaries);
  const mode1Candidate=adjustRows(raw,combined.events);
  const mode1Available=combined.overlaps.length===0;
  // Do not publish a numeric total-return series when the event streams may
  // describe the same legal action: applying both can double-adjust prices.
  const mode1=mode1Available?mode1Candidate:null;
  const mode2=adjustRows(raw,shareEventsInRange);
  if(!compareRawRows(raw,raw).ok||mode1Candidate.length!==raw.length||mode2.length!==raw.length)
   throw Error('THREE_MODE_COVERAGE_CHECK_FAILED');
  const fingerprint=await sha256({insCode,symbol,raw,priceEvents,shareEvents,combined:combined.events});
  return {
   symbol,marketDate:raw.at(-1).date,history:mode1||raw,priceBasisSeries:{raw,totalReturnCandidate:mode1,capitalOnlyAdjusted:mode2},
   priceBasisStatus:'THREE_MODE_FETCHED_FOR_REVIEW',
   priceBasisEvidence:{
    provider:'TSETMC public HTTPS CDN REST endpoints',
    instrument:{symbol,insCode,name:matches[0]?.lVal30??null},
    request:{startDate:START_DATE,rawMode:0,totalReturnMode:1,capitalOnlyMode:2},
    rows:{raw:raw.length,mode1:mode1?.length??0,mode2:mode2.length,firstDate,lastDate},
    events:{priceAdjustCount:priceEvents.length,shareChangeCount:shareEvents.length,
     priceAdjustInRangeCount:priceEventsInRange.length,shareChangeInRangeCount:shareEventsInRange.length,
     noEventsInRange:priceEventsInRange.length===0&&shareEventsInRange.length===0,
      totalReturnAvailable:mode1Available,totalReturnUnavailableReason:mode1Available?null:'UNRESOLVED_CORPORATE_ACTION_OVERLAP_REQUIRES_CODAL',
     combinedCount:combined.events.length,overlapCount:combined.overlaps.length,
     overlapWindowDays:7,observedBoundaryCount:boundaries.length,observedGapOverlapCount:combined.overlaps.filter(o=>o.observedWindow).length,priceAdjustments:priceEvents,shareChanges:shareEvents,
     priceAdjustmentsInRange:priceEventsInRange,shareChangesInRange:shareEventsInRange,
     combined:combined.events,overlaps:combined.overlaps},
    checks:{rawRowsValid:true,allModesShareDateCoverage:true,shareChangeDuplicatesRemoved:true},
    sha256:fingerprint,
    attestation:{codalReconciled:false,providerAuthenticated:false,priceBasisAttested:false,
     capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false},
    limitations:[
     'GetPriceAdjustList may omit some capital increases; share-change events are merged as a separate event stream.',
     'The 7-day rule and shared observed price-session gap are heuristics, not proof of legal identity or effective dates; missing observations may also create gaps.',
     'No event is independently reconciled with original CODAL documents, effective dates, or issuer share-count disclosures.',
     'TSETMC CDN access may be geo-restricted or rate-limited; HTTP errors are treated as insufficient evidence.',
     'SHA-256 identifies the received payload and does not authenticate the provider.'
    ]
   }
  };
 }
 const CODAL_EVENT_WORKER_ROOT='https://sahamban-pro-pilot.rhashemi284.workers.dev';
 const CODAL_EVENT_WORKER_PATH='/api/v1/public/codal-event-search';
 const CODAL_MIN_REQUEST_INTERVAL_MS=2200;
 function codalEventError(code,status=0,details={}){
  const error=new Error(code);error.code=code;
  if(Number.isSafeInteger(status)&&status>0)error.status=status;
  Object.assign(error,details);return error;
 }
 async function fetchCodalEventPage({symbol,pageNumber,fromDate,toDate,fetchImpl,codalApi,workerRoot=CODAL_EVENT_WORKER_ROOT}={}){
  if(typeof fetchImpl!=='function')throw codalEventError('CODAL_EVENT_FETCH_UNAVAILABLE');
  if(!codalApi||typeof codalApi.parsePayload!=='function'||typeof codalApi.review!=='function')
   throw codalEventError('CODAL_EVENT_DISCLOSURE_PARSER_UNAVAILABLE');
  const endpoint=new URL(CODAL_EVENT_WORKER_PATH,workerRoot);
  endpoint.search=new URLSearchParams({symbol:String(symbol),pageNumber:String(pageNumber),fromDate:String(fromDate),toDate:String(toDate)}).toString();
  const init={method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',headers:{Accept:'application/json'}};
  if(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function')init.signal=AbortSignal.timeout(20000);
  const response=await fetchImpl(endpoint.toString(),init);
  let envelope;
  try{envelope=await response.json();}catch(_){throw codalEventError('CODAL_EVENT_WORKER_JSON_INVALID',response.status);}
  if(!response.ok){
   const code=typeof envelope?.error==='string'&&/^[A-Z0-9_]{1,80}$/.test(envelope.error)?envelope.error:'CODAL_EVENT_WORKER_HTTP_ERROR';
   throw codalEventError(code,response.status,{
    networkCategory:typeof envelope?.networkCategory==='string'?envelope.networkCategory:null,
    networkDiagnostic:{
     networkCategory:typeof envelope?.networkCategory==='string'?envelope.networkCategory:'UNKNOWN',
     errorName:typeof envelope?.errorName==='string'?envelope.errorName:null,
     errorCode:typeof envelope?.errorCode==='string'?envelope.errorCode:null,
     causeName:typeof envelope?.causeName==='string'?envelope.causeName:null,
     causeCode:typeof envelope?.causeCode==='string'?envelope.causeCode:null
    }
   });
  }
  if(response.redirected===true||!envelope||envelope.source!=='CODAL_DIRECT'||
    envelope.directCodal!==true||envelope.originVerified!==true||envelope.fallbackUsed!==false||
    typeof envelope.raw!=='string'||typeof envelope.contentType!=='string'||typeof envelope.sourceUrl!=='string')
   throw codalEventError('CODAL_EVENT_SOURCE_NOT_DIRECT',response.status);
  let sourceUrl;
  try{sourceUrl=new URL(envelope.sourceUrl);}catch(_){}
  if(!sourceUrl||sourceUrl.protocol!=='https:'||sourceUrl.origin!=='https://search.codal.ir'||
    sourceUrl.pathname!=='/api/search/v2/q'||sourceUrl.username||sourceUrl.password||sourceUrl.port)
   throw codalEventError('CODAL_EVENT_SOURCE_URL_INVALID',response.status);
  const sourceQuery=sourceUrl.searchParams;
  const expectedQuery={Symbol:String(symbol),PageNumber:String(pageNumber),LetterType:'-1',
   Category:'-1',TracingNo:'-1',search:'true',FromDate:String(fromDate),ToDate:String(toDate)};
  if(Object.entries(expectedQuery).some(([key,value])=>
    sourceQuery.getAll(key).length!==1||sourceQuery.get(key)!==value))
   throw codalEventError('CODAL_EVENT_SOURCE_QUERY_MISMATCH',response.status);
  if(new TextEncoder().encode(envelope.raw).byteLength>2*1024*1024)
   throw codalEventError('CODAL_EVENT_RESPONSE_TOO_LARGE',response.status);
  if(!/json|xml/i.test(envelope.contentType))throw codalEventError('CODAL_EVENT_CONTENT_TYPE_INVALID',response.status);
  const body=codalApi.parsePayload(envelope.raw,envelope.contentType);
  if(!body||!Number.isSafeInteger(body.Total)||body.Total<0||!Array.isArray(body.Letters)||
    body.Letters.length>100||Number(body.Page)!==pageNumber)
   throw codalEventError('CODAL_EVENT_PAGE_SCHEMA_INVALID',response.status);
  const reviewed=codalApi.review(body,symbol);
  if(!reviewed||reviewed.status==='UNVERIFIED_SEARCH_SCHEMA'||
    !Array.isArray(reviewed.items)||!Number.isSafeInteger(reviewed.rejected)||reviewed.rejected<0)
   throw codalEventError('CODAL_EVENT_PAGE_REVIEW_INVALID',response.status);
  return {pageNumber,total:body.Total,returned:body.Letters.length,rejected:reviewed.rejected,accepted:reviewed.items};
 }
 async function searchCodalEventWindows({
  symbol,events,fetchImpl=globalThis.fetch,codalApi=globalThis.SahambanCodalV137,
  eventSearchApi=codalEventSearchApi,workerRoot=CODAL_EVENT_WORKER_ROOT,
  maxPagesPerWindow=3,minimumIntervalMs=CODAL_MIN_REQUEST_INTERVAL_MS,onProgress
 }={}){
  if(!eventSearchApi||typeof eventSearchApi.searchEventWindows!=='function')
   throw codalEventError('CODAL_EVENT_SEARCH_MODULE_UNAVAILABLE');
  if(!Array.isArray(events)||!events.length)throw codalEventError('TSETMC_CORPORATE_ACTION_EVENTS_UNAVAILABLE');
  if(typeof eventSearchApi.createMinimumIntervalGate!=='function')
   throw codalEventError('CODAL_EVENT_REQUEST_GATE_UNAVAILABLE');
  const waitForRequest=eventSearchApi.createMinimumIntervalGate({minimumIntervalMs});
  return eventSearchApi.searchEventWindows({
   symbol,events,maxPagesPerWindow,onProgress,
   fetchPage:async args=>{
    await waitForRequest();
    return fetchCodalEventPage({...args,fetchImpl,codalApi,workerRoot});
   }
  });
 }
 function mount(root){
  const button=root.document.getElementById('decisionFetchHistoryV163');
  const status=root.document.getElementById('decisionFetchStatusV163');
  if(!button||!status||button.dataset.boundV163==='1')return;
  button.dataset.boundV163='1';
  let lastQuotes=[];
  button.addEventListener('click',async()=>{
   if(button.disabled)return;
   button.disabled=true;status.textContent='در حال دریافت مستقیم تاریخچه و رویدادهای تعدیل از TSETMC؛ هنوز هیچ مبنای قیمتی تأیید نشده است.';
   try{
    const selector=root.document.getElementById('technicalSymbolV50');
    let symbols=[];
    const selected=String(selector?.value||'').trim();
    if(selected&&!/^(?:ابتدا|انتخاب|نماد|دریافت)/.test(selected))symbols=[selected];
    if(!symbols.length){
     const fallback=String(root.document.getElementById('marketSymbol')?.value||'').trim();
     if(fallback&&!/^(?:ابتدا|انتخاب|نماد|دریافت)/.test(fallback))symbols=[fallback];
    }
    symbols=[...new Set(symbols.map(x=>x.normalize('NFKC').trim()).filter(Boolean))].slice(0,20);
    if(!symbols.length)throw Error('ابتدا نمادها را در بخش تحلیل تکنیکال انتخاب کنید یا یک نماد در اتصال بورس وارد کنید.');
    const quotes=[];
    for(const symbol of symbols){
     try{quotes.push(await fetchSymbol({symbol,fetchImpl:root.fetch.bind(root)}));}
     catch(error){quotes.push({symbol,history:null,error:String(error?.message||error).slice(0,220),
      priceBasisStatus:'INSUFFICIENT_EVIDENCE',priceBasisEvidence:null});}
    }
    lastQuotes=quotes;
    root.dispatchEvent(new root.CustomEvent('sahamban:three-mode-price-history-v163',{detail:{quotes}}));
    const evidencePanel=root.document.getElementById('decisionBasisEvidenceV163');
    if(evidencePanel){
     evidencePanel.replaceChildren();
     const heading=root.document.createElement('strong');
     heading.textContent='خروجی سه‌حالته TSETMC — صرفاً برای بررسی، نه تصمیم معامله';
     evidencePanel.append(heading);
     const table=root.document.createElement('table');table.className='portfolio-v61-table';
     const headers=['نماد','وضعیت','تعداد ردیف','خام: آخرین قیمت','کل‌بازده: آخرین قیمت','سرمایه: آخرین قیمت','رویداد قیمت','تغییر سهام','هم‌پوشانی'];
     const thead=root.document.createElement('thead'),headerRow=root.document.createElement('tr');
     for(const label of headers){const th=root.document.createElement('th');th.textContent=label;headerRow.append(th);}
     thead.append(headerRow);table.append(thead);
     const tbody=root.document.createElement('tbody');
     const number=value=>Number.isFinite(Number(value))?new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(Number(value)):'—';
     for(const q of quotes){
      const raw=q.priceBasisSeries?.raw||[],total=q.priceBasisSeries?.totalReturnCandidate||[],capital=q.priceBasisSeries?.capitalOnlyAdjusted||[];
      const events=q.priceBasisEvidence?.events||{};
      const values=[q.symbol,q.priceBasisStatus==='THREE_MODE_FETCHED_FOR_REVIEW'?'دریافت برای بررسی':'نامعتبر',
       number(raw.length),number(raw.at(-1)?.close),number(total.at(-1)?.close),number(capital.at(-1)?.close),
       number(events.priceAdjustInRangeCount??events.priceAdjustCount),number(events.shareChangeInRangeCount??events.shareChangeCount),
       number(events.overlapCount)];
      const row=root.document.createElement('tr');
      for(const value of values){const td=root.document.createElement('td');td.textContent=String(value??'—');row.append(td);}
      tbody.append(row);
     }
     table.append(tbody);evidencePanel.append(table);
     const overlapText=quotes.flatMap(q=>(q.priceBasisEvidence?.events?.overlaps||[]).map(o=>q.symbol+': '+o.shareDate+' ↔ '+(o.matchingPriceAdjustments||[]).join(', '))).join('؛ ');
     if(overlapText){const note=root.document.createElement('p');note.className='small';note.textContent='هم‌پوشانی‌های نیازمند تطبیق CODAL: '+overlapText;evidencePanel.append(note);}
     const warning=root.document.createElement('p');warning.className='small';warning.textContent='فاصله هفت‌روزه و پنجره مشترک بین ردیف‌های معاملاتی مشاهده‌شده فقط نشانه احتمال هم‌پوشانی هستند، نه اثبات تاریخ قانونی. هیچ overlapی خودکار حذف نشده است. اگر حتی یک overlap حل‌نشده وجود داشته باشد، سری کل‌بازده عددی نمایش داده نمی‌شود تا از تعدیل دوگانه جلوگیری شود. تا تأیید اصل اسناد CODAL، امتیاز و سیگنال خرید/فروش مجاز نیست.';evidencePanel.append(warning);
    }
    const passed=quotes.filter(q=>q.priceBasisStatus==='THREE_MODE_FETCHED_FOR_REVIEW').length;
    const faNumber=value=>new Intl.NumberFormat('fa-IR').format(value);
    const failures=quotes.filter(q=>q.priceBasisStatus!=='THREE_MODE_FETCHED_FOR_REVIEW').map(q=>q.symbol+': '+String(q.error||'INSUFFICIENT_EVIDENCE')).join(' | ');
    const overlapCount=quotes.reduce((sum,q)=>sum+Number(q.priceBasisEvidence?.events?.overlapCount||0),0);
    const overlapNote=overlapCount?' هم‌پوشانی رویدادها: '+faNumber(overlapCount)+'؛ هیچ رویدادی خودکار حذف نشده و تطبیق CODAL لازم است.':'';
    status.textContent='دریافت سه‌حالته برای '+faNumber(passed)+' نماد از '+faNumber(quotes.length)+' نماد انجام شد. این فقط دریافت و تطبیق اولیه است؛ CODAL هنوز تطبیق مستقل نشده و تمام سیگنال‌ها مسدود هستند.'+(failures?' علت نمادهای ناموفق: '+failures:'')+overlapNote;
   }catch(error){status.textContent='دریافت تاریخچه سه‌حالته انجام نشد: '+String(error?.message||error).slice(0,300);}
   finally{button.disabled=false;}
  });
  const codalButton=root.document.getElementById('decisionCodalSearchV163');
  const codalStatus=root.document.getElementById('decisionCodalStatusV163');
  const codalResults=root.document.getElementById('decisionCodalResultsV163');
  if(codalButton&&codalStatus&&codalResults&&codalButton.dataset.boundV163!=='1'){
   codalButton.dataset.boundV163='1';
   codalButton.addEventListener('click',async()=>{
    if(codalButton.disabled)return;
    codalButton.disabled=true;codalResults.replaceChildren();
    codalStatus.textContent='در حال آماده‌سازی جست‌وجوی رویدادمحور CODAL...';
    try{
     const selector=root.document.getElementById('technicalSymbolV50');
     let symbol=String(selector?.value||'').trim();
     if(!symbol||/^(?:ابتدا|انتخاب|نماد|دریافت)/.test(symbol))
      symbol=String(root.document.getElementById('marketSymbol')?.value||'').trim();
     if(!symbol)throw Error('CODAL_SYMBOL_NOT_SELECTED');
     const quote=lastQuotes.find(q=>clean(q.symbol)===clean(symbol));
     if(!quote||quote.priceBasisStatus!=='THREE_MODE_FETCHED_FOR_REVIEW')
      throw Error('ابتدا تاریخچه سه‌حالته همین نماد را دریافت کنید؛ جست‌وجوی رویدادها بدون تاریخچه نماد انجام نمی‌شود.');
     const events=quote.priceBasisEvidence?.events||{};
     const eventRows=[
      ...(events.priceAdjustmentsInRange||[]).map(item=>({eventId:'TSETMC_PRICE_ADJUST_LIST:'+item.date,date:item.date,source:'TSETMC_PRICE_ADJUST_LIST'})),
      ...(events.shareChangesInRange||[]).map(item=>({eventId:'TSETMC_INSTRUMENT_SHARE_CHANGE:'+item.date,date:item.date,source:'TSETMC_INSTRUMENT_SHARE_CHANGE'}))
     ];
     if(!eventRows.length)throw Error('برای این نماد در بازه تاریخچه، رویداد شرکتی قابل جست‌وجو وجود ندارد.');
     const codalApi=root.SahambanCodalV137,eventSearchApi=codalEventSearchApi;
     if(!codalApi||typeof codalApi.parsePayload!=='function'||typeof codalApi.review!=='function')
      throw Error('CODAL_DISCLOSURE_MODULE_UNAVAILABLE');
     if(!eventSearchApi||typeof eventSearchApi.searchEventWindows!=='function')
      throw Error('CODAL_EVENT_SEARCH_MODULE_UNAVAILABLE');
     const fetchImpl=root.fetch.bind(root);
     const [directSettled,mirrorSettled]=await Promise.allSettled([
      searchCodalEventWindows({
       symbol,events:eventRows,fetchImpl,codalApi,eventSearchApi,
       onProgress:progress=>{
        const ordinal=progress.completedWindowCount+(progress.phase==='started'?1:0);
        const date=progress.window?.eventDate||'';
        codalStatus.textContent=progress.phase==='started'
         ?'CODAL مستقیم: پنجره '+ordinal+' از '+progress.eventWindowCount+'؛ تاریخ '+date+'...'
         :'CODAL مستقیم: پنجره '+progress.completedWindowCount+' از '+progress.eventWindowCount+' بررسی شد.';
       }
      }),
      eventSearchApi.searchMirrorEventWindows({
       symbol,events:eventRows,fetchImpl,
       onProgress:progress=>{
        if(progress.phase==='instrument-search')codalStatus.textContent='در حال دریافت فراداده مستقل از آینه TSETMC...';
        if(progress.phase==='prepared-data')codalStatus.textContent='در حال تطبیق فراداده آینه TSETMC با پنجره‌های رویداد...';
       }
      })
     ]);
     const directResult=directSettled.status==='fulfilled'?directSettled.value:null;
     const mirrorResult=mirrorSettled.status==='fulfilled'?mirrorSettled.value:null;
     const directError=directSettled.status==='rejected'?String(directSettled.reason?.code||directSettled.reason?.message||directSettled.reason):null;
     const mirrorError=mirrorSettled.status==='rejected'?String(mirrorSettled.reason?.code||mirrorSettled.reason?.message||mirrorSettled.reason):null;
     const faCount=value=>new Intl.NumberFormat('fa-IR').format(value);
     const directCompleted=directResult?directResult.eventWindows.filter(item=>item.complete===true).length:0;
     const directTotal=directResult?.eventWindowCount??eventRows.length;
     const directCandidates=directResult?.eventCandidates||[];
     const directHeading=root.document.createElement('h4');
     directHeading.textContent='۱) جست‌وجوی مستقیم CODAL';
     codalResults.append(directHeading);
     const directSummary=root.document.createElement('p');
     directSummary.textContent=directResult
      ?'منبع: '+(directResult.directCodal===true&&directResult.originVerified===true?'CODAL مستقیم و منشأ پاسخ تأییدشده':'پاسخ مستقیم CODAL تأیید نشد')+
       '؛ پنجره کامل: '+faCount(directCompleted)+' از '+faCount(directTotal)+
       '؛ نامزد metadata: '+faCount(directCandidates.length)+'.'
      :'جست‌وجوی مستقیم انجام نشد: '+String(directError||'UNKNOWN').slice(0,180);
     codalResults.append(directSummary);
     if(directResult?.eventWindows.length){
      const list=root.document.createElement('ul');
      for(const windowResult of directResult.eventWindows){
       const li=root.document.createElement('li');
       li.textContent=windowResult.eventDate+' — '+windowResult.status+
        ' — صفحات: '+windowResult.pagesFetched+'/'+(windowResult.pageCount??'نامشخص')+
        ' — نامزد: '+windowResult.candidateCount+(windowResult.error?' — خطا: '+windowResult.error:'');
       list.append(li);
      }
      codalResults.append(list);
     }
     if(directCandidates.length){
      const heading=root.document.createElement('p');heading.textContent='نامزدهای metadata مستقیم CODAL (انتساب زمانی، نه تطبیق حقوقی):';codalResults.append(heading);
      const list=root.document.createElement('ul');
      for(const item of directCandidates.slice(0,100)){
       const li=root.document.createElement('li'),label=root.document.createElement('span');
       const faTracing=String(item.tracingNo).replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
       label.textContent=String(item.published||'')+' — '+String(item.title||'')+' — شناسه رهگیری '+faTracing;
       li.append(label);
       if(item.originalUrl){
        const link=root.document.createElement('a');link.href=item.originalUrl;link.target='_blank';
        link.rel='noopener noreferrer';link.textContent=' مشاهده اطلاعیه رسمی';li.append(link);
        if(root.SahambanCodalIntakeV138?.select){
         const choose=root.document.createElement('button');choose.type='button';choose.className='secondary';
         choose.textContent='انتخاب برای بررسی اصل سند';
         choose.addEventListener('click',()=>{
          const selected=root.SahambanCodalIntakeV138.select({...item,symbol,published:item.published});
          if(selected)root.location.hash='codalOriginalV138';
         });
         li.append(choose);
        }
       }
       list.append(li);
      }
      codalResults.append(list);
     }
     const mirrorHeading=root.document.createElement('h4');
     mirrorHeading.textContent='۲) کشف تاریخی از آینه TSETMC (منبع غیرمستقیم)';
     codalResults.append(mirrorHeading);
     if(mirrorResult){
      const mirrorSummary=root.document.createElement('p');
      const mirrorWindows=mirrorResult.eventWindows.filter(item=>item.candidateCount>0).length;
      mirrorSummary.textContent='منبع: TSETMC_CODAL_MIRROR، نه CODAL مستقیم؛ ردیف‌های آماده‌سازی: '+
       faCount(mirrorResult.preparedDataRows)+'؛ ردیف‌های دقیق نماد: '+faCount(mirrorResult.exactIssuerRows)+
       '؛ پنجره دارای نامزد: '+faCount(mirrorWindows)+' از '+faCount(mirrorResult.eventWindowCount)+
       '؛ نامزد یکتای رهگیری: '+faCount(mirrorResult.eventCandidateCount)+
       '؛ منشأ رسمی تأیید نشده است.';
      codalResults.append(mirrorSummary);
      const windowList=root.document.createElement('ul');
      for(const windowResult of mirrorResult.eventWindows){
       const li=root.document.createElement('li');
       li.textContent=windowResult.eventDate+' — '+windowResult.status+
        ' — نامزد یکتا: '+windowResult.candidateCount+(windowResult.truncated?' — فهرست محدود شده':'');
       windowList.append(li);
      }
      codalResults.append(windowList);
      if(mirrorResult.eventCandidates.length){
       const candidateHeading=root.document.createElement('p');
       candidateHeading.textContent='نامزدهای آینه TSETMC؛ فقط تطبیق عنوان و بازه زمانی:';
       codalResults.append(candidateHeading);
       const list=root.document.createElement('ul');
       for(const item of mirrorResult.eventCandidates.slice(0,100)){
        const li=root.document.createElement('li'),label=root.document.createElement('span');
        const faTracing=String(item.tracingNo).replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
        const linkedDates=(item.candidateWindowIds||[]).map(id=>String(id).split(':').at(-1)).join('، ')||'نامشخص';
        label.textContent=String(item.published||'')+' — '+String(item.title||'')+
         ' — شناسه رهگیری '+faTracing+' — فاصله تا رویداد: '+faCount(item.candidateDistanceDays)+' روز'+
         ' — پنجره‌های مرتبط: '+linkedDates+' — PDF در metadata: '+(item.hasPdf?'بله':'خیر')+
         ' — انتساب حقوقی تأیید نشده است.';
        li.append(label);
        if(root.SahambanCodalIntakeV138?.select){
         const choose=root.document.createElement('button');choose.type='button';choose.className='secondary';
         choose.textContent='انتخاب برای بررسی محلی فایل';
         choose.addEventListener('click',()=>{
          const selected=root.SahambanCodalIntakeV138.select({...item,symbol,metadataSource:'TSETMC_CODAL_MIRROR'});
          if(selected)root.location.hash='codalOriginalV138';
         });
         li.append(choose);
        }
        list.append(li);
       }
       codalResults.append(list);
      }
     }else{
      const mirrorUnavailable=root.document.createElement('p');
      mirrorUnavailable.textContent='آینه TSETMC در این اجرا در دسترس نبود: '+String(mirrorError||'UNKNOWN').slice(0,180);
      codalResults.append(mirrorUnavailable);
     }
     const warning=root.document.createElement('p');warning.className='small';
     warning.textContent='مرز منشأ حفظ شده است: CODAL مستقیم و آینه TSETMC دو منبع جدا هستند و نتایج آن‌ها با هم ادغام یا به CODAL منتسب نمی‌شوند. metadata آینه، اصل فایل، محتوای حقوقی، تاریخ اثر، نسبت مالی یا اصالت سند را ثابت نمی‌کند. برای هر نامزد آینه‌ای، فایل باید جداگانه از CODAL دریافت و مستقل بازبینی شود؛ SHA-256 به‌تنهایی اصالت را ثابت نمی‌کند. تا امضای attestation معتبر، تعدیل قیمت و سیگنال خرید/فروش مسدود می‌ماند.';
     codalResults.append(warning);
     const mirrorCount=mirrorResult?.eventCandidateCount??0;
     codalStatus.textContent='جست‌وجوی رویدادمحور تمام شد: CODAL مستقیم '+faCount(directCompleted)+'/'+faCount(directTotal)+
      ' پنجره کامل؛ آینه TSETMC '+faCount(mirrorCount)+' نامزد یکتا. گیت اصالت اسناد و سیگنال بسته است.';
    }catch(error){
     const code=String(error?.code||error?.message||error).slice(0,250);
     codalStatus.textContent='جست‌وجوی رویدادمحور CODAL انجام نشد: '+code+'؛ هیچ fallback آینه‌ای به‌عنوان CODAL مستقیم پذیرفته نشد.';
    }finally{codalButton.disabled=false;}
   });
  }
 }
 return Object.freeze({fetchSymbol,normalizeRaw,normalizePriceAdjustments,normalizeShareChanges,
  combineTotalReturnEvents,observedTradeBoundaries,adjustRows,compareRawRows,dayDistance,fetchCodalEventPage,searchCodalEventWindows,searchMirrorEventWindows:codalEventSearchApi?.searchMirrorEventWindows,mount,constants:Object.freeze({API,START_DATE,CODAL_EVENT_WORKER_ROOT,CODAL_EVENT_WORKER_PATH,CODAL_MIN_REQUEST_INTERVAL_MS})});
});
