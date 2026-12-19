'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {TARGETS,run}=require('./codal-iran-relay-2026-followup-v1.cjs');
const {buildExpectedUpstreamSearchUrl}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const pdf=Buffer.from('%PDF-1.7 synthetic followup');
const sha=crypto.createHash('sha256').update(pdf).digest('hex');
const appName='sahamban-codal-relay',token='test-token-0123456789-abcdefghijklmnop';
async function scenario(change){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-2026-'));
  const calls=[];
  try{
    const report=await run({appName,token,outputDir:dir,fetchImpl:async url=>{
      const u=new URL(url);calls.push(u);
      const headers={'x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT','x-sahamban-relay-upstream-status':'200'};
      if(u.pathname==='/v1/codal/search'){
        const id=u.searchParams.get('tracingNo');
        const t=TARGETS.find(x=>x.tracingNo===id);
        assert.ok(t);assert.equal(u.searchParams.get('fromDate'),t.window.fromDate);assert.equal(u.searchParams.get('toDate'),t.window.toDate);
        const letter={TracingNo:id,Symbol:'فولاد',Title:t.titleIncludes+(id==='1582657'?' - اصلاحیه':''),HasPdf:true,PdfUrl:'DownloadFile.aspx?hs=ABC%3D%3D&ft=1005&let=28'};
        const status=change?.(letter,t)||200;
        return new Response(JSON.stringify({Total:1,Letters:[letter]}),{status,headers:{...headers,'content-type':'application/json','x-sahamban-relay-upstream-url':buildExpectedUpstreamSearchUrl(id,t.window).href}});
      }
      assert.equal(u.pathname,'/v1/codal/document');
      return new Response(pdf,{headers:{...headers,'content-type':'application/pdf','x-sahamban-relay-upstream-url':u.searchParams.get('url'),'x-sahamban-relay-document-format':'PDF','x-sahamban-relay-document-sha256':sha}});
    }});
    return {report,calls,files:fs.readdirSync(dir)};
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('exact three known candidates, bounded windows, raw searches and PDFs preserved',async()=>{
  assert.deepEqual(TARGETS.map(x=>x.tracingNo),['1502445','1502666','1582657']);
  const {report,calls,files}=await scenario();
  assert.equal(report.status,'ALL_THREE_OFFICIAL_PDFS_CAPTURED');
  assert.equal(calls.length,6);
  assert.equal(files.length,7);
  for(const k of ['legalRegistrationDateVerified','effectiveExDateVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(report[k],false);
});
test('missing PDF, mismatched title, or correction not established never promotes evidence',async()=>{
  const {report,calls}=await scenario((l,t)=>{
    if(t.tracingNo==='1502445')l.HasPdf=false;
    if(t.tracingNo==='1502666')l.Title='اطلاعیه دیگر';
    if(t.tracingNo==='1582657')l.Title=t.titleIncludes;
  });
  assert.equal(report.status,'INCOMPLETE');
  assert.equal(calls.length,3);
  assert.equal(report.requests[0].status,'OFFICIAL_METADATA_ONLY_PDF_NOT_ADVERTISED');
  assert.match(report.requests[1].error,/TITLE_MISMATCH/);
  assert.match(report.requests[2].error,/CORRECTION_TITLE_UNVERIFIED/);
});
test('explicit denial stops the remaining requests',async()=>{
  const {report,calls}=await scenario(()=>429);
  assert.equal(report.status,'INCOMPLETE');assert.equal(calls.length,1);
});
