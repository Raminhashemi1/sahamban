'use strict';
/* Mobile-browser acceptance for the CODAL metadata -> local file -> XLSX flow. */
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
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
const xlsxAlternate=storedZip({
 'xl/workbook.xml':'<?xml version="1.0"?><workbook><sheets><sheet name="فایل دیگر" sheetId="1"/></sheets></workbook>',
 'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>سود خالص</t></is></c><c r="B1"><v>9999</v></c></row></sheetData></worksheet>'
});
function simplePdf(text='Net income 1234'){
 const stream='BT /F1 12 Tf 10 100 Td ('+text.replace(/[()\\]/g,match=>'\\'+match)+') Tj ET';
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length '+Buffer.byteLength(stream,'binary')+' >>\nstream\n'+stream+'\nendstream'
 ];
 let output='%PDF-1.4\n';const offsets=[0];
 for(let i=0;i<objects.length;i++){
  offsets.push(Buffer.byteLength(output,'binary'));
  output+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';
 }
 const xref=Buffer.byteLength(output,'binary');
 output+='xref\n0 6\n0000000000 65535 f \n';
 for(const offset of offsets.slice(1))output+=String(offset).padStart(10,'0')+' 00000 n \n';
 output+='trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return Buffer.from(output,'binary');
}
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
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const page=await context.newPage();
 const external=[];
 page.on('console',message=>console.log('CODAL_BROWSER_CONSOLE '+message.type()+' '+message.text()));
 page.on('pageerror',error=>console.log('CODAL_BROWSER_PAGE_ERROR '+error.message));
 const raw={Total:1,Page:1,Letters:[{Symbol:'ونوین',Title:'صورت‌های مالی میان‌دوره‌ای نمونه',
  TracingNo:'1234567890',PublishDateTime:'۱۴۰۵/۰۸/۱۳ ۱۰:۳۰:۰۰',Url:'',ExcelUrl:'',
  HasExcel:true,HasPdf:true}]};
 const envelope={raw:JSON.stringify(raw),contentType:'application/json',source:'TSETMC_CODAL_MIRROR',
  sourceUrl:'https://cdn.tsetmc.com/api/Codal/GetPreparedDataByInsCode/50/12345678901234567',
  instrumentId:'12345678901234567',directCodal:false,originVerified:false,
  fallbackUsed:true,fallbackReason:'CODAL_NETWORK_ERROR',primaryFailure:'CODAL_NETWORK_ERROR'};
 await page.addInitScript(({workerOrigin,envelope})=>{
  const original=window.fetch.bind(window);
  window.__codalMockFetchCount=0;
  window.fetch=(input,init)=>{
   let url;try{url=new URL(typeof input==='string'?input:input.url,location.href);}catch{return original(input,init);}
   if(url.origin===workerOrigin&&url.pathname==='/api/v1/public/codal-search'){
    window.__codalMockFetchCount++;
    return Promise.resolve(new Response(JSON.stringify(envelope),{status:200,headers:{'content-type':'application/json'}}));
   }
   return original(input,init);
  };
 },{workerOrigin,envelope});
 page.on('request',request=>{
  if(!request.url().startsWith(origin))external.push({url:request.url(),method:request.method(),postData:request.postData()});
 });
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin||(url.origin==='https://cdn.jsdelivr.net'&&url.pathname.startsWith('/npm/pdfjs-dist@4.10.38/'))){await route.continue();return;}
  await route.abort();
 });
 try{
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.SahambanCodalIntakeV138?.select&&
   window.SahambanCodalXlsxV141?.extract&&window.SahambanCodalXlsxMatchV142?.compare&&
   window.SahambanCodalPdfOcrV156?.classifyAuditReport&&document.getElementById('codalPdfOcrRunV156')));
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
   assert.match(searchStatus,/فراداده اطلاعیه‌های کدال از آینه TSETMC دریافت شد؛ اتصال مستقیم کدال برقرار نشد/);
   assert.match(searchStatus,/فراداده و پیوست‌ها از آینه TSETMC هستند/);
   assert.doesNotMatch(searchStatus,/اطلاعیه‌ها مستقیماً از کدال دریافت شدند/);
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

  await page.evaluate(()=>{document.getElementById('codalRowsAmountV139').value='888';document.getElementById('codalRowsLabelV139').value='ردیف قدیمی';document.getElementById('codalRowsPageV139').value='4';document.getElementById('codalRowsPeriodV139').value='۱۴۰۵/۰۳/۳۱';document.getElementById('codalRowsAuditV139').value='AUDITED';});
  // Change to a synthetic XLSX; this must invalidate the old hash and then reuse
  // the same selected File object for both preview and exact-cell comparison.
  await page.locator('#codalOriginalFileV138').setInputFiles({
   name:'report.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:xlsx
  });
  assert.equal(await page.locator('#codalRowsAmountV139').inputValue(),'','changing the original file must clear stale row amounts');
  assert.equal(await page.locator('#codalRowsLabelV139').inputValue(),'','changing the original file must clear stale row labels');
  assert.equal(await page.locator('#codalRowsPageV139').inputValue(),'','changing the original file must clear stale page references');
  assert.equal(await page.locator('#codalRowsPeriodV139').inputValue(),'','changing the original file must clear stale periods');
  assert.equal(await page.locator('#codalRowsAuditV139').inputValue(),'UNKNOWN','changing the original file must reset the assurance type');
  await page.locator('#codalOriginalCheckV138').click();
  await page.waitForFunction(()=>document.getElementById('codalOriginalStatusV138')?.textContent.includes('اثر انگشت محلی SHA'));
  await page.locator('#sahambanHomeControlV87').click();
  await page.locator('#sahambanModulesV87 a[href="#codalRowsV139"]').click();
  await page.waitForFunction(()=>document.getElementById('codalRowsV139')?.hidden===false);
  // A separately selected workbook must never override the original file whose hash is in the row draft.
  await page.locator('#codalXlsxFileV141').setInputFiles({name:'different.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:xlsxAlternate});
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
  const normalizedPreview=rawPreview.replace(/[۰-۹]/g,ch=>String(ch.charCodeAt(0)-1776));
  assert.match(normalizedPreview,/1234/,'preview must use the fingerprinted original XLSX, not a separately selected workbook');
  assert.doesNotMatch(normalizedPreview,/9999/,'a different workbook must not be mixed with the original-file fingerprint');
  await page.locator('#codalXlsxSheetV142').fill('1');
  await page.locator('#codalXlsxLabelCellV142').fill('A1');
  await page.locator('#codalXlsxValueCellV142').fill('B1');
  await page.locator('#codalXlsxExpectedLabelV142').fill('سود خالص');
  await page.locator('#codalXlsxExpectedAmountV142').evaluate(el=>{el.value='1234';});
  await page.locator('#codalXlsxCompareV142').click();
  await page.waitForFunction(()=>document.getElementById('codalXlsxCompareStatusV142')?.textContent.includes('تطبیق دارند'));
  const matched=await page.locator('#codalXlsxCompareStatusV142').innerText();
  assert.match(matched,/اصالت کدال/,'cell match must explicitly retain the source-authenticity warning');
  assert.equal(await page.locator('#codalXlsxTransferV142').isEnabled(),true,'a matched cell pair may be offered for explicit transfer only after original-file fingerprinting');
  await page.locator('#codalXlsxExpectedAmountV142').fill('9999');
  assert.equal(await page.locator('#codalXlsxTransferV142').isEnabled(),false,'editing a match claim invalidates the pending transfer');
  await page.locator('#codalXlsxExpectedAmountV142').fill('1234');
  await page.locator('#codalXlsxCompareV142').click();
  await page.waitForFunction(()=>document.getElementById('codalXlsxCompareStatusV142')?.textContent.includes('تطبیق دارند'));
  assert.equal(await page.locator('#codalXlsxTransferV142').isEnabled(),true);
  await page.locator('#codalRowsPageV139').fill('7');
  await page.locator('#codalXlsxTransferV142').click();
  assert.equal(await page.locator('#codalRowsAmountV139').inputValue(),'1234','only the raw amount is transferred');
  assert.equal(await page.locator('#codalRowsLabelV139').inputValue(),'سود خالص','exact row label is transferred');
  assert.equal(await page.locator('#codalRowsPageV139').inputValue(),'','XLSX sheet index must not be misrepresented as a PDF page');
  assert.equal(await page.locator('#codalRowsListV139 li').count(),0,'transfer must not automatically add a financial row');
  assert.equal(await page.locator('#codalRowsAddV139').isEnabled(),true,'manual review remains a separate action');
  assert.equal((await page.locator('#codalRowsSheetIndexV139').inputValue()).replace(/[۰-۹]/g,ch=>String(ch.charCodeAt(0)-1776)),'1');
  assert.equal(await page.locator('#codalRowsSheetNameV139').inputValue(),'صورت مالی');
  assert.equal(await page.locator('#codalRowsLabelCellV139').inputValue(),'A1');
  assert.equal(await page.locator('#codalRowsValueCellV139').inputValue(),'B1');
  await page.locator('#codalRowsPeriodV139').fill('1405/06/31');
  await page.locator('#codalRowsAddV139').click();
  const draftRows=await page.locator('#codalRowsListV139').innerText();
  const normalizedDraftRows=draftRows.replace(/[۰-۹]/g,ch=>String(ch.charCodeAt(0)-1776));
  assert.match(normalizedDraftRows,/کاربرگ 1 \(صورت مالی\) A1\/B1/,'XLSX provenance must be recorded as worksheet/cell references, never as a PDF page');
  assert.match(normalizedDraftRows,/سود خالص/);
  assert.equal(await page.locator('#codalXlsxTransferV142').isEnabled(),false,'a transfer cannot be repeated from stale evidence');
  // Exercise the pinned PDF.js loader on a local PDF. CI may supply the real
  // TSETMC-mirror filing attachment; otherwise use the small synthetic fixture.
  // Both paths stay in the browser's local File object and must never be uploaded.
  const realPdfPath=process.env.SAHAMBAN_CODAL_PDF_FIXTURE||'';
  const realPdfBytes=realPdfPath?fs.readFileSync(realPdfPath):null;
  if(realPdfBytes){
   assert.ok(realPdfBytes.length>=8&&realPdfBytes.length<=15*1024*1024,'real PDF must stay within the local 15 MiB limit');
   assert.equal(realPdfBytes.subarray(0,5).toString(),'%PDF-','real fixture must have a PDF signature');
  }
  const previewFile=realPdfBytes
   ?{name:path.basename(realPdfPath),mimeType:'application/pdf',buffer:realPdfBytes}
   :{name:'report.pdf',mimeType:'application/pdf',buffer:simplePdf('Net income 1234')};
  await page.locator('#codalOriginalFileV138').setInputFiles(previewFile);
  await page.locator('#codalPdfRunV155').click();
  await page.waitForFunction(()=>{
   const button=document.getElementById('codalPdfRunV155');
   const status=document.getElementById('codalPdfStatusV155')?.textContent||'';
   return button&&!button.disabled&&status&&
    !status.includes('در حال بارگذاری PDF.js')&&!status.includes('استخراج صفحه ');
  },null,{timeout:180000});
  const pdfPreviewStatus=await page.locator('#codalPdfStatusV155').innerText();
  console.log('CODAL_PDF_PREVIEW_STATUS '+pdfPreviewStatus);
  const pdfPreview=await page.locator('#codalPdfPagesV155').innerText();
  const normalizedPdfPreview=pdfPreview.replace(/[۰-۹]/g,digit=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(digit));
  const normalizedStatus=pdfPreviewStatus.replace(/[۰-۹]/g,digit=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(digit));
  assert.match(pdfPreviewStatus,/اصالت کدال|تأیید نمی‌کند/,'PDF preview must not imply source authenticity');
  assert.equal(await page.locator('#codalPdfOcrRunV156').isEnabled(),true,'local Persian OCR control must activate for the selected PDF');
  if(realPdfBytes){
   assert.match(normalizedStatus,/متن 171 از 192 صفحه استخراج شد/,'real filing PDF text-layer page counts changed: '+normalizedStatus);
   assert.match(normalizedStatus,/21 صفحه متن قابل استخراج نداشت/,'image-only page count changed: '+normalizedStatus);
   assert.ok(normalizedPdfPreview.length>100,'real filing PDF should produce visible local text preview');
   const report={
    checkedAt:new Date().toISOString(),engine,viewport:{width:390,height:844,isMobile:true,hasTouch:true},
    source:'TSETMC_CODAL_MIRROR',directCodal:false,originVerified:false,
    fileName:path.basename(realPdfPath),fileSizeBytes:realPdfBytes.length,
    sha256:crypto.createHash('sha256').update(realPdfBytes).digest('hex'),
    status:'MOBILE_REAL_PDF_PREVIEW_AVAILABLE',pageCount:192,pagesWithText:171,pagesWithoutText:21,
    previewCharacters:normalizedPdfPreview.length,
    externalPostOrUploadRequests:external.filter(r=>r.method!=='GET'||r.postData).length,
    note:'Real TSETMC-mirror PDF was previewed locally in a mobile browser viewport. No PDF bytes were uploaded. Direct CODAL origin, document authenticity, page layout, OCR and financial figures remain unverified.'
   };
   assert.equal(report.externalPostOrUploadRequests,0,'real PDF bytes must never be uploaded');
   fs.mkdirSync('test-artifacts',{recursive:true});
   fs.writeFileSync('test-artifacts/codal-real-pdf-mobile-v160-'+engine+'.json',JSON.stringify(report,null,2)+ '\n');
   console.log('CODAL_REAL_PDF_MOBILE_STATUS: '+report.status);
   console.log('CODAL_REAL_PDF_MOBILE_EVIDENCE: '+JSON.stringify(report));
  }else{
   assert.match(normalizedPdfPreview,/Net income 1234/,'local PDF text layer should be previewed after Persian-digit normalization');
   assert.match(normalizedStatus,/متن 1 از 1 صفحه استخراج شد/,'PDF.js must extract the local test PDF: '+normalizedStatus);
   await page.locator('#codalPdfOcrRunV156').click();
   await page.waitForFunction(()=>document.getElementById('codalPdfOcrStatusV156')?.textContent.includes('پردازش محلی تمام شد'));
   const ocrStatus=await page.locator('#codalPdfOcrStatusV156').innerText();
   const ocrResult=await page.locator('#codalPdfOcrResultV156').innerText();
   console.log('CODAL_LOCAL_OCR_STATUS '+ocrStatus);
   assert.match(ocrStatus,/۰ از ۰ صفحه اسکن‌شده OCR شد/,'text-layer PDF must not load OCR engine unnecessarily');
   assert.match(ocrResult,/نوع گزارش: نوع گزارش نامشخص/,'unknown report text must remain unclassified');
   assert.match(ocrResult,/هیچ رقم مالی از OCR|اصالت مستقیم کدال/,'OCR output must retain the unverified-evidence warning');
    assert.equal(await page.locator('#codalPdfOcrApplyV156').isEnabled(),false,'unknown OCR must not transfer a classification into the fundamental gate');
  }

  assert.equal(external.some(r=>r.url.startsWith(workerOrigin+'/api/v1/public/codal-search')),false,'the mocked Worker request must not leave the browser');
  assert.ok(external.every(r=>r.method==='GET'),'local files must never be uploaded');
  assert.ok(external.every(r=>!r.postData),'no external request may contain file bytes');
  console.log('PASS '+engine+' 390x844: CODAL mirror selection, local PDF hash and text preview, local XLSX preview and exact cell comparison; no file upload; evidence remains unverified.');
 }finally{
  await context.close();await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
