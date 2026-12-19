'use strict';
// Capture only the three known 2026 filing candidates. Original transport does
// not establish governing version, legal date, ex-date, or adjustment approval.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {buildRelayRoot}=require('./codal-iran-relay-document-capture-v1.cjs');
const {searchByTracingNo,buildOfficialPdfUrl,captureOfficialPdf,normalizeFa}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const TARGETS=Object.freeze([
  Object.freeze({tracingNo:'1502445',role:'extraordinary_meeting',titleIncludes:'تصمیمات مجمع عمومی فوق العاده',window:Object.freeze({fromDate:'1404/12/01',toDate:'1405/01/31'}),capturePdf:false}),
  Object.freeze({tracingNo:'1502666',role:'registration_candidate',titleIncludes:'ثبت افزایش سرمایه',window:Object.freeze({fromDate:'1404/12/01',toDate:'1405/01/31'}),capturePdf:false}),
  Object.freeze({tracingNo:'1582657',role:'dividend_correction_candidate',titleIncludes:'تصمیمات مجمع عمومی عادی سالیانه',window:Object.freeze({fromDate:'1405/05/01',toDate:'1405/06/31'}),capturePdf:false})
]);
async function run({appName=process.env.LIARA_APP_NAME,token=process.env.CODAL_RELAY_TOKEN,fetchImpl=globalThis.fetch,outputDir=path.join('test-artifacts','codal-folad-2026-followup-v1')}={}){
  const root=buildRelayRoot(appName);
  if(typeof token!=='string'||token.length<32)throw Error('CODAL_RELAY_TOKEN_INVALID');
  fs.mkdirSync(outputDir,{recursive:true});
  const report={schema:'sahamban.codal.folad-2026-followup.v1',checkedAt:new Date().toISOString(),symbol:'فولاد',requests:[],status:'INCOMPLETE',legalRegistrationDateVerified:false,effectiveExDateVerified:false,correctionPrecedenceVerified:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
  for(const target of TARGETS){
    const row={tracingNo:target.tracingNo,role:target.role,window:target.window,status:'INCOMPLETE'};
    report.requests.push(row);
    try{
      const meta=await searchByTracingNo({root,token,tracingNo:target.tracingNo,target,window:target.window,fetchImpl,timeoutMs:30000,preserveRaw:bytes=>{
        const file='search-'+target.tracingNo+'.json';
        fs.writeFileSync(path.join(outputDir,file),bytes);
        row.rawSearch={file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
      }});
      row.metadata=meta;
      if(target.role==='dividend_correction_candidate'&&!normalizeFa(meta.title).includes('اصلاحیه'))throw Error('CODAL_CORRECTION_TITLE_UNVERIFIED');
      if(meta.hasPdf!==true){
        row.status='OFFICIAL_METADATA_ONLY_PDF_NOT_ADVERTISED';
        continue;
      }
      const sourceUrl=buildOfficialPdfUrl(meta);
      const captured=await captureOfficialPdf({root,token,sourceUrl,fetchImpl,timeoutMs:30000});
      const file='codal-'+target.tracingNo+'.pdf';
      fs.writeFileSync(path.join(outputDir,file),captured.bytes);
      row.pdf={...captured,bytes:undefined,file};
      row.status='OFFICIAL_PDF_CAPTURED';
    }catch(error){
      row.error=String(error?.message||error).slice(0,200);
      if(/_HTTP_(401|403|429)$/.test(row.error))break;
    }
  }
  report.status=report.requests.length===TARGETS.length&&report.requests.every(x=>x.status==='OFFICIAL_PDF_CAPTURED')?'ALL_THREE_OFFICIAL_PDFS_CAPTURED':'INCOMPLETE';
  fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
  console.log('CODAL_FOLAD_2026_FOLLOWUP: '+JSON.stringify({status:report.status,requests:report.requests.map(x=>({tracingNo:x.tracingNo,status:x.status,error:x.error,rawSearch:x.rawSearch,pdf:x.pdf?{file:x.pdf.file,sha256:x.pdf.sha256,byteCount:x.pdf.byteCount}:null}))}));
  return report;
}
if(require.main===module)run().then(r=>{if(r.status!=='ALL_THREE_OFFICIAL_PDFS_CAPTURED')process.exitCode=1;}).catch(e=>{console.error(String(e?.message||e).slice(0,200));process.exitCode=1;});
module.exports={TARGETS,run};
