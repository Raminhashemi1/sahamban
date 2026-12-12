'use strict';
const fs=require('node:fs');
const {chromium}=require('playwright');
const PAGE='https://raminhashemi1.github.io/sahamban/codal-mobile-origin-test.html';
const SYMBOL='ونوین';
const report={checkedAt:new Date().toISOString(),page:PAGE,viewport:{width:390,height:844,isMobile:true,hasTouch:true},
 scope:'One read-only browser-origin GET to the official search.codal.ir API from the exact published GitHub Pages origin. No mirror fallback, no document downloads, no portfolio or user data.'};
function finish(status,extra={}){
 Object.assign(report,extra);report.status=status;
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-official-browser-v163.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_OFFICIAL_BROWSER_STATUS: '+status);
 console.log('CODAL_OFFICIAL_BROWSER_EVIDENCE: '+JSON.stringify(report));
}
(async()=>{
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(20000);
  await page.goto(PAGE,{waitUntil:'domcontentloaded',timeout:30000});
  await page.addScriptTag({path:'codal-disclosure-v137.js'});
  const evidence=await page.evaluate(async({symbol})=>{
   const api=window.SahambanCodalV137;
   if(!api)throw new Error('CODAL_MODULE_NOT_LOADED');
   const url=new URL('https://search.codal.ir/api/search/v2/q');
   url.search=new URLSearchParams({Symbol:symbol,PageNumber:'1',LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true'}).toString();
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
    const response=await fetch(url.toString(),{
     method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
     signal:controller.signal,headers:{Accept:'application/json'}
    });
    const contentType=response.headers.get('content-type')||'';
    const length=response.headers.get('content-length');
    if(length&&(!/^\d+$/.test(length)||Number(length)>1048576))return {status:'UNVERIFIED_RESPONSE_SIZE',httpStatus:response.status,contentType};
    if(response.status===403)return {status:'DIRECT_CODAL_ACCESS_DENIED',httpStatus:403,contentType};
    if(response.status===429)return {status:'DIRECT_CODAL_RATE_LIMITED',httpStatus:429,contentType};
    if(!response.ok)return {status:'DIRECT_CODAL_HTTP_ERROR',httpStatus:response.status,contentType};
    const raw=await response.text();
    if(new TextEncoder().encode(raw).byteLength>1048576)return {status:'UNVERIFIED_RESPONSE_SIZE',httpStatus:response.status,contentType};
    const parsed=api.parsePayload(raw,contentType);
    const reviewed=api.review(parsed,symbol);
    return {status:reviewed.status==='SEARCH_METADATA_VALIDATED'?'DIRECT_CODAL_BROWSER_METADATA_VALIDATED':reviewed.status,
     httpStatus:response.status,contentType,returnedLetters:parsed.Letters.length,
     acceptedLetters:reviewed.items.length,sample:reviewed.items.slice(0,3).map(x=>({tracingNo:x.tracingNo,title:x.title,published:x.published}))};
   }finally{clearTimeout(timer);}
  },{symbol:SYMBOL});
  finish(evidence.status,evidence);
  await context.close();
  if(evidence.status!=='DIRECT_CODAL_BROWSER_METADATA_VALIDATED')process.exitCode=1;
 }catch(error){
  const message=String(error?.message||error);
  const timeout=error?.name==='TimeoutError'||error?.name==='AbortError'||/AbortError|signal is aborted|timeout/i.test(message);
  const cors=error?.name==='TypeError';
  finish(timeout?'DIRECT_CODAL_BROWSER_TIMEOUT':cors?'DIRECT_CODAL_BROWSER_CORS_OR_NETWORK':'DIRECT_CODAL_BROWSER_UNVERIFIED',
   {errorName:error?.name||'Error',safeError:String(error?.message||error).slice(0,180)});
  process.exitCode=1;
 }finally{await browser?.close().catch(()=>{});}
})().catch(error=>{finish('DIRECT_CODAL_BROWSER_DIAGNOSTIC_ERROR',{safeError:String(error?.message||error).slice(0,180)});process.exitCode=1;});
