'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {chromium}=require('playwright');

const root=process.cwd();
const holdings={version:2,created:'2026-12-10T00:00:00.000Z',holdings:[
 {symbol:'وملل',quantity:120,buy:4300,current:4840}
]};
const holdingsJson=JSON.stringify(holdings);
const codes=['24644999329120295','11982429911960831','11982429911960832'];
const validCode=codes[0];
function tehranDate(){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
 return Date.UTC(p.year,p.month-1,p.day);
}
const today=tehranDate();
const history=Array.from({length:20},(_,i)=>{
 const d=new Date(today-(19-i)*86400000);
 return {dEven:String(d.getUTCFullYear())+String(d.getUTCMonth()+1).padStart(2,'0')+String(d.getUTCDate()).padStart(2,'0'),pClosing:4800+i,qTotTran5J:10000,zTotTran:25,qTotCap:48000000};
});
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.split('/').at(-1);
 if(!['portfolio-pilot-v61.html','portfolio-pilot-v61.js'].includes(name)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':name.endsWith('.js')?'application/javascript':'text/html'});
 res.end(fs.readFileSync(root+'/'+name));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 try{
  await page.addInitScript(saved=>{
   localStorage.setItem('sahamban-broker-holdings-v1',saved);
   window.__historyEvent=null;
   window.addEventListener('sahamban:verified-historical-quotes-v50',e=>{window.__historyEvent=e.detail.quotes;});
  },holdingsJson);
  await page.route('https://cdn.tsetmc.com/api/**',async route=>{
   const url=new URL(route.request().url()),path=url.pathname,code=path.split('/').at(-1);
   if(path.includes('/Instrument/GetInstrumentSearch/')){
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({instrumentSearch:codes.map(insCode=>({insCode,lVal18AFC:'وملل',lVal30:'اعتباری ملل'}))})});
    return;
   }
   if(path.includes('/ClosingPrice/GetClosingPriceInfo/')){
    if(code===codes[1]){await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({closingPriceInfo:{insCode:validCode,pClosing:4840,pDrCotVal:4840,dEven:history.at(-1).dEven,hEven:121741,qTotCap:48000000,qTotTran5J:10000,zTotTran:25}})});return;}
    if(code!==validCode){await route.fulfill({status:500,contentType:'application/json',body:'{}'});return;}
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({closingPriceInfo:{insCode:validCode,pClosing:4840,pDrCotVal:4840,dEven:history.at(-1).dEven,hEven:121741,qTotCap:48000000,qTotTran5J:10000,zTotTran:25}})});
    return;
   }
   if(path.includes('/Instrument/GetInstrumentInfo/')){
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({instrumentInfo:{insCode:code,cIsin:'TEST'+code,instrumentID:'TEST'+code,flow:1,yVal:'300'}})});
    return;
   }
   if(path.includes('/ClosingPrice/GetClosingPriceDailyList/')){
    const id=path.split('/').at(-2);
    if(id!==validCode){await route.fulfill({status:503,contentType:'application/json',body:'{}'});return;}
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({closingPriceDaily:history})});
    return;
   }
   await route.fulfill({status:404,contentType:'application/json',body:'{}'});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/portfolio-pilot-v61.html');

  await page.locator('#livePortfolioRefresh').click();
  await page.waitForFunction(()=>document.querySelector('#livePortfolioStatus')?.textContent.includes('بررسی شناسه‌های دقیق وملل ناقص است'));
  assert.equal(await page.locator('#livePortfolioTable').isVisible(),false,'partial instrument resolution must not render portfolio valuation');
  assert.match(await page.locator('#livePortfolioStatus').innerText(),/هیچ شناسه‌ای انتخاب نشد/);
  assert.match(await page.locator('#livePortfolioStatus').innerText(),/پاسخ قیمت برای شناسه درخواست‌شده نیست/,'HTTP 200 with a mismatched insCode must fail identity verification');
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1')),holdingsJson,'holdings must remain byte-for-byte unchanged');

  await page.locator('#technicalHistoryAllV50').click();
  await page.waitForFunction(()=>document.querySelector('#technicalStatusV50')?.textContent.includes('بررسی شناسه‌های دقیق وملل ناقص است'));
  const event=await page.evaluate(()=>window.__historyEvent);
  assert.equal(event.length,1);
  assert.equal(event[0].symbol,'وملل');
  assert.equal(event[0].history,null,'one successful history must not be promoted while other exact candidates failed');
  assert.match(event[0].error,/بررسی شناسه‌های دقیق وملل ناقص است/);
  assert.equal(await page.locator('#instrumentMappingPanel').isVisible(),true,'all candidates must remain available for explicit user review');
  assert.equal(await page.locator('#instrumentMappingPanel select option').count(),4,'placeholder plus all three exact candidates');
  assert.match(await page.locator('#instrumentMappingPanel').innerText(),/خطای تاریخچه/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1')),holdingsJson,'history diagnostics must not rewrite holdings');
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-instrument-mappings-v1')),null,'ambiguous identities must not be persisted automatically');

  const savedMapping=JSON.stringify({'وملل':codes[1]});
  await page.evaluate(value=>localStorage.setItem('sahamban-instrument-mappings-v1',value),savedMapping);
  await page.locator('#livePortfolioRefresh').click();
  await page.waitForFunction(()=>document.querySelector('#livePortfolioStatus')?.textContent.includes('شناسه ذخیره‌شده'));
  assert.equal(await page.locator('#livePortfolioTable').isVisible(),false,'a failed saved mapping must not fall back to another candidate');
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-instrument-mappings-v1')),savedMapping,'an existing user mapping must remain byte-for-byte unchanged');

  await page.locator('#technicalHistoryAllV50').click();
  await page.waitForFunction(()=>document.querySelector('#technicalStatusV50')?.textContent.includes('شناسه ذخیره‌شده'));
  const savedEvent=await page.evaluate(()=>window.__historyEvent);
  assert.equal(savedEvent[0].history,null,'failed saved mapping must not be replaced by another candidate history');
  assert.match(savedEvent[0].error,/شناسه ذخیره‌شده/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1')),holdingsJson,'existing mapping diagnostics must not rewrite holdings');
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-instrument-mappings-v1')),savedMapping,'a failed saved mapping must be preserved unchanged');
  console.log('PASS: multiple exact TSETMC candidates with partial HTTP failures block both portfolio valuation and technical history; existing user holdings and saved mappings remain unchanged.');
 }finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
