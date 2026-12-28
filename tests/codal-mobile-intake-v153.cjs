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
function crc32(data){let crc=0xffffffff;for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function storedZip(files){
 const local=[],central=[];let offset=0;
 for(const [name,value] of Object.entries(files)){
  const n=Buffer.from(name,'utf8'),raw=Buffer.from(value,'utf8');
  const lh=Buffer.alloc(30),ch=Buffer.alloc(46);
  u32(lh,0,0x04034b50);u16(lh,6,0);u16(lh,8,0);
  u32(lh,14,crc32(raw));u32(lh,18,raw.length);u32(lh,22,raw.length);
  u16(lh,26,n.length);u16(lh,28,0);
  u32(ch,0,0x02014b50);u16(ch,8,0);u16(ch,10,0);
  u32(ch,16,crc32(raw));u32(ch,20,raw.length);u32(ch,24,raw.length);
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
const htmlXls=Buffer.from('\\n<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta name="Excel Workbook Frameset"></head><body><x:ExcelWorkbook></x:ExcelWorkbook><form onsubmit="return false"><table><tr><td>سود خالص</td><td>۱۲۳۴</td></tr></table></form></body></html>');
function simplePdf(text='Net income 1234'){
 const stream='BT /F1 12 Tf 10 100 Td ('+text.replace(/[()\\]/g,match=>'\\'+match)+') Tj ET';
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1600 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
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
 const pdfjsBuild=path.join(process.cwd(),'node_modules','pdfjs-dist','build');
 const pdfJsModule=fs.readFileSync(path.join(pdfjsBuild,'pdf.min.mjs'));
 const pdfJsWorker=fs.readFileSync(path.join(pdfjsBuild,'pdf.worker.min.mjs'));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin==='https://cdn.jsdelivr.net'&&url.pathname==='/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs'){
   await route.fulfill({status:200,contentType:'text/javascript; charset=utf-8',headers:{'access-control-allow-origin':'*'},body:pdfJsModule});return;
  }
  if(url.origin==='https://cdn.jsdelivr.net'&&url.pathname==='/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs'){
   await route.fulfill({status:200,contentType:'text/javascript; charset=utf-8',headers:{'access-control-allow-origin':'*'},body:pdfJsWorker});return;
  }
  if(url.origin===origin){await route.continue();return;}
  await route.abort();
 });
 try{
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.SahambanCodalIntakeV138?.select&&
   window.SahambanCodalXlsxV141?.extract&&window.SahambanCodalXlsxMatchV142?.compare&&window.SahambanCodalRowsV139?.auditPacket&&
   window.SahambanCodalPdfOcrV156?.classifyAuditReport&&window.SahambanCodalAuditReviewV159?.validatePackage&&document.getElementById('codalPdfOcrRunV156')));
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
   :{name:'report.pdf',mimeType:'application/pdf',buffer:simplePdf('Net income 1234. Revenue 5678. Total assets 9012. Financial statement review test fixture with sufficient text layer coverage.')};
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
   const extractedTextChars=Number(normalizedStatus.match(/؛ (\\d+) نویسه/)?.[1]||0);
   assert.ok(extractedTextChars>=60,'synthetic PDF fixture must exercise the text-rich no-OCR path: '+normalizedStatus);
   await page.locator('#codalPdfOcrRunV156').click();
   await page.waitForFunction(()=>document.getElementById('codalPdfOcrStatusV156')?.textContent.includes('پردازش محلی تمام شد'));
   const ocrStatus=await page.locator('#codalPdfOcrStatusV156').innerText();
   const ocrResult=await page.locator('#codalPdfOcrResultV156').innerText();
   console.log('CODAL_LOCAL_OCR_STATUS '+ocrStatus);
   assert.match(ocrStatus,/[۰0] از [۰0] صفحه اسکن‌شده\/کم‌متن OCR شد/,'text-rich PDF must not load OCR engine unnecessarily');
   assert.match(ocrResult,/نوع گزارش: نوع گزارش نامشخص/,'unknown report text must remain unclassified');
   assert.match(ocrResult,/هیچ رقم مالی از OCR|اصالت مستقیم کدال/,'OCR output must retain the unverified-evidence warning');
    assert.equal(await page.locator('#codalPdfOcrApplyV156').isEnabled(),false,'unknown OCR must not transfer a classification into the fundamental gate');
   const financialPacket=await page.evaluate(({sha256,fileSizeBytes})=>{
    const filing=window.SahambanCodalIntakeV138.getSelectedFiling();
    const result=window.SahambanCodalRowsV139.auditPacket({
     fingerprint:{status:'LOCAL_FILE_FINGERPRINT_ONLY',sha256,format:'HTML_XLS_COMPAT_UNINSPECTED',
      fileSizeBytes,filing,originVerified:false,originalDocumentRead:false},
     periodStart:'1405/01/01',periodEnd:'1405/06/31',unit:'MILLION_IRR',
     auditStatus:'LIMITED_REVIEW',assuranceConclusion:'QUALIFIED',statementBasis:'CONSOLIDATED',
     rows:[{metric:'net_income',amount:'1234',page:'1',sourceRow:'سود خالص'}]
    });
    return result.packet;
   },{sha256:crypto.createHash('sha256').update(htmlXls).digest('hex'),fileSizeBytes:htmlXls.length});
   assert.equal(financialPacket.document.format,'HTML_XLS_COMPAT_UNINSPECTED');
   assert.equal(financialPacket.financialEvidence,'INSUFFICIENT_EVIDENCE');
   assert.equal(financialPacket.tradingSignalsEnabled,false);
   await page.locator('#codalAuditFinancialRowsJsonV159').setInputFiles({
    name:'sahamban-codal-unverified-1234567890.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify(financialPacket))
   });
   await page.waitForFunction(()=>window.SahambanCurrentAuditFindingsV157?.financialDocumentIdentity?.sha256);
   const financialLink=await page.evaluate(()=>window.SahambanCurrentAuditFindingsV157.financialDocumentIdentity);
   assert.equal(financialLink.tracingNo,'1234567890');
   assert.equal(financialLink.sha256,crypto.createHash('sha256').update(htmlXls).digest('hex'));
   await page.locator('#codalAuditCrossDocumentNoteV159').fill('نماد ونوین، شماره رهگیری و تاریخ انتشار هر دو پیوست PDF و Excel با همان اطلاعیه تطبیق داده شد؛ هش دو فایل مستقل است.');
   await page.getByLabel('صفحات کامل گزارش که بازبین مطالعه کرده است').fill('۱');
   await page.getByLabel('مرجع سند').fill('اصل PDF انتخاب‌شده از اطلاعیه منتخب');
   await page.getByLabel('یادداشت مطالعه کامل گزارش').fill('در این PDF آزمایشی فقط یک صفحه قابل مطالعه بود؛ نبود یافته به معنی نبود ایراد در گزارش واقعی نیست.');
   await page.getByRole('button',{name:'ثبت مطالعه کامل گزارش'}).click();
   await page.waitForFunction(()=>window.SahambanCurrentAuditReviewV159?.overallReview?.disposition==='FULL_REPORT_READ_NO_MATCHED_FINDINGS');
   assert.equal(await page.locator('#codalAuditReviewExportV159').isEnabled(),true,'a complete human review package should be exportable only after the cross-document link note is supplied');
   const reviewPackage=await page.evaluate(()=>window.SahambanCurrentAuditReviewV159);
   assert.equal(reviewPackage.schema,'sahamban.codal.audit-review.v159');
   assert.equal(reviewPackage.identity.tracingNo,'1234567890');
   assert.equal(reviewPackage.findingReviews.length,0);
   assert.equal(reviewPackage.overallReview.disposition,'FULL_REPORT_READ_NO_MATCHED_FINDINGS');
   assert.equal(reviewPackage.financialDocumentIdentity.sha256,crypto.createHash('sha256').update(htmlXls).digest('hex'));
   const reviewValidation=await page.evaluate(()=>window.SahambanCodalAuditReviewV159.validatePackage(window.SahambanCurrentAuditReviewV159,window.SahambanCurrentAuditFindingsV157));
   assert.equal(reviewValidation.valid,true);
   assert.equal(reviewValidation.complete,true);
   assert.equal(reviewPackage.limitations.some(x=>x.includes('اصالت کدال')),true);
  }

  // Exercise the non-empty finding path: render a finding, record a human
  // disposition, and verify that the exportable package remains source-bound.
  await page.evaluate(()=>{
   const current=window.SahambanCurrentAuditFindingsV157;
   const next={...current,status:'STRUCTURED_FINDINGS_UNVERIFIED',metadataConflict:true,findingCount:1,findings:[{
    id:'TAX_CONTINGENCY',title:'اختلاف و بدهی مالیاتی',
    paragraphReferences:[3],evidence:[{sourcePage:1,paragraphReference:3,excerpt:'بند نمونه: اختلاف مالیاتی برای آزمون رابط.',paragraphSourcePages:[1],paragraphExcerpt:'۳ - متن کامل آزمایشی بند حسابرس برای آزمون نمایش متن منبع.',paragraphExcerptTruncated:false}],
    potentialFinancialChannels:['tax_liabilities','net_income'],
    candidateMetrics:['net_income'],
    evidenceGap:'مبلغ مطالبه و ذخیره ثبت‌شده باید با سند تطبیق شود.'
   }]};
   window.SahambanCurrentAuditFindingsV157=next;
   window.dispatchEvent(new CustomEvent('sahamban:codal-audit-findings-ready-v157',{detail:next}));
  });
  await page.waitForFunction(()=>document.querySelectorAll('#codalAuditManualReviewListV159 details').length===1);
  assert.ok((await page.locator('#codalAuditManualReviewListV159').innerText()).includes('عنوان اطلاعیه/فراداده با متن PDF'));
  await page.locator('#codalAuditManualReviewListV159 details').first().locator('summary').click();
  await page.locator('#codalAuditCrossDocumentNoteV159').fill('هویت PDF و Excel با نماد، شماره رهگیری و تاریخ اطلاعیه تطبیق شد؛ هش دو فایل مستقل است.');
  await page.getByLabel('نتیجه بررسی انسانی').selectOption('RESOLVED_WITH_EVIDENCE');
  await page.getByLabel('توضیح متنی ردیف صورت مالی (اختیاری)').fill('سود خالص — صفحه ۱ — سلول B1');
  await page.getByRole('button',{name:'اتصال ساختاریافته به این بند'}).click();
  assert.match(await page.locator('#codalAuditManualReviewListV159').innerText(),/ردیف‌های متصل‌شده به این یافته/);
  assert.match(await page.locator('#codalAuditManualReviewListV159 details').first().locator('summary').innerText(),/بند ۳/);
  assert.match(await page.locator('#codalAuditManualReviewListV159 details').first().innerText(),/متن استخراج‌شده بند ۳/);
  assert.match(await page.locator('#codalAuditManualReviewListV159 details').first().innerText(),/متن کامل آزمایشی بند حسابرس برای آزمون نمایش متن منبع/);
  await page.getByLabel('حوزه اثر مالی (سود، دارایی، بدهی، جریان نقد و ... )').fill('سود و بدهی مالیاتی');
  await page.getByLabel('شرح اثر و ارزیابی شما؛ در صورت نامشخص بودن صریحاً بنویسید نامشخص').fill('برای آزمون رابط، ردیف معرفی‌شده صرفاً به‌عنوان مرجع پیشنهادی ثبت شد؛ اثر مالی واقعی تأیید نشده است.');
  await page.getByLabel('مبلغ بررسی‌شده (اختیاری؛ عین رقم سند)').fill('1234');
  await page.getByLabel('واحد و ارز مبلغ (در صورت درج مبلغ الزامی)').fill('میلیون ریال؛ آزمایشی و تأییدنشده');
  await page.getByLabel('مرجع مستندات بررسی/رفع ایراد (نام سند، صفحه، بند یا شناسه)').fill('سند آزمایشی، صفحه ۱، ردیف سود خالص');
  await page.locator('#codalAuditManualReviewListV159 details').first().getByLabel('یادداشت بازبین').fill('این ورودی صرفاً آزمون رابط است و تأیید حسابداری یا رفع واقعی ایراد محسوب نمی‌شود.');
  await page.getByRole('button',{name:'ثبت بررسی این بند'}).click();
  await page.waitForFunction(()=>window.SahambanCurrentAuditReviewV159?.findingReviews?.length===1);
  await page.getByLabel('صفحات کامل گزارش که بازبین مطالعه کرده است').fill('۱');
  await page.getByLabel('مرجع سند').fill('اصل PDF آزمایشی، صفحه ۱ از ۱');
  await page.getByLabel('یادداشت مطالعه کامل گزارش').fill('تمام صفحه PDF آزمایشی مطالعه شد؛ این ثبت به معنی تأیید حسابداری یا اصالت کدال نیست.');
  await page.getByRole('button',{name:'ثبت مطالعه کامل گزارش'}).click();
  await page.waitForFunction(()=>window.SahambanCurrentAuditReviewV159?.overallReview?.disposition==='FULL_REPORT_READ_WITH_FINDINGS');
  const findingReview=await page.evaluate(()=>window.SahambanCurrentAuditReviewV159);
  const findingReviewValidation=await page.evaluate(()=>window.SahambanCodalAuditReviewV159.validatePackage(
   window.SahambanCurrentAuditReviewV159,window.SahambanCurrentAuditFindingsV157));
  assert.equal(findingReview.findingReviews[0].findingId,'TAX_CONTINGENCY');
  assert.deepEqual(findingReview.findingReviews[0].sourceParagraphs,[3]);
  assert.deepEqual(findingReview.findingReviews[0].financialRowLinks,[{metric:'net_income',amount:'1234',unit:'MILLION_IRR',sourcePage:1,sourceRow:'سود خالص'}]);
  assert.equal(findingReview.findingReviews[0].disposition,'RESOLVED_WITH_EVIDENCE');
  assert.equal(findingReviewValidation.valid,true);
  assert.equal(findingReviewValidation.complete,true);
  assert.equal(findingReviewValidation.unresolvedCount,0);
  assert.equal(await page.locator('#codalAuditReviewExportV159').isEnabled(),true);
  await page.locator('#codalOriginalFileV138').setInputFiles({name:'replacement.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\\n%replacement test document')});
  assert.equal(await page.evaluate(()=>window.SahambanCurrentAuditFindingsV157),null,'changing the selected PDF must clear findings from the previous report');
  assert.equal(await page.evaluate(()=>window.SahambanCurrentAuditReviewV159),null,'changing the selected PDF must clear the previous human review package');

  assert.equal(external.some(r=>r.url.startsWith(workerOrigin+'/api/v1/public/codal-search')),false,'the mocked Worker request must not leave the browser');
  assert.ok(external.every(r=>r.method==='GET'),'local files must never be uploaded');
  assert.ok(external.every(r=>!r.postData),'no external request may contain file bytes');
  console.log('PASS '+engine+' 390x844: CODAL mirror selection, local PDF hash and text preview, local XLSX preview and exact cell comparison; no file upload; evidence remains unverified.');
 }finally{
  await context.close();await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
