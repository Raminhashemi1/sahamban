'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const live=require('../decision-support-tsetmc-live-v163.js');
const codal=require('../codal-disclosure-v137.js');
const eventSearch=require('../module-3-codal-event-search-v165.js');

const symbol='فولاد',insCode='12345678901234567';
const raw=[
 {insCode,dEven:20200102,pClosing:1000},
 {insCode,dEven:20200103,pClosing:1010},
 {insCode,dEven:20200104,pClosing:1020}
];
const priceAdjust=[
 {insCode,dEven:20200104,pClosing:900,pClosingNotAdjusted:1000}
];
const shareChanges=[
 {insCode,dEven:20200104,numberOfShareOld:1000,numberOfShareNew:2000},
 {insCode,dEven:20200104,numberOfShareOld:1000,numberOfShareNew:2000}
];
function fixture({ambiguous=false,rawMismatch=false,invalidShare=false,conflictingAdjust=false}={}){
 const calls=[];
 const fetchImpl=async url=>{
  calls.push(url);
  let body;
  if(url.includes('/Instrument/GetInstrumentSearch/'))body={instrumentSearch:[
   {insCode,lVal18AFC:symbol,lVal30:'Synthetic issuer'},
   ...(ambiguous?[{insCode:'12345678901234568',lVal18AFC:symbol,lVal30:'Duplicate'}]:[])
  ]};
  else if(url.includes('/GetClosingPriceDailyList/'))body={closingPriceDaily:
   rawMismatch?raw.map((x,i)=>i===1?{...x,pClosing:9999}:x):raw};
  else if(url.includes('/GetPriceAdjustList/'))body={priceAdjust:[
   ...priceAdjust,...(conflictingAdjust?[{...priceAdjust[0],pClosing:800}]:[])
  ]};
  else if(url.includes('/GetInstrumentShareChange/'))body={instrumentShareChange:
   invalidShare?[{insCode,dEven:20200103,numberOfShareOld:1,numberOfShareNew:1000}]:shareChanges};
  else throw Error('unexpected URL '+url);
  return {ok:true,status:200,headers:{get:()=> 'application/json'},async json(){return body;}};
 };
 return {fetchImpl,calls};
}
test('direct HTTPS bridge with unresolved overlap retains raw/capital series and withholds total-return',async()=>{
 const f=fixture(),q=await live.fetchSymbol({symbol,fetchImpl:f.fetchImpl});
 assert.equal(q.priceBasisStatus,'THREE_MODE_FETCHED_FOR_REVIEW');
 assert.deepEqual(q.history.map(x=>x.close),[1000,1010,1020]);
 assert.equal(q.priceBasisEvidence.events.totalReturnAvailable,false);
 assert.equal(q.priceBasisSeries.totalReturnCandidate,null);
 assert.equal(q.priceBasisEvidence.rows.mode1,0);
 assert.deepEqual(q.priceBasisSeries.raw.map(x=>x.close),[1000,1010,1020]);
 assert.deepEqual(q.priceBasisSeries.capitalOnlyAdjusted.map(x=>x.close),[500,505,1020]);
 assert.equal(q.priceBasisEvidence.events.combined.length,2);
 assert.deepEqual(q.priceBasisEvidence.instrument,{symbol,insCode,name:'Synthetic issuer'});
 assert.equal(q.priceBasisEvidence.events.priceAdjustCount,1);
 assert.equal(q.priceBasisEvidence.events.shareChangeCount,1);
 assert.equal(q.priceBasisEvidence.events.combinedCount,2);
 assert.equal(q.priceBasisEvidence.events.overlapCount,1);
 assert.equal(q.priceBasisEvidence.events.overlapWindowDays,7);
 assert.equal(q.priceBasisEvidence.events.priceAdjustments.length,1);
 assert.equal(q.priceBasisEvidence.events.shareChanges.length,1);
 assert.equal(q.priceBasisEvidence.events.combined.length,2);
 assert.deepEqual(q.priceBasisEvidence.events.overlaps,[{shareDate:'20200104',matchingPriceAdjustments:['20200104'],matchCount:1,method:'UNRESOLVED_OVERLAP_RETAIN_ALL_EVENTS_CODAL_REQUIRED',shareRatio:0.5,shareCountIncreasePercent:100,priceAdjustmentComponents:[{date:'20200104',ratio:0.9,distanceDays:0}],candidateCombinedFactor:0.45,resolutionStatus:'UNRESOLVED_TEMPORAL_PROXIMITY_ONLY',legalIdentityStatus:'REQUIRES_ORIGINAL_CODAL'}]);
 assert.equal(q.priceBasisEvidence.attestation.codalReconciled,false);
 assert.equal(q.priceBasisEvidence.attestation.tradingSignalsEnabled,false);
 assert.equal(f.calls.length,4);
 assert.ok(f.calls.every(url=>url.startsWith('https://cdn.tsetmc.com/api/')));
});
test('unambiguous event streams produce a review-only total-return candidate without enabling signals',async()=>{
 const rawRows=Array.from({length:15},(_,i)=>({insCode,dEven:Number('202001'+String(i+1).padStart(2,'0')),pClosing:1000+i*10}));
 const fetchImpl=async url=>{
  let body;
  if(url.includes('/Instrument/GetInstrumentSearch/'))body={instrumentSearch:[{insCode,lVal18AFC:symbol,lVal30:'Synthetic issuer'}]};
  else if(url.includes('/GetClosingPriceDailyList/'))body={closingPriceDaily:rawRows};
  else if(url.includes('/GetPriceAdjustList/'))body={priceAdjust:[{insCode,dEven:20200105,pClosing:900,pClosingNotAdjusted:1000}]};
  else if(url.includes('/GetInstrumentShareChange/'))body={instrumentShareChange:[{insCode,dEven:20200114,numberOfShareOld:1000,numberOfShareNew:2000}]};
  else throw Error('unexpected URL '+url);
  return {ok:true,status:200,headers:{get:()=> 'application/json'},async json(){return body;}};
 };
 const q=await live.fetchSymbol({symbol,fetchImpl});
 assert.equal(q.priceBasisEvidence.events.overlapCount,0);
 assert.equal(q.priceBasisEvidence.events.totalReturnAvailable,true);
 assert.equal(q.priceBasisSeries.totalReturnCandidate.length,15);
 assert.equal(q.priceBasisEvidence.rows.mode1,15);
 assert.equal(q.history[0].close,450);
 assert.equal(q.history[4].close,520);
 assert.equal(q.history[13].close,1130);
 assert.equal(q.priceBasisSeries.capitalOnlyAdjusted[0].close,500);
 assert.equal(q.priceBasisEvidence.attestation.priceBasisAttested,false);
 assert.equal(q.priceBasisEvidence.attestation.tradingSignalsEnabled,false);
});
test('capital-only series uses share-change ratios',()=>{
 const rawRows=[{date:'20200102',close:1000},{date:'20200103',close:1010},{date:'20200104',close:1020}];
 const shares=live.normalizeShareChanges(shareChanges,insCode);
 assert.deepEqual(live.adjustRows(rawRows,shares).map(x=>x.close),[500,505,1020]);
});

test('Folad Mordad 1401 overlap exposes dividend and share-count factors but keeps total-return withheld',async()=>{
 const rawRows=[
  {insCode,dEven:20220803,pClosing:11170},
  {insCode,dEven:20220806,pClosing:9470},
  {insCode,dEven:20220809,pClosing:5460},
  {insCode,dEven:20220810,pClosing:5520}
 ];
 const fetchImpl=async url=>{
  let body;
  if(url.includes('/Instrument/GetInstrumentSearch/'))body={instrumentSearch:[{insCode,lVal18AFC:symbol,lVal30:'Synthetic issuer'}]};
  else if(url.includes('/GetClosingPriceDailyList/'))body={closingPriceDaily:rawRows};
  else if(url.includes('/GetPriceAdjustList/'))body={priceAdjust:[{
   insCode,dEven:20220803,pClosing:9470,pClosingNotAdjusted:11170
  }]};
  else if(url.includes('/GetInstrumentShareChange/'))body={instrumentShareChange:[{
   insCode,dEven:20220809,numberOfShareOld:293000000000,numberOfShareNew:530000000000
  }]};
  else throw Error('unexpected URL '+url);
  return {ok:true,status:200,headers:{get:()=> 'application/json'},async json(){return body;}};
 };
 const q=await live.fetchSymbol({symbol,fetchImpl});
 const events=q.priceBasisEvidence.events;
 assert.equal(events.overlapCount,1);
 assert.equal(events.totalReturnAvailable,false);
 assert.equal(q.priceBasisSeries.totalReturnCandidate,null);
 assert.equal(events.overlaps[0].shareDate,'20220809');
 assert.deepEqual(events.overlaps[0].matchingPriceAdjustments,['20220803']);
 assert.equal(events.overlaps[0].priceAdjustmentComponents[0].distanceDays,6);
 assert.ok(Math.abs(events.overlaps[0].shareRatio-(293/530))<1e-12);
 assert.ok(Math.abs(events.overlaps[0].shareCountIncreasePercent-80.88737201365188)<1e-9);
 assert.ok(Math.abs(events.overlaps[0].priceAdjustmentComponents[0].ratio-(9470/11170))<1e-12);
 assert.ok(Math.abs(events.overlaps[0].candidateCombinedFactor-((9470/11170)*(293/530)))<1e-12);
 assert.equal(events.overlaps[0].resolutionStatus,'UNRESOLVED_TEMPORAL_PROXIMITY_ONLY');
 assert.equal(events.overlaps[0].legalIdentityStatus,'REQUIRES_ORIGINAL_CODAL');
 assert.equal(events.method,undefined);
});

test('ambiguous instrument search is rejected before fetching any histories',async()=>{
 const f=fixture({ambiguous:true});
 await assert.rejects(()=>live.fetchSymbol({symbol,fetchImpl:f.fetchImpl}),/TSETMC_SYMBOL_AMBIGUOUS/);
 assert.equal(f.calls.length,1);
});
test('conflicting price adjustments on the same date fail closed',async()=>{
 const f=fixture({conflictingAdjust:true});
 await assert.rejects(()=>live.fetchSymbol({symbol,fetchImpl:f.fetchImpl}),/CONFLICTING_PRICE_ADJUSTMENTS_SAME_DATE/);
});
test('placeholder share counts fail closed instead of creating extreme adjustment factors',async()=>{
 const f=fixture({invalidShare:true});
 await assert.rejects(()=>live.fetchSymbol({symbol,fetchImpl:f.fetchImpl}),/INVALID_OR_PLACEHOLDER_SHARE_CHANGE/);
});
test('ambiguous multi-event overlap within seven days is retained for CODAL review',()=>{
 const priceEvents=[
  {date:'20200102',ratio:0.9,source:'TSETMC_PRICE_ADJUST_LIST'},
  {date:'20200104',ratio:0.8,source:'TSETMC_PRICE_ADJUST_LIST'}
 ];
 const shareEvents=[{date:'20200103',ratio:0.5,oldShares:1000,newShares:2000,source:'TSETMC_INSTRUMENT_SHARE_CHANGE'}];
 const result=live.combineTotalReturnEvents(priceEvents,shareEvents,7);
 assert.equal(result.events.length,3);
 assert.equal(result.overlaps.length,1);
 assert.equal(result.overlaps[0].matchCount,2);
 assert.equal(result.overlaps[0].method,'UNRESOLVED_OVERLAP_RETAIN_ALL_EVENTS_CODAL_REQUIRED');
});
test('share changes reject coerced, fractional and unsafe counts in both fields',()=>{
 const base={insCode,dEven:20200104,numberOfShareOld:1000,numberOfShareNew:2000};
 for(const field of ['numberOfShareOld','numberOfShareNew']){
  for(const value of ['2000',2000.5,Number.MAX_SAFE_INTEGER+1,null,true,Infinity,NaN,999]){
   assert.throws(()=>live.normalizeShareChanges([{...base,[field]:value}],insCode),/INVALID_OR_PLACEHOLDER_SHARE_CHANGE/);
  }
 }
 assert.equal(live.normalizeShareChanges([base],insCode)[0].ratio,0.5);
 assert.equal(live.normalizeShareChanges([{...base,numberOfShareOld:2000}],insCode).length,0);
});

test('share-change duplicate tuples are removed and raw history validation is strict',()=>{
 const unique=live.normalizeShareChanges(shareChanges,insCode);
 assert.equal(unique.length,1);
 assert.throws(()=>live.normalizeRaw([{insCode,dEven:20200102,pClosing:0}],insCode),/RAW_HISTORY_ROW_INVALID/);
 assert.throws(()=>live.normalizeRaw([...raw,raw[0]],insCode),/RAW_HISTORY_DUPLICATE_DATE/);
});

test("seven-day overlap boundary is inclusive and eight days is excluded",()=>{
 const prices=[
  {date:"20200101",ratio:0.9,source:"TSETMC_PRICE_ADJUST_LIST"},
  {date:"20200116",ratio:0.8,source:"TSETMC_PRICE_ADJUST_LIST"}
 ];
 const shares=[{date:"20200108",ratio:0.5,oldShares:1000,newShares:2000,source:"TSETMC_INSTRUMENT_SHARE_CHANGE"}];
 const result=live.combineTotalReturnEvents(prices,shares,7);
 assert.equal(result.events.length,3);
 assert.deepEqual(result.overlaps,[{shareDate:"20200108",matchingPriceAdjustments:["20200101"],matchCount:1,method:"UNRESOLVED_OVERLAP_RETAIN_ALL_EVENTS_CODAL_REQUIRED",shareRatio:0.5,shareCountIncreasePercent:100,priceAdjustmentComponents:[{date:"20200101",ratio:0.9,distanceDays:7}],candidateCombinedFactor:0.45,resolutionStatus:"UNRESOLVED_TEMPORAL_PROXIMITY_ONLY",legalIdentityStatus:"REQUIRES_ORIGINAL_CODAL"}]);
});
test("seven-day overlap uses calendar dates across month boundaries",()=>{
 assert.equal(live.dayDistance("20200131","20200201"),1);
 assert.equal(live.dayDistance("20200201","20200208"),7);
});

test("one missing in-range corporate-action stream fails closed",async()=>{
 const f=fixture();
 const original=f.fetchImpl;
 f.fetchImpl=async url=>{
  const response=await original(url);
  if(url.includes("/GetPriceAdjustList/"))return {...response,json:async()=>({priceAdjust:[]})};
  return response;
 };
 await assert.rejects(()=>live.fetchSymbol({symbol,fetchImpl:f.fetchImpl}),/ONE_CORPORATE_ACTION_STREAM_EMPTY_IN_RANGE/);
});

test("corporate actions after the last raw-history date fail closed",async()=>{
 const f=fixture(),original=f.fetchImpl;
 f.fetchImpl=async url=>{
  const response=await original(url);
  if(url.includes('/GetPriceAdjustList/'))return {...response,json:async()=>({priceAdjust:[
   ...priceAdjust,{insCode,dEven:20200105,pClosing:800,pClosingNotAdjusted:1000}
  ]})};
  return response;
 };
 await assert.rejects(()=>live.fetchSymbol({symbol,fetchImpl:f.fetchImpl}),/CORPORATE_ACTION_AFTER_LAST_PRICE_DATE/);
});
test("pre-history corporate actions are retained as evidence but do not block or alter the requested date range",async()=>{
 const f=fixture();
 const original=f.fetchImpl;
 f.fetchImpl=async url=>{
  const response=await original(url);
  if(url.includes("/GetPriceAdjustList/"))return {...response,json:async()=>({priceAdjust:[
   {insCode,dEven:20130722,pClosing:869,pClosingNotAdjusted:1000},
   {insCode,dEven:20130727,pClosing:743,pClosingNotAdjusted:1000}
  ]})};
  if(url.includes("/GetInstrumentShareChange/"))return {...response,json:async()=>({instrumentShareChange:[
   {insCode,dEven:20130727,numberOfShareOld:25800000000,numberOfShareNew:36000000000}
  ]})};
  return response;
 };
 const q=await live.fetchSymbol({symbol,fetchImpl:f.fetchImpl});
 assert.equal(q.priceBasisStatus,"THREE_MODE_FETCHED_FOR_REVIEW");
 assert.equal(q.priceBasisEvidence.events.noEventsInRange,true);
 assert.equal(q.priceBasisEvidence.events.priceAdjustCount,2);
 assert.equal(q.priceBasisEvidence.events.shareChangeCount,1);
 assert.deepEqual(q.history.map(x=>x.close),[1000,1010,1020]);
});

test("exact-date and nearby price adjustments are retained pending CODAL identity review",()=>{
 const prices=[
  {date:"20130722",ratio:0.87,source:"TSETMC_PRICE_ADJUST_LIST"},
  {date:"20130727",ratio:0.74,source:"TSETMC_PRICE_ADJUST_LIST"}
 ];
 const shares=[{date:"20130727",ratio:0.7166666667,oldShares:25800000000,newShares:36000000000,source:"TSETMC_INSTRUMENT_SHARE_CHANGE"}];
 const result=live.combineTotalReturnEvents(prices,shares,7);
 assert.equal(result.events.length,3);
 assert.equal(result.overlaps.length,1);
 assert.equal(result.overlaps[0].matchCount,2);
 assert.equal(result.overlaps[0].method,'UNRESOLVED_OVERLAP_RETAIN_ALL_EVENTS_CODAL_REQUIRED');
});

test("nearby candidates remain unresolved without an exact-date match",()=>{
 const prices=[
  {date:"20200102",ratio:0.9,source:"TSETMC_PRICE_ADJUST_LIST"},
  {date:"20200108",ratio:0.8,source:"TSETMC_PRICE_ADJUST_LIST"}
 ];
 const shares=[{date:"20200103",ratio:0.5,oldShares:1000,newShares:2000,source:"TSETMC_INSTRUMENT_SHARE_CHANGE"}];
 const result=live.combineTotalReturnEvents(prices,shares,7);
 assert.equal(result.overlaps.length,1);
 assert.equal(result.overlaps[0].matchCount,2);
 assert.equal(result.overlaps[0].method,'UNRESOLVED_OVERLAP_RETAIN_ALL_EVENTS_CODAL_REQUIRED');
});


test('Module 3 UI event search queries each TSETMC event window through the strict direct-CODAL Worker route',async()=>{
 const calls=[],progress=[];
 const events=[
  {eventId:'TSETMC_PRICE_ADJUST_LIST:20220803',date:'20220803',source:'TSETMC_PRICE_ADJUST_LIST'},
  {eventId:'TSETMC_INSTRUMENT_SHARE_CHANGE:20220809',date:'20220809',source:'TSETMC_INSTRUMENT_SHARE_CHANGE'}
 ];
 const fetchImpl=async input=>{
  const url=new URL(input);calls.push(url);
  const pageNumber=Number(url.searchParams.get('pageNumber'));
  const tracingNo=String(800000+calls.length);
  const raw=JSON.stringify({Total:1,Page:pageNumber,Letters:[{
   Symbol:symbol,Title:'تصمیمات مجمع عمومی فوق العاده',TracingNo:tracingNo,
   PublishDateTime:'1401/05/11 10:00:00',Url:'/Reports/Decision.aspx?LetterSerial='+tracingNo,
   HasPdf:true,HasExcel:false
  }]});
  return {ok:true,status:200,redirected:false,json:async()=>({
   source:'CODAL_DIRECT',sourceUrl:'https://search.codal.ir/api/search/v2/q?'+new URLSearchParams({
    Symbol:symbol,PageNumber:String(pageNumber),LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true',
    FromDate:url.searchParams.get('fromDate'),ToDate:url.searchParams.get('toDate')
   }).toString(),
   contentType:'application/json',raw,directCodal:true,originVerified:true,fallbackUsed:false
  })};
 };
 const result=await live.searchCodalEventWindows({
  symbol,events,fetchImpl,codalApi:codal,eventSearchApi:eventSearch,maxPagesPerWindow:1,minimumIntervalMs:1,
  onProgress:item=>progress.push(item)
 });
 assert.equal(result.status,'DIRECT_CODAL_EVENT_WINDOWS_COMPLETE');
 assert.equal(result.directCodal,true);assert.equal(result.originVerified,true);
 assert.equal(result.eventWindowCount,2);assert.equal(result.attemptedWindowCount,2);
 assert.equal(result.failedWindowCount,0);assert.equal(result.eventCandidateCount,2);
 assert.equal(calls.length,2);
 assert.ok(calls.every(url=>url.origin==='https://sahamban-pro-pilot.rhashemi284.workers.dev'));
 assert.ok(calls.every(url=>url.pathname==='/api/v1/public/codal-event-search'));
 assert.ok(calls.every(url=>url.searchParams.get('symbol')===symbol));
 assert.ok(result.eventCandidates.every(item=>item.metadataSource==='CODAL_DIRECT'));
 assert.ok(result.eventCandidates.every(item=>item.candidateAssociationStatus==='DATE_WINDOW_ONLY_UNVERIFIED'));
 assert.ok(result.eventCandidates.every(item=>item.originalUrl?.startsWith('https://www.codal.ir/Reports/Decision.aspx')));
 assert.equal(progress.filter(x=>x.phase==='started').length,2);
 assert.equal(progress.filter(x=>x.phase==='completed').length,2);
});

test('Module 3 event search refuses mirror provenance and never falls back to generic mirror metadata',async()=>{
 const result=await live.searchCodalEventWindows({
  symbol,events:[{eventId:'price:20220803',date:'20220803'}],
  codalApi:codal,eventSearchApi:eventSearch,maxPagesPerWindow:1,minimumIntervalMs:1,
  fetchImpl:async()=>({ok:true,status:200,redirected:false,json:async()=>({
   source:'TSETMC_CODAL_MIRROR',sourceUrl:'https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/'+insCode,
   contentType:'application/json',raw:JSON.stringify({Total:0,Page:1,Letters:[]}),
   directCodal:false,originVerified:false,fallbackUsed:true
  })})
 });
 assert.equal(result.status,'DIRECT_CODAL_EVENT_WINDOWS_UNAVAILABLE');
 assert.equal(result.directCodal,false);assert.equal(result.originVerified,false);
 assert.equal(result.eventCandidateCount,0);
 assert.equal(result.eventWindows[0].status,'WINDOW_FETCH_FAILED');
 assert.equal(result.eventWindows[0].error,'CODAL_EVENT_SOURCE_NOT_DIRECT');
});

test('Module 3 browser entry point loads and precaches the event-window engine and removes the generic-search shortcut',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 const source=fs.readFileSync('decision-support-tsetmc-live-v163.js','utf8');
 assert.match(html,/module-3-codal-event-search-v165\.js\?v=165\.4/);
 assert.match(sw,/module-3-codal-event-search-v165\.js\?v=165\.4/);
 assert.match(source,/searchCodalEventWindows/);
 assert.doesNotMatch(source,/codalApi\.search\(symbol/);
});


test('Module 3 exposes the independent TSETMC mirror search to browser and CommonJS callers',()=>{
 assert.equal(live.searchMirrorEventWindows,eventSearch.searchMirrorEventWindows);
 assert.equal(typeof live.searchMirrorEventWindows,'function');
});

test('Module 3 applies the approved minimum interval between direct CODAL event-window requests',()=>{
 assert.equal(live.constants.CODAL_MIN_REQUEST_INTERVAL_MS,2200);
 assert.equal(typeof eventSearch.createMinimumIntervalGate,'function');
});


test('Module 3 rejects direct-CODAL envelopes whose upstream query does not match the requested event window',async()=>{
 const result=await live.searchCodalEventWindows({
  symbol,events:[{eventId:'price:20220803',date:'20220803'}],
  codalApi:codal,eventSearchApi:eventSearch,maxPagesPerWindow:1,minimumIntervalMs:1,
  fetchImpl:async input=>{
   const url=new URL(input),pageNumber=Number(url.searchParams.get('pageNumber'));
   return {ok:true,status:200,redirected:false,json:async()=>({
    source:'CODAL_DIRECT',sourceUrl:'https://search.codal.ir/api/search/v2/q?'+new URLSearchParams({
     Symbol:'wrong',PageNumber:String(pageNumber),LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true',
     FromDate:url.searchParams.get('fromDate'),ToDate:url.searchParams.get('toDate')
    }).toString(),
    contentType:'application/json',raw:JSON.stringify({Total:0,Page:pageNumber,Letters:[]}),
    directCodal:true,originVerified:true,fallbackUsed:false
   })};
  }
 });
 assert.equal(result.directCodal,false);
 assert.equal(result.eventWindows[0].error,'CODAL_EVENT_SOURCE_QUERY_MISMATCH');
});

test('raw TSETMC numeric ID token is matched losslessly in browser bridge',async()=>{
 const real='46348559193224090',near='46348559193224089';
 const f=fixture();
 for(const id of [real,near]){
  const fetchImpl=async url=>{
   const old=await f.fetchImpl(url);
   const body=await old.json();
   let json=JSON.stringify(body).split(insCode).join(real);
   if(url.includes('GetPriceAdjustList'))json=json.replace('"'+real+'"',id);
   return new Response(json,{headers:{'content-type':'application/json'}});
  };
  if(id===near)await assert.rejects(()=>live.fetchSymbol({symbol,fetchImpl}),/PRICE_ADJUSTMENT_INSCODE_MISMATCH/);
  else{
   const q=await live.fetchSymbol({symbol,fetchImpl});
   assert.equal(q.priceBasisEvidence.instrument.insCode,real);
   assert.equal(q.priceBasisSeries.totalReturnCandidate,null);
   assert.equal(q.priceBasisEvidence.attestation.priceBasisAttested,false);
  }
 }
});


test('a long observed suspension gap with zero-trade rows withholds the total-return candidate',async()=>{
 const rawRows=[
  {insCode,dEven:20260310,pClosing:1000,zTotTran:10},
  {insCode,dEven:20260312,pClosing:1000,zTotTran:0},
  {insCode,dEven:20260320,pClosing:1000,zTotTran:0},
  {insCode,dEven:20260330,pClosing:800,zTotTran:12},
  {insCode,dEven:20260331,pClosing:810,zTotTran:15}
 ];
 const makeFetch=rows=>async url=>{
  let body;
  if(url.includes('/Instrument/GetInstrumentSearch/'))body={instrumentSearch:[{insCode,lVal18AFC:symbol}]};
  else if(url.includes('/GetClosingPriceDailyList/'))body={closingPriceDaily:rows};
  else if(url.includes('/GetPriceAdjustList/'))body={priceAdjust:[{insCode,dEven:20260312,pClosing:800,pClosingNotAdjusted:1000}]};
  else if(url.includes('/GetInstrumentShareChange/'))body={instrumentShareChange:[{insCode,dEven:20260330,numberOfShareOld:1000,numberOfShareNew:1250}]};
  else throw Error('unexpected URL '+url);
  return {ok:true,status:200,headers:{get:()=> 'application/json'},async json(){return body;}};
 };
 const q=await live.fetchSymbol({symbol,fetchImpl:makeFetch(rawRows)});
 assert.equal(q.priceBasisEvidence.events.overlapCount,1);
 assert.equal(q.priceBasisEvidence.events.observedGapOverlapCount,1);
 assert.deepEqual(q.priceBasisEvidence.events.overlaps[0].observedWindow,{priorDate:'20260310',nextDate:'20260330',matchingPriceAdjustments:['20260312'],status:'OBSERVED_GAP_ONLY_NOT_LEGAL_IDENTITY'});
 assert.equal(q.priceBasisSeries.totalReturnCandidate,null);
 assert.deepEqual(q.history,q.priceBasisSeries.raw);
 assert.equal(q.priceBasisEvidence.attestation.capitalAdjustmentAllowed,false);
 assert.equal(q.priceBasisEvidence.attestation.tradingSignalsEnabled,false);
 // An unknown count must not be interpreted as zero trading activity.
 const unknown=rawRows.map(row=>row.dEven===20260320?{...row,zTotTran:undefined}:row);
 const u=await live.fetchSymbol({symbol,fetchImpl:makeFetch(unknown)});
 assert.equal(u.priceBasisEvidence.events.observedGapOverlapCount,0);
 assert.equal(u.priceBasisEvidence.attestation.priceBasisAttested,false);
 const traded=rawRows.map(row=>row.dEven===20260320?{...row,zTotTran:1}:row);
 const v=await live.fetchSymbol({symbol,fetchImpl:makeFetch(traded)});
 assert.equal(v.priceBasisEvidence.events.observedGapOverlapCount,0);
 assert.equal(v.priceBasisEvidence.attestation.tradingSignalsEnabled,false);
});
