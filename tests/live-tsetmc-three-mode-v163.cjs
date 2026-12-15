'use strict';
/* Read-only live probe for Module 3: TSETMC event streams plus CODAL notice discovery. */
const fs=require('node:fs');
const path=require('node:path');
const live=require('../decision-support-tsetmc-live-v163.js');
const codal=require('../codal-disclosure-v137.js');
const eventSearch=require('../module-3-codal-event-search-v165.js');
const symbol='فولاد';
const hardTimeout=setTimeout(()=>{save('UNVERIFIED_NETWORK_TIMEOUT',{reason:'TSETMC/CODAL live probe exceeded 90 seconds'});process.exit(0);},90000);
function save(status,details={}){
 const report={schema:'sahamban.module3.live-three-mode.v163',checkedAt:new Date().toISOString(),
  symbol,status,scope:'Single public instrument, read-only TSETMC price/action fetch and CODAL notice metadata search. No document authenticity attestation or trade authorization.',...details};
 fs.mkdirSync(path.join(__dirname,'..','test-artifacts'),{recursive:true});
 fs.writeFileSync(path.join(__dirname,'..','test-artifacts','module-3-live-three-mode-v163.json'),JSON.stringify(report,null,2)+'\n');
 console.log('MODULE_3_LIVE_THREE_MODE_STATUS: '+status);
}
(async()=>{
 let tsetmc={status:'NOT_RUN'},codalSearch={status:'NOT_RUN'},eventWindowSearch={status:'NOT_RUN'},tsetmcResult=null;
 try{
  const result=await live.fetchSymbol({symbol,fetchImpl:globalThis.fetch});
  tsetmcResult=result;
  tsetmc={status:result.priceBasisStatus,instrument:result.priceBasisEvidence.instrument,
   evidence:result.priceBasisEvidence,tradeAuthorization:{providerAuthenticated:false,corporateActionsVerified:false,
    priceBasisAttested:false,capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false}};
 }catch(error){
  tsetmc={status:'INSUFFICIENT_EVIDENCE',reason:String(error?.message??error).slice(0,300),
   details:error?.details??null,errorType:error?.name??typeof error};
 }
 try{
  // Node's fetch does not synthesize the browser Origin header. Supply the exact
  // public PWA origin so this probe exercises the same Worker CORS path as the UI.
  const pwaOrigin='https://raminhashemi1.github.io';
  const pwaFetch=(input,init={})=>fetch(input,{
   ...init,headers:{...(init.headers||{}),Origin:pwaOrigin}
  });
  const result=await codal.search(symbol,{timeoutMs:25000,fetchImpl:pwaFetch});
  const relevant=(result.items||[]).filter(item=>/^1401[\/-]05[\/-]/.test(String(item.published||''))&&
   /مجمع|افزایش سرمایه|سود نقدی|تصمیمات/i.test(String(item.title||'')));
  codalSearch={status:result.status,source:result.source??null,directCodal:result.directCodal===true,
   originVerified:result.originVerified===true,fallbackUsed:result.fallbackUsed===true,
   total:result.total??null,page:result.page??null,itemCount:result.items?.length??0,
   relevantReports:relevant.map(x=>({title:x.title,published:x.published,tracingNo:x.tracingNo,originalUrl:x.originalUrl}))};
 }catch(error){codalSearch={status:'CODAL_SEARCH_UNAVAILABLE',reason:String(error?.message??error).slice(0,300)};}
 try{
  const events=tsetmcResult?.priceBasisEvidence?.events||{};
  const allEventRows=[
   ...(events.priceAdjustmentsInRange||[]).map(item=>({
    eventId:'TSETMC_PRICE_ADJUST_LIST:'+item.date,date:String(item.date),source:'TSETMC_PRICE_ADJUST_LIST'
   })),
   ...(events.shareChangesInRange||[]).map(item=>({
    eventId:'TSETMC_INSTRUMENT_SHARE_CHANGE:'+item.date,date:String(item.date),source:'TSETMC_INSTRUMENT_SHARE_CHANGE'
   }))
  ].filter(item=>/^\d{8}$/.test(item.date)&&item.date>='20220723'&&item.date<='20220822');
  const targetDates=[...new Set(allEventRows.map(item=>item.date))].sort().slice(0,3);
  const eventRows=allEventRows.filter(item=>targetDates.includes(item.date));
  if(!eventRows.length){
   eventWindowSearch={status:'NO_TSETMC_EVENTS_IN_1401_05_WINDOW',targetGregorianRange:['20220723','20220822'],availableEventCount:allEventRows.length};
  }else{
   const pwaOrigin='https://raminhashemi1.github.io';
   const pwaFetch=(input,init={})=>fetch(input,{...init,headers:{...(init.headers||{}),Origin:pwaOrigin}});
   const [directSettled,mirrorSettled]=await Promise.allSettled([
    live.searchCodalEventWindows({
     symbol,events:eventRows,fetchImpl:pwaFetch,codalApi:codal,eventSearchApi:eventSearch,
     maxPagesPerWindow:1
    }),
    eventSearch.searchMirrorEventWindows({
     symbol,events:eventRows,fetchImpl:globalThis.fetch,minimumIntervalMs:300
    })
   ]);
   const direct=directSettled.status==='fulfilled'?directSettled.value:null;
   const mirror=mirrorSettled.status==='fulfilled'?mirrorSettled.value:null;
   eventWindowSearch={
    status:direct?.directCodal===true&&mirror
     ?'DIRECT_CODAL_AND_MIRROR_RESULTS_AVAILABLE'
     :mirror?.eventCandidateCount>0
      ?'MIRROR_CANDIDATES_FOUND_DIRECT_CODAL_UNAVAILABLE'
      :'PARTIAL_READ_ONLY',
    targetGregorianRange:['20220723','20220822'],
    requestedEvents:eventRows,
    direct:direct?{
     status:direct.status,directCodal:direct.directCodal===true,originVerified:direct.originVerified===true,
     eventWindowCount:direct.eventWindowCount,
     completeWindowCount:direct.eventWindows.filter(item=>item.complete===true).length,
     candidateCount:direct.eventCandidateCount,
     windows:direct.eventWindows.map(item=>({date:item.eventDate,status:item.status,error:item.error||null,
      pagesFetched:item.pagesFetched,candidateCount:item.candidateCount}))
    }:{status:'UNAVAILABLE',reason:String(directSettled.reason?.code||directSettled.reason?.message||directSettled.reason).slice(0,250)},
    mirror:mirror?{
     status:mirror.status,source:mirror.source,sourceHost:mirror.sourceHost,
     complete:mirror.complete,preparedDataRows:mirror.preparedDataRows,exactIssuerRows:mirror.exactIssuerRows,
     rejectedRows:mirror.rejectedRows,eventWindowCount:mirror.eventWindowCount,
     candidateCount:mirror.eventCandidateCount,
     windows:mirror.eventWindows.map(item=>({date:item.eventDate,status:item.status,candidateCount:item.candidateCount,complete:item.complete})),
     candidates:mirror.eventCandidates.slice(0,30).map(item=>({tracingNo:item.tracingNo,title:item.title,
      published:item.published,candidateDistanceDays:item.candidateDistanceDays,candidateWindowIds:item.candidateWindowIds,metadataSource:item.metadataSource,originalUrl:item.originalUrl}))
    }:{status:'UNAVAILABLE',reason:String(mirrorSettled.reason?.code||mirrorSettled.reason?.message||mirrorSettled.reason).slice(0,250)}
   };
  }
 }catch(error){
  eventWindowSearch={status:'EVENT_WINDOW_PROBE_FAILED',reason:String(error?.code||error?.message||error).slice(0,300)};
 }
 const status=tsetmc.status==='THREE_MODE_FETCHED_FOR_REVIEW'?'THREE_MODE_FETCHED_FOR_REVIEW':tsetmc.status;
 save(status,{tsetmc,codalSearch,eventWindowSearch});
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>clearTimeout(hardTimeout));
