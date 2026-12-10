'use strict';
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const WORKER='https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/public/tsetmc';
const PDF=Buffer.from('%PDF-1.7\nsynthetic-browser-only');
const tracingNo='1646290',mainTableRowId=782795;
const attachments=[
 {id:693628,fileName:'"گزارش.pdf"',fileExtension:'pdf',rowOrder:1},
 {id:693629,fileName:'"نسخه نهایی افشا.pdf"',fileExtension:'pdf',rowOrder:2}
];
const preparedData=attachments.map(a=>({
 symbol:'ونوین',tracingNo,title:'صورت‌های مالی میان‌دوره‌ای شش‌ماهه منتهی به ۱۴۰۵/۰۶/۳۱',
 mainTableRowID:mainTableRowId,publishDateTime_Gregorian:'2026-12-06T22:41:34',
 publishDateTime_DEven:20261206,attachmentID:a.id,fileName:a.fileName,fileExtension:a.fileExtension
}));
async function main(){
 const calls=[],pageErrors=[];
 const html='<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><body>'+
 '<section id="codalEvidenceV137">'+
 '<input id="codalEvidenceSymbolV137" value="ونوین">'+
 '<button id="codalEvidenceRunV137" type="button">جست‌وجوی کدال</button>'+
 '<button id="codalExchangeRunV166" type="button">جست‌وجوی فهرست بورس</button>'+
 '<p id="codalEvidenceStatusV137" aria-live="polite"></p>'+
 '<div id="codalEvidenceResultsV137"></div></section>'+
 '<script src="/codal-disclosure-v137.js"></script>'+
 '<script src="/codal-exchange-attachment-v167.js"></script>'+
 '</body></html>';
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  if(pathname==='/codal-test.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html);return;}
  if(['/codal-disclosure-v137.js','/codal-exchange-attachment-v167.js'].includes(pathname)){
   const file=path.join(process.cwd(),pathname.slice(1));
   if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
   res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);return;
  }
  res.writeHead(404);res.end();
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>pageErrors.push(String(e)));
  await page.route(WORKER+'**',async route=>{
   const request=route.request(),u=new URL(request.url()),resource=u.searchParams.get('resource');
   calls.push({resource,method:request.method(),url:request.url()});
   const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, OPTIONS',
    'Access-Control-Allow-Headers':'Authorization','Access-Control-Expose-Headers':'Content-Length, Content-Type',
    'Cache-Control':'no-store'};
   if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
   if(resource==='instrument-search'){
    await route.fulfill({status:200,headers:{...headers,'Content-Type':'application/json'},
     body:JSON.stringify({instrumentSearch:[{lVal18AFC:'ونوین',insCode:'47302318535715632'}]})});return;
   }
   if(resource==='disclosure-index'){
    await route.fulfill({status:200,headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({preparedData})});return;
   }
   if(resource==='attachment-by-tracing'){
    await route.fulfill({status:200,headers:{...headers,'Content-Type':'application/json'},
     body:JSON.stringify({fileAttachment:attachments.map(a=>({id:a.id,tracingNo,rowOrder:a.rowOrder,fileName:a.fileName,fileExtension:a.fileExtension}))})});return;
   }
   if(resource==='attachment-by-main-row'){
    await route.fulfill({status:200,headers:{...headers,'Content-Type':'application/json'},
     body:JSON.stringify({fileAttachment:attachments.map(a=>({id:a.id,rowOrder:0,fileName:a.fileName,fileExtension:a.fileExtension}))})});return;
   }
   if(resource==='attachment-content'){
    await route.fulfill({status:200,headers:{...headers,'Content-Type':'application/pdf','Content-Length':String(PDF.length)},body:PDF});return;
   }
   await route.fulfill({status:400,headers:{...headers,'Content-Type':'application/json'},body:'{"error":"UNEXPECTED_RESOURCE"}'});
  });
  await page.goto(origin+'/codal-test.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>localStorage.setItem('test-codal-attachment-sentinel','keep'));
  await page.locator('#codalEvidenceSymbolV137').fill('ونوین');
  await page.locator('#codalExchangeRunV166').click();
  await page.getByRole('button',{name:'دریافت پیوست‌ها و محاسبه هش'}).waitFor();
  const before=await page.evaluate(()=>localStorage.getItem('test-codal-attachment-sentinel'));
  await page.getByRole('button',{name:'دریافت پیوست‌ها و محاسبه هش'}).click();
  await page.locator('.codal-attachment-links a[download]').nth(1).waitFor();
  const status=await page.locator('#codalEvidenceResultsV137 small[aria-live="polite"]').innerText();
  const links=await page.locator('.codal-attachment-links a[download]').evaluateAll(nodes=>nodes.map(a=>({name:a.download,href:a.href})));
  const hashes=await page.locator('.codal-attachment-links small').allTextContents();
  const after=await page.evaluate(()=>localStorage.getItem('test-codal-attachment-sentinel'));
  assert.equal(links.length,2);assert.ok(links.every(x=>x.href.startsWith('blob:')));
  assert.ok(hashes.length>=2&&hashes.every(x=>/SHA-256: [0-9a-f]{64}/.test(x)));
  assert.match(status,/اصالت فایل کدال و ارقام مالی تأیید نشده‌اند/);
  assert.equal(before,'keep');assert.equal(after,before);
  assert.deepEqual([...new Set(calls.map(x=>x.resource))].sort(),
   ['attachment-by-main-row','attachment-by-tracing','attachment-content','disclosure-index','instrument-search'].sort());
  assert.equal(calls.filter(x=>x.resource==='attachment-content').length,2);
  assert.ok(calls.every(x=>x.method==='GET'),'browser requests must not require a preflight');
  assert.deepEqual(pageErrors,[]);
  fs.mkdirSync('test-artifacts',{recursive:true});
  await page.screenshot({path:'test-artifacts/codal-attachment-ui-browser-v167.png',fullPage:true});
  fs.writeFileSync('test-artifacts/codal-attachment-ui-browser-v167.json',JSON.stringify({
   status:'PASS_SYNTHETIC_BROWSER_UI_ONLY',resources:calls.map(x=>x.resource),attachmentLinks:links.length,
   sha256Displayed:hashes.length,localStorageUnchanged:before===after,financialEvidence:'INSUFFICIENT_EVIDENCE',
   originalReportVerified:false,tradingSignalsEnabled:false,pageErrors
  },null,2)+'\n');
  console.log('CODAL_ATTACHMENT_UI_BROWSER_EVIDENCE '+JSON.stringify({status:'PASS',links:links.length,sha256Displayed:hashes.length,localStorageUnchanged:before===after,financialEvidence:'INSUFFICIENT_EVIDENCE'}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
