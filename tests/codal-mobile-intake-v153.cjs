'use strict';
/* Mobile-browser acceptance for the CODAL metadata -> local file -> XLSX flow. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

function u16(b,o,v){b.writeUInt16LE(v,o);}
function u32(b,o,v){b.writeUInt32LE(v>>>0,o);}
function storedZip(files){
 const local=[],central=[];let offset=0;
 for(const [name,value] of Object.entries(files)){
  const n=Buffer.from(name,'utf8'),raw=Buffer.from(value,'utf8');
  const lh=Buffer.alloc(30),ch=Buffer.alloc(46);
  u32(lh,0,0x04034b50);u16(lh,6,0);u16(lh,8,0);
  u32(lh,14,0);u32(lh,18,raw.length);u32(lh,22,raw.length);
  u16(lh,26,n.length);u16(lh,28,0);
  u32(ch,0,0x02014b50);u16(ch,8,0);u16(ch,10,0);
  u32(ch,16,0);u32(ch,20,raw.length);u32(ch,24,raw.length);
  u16(ch,28,n.length);u16(ch,30,0);u16(ch,32,0);u32(ch,42,offset);
  local.push(lh,n,raw);central.push(ch,n);
  offset+=lh.length+n.length+raw.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22),count=Object.keys(files).length;
 u32(end,0,0x06054b50);u16(end,8,count);u16(end,10,count);
 u32(end,12,directory.length);u32(end,16,offset);u16(end,20,0);
 return Buffer.concat([...local,directory,end]);
}
const xlsx=storedZip({
 'xl/workbook.xml':'<?xml version="1.0"?><workbook><sheets><sheet name="صورت مالی" sheetId="1"/></sheets></workbook>',
 'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>سود خالص</t></is></c><c r="B1"><v>1234</v></c></row></sheetData></worksheet>'
});
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml',
 '.png':'image/png','.webmanifest':'application/manifest+json','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
 let pathname;
 try{pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{res.writeHead(400).end();return;}
 if(pathname==='/')pathname='/index.html';
 const target=path.resolve(root,'.'+pathname);
 if(!target.startsWith(root+path.sep)&&target!==root){res.writeHead(403).end();return;}
 fs.readFile(target,(error,data)=>{
  if(error){res.writeHead(404).end('not found');return;}
  res.writeHead(200,{'content-type':types[path.extname(target)]||'application/octet-stream',
   'cache-control':'no-store','content-length':data.length});
  res.end(data);
 });
});
(async()=>{
 const engine=process.env.SAHAMBAN_CODAL_ENGINE==='webkit'?'webkit':'chromium';
 const browserType=engine==='webkit'?webkit:chromium;
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address=server.address(),origin='http://127.0.0.1:'+address.port;
 const workerOrigin='https://sahamban-pro-pilot.rhashemi284.workers.dev';
 const browser=await browserType.launch({headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',acceptDownloads:true});
 const page=await context.newPage();
 const external=[];
 const raw={Total:1,Page:1,Letters:[{Symbol:'ونوین',Title:'صورت‌های مالی میان‌دوره‌ای نمونه',
  TracingNo:'1234567890',PublishDateTime:'۱۴۰۵/۰۸/۱۳ ۱۰:۳۰:۰۰',Url:'',ExcelUrl:'',
  HasExcel:true,HasPdf:true}]};
 const envelope={raw:JSON.stringify(raw),contentType:'application/json',source:'TSETMC_CODAL_MIRROR',
  sourceUrl:'https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567',
  instrumentId:'12345678901234567',directCodal:false,originVerified:false};
 const attachmentEnvelope={source:'TSETMC_CODAL_MIRROR',directCodal:false,originVerified:false,
  symbol:'ونوین',tracingNo:'1234567890',attachments:[
   {id:'693628',rowOrder:1,fileName:'گزارش تفسیری.pdf',fileExtension:'pdf'}
  ]};
 await page.addInitScript(({workerOrigin,envelope,attachmentEnvelope})=>{
  const original=window.fetch.bind(window);
  window.__codalMockFetchCount=0;window.__codalAttachmentMockCount=0;window.__codalBinaryMockCount=0;\n  window.__codalAttachmentRequests=[];window.__codalBinaryRequests=[];
  window.fetch=(input,init)=>{
   let url;try{url=new URL(typeof input==='string'?input:input.url,location.href);}catch{return original(input,init);}
   if(url.origin===workerOrigin&&url.pathname==='/api/v1/public/codal-search'){
    window.__codalMockFetchCount++;
    return Promise.resolve(new Response(JSON.stringify(envelope),{status:200,headers:{'content-type':'application/json'}}));
   }
   if(url.origin===workerOrigin&&url.pathname==='/api/v1/public/codal-attachments'){
    window.__codalAttachmentMockCount++;
    window.__codalAttachmentRequests.push({method:init?.method||'GET',symbol:url.searchParams.get('symbol'),
     tracingNo:url.searchParams.get('tracingNo'),keys:[...url.searchParams.keys()]});
    return Promise.resolve(new Response(JSON.stringify(attachmentEnvelope),{status:200,headers:{'content-type':'application/json'}}));
   }
   if(url.origin===workerOrigin&&url.pathname==='/api/v1/public/codal-attachment'){
    window.__codalBinaryMockCount++;
    window.__codalBinaryRequests.push({method:init?.method||'GET',symbol:url.searchParams.get('symbol'),
     tracingNo:url.searchParams.get('tracingNo'),attachmentId:url.searchParams.get('attachmentId'),
     keys:[...url.searchParams.keys()]});
    return Promise.resolve(new Response(new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x37]),{status:200,headers:{
     'content-type':'application/pdf','X-Sahamban-Source':'TSETMC_CODAL_MIRROR',
     'X-Sahamban-Original-Verified':'false','X-Sahamban-File-Signature':'MATCHED'
    }}));
   }
   return original(input,init);
  };
 },{workerOrigin,envelope,attachmentEnvelope});
 page.on('request',request=>{
  if(!request.url().startsWith(origin))external.push({url:request.url(),method:request.method(),postData:request.postData()});
 });
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin){await route.continue();return;}
  await route.abort();
 });
 try{
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.SahambanCodalIntakeV138?.select&&
   window.SahambanCodalXlsxV141?.extract&&window.SahambanCodalXlsxMatchV142?.compare));
  await page.waitForFunction(()=>Boolean(document.querySelector('#sahambanModulesV87 a[href="#codalEvidenceV137"]')));
  const hubState=await page.locator('#sahambanHubV87').evaluate(el=>({hidden:el.hidden,hash:location.hash,
   links:[...el.querySelectorAll('a')].map(a=>({href:a.getAttribute('href'),label:a.getAttribute('aria-label')}))}));
  console.log('CODAL_HUB_STATE '+JSON.stringify(hubState));
  await page.locator('#sahambanModulesV87 a[href="#codalEvidenceV137"]').click();
  await page.waitForFunction(()=>document.getElementById('codalEvidenceV137')?.hidden===false);
  await page.locator('#codalEvidenceSymbolV137').fill('ونوین');
  await page.locator('#codalEvidenceRunV137').click();
  await page.waitForFunction(()=>window.__codalMockFetchCount===1&&
   document.getElementById('codalEvidenceRunV137')?.disabled===false);
  const searchStatus=await page.locator('#codalEvidenceStatusV137').innerText();
  console.log('CODAL_SEARCH_STATUS '+searchStatus);
  assert.equal(await page.evaluate(()=>window.__codalMockFetchCount),1,'CODAL search should use one mocked read-only Worker request');
  assert.match(searchStatus,/فراداده اطلاعیه‌ها از آینه TSETMC دریافت شد/);
  const loadAttachments=page.getByRole('button',{name:'دریافت پیوست‌های اطلاعیه'});
  assert.equal(await loadAttachments.count(),1,'TSETMC filing should expose the controlled attachment lookup');
  await loadAttachments.click();
  await page.waitForFunction(()=>window.__codalAttachmentMockCount===1&&
   [...document.querySelectorAll('#codalEvidenceResultsV137 button')].some(button=>
    button.textContent.includes('گزارش تفسیری.pdf')));
  const attachmentRequest=await page.evaluate(()=>window.__codalAttachmentRequests[0]);
  assert.deepEqual(attachmentRequest,{method:'GET',symbol:'ونوین',tracingNo:'1234567890',keys:['symbol','tracingNo']},
   'attachment metadata must use the fixed read-only Worker query');
  const downloadButton=page.locator('#codalEvidenceResultsV137 button').filter({hasText:'گزارش تفسیری.pdf'});
  assert.equal(await downloadButton.count(),1,'verified attachment metadata should produce a controlled download button');
  const [download]=await Promise.all([page.waitForEvent('download'),downloadButton.click()]);
  assert.equal(download.suggestedFilename(),'گزارش تفسیری.pdf');
  assert.equal(await page.evaluate(()=>window.__codalBinaryMockCount),1,'binary download must use the fixed Worker endpoint');
  const binaryRequest=await page.evaluate(()=>window.__codalBinaryRequests[0]);
  assert.deepEqual(binaryRequest,{method:'GET',symbol:'ونوین',tracingNo:'1234567890',attachmentId:'693628',
   keys:['symbol','tracingNo','attachmentId']},'binary download must use the fixed read-only Worker query');
  const localChoice=page.getByRole('button',{name:'انتخاب برای بررسی محلی فایل'});
  assert.equal(await localChoice.count(),1,'metadata-only mirror result must expose a local-file selection action');
  await localChoice.click();
  const pdf=Buffer.from('%PDF-1.7\nsynthetic local CODAL report');
  await page.locator('#codalOriginalFileV138').setInputFiles({name:'report.pdf',mimeType:'application/pdf',buffer:pdf});
  await page.locator('#codalOriginalCheckV138').click();
  await page.waitForFunction(()=>{
   const status=document.getElementById('codalOriginalStatusV138')?.textContent||'';
   return !status.includes('در حال محاسبه اثرانگشت محلی فایل')&&
    document.getElementById('codalOriginalCheckV138')?.disabled===false;
  });
  const pdfStatus=await page.locator('#codalOriginalStatusV138').innerText();
  console.log('CODAL_PDF_HASH_STATUS '+pdfStatus);
  assert.match(pdfStatus,/اثر انگشت محلی SHA/);
  assert.equal(await page.locator('#codalRowsAddV139').isEnabled(),true,'local fingerprint should unlock only the unverified row draft');

  // Change to a synthetic XLSX; this must invalidate the old hash and then reuse
  // the same selected File object for both preview and exact-cell comparison.
  await page.locator('#codalOriginalFileV138').setInputFiles({
   name:'report.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:xlsx
  });
  await page.locator('#codalOriginalCheckV138').click();
  await page.waitForFunction(()=>document.getElementById('codalOriginalStatusV138')?.textContent.includes('اثر انگشت محلی SHA'));
  await page.locator('#sahambanHomeControlV87').click();
  await page.locator('#sahambanModulesV87 a[href="#codalRowsV139"]').click();
  await page.waitForFunction(()=>document.getElementById('codalRowsV139')?.hidden===false);
  await page.locator('#codalXlsxRunV141').click();
  await page.waitForFunction(()=>{
   const status=document.getElementById('codalXlsxStatusV141')?.textContent||'';
   return !status.includes('در حال استخراج محلی سلول‌ها')&&
    document.getElementById('codalXlsxRunV141')?.disabled===false;
  });
  const previewStatus=await page.locator('#codalXlsxStatusV141').innerText();
  console.log('CODAL_XLSX_PREVIEW_STATUS '+previewStatus);
  assert.match(previewStatus,/محتوای\s*[۱1] کاربرگ/);
  const rawPreview=await page.locator('#codalXlsxCellsV141').evaluate(el=>el.textContent);
  assert.match(rawPreview,/سود خالص/);
  assert.match(rawPreview,/[۰-۹0-9]{4}/,'raw XLSX cell value must be visible in either numeral system');
  await page.locator('#codalXlsxSheetV142').fill('1');
  await page.locator('#codalXlsxLabelCellV142').fill('A1');
  await page.locator('#codalXlsxValueCellV142').fill('B1');
  await page.locator('#codalXlsxExpectedLabelV142').fill('سود خالص');
  await page.locator('#codalXlsxExpectedAmountV142').evaluate(el=>{el.value='1234';});
  await page.locator('#codalXlsxCompareV142').click();
  await page.waitForFunction(()=>document.getElementById('codalXlsxCompareStatusV142')?.textContent.includes('تطبیق دارند'));
  const matched=await page.locator('#codalXlsxCompareStatusV142').innerText();
  assert.match(matched,/اصالت کدال/,'cell match must explicitly retain the source-authenticity warning');
  assert.equal(external.some(r=>r.url.startsWith(workerOrigin+'/api/v1/public/codal-search')),false,'the mocked Worker request must not leave the browser');
  assert.ok(external.every(r=>r.method==='GET'),'local files must never be uploaded');
  assert.ok(external.every(r=>!r.postData),'no external request may contain file bytes');
  console.log('PASS '+engine+' 390x844: CODAL mirror selection, local PDF hash, local XLSX preview and exact cell comparison; no file upload; evidence remains unverified.');
 }finally{
  await context.close();await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
