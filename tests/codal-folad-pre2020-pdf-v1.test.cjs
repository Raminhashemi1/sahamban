'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {TARGETS,GAP_TARGETS,PAYMENT_TARGETS,FINANCIAL_TARGETS,run}=require('./codal-folad-pre2020-pdf-v1.cjs');
const {buildOfficialPdfUrl}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
test('fixed source inventory covers five capital windows, correction chains, three annual meetings and registration',()=>{
 assert.deepEqual(TARGETS.map(x=>x.tracingNo),['34346','128179','128112','175504','175929','176116','176171','175444','175511','230402','221500','515298','519147']);
 assert.equal(new Set(TARGETS.map(x=>x.marketDate)).size,5);
 for(const t of TARGETS){assert.equal(t.hasPdf,true);assert.match(buildOfficialPdfUrl(t),/^https:\/\/codal\.ir\/DownloadFile\.aspx\?/);}
});
async function scenario(denyAt,mode='capital'){
 const targets=mode==='financial'?FINANCIAL_TARGETS:mode==='payments'?PAYMENT_TARGETS:mode==='gaps'?GAP_TARGETS:TARGETS;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pre2020-pdf-'));
 const calls=[];const bytes=Buffer.from('%PDF-1.7 synthetic');
 try{
  const report=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',outputDir:dir,mode,fetchImpl:async url=>{
   const u=new URL(url);assert.equal(u.pathname,'/v1/codal/document');
   const t=targets[calls.length];calls.push(u);
   const sourceUrl=mode==='payments'?t.sourceUrl:buildOfficialPdfUrl(t);
   assert.equal(u.searchParams.get('url'),sourceUrl);
   if(calls.length===denyAt)return new Response('',{status:429});
   return new Response(bytes,{headers:{'content-type':'application/pdf','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':sourceUrl,'x-sahamban-relay-document-format':'PDF','x-sahamban-relay-document-sha256':createHash('sha256').update(bytes).digest('hex')}});
  }});
  return {report,calls,files:fs.readdirSync(dir)};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('13 document GETs only; no search, no financial acceptance; preserve partial evidence and stop on denial',async()=>{
 const x=await scenario();assert.equal(x.report.status,'ALL_THIRTEEN_ADVERTISED_PDFS_CAPTURED');assert.equal(x.calls.length,13);assert.equal(x.files.length,14);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(x.report[k],false);
 const y=await scenario(3);assert.equal(y.calls.length,3);assert.equal(y.report.status,'INCOMPLETE');assert.equal(y.files.length,3);
});

test('nine exact new advertised documents, no repeats, no attribution from metadata',async()=>{
 assert.deepEqual(GAP_TARGETS.map(x=>x.tracingNo),['49365','83508','286638','363426','366524','457311','557772','47709','49363']);
 assert.ok(GAP_TARGETS.every(x=>TARGETS.every(y=>x.tracingNo!==y.tracingNo)));
 const a=await scenario(undefined,'gaps');assert.equal(a.report.status,'ALL_NINE_ADVERTISED_PDFS_CAPTURED');assert.equal(a.calls.length,9);assert.equal(a.files.length,10);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(a.report[k],false);
 const b=await scenario(2,'gaps');assert.equal(b.calls.length,2);assert.equal(b.report.status,'INCOMPLETE');
});

test('two literal payment attachment links from captured HTML; no repeat of 404 index or promotion to decision',async()=>{
 assert.deepEqual(PAYMENT_TARGETS.map(x=>x.tracingNo),['19587','13632']);
 const a=await scenario(undefined,'payments');assert.equal(a.report.status,'BOTH_PAYMENT_PDFS_CAPTURED');assert.equal(a.calls.length,2);assert.equal(a.files.length,3);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(a.report[k],false);
 const b=await scenario(1,'payments');assert.equal(b.calls.length,1);assert.equal(b.report.status,'INCOMPLETE');
});

test('five financial disclosures are exact new candidates, not approved meeting decisions',async()=>{
 assert.deepEqual(FINANCIAL_TARGETS.map(x=>x.tracingNo),['13637','13638','13633','13666','13659']);
 assert.ok(FINANCIAL_TARGETS.every(x=>[...TARGETS,...GAP_TARGETS,...PAYMENT_TARGETS].every(y=>x.tracingNo!==y.tracingNo)));
 const a=await scenario(undefined,'financial');assert.equal(a.report.status,'ALL_FIVE_FINANCIAL_PDFS_CAPTURED');assert.equal(a.calls.length,5);assert.equal(a.files.length,6);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(a.report[k],false);
 const b=await scenario(2,'financial');assert.equal(b.calls.length,2);assert.equal(b.report.status,'INCOMPLETE');
});
