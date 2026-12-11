'use strict';
// Live, read-only CODAL connection probe in a real mobile-browser viewport.
// Loads the published GitHub Pages origin so the Worker sees the exact allowed CORS Origin.
// No holdings, broker files, local backups, credentials or document bytes are accessed.
const fs=require('node:fs');
const {chromium}=require('playwright');
const PAGE='https://raminhashemi1.github.io/sahamban/market-connectivity-test.html#codal-diagnostic';
const WORKER='https://sahamban-pro-pilot.rhashemi284.workers.dev';
const SYMBOL='ونوین';
const report={checkedAt:new Date().toISOString(),page:PAGE,symbol:SYMBOL,
 viewport:{width:390,height:844,isMobile:true,hasTouch:true},
 scope:'One read-only GET for one public issuer through the published page and exact PWA Origin. No user or portfolio data; no filing downloads.',
 status:'RUNNING'};
function finish(status,extra={}){
 report.status=status;Object.assign(report,extra);
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-mobile-live-v157.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_MOBILE_LIVE_STATUS: '+status);
 console.log('CODAL_MOBILE_LIVE_EVIDENCE: '+JSON.stringify(report));
}
(async()=>{
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page=await context.newPage();
  let workerResponse=null,workerRequest=null,requestFailure=null;
  page.on('request',request=>{
   if(request.url().startsWith(WORKER+'/api/v1/public/codal-search')){
    workerRequest={method:request.method(),hasBody:Boolean(request.postData()),urlPath:new URL(request.url()).pathname};
   }
  });
  page.on('response',response=>{
   if(response.url().startsWith(WORKER+'/api/v1/public/codal-search'))workerResponse=response;
  });
  page.on('requestfailed',request=>{
   if(request.url().startsWith(WORKER+'/api/v1/public/codal-search'))requestFailure=request.failure()?.errorText||'REQUEST_FAILED';
  });
  await page.goto(PAGE,{waitUntil:'domcontentloaded',timeout:25000});
  await page.locator('#codal-run').waitFor({state:'visible',timeout:12000});
  await page.locator('#codal-run').click();
  await page.waitForFunction(()=>{
   const button=document.getElementById('codal-run');
   const status=document.getElementById('codal-status');
   return Boolean(button&&status&&!button.disabled&&!status.textContent.includes('هنوز آزمایشی اجرا نشده'));
  },null,{timeout:30000}).catch(()=>{});
  const pageStatus=await page.locator('#codal-status').innerText().catch(()=> '');
  const resultCount=await page.locator('#codal-results').locator('p').count().catch(()=>0);
  let responseBody=null,responseHeaders={};
  if(workerResponse){
   responseHeaders=await workerResponse.allHeaders();
   responseBody=await workerResponse.json().catch(()=>null);
  }
  const httpStatus=workerResponse?.status()??null;
  let status='UNVERIFIED_LIVE_RESULT';
  if(httpStatus===200&&/فهرست اطلاعیه‌های کدال/.test(pageStatus)&&resultCount>0)
   status='MOBILE_BROWSER_DISCLOSURE_METADATA_AVAILABLE';
  else if(httpStatus===502&&responseBody?.error==='UPSTREAM_NETWORK_ERROR')
   status='UNVERIFIED_WORKER_UPSTREAM';
  else if(httpStatus===403||responseHeaders['access-control-allow-origin']!=='https://raminhashemi1.github.io')
   status='UNVERIFIED_CORS_ORIGIN';
  else if(requestFailure)status='UNVERIFIED_BROWSER_NETWORK';
  finish(status,{
   httpStatus,workerError:responseBody?.error||null,
   attempts:responseBody?.attempts??null,networkCategory:responseBody?.networkCategory??null,
   networkErrorType:responseBody?.networkErrorType??null,upstreamStatus:responseBody?.upstreamStatus??null,
   fallbackReason:responseBody?.fallbackReason??null,primaryFailure:responseBody?.primaryFailure??null,
   fallbackUsed:responseBody?.fallbackUsed===true,
   allowOrigin:responseHeaders['access-control-allow-origin']||null,
   workerRequest,requestFailure,pageStatus:pageStatus.slice(0,600),resultCount,
   note:status==='MOBILE_BROWSER_DISCLOSURE_METADATA_AVAILABLE'
    ?'Mobile viewport reached the deployed Worker and displayed validated public disclosure metadata; source provenance must still be read from the page.'
    :'No successful mobile disclosure metadata was established. A transport failure is not evidence that the issuer has no disclosures.'
  });
  await context.close();
 }catch(error){
  finish('UNVERIFIED_MOBILE_BROWSER_TEST',{errorName:error?.name||'Error',
   safeError:String(error?.message||error).slice(0,180),requestFailure});
  process.exitCode=1;
 }finally{await browser?.close().catch(()=>{});}
})().catch(error=>{finish('UNVERIFIED_DIAGNOSTIC_ERROR',{safeError:String(error?.message||error).slice(0,180)});process.exitCode=1;});
