'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {TARGETS,SOURCE_URLS,run}=require('./codal-folad-registration-attachments-v1.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const good='https://codal.ir/Reports/DownloadFile.aspx?id=ABCDEF123%3D%3D';
async function scenario(mode){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-registration-indexes-'));
 const calls=[];
 try{
  const report=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',outputDir:dir,fetchImpl:async url=>{
   const u=new URL(url);calls.push(u);
   const id=u.pathname.split('/').at(-1);const target=TARGETS.find(x=>x.tracingNo===id);assert.ok(target);assert.equal(u.search,'');
   if(mode==='deny'&&id==='176310')return new Response('',{status:429});
   let raw='<html><body>no attachment</body></html>';
   if(mode==='links')raw='<html><body><a href="'+good+'">PDF</a></body></html>';
   if(mode==='many')raw=['ABCDEF123','ABCDEF124','ABCDEF125'].map(x=>'<a href="/Reports/DownloadFile.aspx?id='+x+'">PDF</a>').join('');
   const bytes=Buffer.from(raw);
   return new Response(bytes,{headers:{
    'x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT',
    'x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':SOURCE_URLS[id],
    'content-type':'application/octet-stream','x-sahamban-relay-original-content-type':'text/html',
    'x-sahamban-relay-payload-sha256':sha(bytes)
   }});
  }});
  return {report,calls,files:fs.readdirSync(dir),saved:JSON.parse(fs.readFileSync(path.join(dir,'capture.json'),'utf8'))};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('three exact Module 16 CODAL indexes are captured once; only sanitized official URLs and hashes are persisted',async()=>{
 assert.deepEqual(TARGETS.map(x=>x.tracingNo),['32977','176310','232739']);
 const a=await scenario('links');
 assert.equal(a.report.status,'ALL_THREE_OFFICIAL_INDEXES_CAPTURED');
 assert.equal(a.calls.length,3);
 assert.deepEqual(a.report.requests.map(x=>x.officialDownloadUrls),[[good],[good],[good]]);
 assert.ok(a.report.requests.every(x=>x.rawHtmlPersisted===false&&x.pdfBytesPersisted===false&&x.pageCaptured===true));
 assert.deepEqual(a.files,['capture.json']);
 const saved=JSON.stringify(a.saved);
 assert.ok(!saved.includes('<html>'));
 assert.ok(!saved.includes('PDF</a>'));
 assert.equal(a.report.legalEffectiveDatesVerified,false);
 assert.equal(a.report.priceAdjustmentAllowed,false);
 assert.equal(a.report.totalReturnApproved,false);
});
test('empty and ambiguous pages are reported without guessing or downloading PDFs; denial stops later requests',async()=>{
 const empty=await scenario('empty');
 assert.equal(empty.report.status,'ALL_THREE_OFFICIAL_INDEXES_CAPTURED');
 assert.ok(empty.report.requests.every(x=>x.status==='OFFICIAL_INDEX_CAPTURED_NO_LITERAL_PDF_LINK'));
 const many=await scenario('many');
 assert.ok(many.report.requests.every(x=>x.status==='OFFICIAL_INDEX_CAPTURED_MANUAL_REVIEW'));
 const denied=await scenario('deny');
 assert.equal(denied.calls.length,2);
 assert.equal(denied.report.status,'PARTIAL_INDEX_CAPTURE');
});
