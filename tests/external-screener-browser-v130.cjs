'use strict';
/* v130 synthetic Chromium acceptance. TSETMC-shaped responses are local Playwright fixtures only. */
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
async function main(){
 const root=process.cwd(),server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1)||'index.html'),file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(err,body)=>err?res.writeHead(404).end():res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html;charset=utf-8'}).end(body));
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({serviceWorkers:'block',locale:'fa-IR',viewport:{width:390,height:780}});
  const page=await context.newPage(),errors=[],calls=[],symbolByCode=new Map(),historyCalls=new Map();
  let nextCode=123456780000;
  page.on('pageerror',e=>errors.push(e.message));
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  const now=new Date(Date.UTC(+p.year,+p.month-1,+p.day));
  const hist=Array.from({length:100},(_,i)=>{const d=new Date(now);d.setUTCDate(d.getUTCDate()-(99-i));return {dEven:Number(d.toISOString().slice(0,10).replaceAll('-','')),pClosing:1000+i*2+Math.sin(i)*15};});
  await page.route('https://cdn.tsetmc.com/api/**',async route=>{
   const url=route.request().url();calls.push(url);
   const segments=new URL(url).pathname.split('/').filter(Boolean);
   if(url.includes('/GetInstrumentSearch/')){
    const symbol=decodeURIComponent(segments.at(-1));
    if(symbol==='ناموجود'){
     await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({instrumentSearch:[]})});
     return;
    }
    const code=String(nextCode++);
    symbolByCode.set(symbol,code);if(!historyCalls.has(symbol))historyCalls.set(symbol,0);
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({instrumentSearch:[{lVal18AFC:symbol,insCode:code}]})});
    return;
   }
   const code=segments.at(-2),symbol=[...symbolByCode.entries()].find(([,v])=>v===code)?.[0]||'unknown';
   const count=(historyCalls.get(symbol)||0)+1;historyCalls.set(symbol,count);
   if(symbol==='خطا'&&count===1){
    await route.fulfill({status:503,contentType:'application/json',body:'{}'});
    return;
   }
   if(symbol==='شبکه'&&count===1){
    await route.abort('failed');
    return;
   }
   const rows=symbol==='تاریخچه‌کوتاه'?hist.slice(-12):hist;
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({closingPriceDaily:rows})});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'load'});
  const synthetic='{"version":2,"holdings":[{"symbol":"ساختگی","quantity":1,"buy":100,"current":100}]}';
  await page.evaluate(value=>localStorage.setItem('sahamban-broker-holdings-v1',value),synthetic);
  await page.locator('#sahambanModulesV87 a[href="#externalScreenerV130"]').click();
  await page.waitForFunction(()=>document.getElementById('externalScreenerV130')?.hidden===false);

  // Two-symbol batch: the UI must display only exclusions while price basis is unverified.
  let before=calls.length;
  await page.locator('#externalNamesV130').fill('فولاد، شستا');
  await page.locator('#externalRunV130').click();
  await page.waitForFunction(()=>document.querySelectorAll('#externalResultsV130 p.notice').length===2);
  assert.match(await page.locator('#externalStatusV130').innerText(),/۰ نماد با مبنای قیمت تأییدشده تحلیل شد/);
  assert.match(await page.locator('#externalResultsV130').innerText(),/مبنای قیمت/);
  assert.equal(await page.locator('#externalResultsV130 details').count(),0);
  assert.equal(calls.length-before,4);

  // Maximum eight-symbol batch remains bounded; no unverified score is rendered.
  before=calls.length;
  const eight=Array.from({length:8},(_,i)=>'نماد'+(i+1));
  await page.locator('#externalNamesV130').fill(eight.join('،'));
  await page.locator('#externalRunV130').click();
  await page.waitForFunction(()=>document.querySelectorAll('#externalResultsV130 p.notice').length===8);
  assert.match(await page.locator('#externalStatusV130').innerText(),/۰ نماد با مبنای قیمت/);
  assert.equal(await page.locator('#externalResultsV130 details').count(),0);
  assert.equal(calls.length-before,16);

  // A missing identity and short history do not suppress independent exclusions.
  before=calls.length;
  await page.locator('#externalNamesV130').fill('فولاد،ناموجود،تاریخچه‌کوتاه');
  await page.locator('#externalRunV130').click();
  await page.waitForFunction(()=>document.querySelectorAll('#externalResultsV130 p.notice').length===3);
  assert.match(await page.locator('#externalResultsV130').innerText(),/ناموجود: تحلیل نشد/);
  assert.match(await page.locator('#externalResultsV130').innerText(),/تاریخچه‌کوتاه: تحلیل نشد/);
  assert.equal(calls.length-before,5);

  // Invalid requests stop before any market access.
  before=calls.length;
  await page.locator('#externalNamesV130').fill('فولاد، فولاد');
  await page.locator('#externalRunV130').click();
  assert.match(await page.locator('#externalStatusV130').innerText(),/تکراری/);
  assert.equal(calls.length,before);
  await page.locator('#externalNamesV130').fill('');
  await page.locator('#externalRunV130').click();
  assert.match(await page.locator('#externalStatusV130').innerText(),/۱ تا ۸/);
  assert.equal(calls.length,before);
  await page.locator('#externalNamesV130').fill(Array.from({length:9},(_,i)=>'نماد'+(i+1)).join('،'));
  await page.locator('#externalRunV130').click();
  assert.match(await page.locator('#externalStatusV130').innerText(),/۸/);
  assert.equal(calls.length,before);

  // HTTP 503 is translated into a useful Persian message and retry remains possible.
  before=calls.length;
  await page.locator('#externalNamesV130').fill('خطا');
  await page.locator('#externalRunV130').click();
  await page.waitForFunction(()=>document.querySelector('#externalResultsV130 p.notice')?.textContent.includes('منبع اطلاعات بازار موقتاً پاسخ‌گو نیست'));
  await page.waitForFunction(()=>document.getElementById('externalRunV130')?.disabled===false);
  assert.equal(calls.length-before,2);
  await page.locator('#externalRunV130').click();
  await page.waitForFunction(()=>document.querySelector('#externalResultsV130 p.notice')?.textContent.includes('مبنای قیمت'));
  await page.waitForFunction(()=>document.getElementById('externalRunV130')?.disabled===false);
  assert.equal(calls.length-before,4);

  // A transport failure is translated and a second attempt recovers to the expected basis block.
  before=calls.length;
  await page.locator('#externalNamesV130').fill('شبکه');
  await page.locator('#externalRunV130').click();
  await page.waitForFunction(()=>document.querySelector('#externalResultsV130 p.notice')?.textContent.includes('ارتباط با منبع اطلاعات بازار برقرار نشد'));
  await page.waitForFunction(()=>document.getElementById('externalRunV130')?.disabled===false);
  assert.equal(calls.length-before,2);
  await page.locator('#externalRunV130').click();
  await page.waitForFunction(()=>document.querySelector('#externalResultsV130 p.notice')?.textContent.includes('مبنای قیمت'));
  await page.waitForFunction(()=>document.getElementById('externalRunV130')?.disabled===false);
  assert.equal(calls.length-before,4);

  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1')),synthetic);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('PASS v130: 1/2/8-symbol batches, mixed failures, invalid input, localized HTTP/network errors, retry recovery, fail-closed price basis and holdings isolation');
 }finally{
  await browser?.close();
  await new Promise(ok=>server.close(ok));
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
