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
   if(item?.insCode!==undefined&&String(item.insCode)!==insCode)throw Error('RAW_HISTORY_INSCODE_MISMATCH');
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
   if(item?.insCode!==undefined&&String(item.insCode)!==insCode)throw Error('PRICE_ADJUSTMENT_INSCODE_MISMATCH');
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
   if(item?.insCode!==undefined&&String(item.insCode)!==insCode)throw Error('SHARE_CHANGE_INSCODE_MISMATCH');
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
 function combineTotalReturnEvents(priceEvents,shareEvents,windowDays=7){
  const overlaps=[];
  for(const share of shareEvents){
   const matches=priceEvents.filter(price=>dayDistance(price.date,share.date)<=windowDays);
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
    overlaps.push({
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
   return await response.json();
  }finally{clearTimeout(timer);}
 }
 async function fetchSymbol({symbol,fetchImpl=globalThis.fetch}={}){
  if(typeof fetchImpl!=='function')throw Error('FETCH_UNAVAILABLE');
  if(!clean(symbol)||clean(symbol).length>80)throw Error('INVALID_SYMBOL');
  const search=await getJson(fetchImpl,API+'/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol));
  if(!Array.isArray(search?.instrumentSearch))throw Error('INSTRUMENT_SEARCH_SHAPE_INVALID');
  const matches=search.instrumentSearch.filter(x=>clean(x?.lVal18AFC)===clean(symbol)&&/^\d{8,25}$/.test(String(x?.insCode??'')));
  if(matches.length!==1)throw Error(matches.length?'TSETMC_SYMBOL_AMBIGUOUS':'TSETMC_SYMBOL_NOT_FOUND');
  const insCode=String(matches[0].insCode);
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
  const combined=combineTotalReturnEvents(priceEventsInRange,shareEventsInRange,7);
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
     overlapWindowDays:7,priceAdjustments:priceEvents,shareChanges:shareEvents,
     priceAdjustmentsInRange:priceEventsInRange,shareChangesInRange:shareEventsInRange,
     combined:combined.events,overlaps:combined.overlaps},
    checks:{rawRowsValid:true,allModesShareDateCoverage:true,shareChangeDuplicatesRemoved:true},
    sha256:fingerprint,
    attestation:{codalReconciled:false,providerAuthenticated:false,priceBasisAttested:false,
     capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false},
    limitations:[
     'GetPriceAdjustList may omit some capital increases; share-change events are merged as a separate event stream.',
     'The 7-day overlap rule is a heuristic and is not proof that two TSETMC records refer to the same legal corporate action.',
     'No event is independently reconciled with original CODAL documents, effective dates, or issuer share-count disclosures.',
     'TSETMC CDN access may be geo-restricted or rate-limited; HTTP errors are treated as insufficient evidence.',
     'SHA-256 identifies the received payload and does not authenticate the provider.'
    ]
   }
  };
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
     const warning=root.document.createElement('p');warning.className='small';warning.textContent='هیچ overlapی خودکار حذف نشده است. اگر حتی یک overlap حل‌نشده وجود داشته باشد، سری کل‌بازده عددی نمایش داده نمی‌شود تا از تعدیل دوگانه جلوگیری شود. تا تأیید اصل اسناد CODAL، امتیاز و سیگنال خرید/فروش مجاز نیست.';evidencePanel.append(warning);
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
    codalButton.disabled=true;codalStatus.textContent='در حال جست‌وجوی metadata اطلاعیه‌ها از مسیر CODAL...';
    try{
     const selector=root.document.getElementById('technicalSymbolV50');
     let symbol=String(selector?.value||'').trim();
     if(!symbol||/^(?:ابتدا|انتخاب|نماد|دریافت)/.test(symbol))
      symbol=String(root.document.getElementById('marketSymbol')?.value||'').trim();
     if(!symbol)throw Error('CODAL_SYMBOL_NOT_SELECTED');
     const codalApi=root.SahambanCodalV137;
     if(!codalApi||typeof codalApi.search!=='function')throw Error('CODAL_DISCLOSURE_MODULE_UNAVAILABLE');
     const result=await codalApi.search(symbol,{timeoutMs:30000});
     const events=lastQuotes.find(q=>clean(q.symbol)===clean(symbol))?.priceBasisEvidence?.events;
     const eventDates=[...(events?.priceAdjustmentsInRange||[]),...(events?.shareChangesInRange||[])].map(x=>x.date);
     const jalaliFormat=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'});
     const toGregorian=jalali=>{
      const dateText=String(jalali||'').trim().split(/\s+/)[0].replaceAll('/','-');
       const parts=dateText.split('-');
       if(parts.length!==3||!/^1[34]\d{2}$/.test(parts[0])||!/^\d{1,2}$/.test(parts[1])||!/^\d{1,2}$/.test(parts[2]))return null;
       const year=Number(parts[0]),month=Number(parts[1]),day=Number(parts[2]);
      if(month<1||month>12||day<1||day>(month<=6?31:month===12?30:30))return null;
      const offset=(month<=6?(month-1)*31:6*31+(month-7)*30)+(day-1);
      const start=Date.UTC(year+621,2,20);
      for(let delta=-2;delta<=2;delta++){
       const date=new Date(start+(offset+delta)*86400000);
       const parts=Object.fromEntries(jalaliFormat.formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
       if(parts.year===String(year)&&Number(parts.month)===month&&Number(parts.day)===day)
        return date.toISOString().slice(0,10).replaceAll('-','');
      }
      return null;
     };
     const matches=(result.items||[]).filter(item=>{
      if(!/مجمع|افزایش سرمایه|سود نقدی|تصمیمات|تقسیم سود/.test(String(item.title||'')))return false;
      const published=toGregorian(item.published);
      return published&&(!eventDates.length||eventDates.some(date=>dayDistance(date,published)<=14));
     });
     codalResults.replaceChildren();
     const summary=root.document.createElement('p');
     const direct=result.directCodal===true&&result.originVerified===true;
     summary.textContent='منبع metadata: '+(direct?'CODAL مستقیم، منشأ metadata تأییدشده':'آینه/منبع جایگزین؛ منشأ metadata تأیید نشده')+'؛ تعداد نتایج نامزد نزدیک رویدادها: '+new Intl.NumberFormat('fa-IR').format(matches.length)+'.';
     codalResults.append(summary);
     if(matches.length){
      const list=root.document.createElement('ul');
      for(const item of matches.slice(0,30)){
       const li=root.document.createElement('li');
       const label=root.document.createElement('span');
       label.textContent=String(item.published||'')+' — '+String(item.title||'')+' — شناسه رهگیری '+String(item.tracingNo||'');
       li.append(label);
       if(item.originalUrl&&(()=>{try{const u=new URL(item.originalUrl);return u.protocol==='https:'&&(u.hostname==='codal.ir'||u.hostname.endsWith('.codal.ir'));}catch{return false;}})()){
        const link=root.document.createElement('a');link.href=item.originalUrl;link.target='_blank';link.rel='noopener noreferrer';
        link.textContent=' مشاهده اطلاعیه اصلی';li.append(link);
       }
       list.append(li);
      }
      codalResults.append(list);
     }else{
      const empty=root.document.createElement('p');
      empty.textContent='در صفحه نتایج برگشتی، اطلاعیه مرتبطی در بازه رویدادها پیدا نشد؛ این به معنی نبود اطلاعیه در CODAL نیست.';
      codalResults.append(empty);
     }
     const warning=root.document.createElement('p');warning.className='small';
     warning.textContent='این خروجی فقط metadata جست‌وجو است؛ حتی منبع مستقیم CODAL جای دریافت و بررسی فایل اصلی، hash سند، صفحه/ردیف و تطبیق عددی را نمی‌گیرد. گیت سیگنال بسته می‌ماند.';
     codalResults.append(warning);
     codalStatus.textContent='جست‌وجوی CODAL تمام شد؛ '+new Intl.NumberFormat('fa-IR').format(matches.length)+' نامزد برای بررسی پیدا شد.';
    }catch(error){codalStatus.textContent='جست‌وجوی CODAL کامل نشد: '+String(error?.message||error).slice(0,250);}
    finally{codalButton.disabled=false;}
   });
  }
 }
 return Object.freeze({fetchSymbol,normalizeRaw,normalizePriceAdjustments,normalizeShareChanges,
  combineTotalReturnEvents,adjustRows,compareRawRows,dayDistance,mount,constants:Object.freeze({API,START_DATE})});
});
