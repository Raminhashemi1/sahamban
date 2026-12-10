'use strict';
// A fresh browser with an intercepted empty local page at the PWA origin.
// No existing user's browser, credentials, holdings, reports, or storage.
const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 let report={checkedAt:new Date().toISOString(),status:'UNVERIFIED_BROWSER',source:'TSETMC',financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage();
  const url='https://raminhashemi1.github.io/sahamban/__exchange_diagnostic__';
  await page.route(url,route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
  await page.goto(url);await page.addScriptTag({path:'codal-disclosure-v137.js'});
  const result=await page.evaluate(async()=>{
    try{const x=await window.SahambanCodalV137.searchExchange('ونوین');
     return {status:x.status,uniqueItems:x.items.length,financialEvidence:x.financialEvidence,originalReportVerified:x.originalReportVerified,tradingSignalsEnabled:x.tradingSignalsEnabled,example:x.items.slice(0,1).map(y=>({symbol:y.symbol,tracingNo:y.tracingNo,publishedGregorian:y.publishedGregorian}))};
    }catch(e){return {status:'UNVERIFIED_BROWSER_NETWORK_OR_CORS',errorType:e?.name||'Error',errorCode:String(e?.message||e).slice(0,120)};}
  });
  report={...report,...result};
  if(report.tradingSignalsEnabled!==false||report.financialEvidence!=='INSUFFICIENT_EVIDENCE')throw Error('unsafe evidence promotion');
 }finally{
  await browser.close();fs.mkdirSync('test-artifacts',{recursive:true});fs.writeFileSync('test-artifacts/exchange-disclosure-browser-v166.json',JSON.stringify(report,null,2)+'\n');console.log('EXCHANGE_BROWSER_EVIDENCE '+JSON.stringify(report));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
