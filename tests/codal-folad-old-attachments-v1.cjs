'use strict';
// Capture only three exact attachment index pages from Run 18 and up to two
// literal official PDF anchors per index. Preserve partial results; no retries.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {buildRelayRoot,boundedResponseBytes}=require('./codal-iran-relay-document-capture-v1.cjs');
const {captureOfficialPdf}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const {extractAttachmentUrls}=require('./codal-1502445-official-attachment-v1.cjs');
const source=require('../docs/evidence/2026-12-19/folad-old-adjustment-candidates.json');
const TARGETS=Object.freeze(source.attachmentOnlyPriority.map(x=>Object.freeze({...x,sourceUrl:'https://codal.ir'+x.attachmentUrl})));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
async function run({appName=process.env.LIARA_APP_NAME,token=process.env.CODAL_RELAY_TOKEN,fetchImpl=globalThis.fetch,outputDir=path.join('test-artifacts','codal-folad-old-attachments-v1')}={}){
 const root=buildRelayRoot(appName);
 if(typeof token!=='string'||token.length<32)throw Error('CODAL_RELAY_TOKEN_INVALID');
 if(TARGETS.map(x=>x.tracingNo).join(',')!=='13663,19587,13632')throw Error('TARGET_INVENTORY_INVALID');
 fs.mkdirSync(outputDir,{recursive:true});
 const report={schema:'sahamban.codal.folad-old-attachments.v1',sourceRun:source.sourceRun,sourceArchiveSha256:source.sourceArchiveSha256,checkedAt:new Date().toISOString(),requests:[],status:'INCOMPLETE',directDecisionVerified:false,legalEffectiveDatesVerified:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
 let denied=false;
 for(const target of TARGETS){
  if(denied)break;
  const row={...target,status:'INCOMPLETE',attachments:[]};report.requests.push(row);
  try{
   const response=await fetchImpl(root+'/v1/codal/old-attachments/'+target.tracingNo,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+token,Accept:'application/octet-stream'}});
   row.httpStatus=response.status;
   if(response.status!==200){
    // Diagnostic only; read a bounded error payload, never treat it as evidence.
    const length=response.headers.get('content-length');
    if(length!==null&&/^\d+$/.test(length)&&Number(length)<=4096){
     try{const b=await boundedResponseBytes(response);const j=JSON.parse(b.toString('utf8'));if(Number.isInteger(j.upstreamStatus))row.upstreamHttpStatus=j.upstreamStatus;}catch{}
    }
    throw Error('RELAY_HTTP_'+response.status);
   }
   const h=response.headers;
   if(response.redirected||h.get('x-sahamban-relay-transport')!=='iran'||h.get('x-sahamban-relay-source')!=='CODAL_DIRECT'||h.get('x-sahamban-relay-upstream-status')!=='200'||h.get('x-sahamban-relay-upstream-url')!==target.sourceUrl||h.get('content-type')!=='application/octet-stream'||!['text/html','application/xhtml+xml'].includes(h.get('x-sahamban-relay-original-content-type')))throw Error('PROVENANCE_UNVERIFIED');
   const bytes=await boundedResponseBytes(response);
   if(!bytes||bytes.length>2*1024*1024||sha(bytes)!==h.get('x-sahamban-relay-payload-sha256'))throw Error('PAGE_BYTES_UNVERIFIED');
   row.file=target.tracingNo+'-index.html';row.byteCount=bytes.length;row.sha256=sha(bytes);fs.writeFileSync(path.join(outputDir,row.file),bytes);
   row.status='OFFICIAL_INDEX_CAPTURED';
   const urls=extractAttachmentUrls(bytes);row.advertisedAttachmentCount=urls.length;
   if(!urls.length){row.status='NO_LITERAL_ALLOWED_ATTACHMENT_LINKS';continue;}
   if(urls.length>2){row.status='TOO_MANY_CANDIDATES_MANUAL_REVIEW';continue;}
   for(const [i,sourceUrl] of urls.entries()){
    const doc={sourceUrl,status:'INCOMPLETE'};row.attachments.push(doc);
    try{
     const pdf=await captureOfficialPdf({root,token,sourceUrl,fetchImpl,timeoutMs:30000});
     doc.file=target.tracingNo+'-attachment-'+(i+1)+'.pdf';doc.byteCount=pdf.byteCount;doc.sha256=pdf.sha256;
     fs.writeFileSync(path.join(outputDir,doc.file),pdf.bytes);doc.status='OFFICIAL_PDF_CAPTURED';
    }catch(error){doc.error=String(error?.message||error).slice(0,160);if(/_HTTP_(401|403|429)$/.test(doc.error)){denied=true;break;}}
   }
   row.status=row.attachments.length===urls.length&&row.attachments.every(x=>x.status==='OFFICIAL_PDF_CAPTURED')?'ALL_ADVERTISED_PDFS_CAPTURED':'PARTIAL_ATTACHMENT_CAPTURE';
  }catch(error){row.error=String(error?.message||error).slice(0,160);if([401,403,429].includes(row.httpStatus))denied=true;}
 }
 report.status=report.requests.length===TARGETS.length&&report.requests.every(x=>x.status==='ALL_ADVERTISED_PDFS_CAPTURED')?'ALL_THREE_ATTACHMENT_LISTINGS_CAPTURED':'PARTIAL_ATTACHMENT_DISCOVERY';
 fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_FOLAD_OLD_ATTACHMENTS: '+JSON.stringify(report));
 return report;
}
if(require.main===module)run().then(r=>{if(r.status!=='ALL_THREE_ATTACHMENT_LISTINGS_CAPTURED')process.exitCode=1;}).catch(e=>{console.error(String(e?.message||e).slice(0,160));process.exitCode=1;});
module.exports={TARGETS,run};
