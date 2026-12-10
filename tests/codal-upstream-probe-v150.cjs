'use strict';
// v150: compare the deployed public CODAL Worker with the exact upstream search.
// Read-only, one issuer, one request per endpoint, bounded response, no retries.
const fs=require('node:fs');
const {verifySearchMetadata}=require('./codal-search-quality.cjs');
const {networkEvidence,boundedText}=require('./codal-transport-diagnostic.cjs');
const ROOT='https://sahamban-pro-pilot.rhashemi284.workers.dev';
const ORIGIN='https://raminhashemi1.github.io';
const SYMBOL='ونوین';
const TIMEOUT_MS=15000;
const MAX_BYTES=1048576;
const workerUrl=ROOT+'/api/v1/public/codal-search?symbol='+encodeURIComponent(SYMBOL);
const upstreamUrl=new URL('https://search.codal.ir/api/search/v2/q');
upstreamUrl.search=new URLSearchParams({
  Symbol:SYMBOL,PageNumber:'1',LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true'
}).toString();
function decodeXml(value){
 return String(value||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
  .replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&')
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
}
function parsePayload(raw,contentType){
 const source=String(raw||'').replace(/^\uFEFF/,'').trim();
 if(!source)throw Error('EMPTY_BODY');
 if(/json/i.test(contentType)||source.startsWith('{')){
  const body=JSON.parse(source);
  if(!body||!Array.isArray(body.Letters))throw Error('INVALID_JSON_SCHEMA');
  return body;
 }
 if(!source.startsWith('<'))throw Error('UNSUPPORTED_FORMAT');
 const tag=(chunk,name)=>{
  const m=chunk.match(new RegExp('<(?:[\w.-]+:)?'+name+'(?:\s[^>]*)?>([\s\S]*?)</(?:[\w.-]+:)?'+name+'\s*>','i'));
  return m?decodeXml(m[1].replace(/<[^>]+>/g,'').trim()):'';
 };
 const matches=[...source.matchAll(/<(?:[\w.-]+:)?CodalLetterHeaderDto(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?CodalLetterHeaderDto\s*>/gi)];
 if(!/<(?:[\w.-]+:)?SearchReportListDto(?:\s|>)/i.test(source)&&!matches.length)throw Error('UNRECOGNIZED_XML');
 const letters=matches.map(m=>({
  Symbol:tag(m[1],'Symbol'),Title:tag(m[1],'Title'),TracingNo:tag(m[1],'TracingNo'),
  PublishDateTime:tag(m[1],'PublishDateTime'),SentDateTime:tag(m[1],'SentDateTime'),
  HasExcel:/^true$/i.test(tag(m[1],'HasExcel')),HasPdf:/^true$/i.test(tag(m[1],'HasPdf'))
 }));
 const total=tag(source,'Total');
 return {Total:total===''?letters.length:Number(total),Page:Number(tag(source,'Page')||1),Letters:letters};
}
async function oneProbe(name,url,headers,workerEnvelope){
 const started=Date.now();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),TIMEOUT_MS);
 try{
  const response=await fetch(url,{method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,headers});
  const contentType=response.headers.get('content-type')||'';
  const allowOrigin=response.headers.get('access-control-allow-origin');
  if(!response.ok){
   const raw=await boundedText(response,8192);
   let failure={};
   try{failure=JSON.parse(raw||'{}');}catch{}
   return {name,httpStatus:response.status,contentType,allowOrigin,
    error:failure.error||'HTTP_ERROR',upstreamStatus:failure.upstreamStatus??null,
    elapsedMs:Date.now()-started};
  }
  const raw=await boundedText(response,MAX_BYTES);
  if(raw===null)return {name,httpStatus:response.status,contentType,allowOrigin,error:'RESPONSE_TOO_LARGE',elapsedMs:Date.now()-started};
  let bodyRaw=raw,bodyType=contentType;
  if(workerEnvelope){
   const envelope=JSON.parse(raw);
   if(typeof envelope.raw!=='string'||typeof envelope.contentType!=='string')
    return {name,httpStatus:response.status,contentType,allowOrigin,error:'INVALID_WORKER_ENVELOPE',
     keys:Object.keys(envelope||{}),elapsedMs:Date.now()-started};
   bodyRaw=envelope.raw;bodyType=envelope.contentType;
  }
  const body=parsePayload(bodyRaw,bodyType);
  const quality=verifySearchMetadata(body,SYMBOL);
  return {name,httpStatus:response.status,contentType,allowOrigin,
   upstreamContentType:bodyType,status:quality.status,totalResults:quality.total??Number(body.Total),
   returnedLetters:body.Letters.length,acceptedLetters:quality.accepted?.length??0,
   rejectedReasons:quality.rejected?.map(x=>x.reason)??[],
   sample:quality.accepted?.slice(0,3).map(x=>({symbol:x.symbol,tracingNo:x.tracing_no,publishedAt:x.publication_date}))??[],
   elapsedMs:Date.now()-started};
 }catch(error){
  const evidence=networkEvidence(error);
  return {name,errorCategory:evidence.timeout?'TIMEOUT':'NETWORK_ERROR',
   networkCodes:evidence.networkCodes,networkCategories:evidence.networkCategories,
   elapsedMs:Date.now()-started};
 }finally{clearTimeout(timer);}
}
async function main(){
 const report={checkedAt:new Date().toISOString(),symbol:SYMBOL,scope:'One read-only public issuer search against CODAL origin and deployed Worker; no filing downloads or user data.'};
 const [direct,worker]=await Promise.all([
  oneProbe('codal_origin',upstreamUrl.toString(),{Accept:'application/json, application/xml, text/xml'},false),
  oneProbe('deployed_worker',workerUrl,{Origin:ORIGIN,Accept:'application/json'},true)
 ]);
 report.direct=direct;report.worker=worker;
 report.workerSearchVerified=worker.status==='SEARCH_METADATA_VALIDATED'&&worker.allowOrigin===ORIGIN;
 report.directSearchVerified=direct.status==='SEARCH_METADATA_VALIDATED';
 report.verdict=report.workerSearchVerified?'LIVE_WORKER_SEARCH_VERIFIED':
  report.directSearchVerified?'DIRECT_CODAL_OK_WORKER_FAILED':'CODAL_SEARCH_NOT_VERIFIED';
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-upstream-probe-v150.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_UPSTREAM_V150: '+report.verdict);
 console.log('CODAL_UPSTREAM_EVIDENCE: '+JSON.stringify(report));
 if(!report.workerSearchVerified)process.exitCode=1;
}
main().catch(error=>{
 const report={checkedAt:new Date().toISOString(),verdict:'DIAGNOSTIC_ERROR',errorName:String(error?.name||'Error').slice(0,80)};
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-upstream-probe-v150.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_UPSTREAM_V150: DIAGNOSTIC_ERROR');
 process.exitCode=1;
});
