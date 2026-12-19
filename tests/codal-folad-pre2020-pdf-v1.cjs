'use strict';
// Exact advertised PDF links from official Run 15; no re-search, guessed IDs,
// arbitrary caller-supplied URLs, or inference of legal/financial acceptance.
const fs=require('node:fs');
const path=require('node:path');
const {buildRelayRoot}=require('./codal-iran-relay-document-capture-v1.cjs');
const {buildOfficialPdfUrl,captureOfficialPdf}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const source=require('../docs/evidence/2026-12-19/folad-pre2020-candidates.json');
const TARGETS=Object.freeze(source.pdfTargets.map(x=>Object.freeze({...x})));
async function run({appName=process.env.LIARA_APP_NAME,token=process.env.CODAL_RELAY_TOKEN,fetchImpl=globalThis.fetch,outputDir=path.join('test-artifacts','codal-folad-pre2020-pdf-v1')}={}){
 const root=buildRelayRoot(appName);
 if(typeof token!=='string'||token.length<32)throw Error('CODAL_RELAY_TOKEN_INVALID');
 if(TARGETS.length!==13||new Set(TARGETS.map(x=>x.tracingNo)).size!==13)throw Error('TARGET_INVENTORY_INVALID');
 fs.mkdirSync(outputDir,{recursive:true});
 const report={schema:'sahamban.codal.folad-pre2020-pdf.v1',sourceRun:source.sourceRun,sourceArchiveSha256:source.sourceArchiveSha256,checkedAt:new Date().toISOString(),requests:[],status:'INCOMPLETE',legalEffectiveDatesVerified:false,correctionPrecedenceVerified:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
 for(const target of TARGETS){
  const row={...target,status:'INCOMPLETE'};report.requests.push(row);
  try{
   if(target.hasPdf!==true||typeof target.pdfUrl!=='string'||!target.pdfUrl||!/^[1-9]\d{0,11}$/.test(target.tracingNo))throw Error('ADVERTISED_PDF_REQUIRED');
   const sourceUrl=buildOfficialPdfUrl(target);
   const captured=await captureOfficialPdf({root,token,sourceUrl,fetchImpl,timeoutMs:30000});
   const file='codal-'+target.tracingNo+'.pdf';
   fs.writeFileSync(path.join(outputDir,file),captured.bytes);
   row.pdf={...captured,bytes:undefined,file};
   row.status='OFFICIAL_PDF_CAPTURED';
  }catch(error){row.error=String(error?.message||error).slice(0,200);if(/_HTTP_(401|403|429)$/.test(row.error))break;}
 }
 if(report.requests.length===TARGETS.length&&report.requests.every(x=>x.status==='OFFICIAL_PDF_CAPTURED'))report.status='ALL_THIRTEEN_ADVERTISED_PDFS_CAPTURED';
 fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_FOLAD_PRE2020_PDFS: '+JSON.stringify(report));
 return report;
}
if(require.main===module)run().then(r=>{if(r.status!=='ALL_THIRTEEN_ADVERTISED_PDFS_CAPTURED')process.exitCode=1;}).catch(e=>{console.error(String(e?.message||e).slice(0,200));process.exitCode=1;});
module.exports={TARGETS,run};
