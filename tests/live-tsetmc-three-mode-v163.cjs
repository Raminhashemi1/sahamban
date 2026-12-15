'use strict';
/* Read-only live probe for Module 3: TSETMC event streams plus CODAL notice discovery. */
const fs=require('node:fs');
const path=require('node:path');
const live=require('../decision-support-tsetmc-live-v163.js');
const codal=require('../codal-disclosure-v137.js');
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
 let tsetmc={status:'NOT_RUN'},codalSearch={status:'NOT_RUN'};
 try{
  const result=await live.fetchSymbol({symbol,fetchImpl:globalThis.fetch});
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
 const status=tsetmc.status==='THREE_MODE_FETCHED_FOR_REVIEW'?'THREE_MODE_FETCHED_FOR_REVIEW':tsetmc.status;
 save(status,{tsetmc,codalSearch});
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>clearTimeout(hardTimeout));
