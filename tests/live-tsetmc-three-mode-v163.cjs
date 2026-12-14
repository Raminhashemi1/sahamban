'use strict';
/* One-symbol, read-only live probe for Module 3 using direct HTTPS TSETMC endpoints.
 * Network/data limitations are recorded, not misreported as a pass. */
const fs=require('node:fs');
const path=require('node:path');
const live=require('../decision-support-tsetmc-live-v163.js');
const symbol='فولاد';
const hardTimeout=setTimeout(()=>{save('UNVERIFIED_NETWORK_TIMEOUT',{reason:'direct TSETMC HTTPS probe exceeded 60 seconds'});process.exit(0);},60000);
function save(status,details={}){
 const report={schema:'sahamban.module3.live-three-mode.v163',checkedAt:new Date().toISOString(),
  symbol,status,scope:'Single public instrument, read-only direct TSETMC HTTPS search/history/adjustment/share-change probe. No CODAL attestation or trade authorization.',...details};
 fs.mkdirSync(path.join(__dirname,'..','test-artifacts'),{recursive:true});
 fs.writeFileSync(path.join(__dirname,'..','test-artifacts','module-3-live-three-mode-v163.json'),JSON.stringify(report,null,2)+'\n');
 console.log('MODULE_3_LIVE_THREE_MODE_STATUS: '+status);
}
(async()=>{
 try{
  const result=await live.fetchSymbol({symbol,fetchImpl:globalThis.fetch});
  save(result.priceBasisStatus,{instrument:result.priceBasisEvidence.instrument,evidence:result.priceBasisEvidence,
   tradeAuthorization:{providerAuthenticated:false,corporateActionsVerified:false,priceBasisAttested:false,
    capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false}});
 }catch(error){
  const reason=String(error?.message??error);
  const network=/NETWORK|TIMEOUT|HTTP_|NON_JSON|FETCH|ABORT|GEO|403|429/i.test(reason);
  save(network?'UNVERIFIED_NETWORK_OR_SOURCE':'INSUFFICIENT_EVIDENCE',
   {reason:reason.slice(0,300),details:error?.details??null,errorType:error?.name??typeof error,stack:String(error?.stack??'').slice(0,500)});
 }
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>clearTimeout(hardTimeout));
