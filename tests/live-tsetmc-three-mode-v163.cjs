'use strict';
/* One-symbol, read-only live probe for Module 3. Network/data limitations are recorded,
 * not misreported as a pass. No holdings, credentials, or orders are accessed. */
const fs=require('node:fs');
const path=require('node:path');
const tse=require('tse-client');
const {fetchTsetmcThreeModeEvidence}=require('../tsetmc-price-basis-fetcher-v162.js');
const symbol='فولاد';
tse.UPDATE_INTERVAL=0;
tse.PRICES_UPDATE_RETRY_COUNT=0;
tse.PRICES_UPDATE_RETRY_DELAY=0;
tse.PRICES_UPDATE_CHUNK_DELAY=0;
const hardTimeout=setTimeout(()=>{save('UNVERIFIED_NETWORK_TIMEOUT',{reason:'live TSETMC probe exceeded 60 seconds'});process.exit(0);},60000);
function save(status,details={}){
 const report={schema:'sahamban.module3.live-three-mode.v163',checkedAt:new Date().toISOString(),
  symbol,status,scope:'Single public instrument, read-only TSETMC three-mode fetch and raw/mode-0 consistency probe. No CODAL attestation or trade authorization.',...details};
 fs.mkdirSync(path.join(__dirname,'..','test-artifacts'),{recursive:true});
 fs.writeFileSync(path.join(__dirname,'..','test-artifacts','module-3-live-three-mode-v163.json'),JSON.stringify(report,null,2)+'\n');
 console.log('MODULE_3_LIVE_THREE_MODE_STATUS: '+status);
}
(async()=>{
 try{
  const instruments=await tse.getInstruments();
  if(!Array.isArray(instruments))throw Error('INSTRUMENT_DIRECTORY_INVALID');
  const matches=instruments.filter(x=>String(x?.Symbol??'').normalize('NFKC').replace(/[\s\u200c\u200e\u200f]/g,'')===symbol);
  if(matches.length!==1){save('INSUFFICIENT_EVIDENCE',{reason:matches.length?'AMBIGUOUS_SYMBOL':'SYMBOL_NOT_FOUND',matchCount:matches.length});return;}
  const insCode=String(matches[0].InsCode??'');
  const result=await fetchTsetmcThreeModeEvidence({tseClient:tse,symbol,insCode,startDate:'20200101',daysWithoutTrade:false});
  if(result.status==='THREE_MODE_FETCHED_FOR_REVIEW'){
   save(result.status,{instrument:{symbol,insCode},evidence:result.evidence,
    tradeAuthorization:{providerAuthenticated:false,corporateActionsVerified:false,priceBasisAttested:false,
     capitalAdjustmentAllowed:false,entryEligible:false,tradingSignalsEnabled:false}});
   return;
  }
  const reason=typeof result.reason==='string'?result.reason:JSON.stringify(result.reason??result);
  const network=/NETWORK|TIMEOUT|HTTP_|NON_JSON|FETCH_FAILED|UNAVAILABLE|ABORT/i.test(reason);
  save(network?'UNVERIFIED_NETWORK_OR_SOURCE':'INSUFFICIENT_EVIDENCE',{instrument:{symbol,insCode},reason,details:result.details??null,diagnostic:{status:result.status,providerAuthenticated:result.providerAuthenticated,corporateActionsVerified:result.corporateActionsVerified,priceBasisAttested:result.priceBasisAttested}});
 }catch(error){
  const reason=String(error?.message??error);
  save(/fetch|network|timeout|ECONN|ENOTFOUND|HTTP/i.test(reason)?'UNVERIFIED_NETWORK_OR_SOURCE':'INSUFFICIENT_EVIDENCE',
   {reason:reason.slice(0,300),errorType:error?.name??typeof error,stack:String(error?.stack??'').slice(0,500)});
 }
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>clearTimeout(hardTimeout));
