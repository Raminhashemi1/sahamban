'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {HISTORICAL_TARGETS,run}=require('./codal-iran-relay-2026-followup-v1.cjs');
const {buildExpectedUpstreamSearchUrl}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const fixture=require('./fixtures/module-3-folad-mirror-evidence-reconciliation-v1.json');
const pdf=Buffer.from('%PDF-1.7 synthetic historical fixture');
const sha=crypto.createHash('sha256').update(pdf).digest('hex');
test('fixed historical inventory covers all remaining 2020–25 mirror candidates and the board correction once',()=>{
  const excluded=new Set(['921899','921904','1502445','1582657']);
  const expected=[...fixture.tsetmc.capitalEvents,...fixture.tsetmc.dividendEvents].map(x=>x.tracingNo).filter(x=>!excluded.has(x)).concat('751160').sort();
  assert.deepEqual(HISTORICAL_TARGETS.map(x=>x.tracingNo).sort(),expected);
  assert.equal(expected.length,11);
});
async function scenario(denyAt){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codal-historical-'));
  const calls=[];
  try{
    const report=await run({mode:'historical',appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',outputDir:dir,fetchImpl:async url=>{
      const u=new URL(url);calls.push(u);
      const h={'x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT','x-sahamban-relay-upstream-status':'200'};
      if(u.pathname==='/v1/codal/search'){
        const id=u.searchParams.get('tracingNo'),t=HISTORICAL_TARGETS.find(x=>x.tracingNo===id);
        assert.ok(t);assert.equal(u.searchParams.get('fromDate'),t.window.fromDate);assert.equal(u.searchParams.get('toDate'),t.window.toDate);
        if(id===denyAt)return new Response('',{status:429});
        const letter={TracingNo:id,Symbol:'فولاد',Title:t.titleIncludes+(id==='751160'?' - اصلاحیه':''),HasPdf:true,PdfUrl:'DownloadFile.aspx?hs=ABC%3D%3D&ft=1005&let=28'};
        return new Response(JSON.stringify({Total:1,Letters:[letter]}),{headers:{...h,'content-type':'application/json','x-sahamban-relay-upstream-url':buildExpectedUpstreamSearchUrl(id,t.window).href}});
      }
      assert.equal(u.pathname,'/v1/codal/document');
      return new Response(pdf,{headers:{...h,'content-type':'application/pdf','x-sahamban-relay-upstream-url':u.searchParams.get('url'),'x-sahamban-relay-document-format':'PDF','x-sahamban-relay-document-sha256':sha}});
    }});
    return {report,calls,files:fs.readdirSync(dir)};
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('bounded historical capture is at most 22 GETs and preserves partial results without legal promotion',async()=>{
  const {report,calls,files}=await scenario();
  assert.equal(report.status,'ALL_ELEVEN_OFFICIAL_PDFS_CAPTURED');
  assert.equal(calls.length,22);assert.equal(files.length,23);
  for(const k of ['legalRegistrationDateVerified','effectiveExDateVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(report[k],false);
  const partial=await scenario('751160');
  assert.equal(partial.calls.length,7);
  assert.equal(partial.report.status,'INCOMPLETE');
  assert.equal(partial.report.requests.length,4);
  assert.equal(partial.report.requests[0].status,'OFFICIAL_PDF_CAPTURED');
});
