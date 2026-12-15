'use strict';
// Read-only probe for the strict, official-CODAL-only historical event-search route.
// One public issuer, one bounded page, exact PWA Origin, no document downloads.
const fs=require('node:fs');
const {networkEvidence,boundedText}=require('./codal-transport-diagnostic.cjs');

const ROOT=String(process.env.SAHAMBAN_CODAL_WORKER_URL||'https://sahamban-pro-pilot.rhashemi284.workers.dev').replace(/\\/+$/,'');
const ORIGIN='https://raminhashemi1.github.io';
const SYMBOL='فولاد';
const FROM_DATE=process.env.CODAL_PROBE_FROM_DATE||'1405/09/01';
const TO_DATE=process.env.CODAL_PROBE_TO_DATE||'1405/09/24';
if(!/^14\\d{2}\\/\\d{2}\\/\\d{2}$/.test(FROM_DATE)||!/^14\\d{2}\\/\\d{2}\\/\\d{2}$/.test(TO_DATE)||FROM_DATE>TO_DATE){
 throw new Error('CODAL_PROBE_DATE_RANGE_INVALID');
}
const query=new URLSearchParams({symbol:SYMBOL,pageNumber:'1',fromDate:FROM_DATE,toDate:TO_DATE});
const endpoint=ROOT+'/api/v1/public/codal-event-search?'+query.toString();
const report={
 checkedAt:new Date().toISOString(),
 status:'RUNNING',
 scope:'Read-only official CODAL event-search transport probe; one public issuer, one page, no filing downloads, no private data, no attestation or trading authorization.',
 source:endpoint,
 symbol:SYMBOL,
 fromDate:FROM_DATE,
 toDate:TO_DATE,
 pageNumber:1
};
function safeClass(value){
 return typeof value==='string'&&/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(value)?value:null;
}
function safeCode(value){
 return typeof value==='string'&&/^[A-Z0-9_]{1,64}$/.test(value)?value:null;
}
function finish(status,extra={}){
 report.status=status;
 Object.assign(report,extra);
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-event-worker-live-v166.json',JSON.stringify(report,null,2)+'\\n');
 console.log('CODAL_EVENT_WORKER_STATUS: '+status);
 console.log('CODAL_EVENT_WORKER_EVIDENCE: '+JSON.stringify(report));
}
async function main(){
 try{
  const preflight=await fetch(endpoint,{method:'OPTIONS',headers:{
   Origin:ORIGIN,'Access-Control-Request-Method':'GET'
  },signal:AbortSignal.timeout(15000)});
  if(preflight.status!==204||preflight.headers.get('access-control-allow-origin')!==ORIGIN){
   finish('UNVERIFIED_PREFLIGHT',{preflightStatus:preflight.status,allowOrigin:preflight.headers.get('access-control-allow-origin')});
   return;
  }
  const denied=await fetch(endpoint,{headers:{Origin:'https://untrusted.invalid',Accept:'application/json'},signal:AbortSignal.timeout(15000)});
  if(denied.status!==403){
   finish('SECURITY_CHECK_FAILED',{wrongOriginStatus:denied.status});
   process.exitCode=1;
   return;
  }
  const response=await fetch(endpoint,{headers:{Origin:ORIGIN,Accept:'application/json'},signal:AbortSignal.timeout(20000)});
  const contentType=response.headers.get('content-type')||'';
  if(response.headers.get('access-control-allow-origin')!==ORIGIN){
   finish('UNVERIFIED_CORS_HEADER',{httpStatus:response.status,contentType,allowOrigin:response.headers.get('access-control-allow-origin')});
   return;
  }
  const raw=await boundedText(response,2*1024*1024);
  if(raw===null){
   finish('UNVERIFIED_RESPONSE_SIZE',{httpStatus:response.status,contentType});
   return;
  }
  let envelope;
  try{envelope=JSON.parse(raw);}catch(_){
   finish('UNVERIFIED_WORKER_JSON',{httpStatus:response.status,contentType});
   return;
  }
  if(!response.ok){
   finish(response.status===429?'UNVERIFIED_RATE_LIMIT':
     response.status===504?'UNVERIFIED_WORKER_TIMEOUT':'UNVERIFIED_WORKER_OR_UPSTREAM_HTTP',{
      httpStatus:response.status,
      workerError:safeCode(envelope.error),
      networkCategory:safeCode(envelope.networkCategory)||'UNKNOWN',
      errorName:safeClass(envelope.errorName),
      errorCode:safeCode(envelope.errorCode),
      causeName:safeClass(envelope.causeName),
      causeCode:safeCode(envelope.causeCode),
      upstreamStatus:Number.isSafeInteger(envelope.upstreamStatus)?envelope.upstreamStatus:null,
      retryable:envelope.retryable===true
     });
   return;
  }
  if(envelope.source!=='CODAL_DIRECT'||envelope.directCodal!==true||
     envelope.originVerified!==true||envelope.fallbackUsed!==false||
     typeof envelope.raw!=='string'||typeof envelope.contentType!=='string'||
     typeof envelope.sourceUrl!=='string'){
   finish('UNVERIFIED_PROVENANCE',{httpStatus:response.status,keys:Object.keys(envelope||{}).sort()});
   return;
  }
  let sourceUrl;
  try{sourceUrl=new URL(envelope.sourceUrl);}catch(_){}
  if(!sourceUrl||sourceUrl.origin!=='https://search.codal.ir'||sourceUrl.pathname!=='/api/search/v2/q'){
   finish('UNVERIFIED_SOURCE_URL',{httpStatus:response.status});
   return;
  }
  finish('DIRECT_CODAL_EVENT_SEARCH_RESPONSE_VERIFIED',{
   httpStatus:response.status,
   upstreamContentType:envelope.contentType.slice(0,160),
   sourceOrigin:sourceUrl.origin,
   sourcePath:sourceUrl.pathname,
   rawBytes:Buffer.byteLength(envelope.raw,'utf8'),
   networkCategory:null,
   fallbackUsed:false,
   directCodal:true,
   originVerified:true
  });
 }catch(error){
  const evidence=networkEvidence(error);
  finish(evidence.timeout?'UNVERIFIED_PROBE_TIMEOUT':'UNVERIFIED_PROBE_NETWORK',{
   networkCategories:evidence.networkCategories,
   networkCodes:evidence.networkCodes,
   errorName:safeClass(error?.name),
   errorCode:safeCode(error?.code),
   causeName:safeClass(error?.cause?.name),
   causeCode:safeCode(error?.cause?.code)
  });
 }
}
main().catch(error=>{
 finish('UNVERIFIED_DIAGNOSTIC_ERROR',{errorName:safeClass(error?.name),errorCode:safeCode(error?.code)});
 process.exitCode=1;
});
