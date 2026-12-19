'use strict';
// Exact advertised PDF links from official Run 15; no re-search, guessed IDs,
// arbitrary caller-supplied URLs, or inference of legal/financial acceptance.
const fs=require('node:fs');
const path=require('node:path');
const {buildRelayRoot}=require('./codal-iran-relay-document-capture-v1.cjs');
const {buildOfficialPdfUrl,captureOfficialPdf}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const source=require('../docs/evidence/2026-12-19/folad-pre2020-candidates.json');
const TARGETS=Object.freeze(source.pdfTargets.map(x=>Object.freeze({...x})));
const gapSource=require('../docs/evidence/2026-12-19/folad-old-adjustment-candidates.json');
const GAP_TARGETS=Object.freeze(gapSource.pdfTargets.map(x=>Object.freeze({...x})));
const paymentSource=require('../docs/evidence/2026-12-19/folad-old-payment-attachment-links.json');
const PAYMENT_TARGETS=Object.freeze(paymentSource.pdfTargets.map(x=>Object.freeze({...x})));
const financialSource=require('../docs/evidence/2026-12-19/folad-old-financial-statement-candidates.json');
const FINANCIAL_TARGETS=Object.freeze(financialSource.pdfTargets.map(x=>Object.freeze({...x})));
function paymentUrl(target){
 const u=new URL(target.sourceUrl);
 if(u.origin!=='https://codal.ir'||u.username||u.password||u.hash||u.pathname!=='/Reports/DownloadFile.aspx'||u.searchParams.size!==1||u.searchParams.getAll('id').length!==1||!/^[A-Za-z0-9+/_=-]{8,256}$/.test(u.searchParams.get('id')||''))throw Error('PAYMENT_LINK_INVALID');
 return u.href;
}
async function run({appName=process.env.LIARA_APP_NAME,token=process.env.CODAL_RELAY_TOKEN,fetchImpl=globalThis.fetch,mode='capital',outputDir=path.join('test-artifacts',mode==='financial'?'codal-folad-old-financial-pdf-v1':mode==='payments'?'codal-folad-old-payment-pdf-v1':mode==='gaps'?'codal-folad-old-adjustment-pdf-v1':'codal-folad-pre2020-pdf-v1')}={}){
 if(!['capital','gaps','payments','financial'].includes(mode))throw Error('CAPTURE_MODE_INVALID');
 const targets=mode==='financial'?FINANCIAL_TARGETS:mode==='payments'?PAYMENT_TARGETS:mode==='gaps'?GAP_TARGETS:TARGETS;
 const inventory=mode==='financial'?financialSource:mode==='payments'?paymentSource:mode==='gaps'?gapSource:source;
 const expectedCount=mode==='financial'?5:mode==='payments'?2:mode==='gaps'?9:13;
 const root=buildRelayRoot(appName);
 if(typeof token!=='string'||token.length<32)throw Error('CODAL_RELAY_TOKEN_INVALID');
 if(targets.length!==expectedCount||new Set(targets.map(x=>x.tracingNo)).size!==expectedCount)throw Error('TARGET_INVENTORY_INVALID');
 fs.mkdirSync(outputDir,{recursive:true});
 const report={schema:mode==='financial'?'sahamban.codal.folad-old-financial-pdf.v1':mode==='payments'?'sahamban.codal.folad-old-payment-pdf.v1':mode==='gaps'?'sahamban.codal.folad-old-adjustment-pdf.v1':'sahamban.codal.folad-pre2020-pdf.v1',sourceRun:inventory.sourceRun,sourceArchiveSha256:inventory.sourceArchiveSha256,checkedAt:new Date().toISOString(),requests:[],status:'INCOMPLETE',legalEffectiveDatesVerified:false,correctionPrecedenceVerified:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
 for(const target of targets){
  const row={...target,status:'INCOMPLETE'};report.requests.push(row);
  try{
   if(target.hasPdf!==true||(mode!=='payments'&&(typeof target.pdfUrl!=='string'||!target.pdfUrl))||!/^[1-9]\d{0,11}$/.test(target.tracingNo))throw Error('ADVERTISED_PDF_REQUIRED');
   const sourceUrl=mode==='payments'?paymentUrl(target):buildOfficialPdfUrl(target);
   const captured=await captureOfficialPdf({root,token,sourceUrl,fetchImpl,timeoutMs:30000});
   const file='codal-'+target.tracingNo+'.pdf';
   fs.writeFileSync(path.join(outputDir,file),captured.bytes);
   row.pdf={...captured,bytes:undefined,file};
   row.status='OFFICIAL_PDF_CAPTURED';
  }catch(error){row.error=String(error?.message||error).slice(0,200);if(/_HTTP_(401|403|429)$/.test(row.error))break;}
 }
 if(report.requests.length===targets.length&&report.requests.every(x=>x.status==='OFFICIAL_PDF_CAPTURED'))report.status=mode==='financial'?'ALL_FIVE_FINANCIAL_PDFS_CAPTURED':mode==='payments'?'BOTH_PAYMENT_PDFS_CAPTURED':mode==='gaps'?'ALL_NINE_ADVERTISED_PDFS_CAPTURED':'ALL_THIRTEEN_ADVERTISED_PDFS_CAPTURED';
 fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
 console.log((mode==='financial'?'CODAL_FOLAD_OLD_FINANCIAL_PDFS: ':mode==='payments'?'CODAL_FOLAD_OLD_PAYMENT_PDFS: ':mode==='gaps'?'CODAL_FOLAD_OLD_ADJUSTMENT_PDFS: ':'CODAL_FOLAD_PRE2020_PDFS: ')+JSON.stringify(report));
 return report;
}
if(require.main===module)run({mode:process.argv[2]||'capital'}).then(r=>{if(!['ALL_THIRTEEN_ADVERTISED_PDFS_CAPTURED','ALL_NINE_ADVERTISED_PDFS_CAPTURED','BOTH_PAYMENT_PDFS_CAPTURED','ALL_FIVE_FINANCIAL_PDFS_CAPTURED'].includes(r.status))process.exitCode=1;}).catch(e=>{console.error(String(e?.message||e).slice(0,200));process.exitCode=1;});
module.exports={TARGETS,GAP_TARGETS,PAYMENT_TARGETS,FINANCIAL_TARGETS,run};
