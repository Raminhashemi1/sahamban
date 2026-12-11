'use strict';
// Read-only probe of the already-deployed CODAL Worker proxy.
// Uses one public issuer symbol; no user holdings, report downloads or private data.
const fs=require('node:fs');
const {verifySearchMetadata}=require('./codal-search-quality.cjs');
const {networkEvidence,boundedText}=require('./codal-transport-diagnostic.cjs');
const ROOT='https://sahamban-pro-pilot.rhashemi284.workers.dev';
const ORIGIN='https://raminhashemi1.github.io';
const SYMBOL='ونوین';
const MAX_METADATA_BYTES=1024*1024;
const endpoint=ROOT+'/api/v1/public/codal-search?symbol='+encodeURIComponent(SYMBOL);
const report={checkedAt:new Date().toISOString(),source:endpoint,symbol:SYMBOL,
 scope:'Read-only requests to the deployed Worker using the exact PWA Origin: TSETMC instrument search, CODAL disclosure metadata and CODAL attachment metadata only. No filing downloads, user holdings or portfolio data.',
 status:'RUNNING'};
function finish(status,extra={}){
 report.status=status;Object.assign(report,extra);
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-worker-live-v149.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_WORKER_STATUS: '+status);
 console.log('CODAL_WORKER_EVIDENCE: '+JSON.stringify(report));
}
function decodeXml(value){
 return String(value||'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"')
  .replace(/&apos;/g,"'").replace(/&amp;/g,'&')
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
}
function parsePayload(raw,contentType){
 const source=String(raw||'').replace(/^\uFEFF/,'').trim();
 if(!source)throw Error('EMPTY_UPSTREAM_BODY');
 if(/json/i.test(contentType)||source.startsWith('{'))return JSON.parse(source);
 if(!source.startsWith('<'))throw Error('UNSUPPORTED_UPSTREAM_FORMAT');
 const tag=(chunk,name)=>{
  const m=chunk.match(new RegExp('<(?:[\\w.-]+:)?'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?'+name+'\\s*>','i'));
  return m?decodeXml(m[1].replace(/<[^>]+>/g,'').trim()):'';
 };
 const matches=[...source.matchAll(/<(?:[\w.-]+:)?CodalLetterHeaderDto(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?CodalLetterHeaderDto\s*>/gi)];
 if(!/<(?:[\w.-]+:)?SearchReportListDto(?:\s|>)/i.test(source)&&!matches.length)throw Error('UNRECOGNIZED_CODAL_XML');
 const letters=matches.map(m=>({Symbol:tag(m[1],'Symbol'),Title:tag(m[1],'Title'),TracingNo:tag(m[1],'TracingNo'),
  PublishDateTime:tag(m[1],'PublishDateTime'),SentDateTime:tag(m[1],'SentDateTime'),
  HasExcel:/^true$/i.test(tag(m[1],'HasExcel')),HasPdf:/^true$/i.test(tag(m[1],'HasPdf'))}));
 const total=tag(source,'Total');
 return {Total:total===''?letters.length:Number(total),Page:Number(tag(source,'Page')||1),Letters:letters};
}
function validSearchProvenance(payload){
 if(!payload||typeof payload.sourceUrl!=='string')return false;
 let url;try{url=new URL(payload.sourceUrl);}catch{return false;}
 const direct=payload.source==='CODAL_DIRECT'&&payload.directCodal===true&&
  payload.originVerified===true&&payload.fallbackUsed===false&&url.origin==='https://search.codal.ir';
 const mirror=payload.source==='TSETMC_CODAL_MIRROR'&&payload.directCodal===false&&
  payload.originVerified===false&&payload.fallbackUsed===true&&
  typeof payload.fallbackReason==='string'&&typeof payload.primaryFailure==='string'&&
  url.protocol==='https:'&&['cdn.tsetmc.com','cdn10.tsetmc.com'].includes(url.hostname)&&
  /^\/api\/Codal\/GetPreparedDataByInsCode\/50\/[0-9]{8,25}$/.test(url.pathname);
 return direct||mirror;
}
function validateAttachmentEnvelope(body,tracingNo){
 if(!body||body.source!=='TSETMC_CODAL_MIRROR'||body.directCodal!==false||
  body.originVerified!==false||String(body.tracingNo)!==String(tracingNo)||
  !Array.isArray(body.attachments)||body.attachments.length>100)return null;
 const counts=new Map();
 for(const item of body.attachments){
  if(!item||!Number.isSafeInteger(item.rowOrder)||item.rowOrder<0||item.rowOrder>999999||
   !['pdf','xls','xlsx'].includes(item.fileExtension)||
   typeof item.fileName!=='string'||!item.fileName.trim()||item.fileName.length>180||
   /[\u0000-\u001f\u007f]/.test(item.fileName)||typeof item.ambiguousRowOrder!=='boolean')return null;
  counts.set(item.rowOrder,(counts.get(item.rowOrder)||0)+1);
 }
 if(body.attachments.some(item=>item.ambiguousRowOrder!==(counts.get(item.rowOrder)>1)))return null;
 return body.attachments;
}
async function requestJson(path,label){
 const response=await fetch(ROOT+path,{method:'GET',cache:'no-store',redirect:'error',
  headers:{Origin:ORIGIN,Accept:'application/json'},signal:AbortSignal.timeout(15000)});
 const allowOrigin=response.headers.get('access-control-allow-origin');
 if(allowOrigin!==ORIGIN)throw Object.assign(new Error(label+'_CORS'),{step:label,httpStatus:response.status,allowOrigin});
 const contentType=response.headers.get('content-type')||'';
 if(!response.ok){
  const failure=await response.json().catch(()=>({}));
  throw Object.assign(new Error(label+'_HTTP_'+response.status),{
   step:label,httpStatus:response.status,workerError:failure.error||null,
   upstreamStatus:failure.upstreamStatus??null,networkCategory:failure.networkCategory??null,
   networkErrorType:failure.networkErrorType??null,attempts:failure.attempts??null,
   fallbackReason:failure.fallbackReason??null,primaryFailure:failure.primaryFailure??null,
   responseKeys:Object.keys(failure||{}),retryAfter:response.headers.get('retry-after')||null
  });
 }
 if(!/json/i.test(contentType))throw Object.assign(new Error(label+'_CONTENT_TYPE'),{step:label,httpStatus:response.status,contentType});
 const raw=await boundedText(response,MAX_METADATA_BYTES);
 if(raw===null)throw Object.assign(new Error(label+'_RESPONSE_TOO_LARGE'),{step:label,httpStatus:response.status});
 let body;try{body=JSON.parse(raw);}catch{throw Object.assign(new Error(label+'_INVALID_JSON'),{step:label,httpStatus:response.status});}
 return {body,httpStatus:response.status,contentType};
}
async function main(){
 try{
  const preflight=await fetch(endpoint,{method:'OPTIONS',headers:{
   Origin:ORIGIN,'Access-Control-Request-Method':'GET'
  },signal:AbortSignal.timeout(15000)});
  if(preflight.status!==204||preflight.headers.get('access-control-allow-origin')!==ORIGIN){
   finish('UNVERIFIED_PREFLIGHT',{preflightStatus:preflight.status,allowOrigin:preflight.headers.get('access-control-allow-origin')});
   process.exitCode=1;return;
  }
  const denied=await fetch(endpoint,{headers:{Origin:'https://untrusted.invalid',Accept:'application/json'},signal:AbortSignal.timeout(15000)});
  if(denied.status!==403){
   finish('SECURITY_CHECK_FAILED',{wrongOriginStatus:denied.status});
   process.exitCode=1;return;
  }
   const norm=value=>String(value??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
  const instrumentSearch=await requestJson('/api/v1/public/tsetmc?resource=instrument-search&symbol='+encodeURIComponent(SYMBOL),'instrumentSearch');
  const instrumentRows=Array.isArray(instrumentSearch.body?.instrumentSearch)?instrumentSearch.body.instrumentSearch:[];
  const exactInstrument=instrumentRows.find(item=>norm(item?.lVal18AFC||item?.lVal18)===norm(SYMBOL)&&
   /^[0-9]{8,25}$/.test(String(item?.insCode??'')));
  if(!exactInstrument){
   finish('UNVERIFIED_TSETMC_INSTRUMENT_SEARCH',{instrumentSearchHttpStatus:instrumentSearch.httpStatus,
    instrumentSearchCount:instrumentRows.length});
   process.exitCode=1;return;
  }
  report.instrumentSearchHttpStatus=instrumentSearch.httpStatus;
  report.instrumentSearchCount=instrumentRows.length;
  report.instrumentId=String(exactInstrument.insCode);
  const search=await requestJson('/api/v1/public/codal-search?symbol='+encodeURIComponent(SYMBOL),'search');
  const payload=search.body;
  if(typeof payload?.raw!=='string'||typeof payload?.contentType!=='string'){
   finish('UNVERIFIED_WORKER_SCHEMA',{httpStatus:search.httpStatus,keys:Object.keys(payload||{})});
   process.exitCode=1;return;
  }
  if(!validSearchProvenance(payload)){
   finish('UNVERIFIED_SOURCE_PROVENANCE',{httpStatus:search.httpStatus,sourceType:payload.source||'UNKNOWN',
    sourceUrl:payload.sourceUrl||null,directCodal:payload.directCodal??null,
    originVerified:payload.originVerified??null,fallbackUsed:payload.fallbackUsed??null,
    fallbackReason:payload.fallbackReason||null,primaryFailure:payload.primaryFailure||null});
   process.exitCode=1;return;
  }
  const body=parsePayload(payload.raw,payload.contentType);
  const quality=verifySearchMetadata(body,SYMBOL);
  if(!quality.ok){
   finish(quality.status,{httpStatus:search.httpStatus,sourceType:payload.source,
    directCodalOriginVerified:payload.directCodal===true,returnedLetters:body.Letters?.length??0,
    rejectedReasons:quality.rejected?.map(x=>x.reason)??[]});
   process.exitCode=1;return;
  }
  const tracingNo=quality.accepted[0].tracing_no;
  const attachments=await requestJson('/api/v1/public/codal-attachments?tracingNo='+encodeURIComponent(tracingNo),'attachmentMetadata');
  const validAttachments=validateAttachmentEnvelope(attachments.body,tracingNo);
  if(validAttachments===null){
   finish('UNVERIFIED_ATTACHMENT_METADATA',{httpStatus:search.httpStatus,sourceType:payload.source,
    tracingNo,attachmentMetadataHttpStatus:attachments.httpStatus,
    attachmentSource:attachments.body?.source||'UNKNOWN',
    attachmentCount:Array.isArray(attachments.body?.attachments)?attachments.body.attachments.length:null});
   process.exitCode=1;return;
  }
  finish('LIVE_WORKER_READ_ONLY_VALIDATED',{
   sourceType:payload.source,sourceUrl:payload.sourceUrl,directCodalOriginVerified:payload.directCodal===true,
   fallbackUsed:payload.fallbackUsed===true,fallbackReason:payload.fallbackReason||null,
   primaryFailure:payload.primaryFailure||null,httpStatus:search.httpStatus,upstreamContentType:payload.contentType,
   totalResults:quality.total,returnedLetters:body.Letters?.length??0,acceptedLetters:quality.accepted.length,
   rejectedReasons:quality.rejected.map(x=>x.reason),sample:quality.accepted.slice(0,3),
   attachmentMetadataHttpStatus:attachments.httpStatus,attachmentTracingNo:tracingNo,
   attachmentMetadataCount:validAttachments.length,
   supportedAttachmentCount:validAttachments.filter(x=>x.supported===true).length,
   ambiguousAttachmentCount:validAttachments.filter(x=>x.ambiguousRowOrder===true).length,
   attachmentSamples:validAttachments.slice(0,5).map(x=>({rowOrder:x.rowOrder,fileExtension:x.fileExtension,ambiguousRowOrder:x.ambiguousRowOrder}))
  });
 }catch(error){
  const evidence=networkEvidence(error);
  finish(evidence.timeout?'UNVERIFIED_TIMEOUT':'UNVERIFIED_NETWORK_OR_SCHEMA',{
   ...evidence,failedStep:error?.step||null,httpStatus:error?.httpStatus??null,
   allowOrigin:error?.allowOrigin??null,networkErrorCode:evidence.networkCodes[0]||'UNKNOWN',
   workerError:error?.workerError??null,upstreamStatus:error?.upstreamStatus??null,
   networkCategory:error?.networkCategory??null,networkErrorType:error?.networkErrorType??null,
   attempts:error?.attempts??null,fallbackReason:error?.fallbackReason??null,
   primaryFailure:error?.primaryFailure??null,responseKeys:error?.responseKeys??[],
   retryAfter:error?.retryAfter??null,safeError:String(error?.message||error).slice(0,160)
  });
  process.exitCode=1;
 }
}
main().catch(error=>{finish('UNVERIFIED_DIAGNOSTIC_ERROR',{message:String(error?.message||error).slice(0,200)});process.exitCode=1;});
