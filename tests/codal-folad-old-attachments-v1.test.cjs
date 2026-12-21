'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {TARGETS,run}=require('./codal-folad-old-attachments-v1.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const good='https://codal.ir/Reports/DownloadFile.aspx?id=ABCDEF123%3D%3D';
async function scenario(mode){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'old-attachments-'));
 const calls=[];
 try{
  const report=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',outputDir:dir,fetchImpl:async url=>{
   const u=new URL(url);calls.push(u);
   const h={'x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT','x-sahamban-relay-upstream-status':'200'};
   if(u.pathname.startsWith('/v1/codal/old-attachments/')){
    const target=TARGETS.find(t=>u.pathname.endsWith('/'+t.tracingNo));assert.ok(target);assert.equal(u.search,'');
    if(mode==='deny-index')return new Response('',{status:429});
    if(mode==='missing')return new Response('{"upstreamStatus":404}',{status:502,headers:{'content-length':'22'}});
    const bytes=Buffer.from(mode==='empty'?'<html>none</html>':mode==='many'?[1,2,3].map(i=>'<a href="/Reports/DownloadFile.aspx?id=ABCDEF123'+i+'">x</a>').join(''):'<table id="dgAttachmentList"><tr class="GridItem" onclick="window.open(&#39;DownloadFile.aspx?id=ABCDEF123%3D%3D&#39;);"><td>PDF</td></tr></table>');
    return new Response(bytes,{headers:{...h,'content-type':'application/octet-stream','x-sahamban-relay-original-content-type':'text/html','x-sahamban-relay-upstream-url':target.sourceUrl,'x-sahamban-relay-payload-sha256':sha(bytes)}});
   }
   assert.equal(u.pathname,'/v1/codal/document');assert.equal(u.searchParams.get('url'),good);
   if(mode==='deny-pdf')return new Response('',{status:403});
   const bytes=Buffer.from('%PDF-1.7 fixture');
   return new Response(bytes,{headers:{...h,'content-type':'application/pdf','x-sahamban-relay-upstream-url':good,'x-sahamban-relay-document-format':'PDF','x-sahamban-relay-document-sha256':sha(bytes)}});
  }});
  return {report,calls,files:fs.readdirSync(dir)};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('exact three indexes and literal PDF anchors; no financial acceptance',async()=>{
 assert.deepEqual(TARGETS.map(x=>x.tracingNo),['13663','19587','13632']);
 const a=await scenario('ok');assert.equal(a.report.status,'ALL_THREE_ATTACHMENT_LISTINGS_CAPTURED');assert.equal(a.calls.length,6);assert.equal(a.files.length,7);
 for(const k of ['directDecisionVerified','legalEffectiveDatesVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(a.report[k],false);
});
test('partial evidence is preserved; denial aborts all subsequent requests; ambiguous listings do not download',async()=>{
 for(const mode of ['empty','many','missing']){
  const a=await scenario(mode);assert.equal(a.report.status,'PARTIAL_ATTACHMENT_DISCOVERY');assert.equal(a.calls.length,3);
 }
 assert.equal((await scenario('deny-index')).calls.length,1);
 assert.equal((await scenario('deny-pdf')).calls.length,2);
});
