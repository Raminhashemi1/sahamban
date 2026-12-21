'use strict';
// Capture only three exact, previously identified Module 16 CODAL attachment indexes.
// Persist sanitized hashes and literal official DownloadFile URLs only; never raw HTML or PDFs.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {buildRelayRoot,boundedResponseBytes}=require('./codal-iran-relay-document-capture-v1.cjs');
const {extractAttachmentUrls}=require('./codal-1502445-official-attachment-v1.cjs');
const TARGETS=Object.freeze([
 {tracingNo:'32977',title:'صدور مجوز، بیانیه ثبت و گزارش توجیهی افزایش سرمایه (به پیوست)',purpose:'capital permit / registration statement'},
 {tracingNo:'176310',title:'ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی عادی سالیانه سال مالی منتهی به ۲۹/۱۲/۱۳۹۳ (به پیوست)',purpose:'issuer commitment / registration timing'},
 {tracingNo:'232739',title:'تعهد ثبت افزایش سرمایه تا قبل از برگزاری مجمع عمومی سالیانه سال مالی منتهی به ۱۳۹۴/۱۲/۲۹ (به پیوست)',purpose:'issuer commitment / registration timing'}
]);
const SOURCE_URLS=Object.freeze({
 '32977':'https://codal.ir/Reports/Attachment.aspx?LetterSerial=OtpLh0jgrHExOL4o1IcXJw%3d%3d',
 '176310':'https://codal.ir/Reports/Attachment.aspx?LetterSerial=CISNncEQQQaQQQM37FqmQSu6hEWw%3d%3d',
 '232739':'https://codal.ir/Reports/Attachment.aspx?LetterSerial=gDkWQDMprhO4F52wJwPKwQ%3d%3d'
});
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
async function run({appName=process.env.LIARA_APP_NAME,token=process.env.CODAL_RELAY_TOKEN,fetchImpl=globalThis.fetch,outputDir=path.join('test-artifacts','codal-folad-registration-attachments-v1')}={}){
 const root=buildRelayRoot(appName);
 if(typeof token!=='string'||token.length<32)throw Error('CODAL_RELAY_TOKEN_INVALID');
 if(TARGETS.map(x=>x.tracingNo).join(',')!=='32977,176310,232739')throw Error('TARGET_INVENTORY_INVALID');
 fs.mkdirSync(outputDir,{recursive:true});
 const report={schema:'sahamban.codal.folad-registration-attachment-indexes.v1',checkedAt:new Date().toISOString(),requests:[],status:'INCOMPLETE',rawPagesPersisted:false,pdfBytesPersisted:false,legalEffectiveDatesVerified:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
 let denied=false;
 for(const target of TARGETS){
  if(denied)break;
  const sourceUrl=SOURCE_URLS[target.tracingNo];
  const row={...target,sourceUrl,status:'INCOMPLETE',officialDownloadUrls:[],rawHtmlPersisted:false,pdfBytesPersisted:false,pageCaptured:false};
  report.requests.push(row);
  try{
   const response=await fetchImpl(root+'/v1/codal/registration-attachments/'+target.tracingNo,{
    method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),
    headers:{Authorization:'Bearer '+token,Accept:'application/octet-stream'}
   });
   row.httpStatus=response.status;
   if(response.status!==200){
    const length=response.headers.get('content-length');
    if(length!==null&&/^\d+$/.test(length)&&Number(length)<=4096){
     try{const b=await boundedResponseBytes(response);const j=JSON.parse(b.toString('utf8'));if(Number.isInteger(j.upstreamStatus))row.upstreamHttpStatus=j.upstreamStatus;}catch{}
    }
    throw Error('RELAY_HTTP_'+response.status);
   }
   const h=response.headers;
   if(response.redirected||h.get('x-sahamban-relay-transport')!=='iran'||h.get('x-sahamban-relay-source')!=='CODAL_DIRECT'||
      h.get('x-sahamban-relay-upstream-status')!=='200'||h.get('x-sahamban-relay-upstream-url')!==sourceUrl||
      h.get('content-type')!=='application/octet-stream'||!['text/html','application/xhtml+xml'].includes(h.get('x-sahamban-relay-original-content-type')))
    throw Error('PROVENANCE_UNVERIFIED');
   const bytes=await boundedResponseBytes(response);
   if(!bytes||bytes.length>2*1024*1024||sha(bytes)!==h.get('x-sahamban-relay-payload-sha256'))throw Error('PAGE_BYTES_UNVERIFIED');
   const urls=extractAttachmentUrls(bytes);
   row.pageCaptured=true;row.pageByteCount=bytes.length;row.pageSha256=sha(bytes);
   row.advertisedAttachmentCount=urls.length;row.officialDownloadUrls=urls;
   row.status=urls.length===0?'OFFICIAL_INDEX_CAPTURED_NO_LITERAL_PDF_LINK':
     urls.length>2?'OFFICIAL_INDEX_CAPTURED_MANUAL_REVIEW':'OFFICIAL_INDEX_CAPTURED_LINKS_FOUND';
  }catch(error){
   row.error=String(error?.message||error).slice(0,160);
   if([401,403,429].includes(row.httpStatus))denied=true;
  }
 }
 report.status=report.requests.length===TARGETS.length&&report.requests.every(x=>x.pageCaptured)
   ?'ALL_THREE_OFFICIAL_INDEXES_CAPTURED':'PARTIAL_INDEX_CAPTURE';
 fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_FOLAD_REGISTRATION_ATTACHMENT_INDEXES: '+JSON.stringify(report));
 return report;
}
if(require.main===module)run().then(r=>{if(r.status!=='ALL_THREE_OFFICIAL_INDEXES_CAPTURED')process.exitCode=1;})
 .catch(e=>{console.error(String(e?.message||e).slice(0,160));process.exitCode=1;});
module.exports={TARGETS,SOURCE_URLS,run};
