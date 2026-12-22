'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {MEETING_CANDIDATES}=require('./codal-original-candidate-probe-v1.cjs');
const CANDIDATES=MEETING_CANDIDATES;

const TOKEN_MIN_LENGTH=32;
const MAX_DOCUMENT_BYTES=15*1024*1024;
const APP_NAME_PATTERN=/^sahamban-codal-relay(?:-[a-z0-9]{3,8})?$/;

function buildRelayRoot(appName){
 if(typeof appName!=='string'||!APP_NAME_PATTERN.test(appName))throw new Error('LIARA_APP_NAME_INVALID');
 return 'https://'+appName+'.liara.run';
}
function officialPdfUrl(raw){
 if(typeof raw!=='string'||raw.length>2048||!raw.startsWith('https://')||/[\s\\\u0000-\u001F\u007F]/.test(raw))return null;
 let url;
 try{url=new URL(raw);}catch{return null;}
 const host=url.hostname.toLowerCase();
 const allowedHost=host==='codal.ir'||host==='www.codal.ir';
 const allowedPath=/^\/DownloadFile\.aspx$/i.test(url.pathname)||/^\/Reports\/DownloadFile\.aspx$/i.test(url.pathname);
 if(!allowedHost||url.protocol!=='https:'||url.username||url.password||url.port||url.hash||!allowedPath||url.searchParams.size===0)return null;
 return url.href;
}
async function boundedResponseBytes(response){
 const declared=response.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||!Number.isSafeInteger(Number(declared))||Number(declared)>MAX_DOCUMENT_BYTES)){
  try{await response.body?.cancel();}catch{}
  return null;
 }
 if(!response.body||typeof response.body.getReader!=='function')return null;
 const reader=response.body.getReader();
 const chunks=[];
 let total=0;
 try{
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   if(!value)continue;
   const chunk=Buffer.from(value);
   total+=chunk.length;
   if(total>MAX_DOCUMENT_BYTES){
    try{await reader.cancel();}catch{}
    return null;
   }
   chunks.push(chunk);
  }
 }catch{return null;}
 finally{try{reader.releaseLock();}catch{}}
 if(total===0||(declared!==null&&total!==Number(declared)))return null;
 return Buffer.concat(chunks,total);
}
function isFixedCandidateSet(candidates){
 return Array.isArray(candidates)&&candidates.length===CANDIDATES.length&&
  candidates.every((candidate,index)=>{
   const fixed=CANDIDATES[index];
   return candidate&&candidate.tracingNo===fixed.tracingNo&&
    candidate.eventType===fixed.eventType&&candidate.pdfUrl===fixed.pdfUrl&&
    candidate.minutesUrl===fixed.minutesUrl;
  });
}
function delay(ms){return ms>0?new Promise(resolve=>setTimeout(resolve,ms)):Promise.resolve();}
async function captureDocuments({
 appName,
 token,
 fetchImpl=globalThis.fetch,
 outputDir=path.join(process.cwd(),'test-artifacts','codal-original-candidates-relay-v1'),
 reportPath=path.join(process.cwd(),'test-artifacts','codal-original-candidate-relay-capture-v1.json'),
 delayMs=350,
 timeoutMs=30000,
 candidates=CANDIDATES
}={}){
 const root=buildRelayRoot(appName);
 if(typeof token!=='string'||token.length<TOKEN_MIN_LENGTH)throw new Error('CODAL_RELAY_TOKEN_INVALID');
 if(!isFixedCandidateSet(candidates))throw new Error('CODAL_CANDIDATE_SET_INVALID');
 fs.mkdirSync(outputDir,{recursive:true});
 fs.mkdirSync(path.dirname(reportPath),{recursive:true});
 const documents=[];
 for(const candidate of candidates){
  const requests=[
   {documentRole:'main_report_pdf',rawUrl:candidate.pdfUrl},
   {documentRole:'assembly_minutes',rawUrl:candidate.minutesUrl}
  ];
  for(const request of requests){
   const sourceUrl=officialPdfUrl(request.rawUrl);
   if(!sourceUrl){
    documents.push({tracingNo:candidate.tracingNo,eventType:candidate.eventType,documentRole:request.documentRole,
     sourceUrl:null,status:'INVALID_OFFICIAL_CODAL_PDF_URL'});
    continue;
   }
   const relayUrl=new URL('/v1/codal/document',root);
   relayUrl.searchParams.set('url',sourceUrl);
   let response;
   try{
    response=await fetchImpl(relayUrl.href,{
     method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(timeoutMs),
     headers:{Authorization:'Bearer '+token,Accept:'application/pdf'}
    });
   }catch(error){
    documents.push({tracingNo:candidate.tracingNo,eventType:candidate.eventType,documentRole:request.documentRole,
     sourceUrl,status:'NETWORK_ERROR',errorName:String(error?.name||'Error'),
     errorCode:String(error?.cause?.code||error?.code||'')||null});
    await delay(delayMs);
    continue;
   }
   const contentType=String(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()||null;
   const transport=response.headers.get('x-sahamban-relay-transport');
   const relaySource=response.headers.get('x-sahamban-relay-source');
   const upstreamStatus=response.headers.get('x-sahamban-relay-upstream-status');
   const upstreamUrl=response.headers.get('x-sahamban-relay-upstream-url');
   const format=response.headers.get('x-sahamban-relay-document-format');
   const reportedSha=response.headers.get('x-sahamban-relay-document-sha256');
   const base={tracingNo:candidate.tracingNo,eventType:candidate.eventType,documentRole:request.documentRole,
    sourceUrl,httpStatus:response.status,contentType,transport,relaySource,upstreamStatus,
    upstreamUrlMatches:upstreamUrl===sourceUrl,format};
   if(response.redirected===true||!response.ok||response.status!==200){
    documents.push({...base,status:response.status===403?'HTTP_403_FORBIDDEN':
     response.status===429?'HTTP_429_RATE_LIMITED':'RELAY_HTTP_ERROR'});
    await delay(delayMs);
    continue;
   }
   if(transport!=='iran'||relaySource!=='CODAL_DIRECT'||upstreamStatus!=='200'||upstreamUrl!==sourceUrl){
    documents.push({...base,status:'RELAY_PROVENANCE_MISMATCH'});
    await delay(delayMs);
    continue;
   }
   if(contentType!=='application/pdf'||format!=='PDF'){
    documents.push({...base,status:'UNVERIFIED_DOCUMENT_CONTENT_TYPE_OR_FORMAT'});
    await delay(delayMs);
    continue;
   }
   const bytes=await boundedResponseBytes(response);
   if(!bytes){
    documents.push({...base,status:'DOCUMENT_SIZE_INVALID'});
    await delay(delayMs);
    continue;
   }
   if(bytes.length<5||bytes.subarray(0,5).toString('ascii')!=='%PDF-'){
    documents.push({...base,status:'UNVERIFIED_PDF_SIGNATURE',byteCount:bytes.length});
    await delay(delayMs);
    continue;
   }
   const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
   if(!/^[a-f0-9]{64}$/i.test(String(reportedSha||''))||reportedSha.toLowerCase()!==sha256){
    documents.push({...base,status:'RELAY_SHA256_MISMATCH',byteCount:bytes.length,sha256});
    await delay(delayMs);
    continue;
   }
   const suffix=request.documentRole==='main_report_pdf'?'main-report':'assembly-minutes';
   const fileName='codal-'+candidate.tracingNo+'-'+suffix+'.pdf';
   fs.writeFileSync(path.join(outputDir,fileName),bytes,{flag:'w'});
   documents.push({...base,status:'OFFICIAL_PDF_BYTES_CAPTURED_TRANSPORT_VERIFIED',
    byteCount:bytes.length,sha256,fileName,reportedSha256Matches:true});
   await delay(delayMs);
  }
 }
 const captured=documents.filter(x=>x.status==='OFFICIAL_PDF_BYTES_CAPTURED_TRANSPORT_VERIFIED');
 const capturedPdfBytesTotal=captured.reduce((sum,item)=>sum+Number(item.byteCount||0),0);
 const report={
  schema:'sahamban.codal.iran-relay-original-pdf-capture.v1',
  checkedAt:new Date().toISOString(),
  relayApp:appName,
  scope:'Six fixed official CODAL PDF URLs (three main reports and three assembly minutes), read-only GET through the temporary Iran relay; no retries; redirects rejected; each byte stream capped at 15 MiB.',
  candidateCount:candidates.length,
  requestCount:documents.length,
  capturedPdfDocumentCount:captured.length,
  capturedPdfBytesTotal,
  status:captured.length===documents.length?'ALL_SIX_OFFICIAL_PDF_BYTES_CAPTURED':
   captured.length?'PARTIAL_OFFICIAL_PDF_CAPTURE':'NO_OFFICIAL_PDF_CAPTURED',
  documents,
  recordRelationships:[{
   trackingNos:['921904','922050'],
   sameMeetingDateTimeJalali:'1401/05/11 10:00',
   relationship:'UNRESOLVED',
   correctionChainVerified:false,
   countAsSeparateDividendEvents:false
  }],
  officialOriginTransportVerified:captured.length===documents.length,
  originalReportVerified:false,
  legalEventVerified:false,
  financialEvidence:'INSUFFICIENT_EVIDENCE',
  adjustmentAllowed:false,
  totalReturnApproved:false,
  tradingSignalsEnabled:false
 };
 fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
 return report;
}
async function main(){
 const report=await captureDocuments({appName:process.env.LIARA_APP_NAME,token:process.env.CODAL_RELAY_TOKEN});
 console.log('CODAL_IRAN_RELAY_DOCUMENT_CAPTURE: '+JSON.stringify({
  status:report.status,requestCount:report.requestCount,
  capturedPdfDocumentCount:report.capturedPdfDocumentCount,
  capturedPdfBytesTotal:report.capturedPdfBytesTotal
 }));
 if(report.status!=='ALL_SIX_OFFICIAL_PDF_BYTES_CAPTURED'){
  console.error('CODAL_IRAN_RELAY_DOCUMENT_CAPTURE_INCOMPLETE: all six fixed official PDFs were not captured');
  process.exitCode=1;
 }
}
if(require.main===module){
 main().catch(error=>{
  console.error('CODAL_IRAN_RELAY_DOCUMENT_CAPTURE_FATAL: '+String(error?.name||'Error'));
  process.exitCode=1;
 });
}
module.exports=Object.freeze({TOKEN_MIN_LENGTH,MAX_DOCUMENT_BYTES,APP_NAME_PATTERN,buildRelayRoot,officialPdfUrl,boundedResponseBytes,isFixedCandidateSet,captureDocuments});
