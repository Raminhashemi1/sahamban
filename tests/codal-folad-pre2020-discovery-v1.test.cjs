'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {WINDOWS,PAGE_CAP,targets,run}=require('./codal-folad-pre2020-discovery-v1.cjs');
async function scenario(mode){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pre2020-'));
 const calls=[];
 try{
  const report=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',outputDir:dir,fetchImpl:async url=>{
   const u=new URL(url);calls.push(u);
   assert.equal(u.pathname,'/v1/codal/search');
   assert.equal(u.searchParams.get('symbol'),'فولاد');
   assert.equal(u.searchParams.has('tracingNo'),false);
   const window=WINDOWS.find(x=>x.fromDate===u.searchParams.get('fromDate'));
   assert.ok(window);assert.equal(u.searchParams.get('toDate'),window.toDate);
   const page=Number(u.searchParams.get('pageNumber'));
   if(mode==='denied')return new Response('',{status:429});
   const row={TracingNo:String(100000+page),Symbol:'فولاد',Title:'آگهی ثبت افزایش سرمایه',HasPdf:true};
   if(mode==='wrong')row.Symbol='دیگر';
   const payload={Total:mode==='cap'?100:mode==='duplicate'?2:1,Letters:[{...row,TracingNo:mode==='duplicate'?'100000':row.TracingNo}]};
   return new Response(JSON.stringify(payload),{headers:{'content-type':'application/json','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':targets('https://sahamban-codal-relay.liara.run',window,page).source}});
  }});
  return {report,calls,files:fs.readdirSync(dir)};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('five exact windows, no guessed tracking IDs, and no global history or financial promotion',async()=>{
 const {report,calls,files}=await scenario('ok');
 assert.equal(report.status,'FIVE_BOUNDED_WINDOWS_COMPLETE');
 assert.equal(calls.length,5);assert.equal(files.length,6);
 assert.equal(report.windows.every(x=>x.candidates.length===1),true);
 for(const k of ['allHistoryCovered','legalEffectiveDatesVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(report[k],false);
});
test('bounded pagination, duplicate rows and wrong identity never claim complete discovery',async()=>{
 for(const mode of ['cap','duplicate','wrong']){
  const {report,calls}=await scenario(mode);
  assert.equal(report.status,'PARTIAL_DISCOVERY');
  assert.ok(calls.length<=WINDOWS.length*PAGE_CAP);
 }
});
test('explicit denial stops every further request',async()=>{
 const {report,calls}=await scenario('denied');
 assert.equal(report.status,'PARTIAL_DISCOVERY');assert.equal(calls.length,1);
});
