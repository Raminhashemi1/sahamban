'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const os=require('node:os');
const {chromium}=require('playwright');

async function main(){
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const requested=pathname==='/'?'index.html':decodeURIComponent(pathname.slice(1));
  const full=path.resolve(process.cwd(),requested);
  if(!full.startsWith(process.cwd()+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(full,(err,data)=>{
   if(err){res.writeHead(404).end();return;}
   const type=full.endsWith('.js')?'text/javascript':full.endsWith('.css')?'text/css':full.endsWith('.webmanifest')?'application/manifest+json':full.endsWith('.svg')?'image/svg+xml':full.endsWith('.html')?'text/html;charset=utf-8':'application/octet-stream';
   res.writeHead(200,{'Content-Type':type});res.end(data);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 let page;
 try{
  browser=await chromium.launch({headless:true});
  page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'load'});
  await page.evaluate(()=>localStorage.setItem('sahamban-recorded-alert','data:audio/webm;base64,VEVTVA=='));
  const voiceBeforeBrokerImport=await page.evaluate(()=>localStorage.getItem('sahamban-recorded-alert'));
  // v103: no update is announced before a service-worker controller actually changes.
  assert.equal(await page.locator('#sb103UpdateNotice').count(),1);
  assert.equal(await page.locator('#sb103UpdateNotice').isVisible(),false);
  // v105: the skip link is keyboard-focusable even if prior scripts set startup focus.
  await page.locator('.sb105-skip-link').focus();
  assert.equal(await page.evaluate(()=>document.activeElement?.className),'sb105-skip-link');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'sb105MainContent');
  // Verify compact launcher and a beginner's guide before starting the existing workflows.
  assert.equal(await page.locator('#sahambanModulesV87 .sahamban-module-v87').count(),18);
  assert.deepEqual(await page.locator('#sahambanModulesV87 a.sahamban-module-link-v87').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),[
   '#educationSectionV128','#brokerImportSection','#livePortfolioSection','#marketSection','#codalEvidenceV137','#codalOriginalV138','#codalRowsV139',
   '#fundamentalAnalysisModuleV1','#technicalAnalysisV50','#candlestickAnalysisV1','#historicalSectionV87','#watchlistSection','#manualAlertsSectionV87',
   '#positionSizeSectionV87','#portfolioSection','#professionalRiskV49','#decisionSupportV129','#externalScreenerV130'
  ]);
  assert.deepEqual(await page.locator('#sahambanModulesV87 .sahamban-module-number-v87').allTextContents(),[
   'ماژول ۰۱','ماژول ۰۲','ماژول ۰۳','ماژول ۰۴','ماژول ۰۵','ماژول ۰۶','ماژول ۰۷','ماژول ۰۸','ماژول ۰۹',
   'ماژول ۱۰','ماژول ۱۱','ماژول ۱۲','ماژول ۱۳','ماژول ۱۴','ماژول ۱۵','ماژول ۱۶','ماژول ۱۷','ماژول ۱۸'
  ]);
  assert.equal(await page.locator('#sahambanModulesV87 a[href="#fundamentalAnalysisModuleV1"]').count(),1);
  assert.equal(await page.locator('#sahambanModulesV87 a[href="#candlestickAnalysisV1"]').count(),1);
  await page.locator('#sahambanModulesV87 a[href="#fundamentalAnalysisModuleV1"]').click();
  await page.waitForFunction(()=>document.getElementById('fundamentalAnalysisModuleV1')?.hidden===false);
  assert.equal(await page.locator('#fundamentalReviewPanelV150').isVisible(),true);
  assert.equal(await page.locator('#fundamentalAnalysisModuleV1 .sahamban-module-number-panel-v87').innerText(),'شماره ماژول ۰۸');
  assert.equal(await page.locator('#decisionSupportV129').isVisible(),false);
  await page.locator('#sahambanHomeControlV87').click();
  await page.waitForFunction(()=>document.getElementById('sahambanHubV87')?.hidden===false);
  await page.locator('#sahambanModulesV87 a[href="#candlestickAnalysisV1"]').click();
  await page.waitForFunction(()=>document.getElementById('candlestickAnalysisV1')?.hidden===false);
  assert.equal(await page.locator('#candlestickFileV1').isVisible(),true);
  assert.equal(await page.locator('#candlestickAnalysisV1 .sahamban-module-number-panel-v87').innerText(),'شماره ماژول ۱۰');
  await page.locator('#sahambanHomeControlV87').click();
  await page.waitForFunction(()=>document.getElementById('sahambanHubV87')?.hidden===false);
  // v129: synthetic history without an approved price-basis verifier must be blocked without touching holdings.
  assert.equal(await page.locator('#decisionSupportV129').count(),1);
  await page.locator('#sahambanModulesV87 a[href="#decisionSupportV129"]').click();
  await page.waitForFunction(()=>document.getElementById('decisionSupportV129')?.hidden===false);
  await page.evaluate(()=>{
   const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
   const today=p.year+p.month+p.day,base=new Date(Date.UTC(+p.year,+p.month-1,+p.day));
   const history=Array.from({length:100},(_,i)=>{const d=new Date(base);d.setUTCDate(d.getUTCDate()-(99-i));return {date:d.toISOString().slice(0,10).replaceAll('-',''),close:1000+i*2+Math.sin(i*1.7)*18,tradedValue:100000+i*1000};});
   window.dispatchEvent(new CustomEvent('sahamban:three-mode-price-history-v163',{detail:{quotes:[{symbol:'آزمایشی',marketDate:today,history}]}}));
  });
  await page.locator('#decisionRunV129').click();
  assert.equal(await page.locator('#decisionTableV129 tbody tr').count(),1);
  assert.match(await page.locator('#decisionSummaryV129').innerText(),/۱/);
   assert.match(await page.locator('#decisionSummaryV129').innerText(),/۰/);
   assert.match(await page.locator('#decisionDetailV129').innerText(),/مبنای قیمت/);
  assert.equal(await page.locator('#decisionSymbolV129 option').count(),1);
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('holdings'))),[]);
  console.log('PASS v129: decision assistant blocks synthetic history without price-basis attestation and preserves holdings');
  // v163: direct HTTPS TSETMC endpoints are intercepted with deterministic fixtures.
  let fixtureEventDate=null;
  await page.route('https://cdn.tsetmc.com/api/**',async route=>{
   const url=new URL(route.request().url()),p=url.pathname;
   const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
   const today=new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));
   const raw=Array.from({length:60},(_,i)=>{
    const date=new Date(today);date.setUTCDate(date.getUTCDate()-59+i);
    return {insCode:'12345678901234567',dEven:Number(date.toISOString().slice(0,10).replaceAll('-','')),pClosing:1000+i*10};
   });
   const eventDate=raw.at(-1).dEven;
   fixtureEventDate=eventDate;
   let body;
   if(p.includes('/Instrument/GetInstrumentSearch/'))body={instrumentSearch:[
    {insCode:'12345678901234567',lVal18AFC:'فولاد',lVal30:'آزمایشی'}
   ]};
   else if(p.includes('/ClosingPrice/GetClosingPriceDailyList/'))body={closingPriceDaily:raw};
   else if(p.includes('/ClosingPrice/GetPriceAdjustList/'))body={priceAdjust:[
    {insCode:'12345678901234567',dEven:eventDate,pClosing:900,pClosingNotAdjusted:1000}
   ]};
   else if(p.includes('/Instrument/GetInstrumentShareChange/'))body={instrumentShareChange:[
    {insCode:'12345678901234567',dEven:eventDate,numberOfShareOld:1000,numberOfShareNew:2000}
   ]};
   else if(p.includes('/Codal/GetPreparedDataByInsCode/')){
    const dateText=String(eventDate),published=dateText.slice(0,4)+'-'+dateText.slice(4,6)+'-'+dateText.slice(6,8)+'T12:00:00';
    body={preparedData:[
     {tracingNo:'1234567890',symbol:'فولاد',title:'تصمیمات مجمع عمومی عادی سالیانه',publishDateTime_Gregorian:published,hasPDFReport:1},
     {tracingNo:'1234567891',symbol:'فولاد',title:'تصمیمات مجمع عمومی فوق العاده',publishDateTime_Gregorian:published,hasPDFReport:1}
    ]};
   }
   else return route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({error:'unexpected fixture route'})});
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.evaluate(()=>{const s=document.getElementById('technicalSymbolV50');if(s){s.innerHTML='';const o=document.createElement('option');o.value='فولاد';o.textContent='فولاد';s.append(o);s.value='فولاد';}});
  await page.locator('#decisionFetchHistoryV163').click();
  await page.waitForFunction(()=>document.getElementById('decisionFetchStatusV163')?.textContent.includes('دریافت سه‌حالته برای'));
  const liveBridgeStatus=await page.locator('#decisionFetchStatusV163').innerText();
  assert.match(liveBridgeStatus,/دریافت سه‌حالته برای ۱ نماد/,liveBridgeStatus);
  assert.match(liveBridgeStatus,/CODAL هنوز تطبیق مستقل نشده/);
  assert.match(liveBridgeStatus,/هم‌پوشانی رویدادها: ۱/);
  assert.match(liveBridgeStatus,/هیچ رویدادی خودکار حذف نشده/);
  assert.equal(await page.locator('#decisionBasisEvidenceV163 tbody tr').count(),1);
  assert.match(await page.locator('#decisionBasisEvidenceV163').innerText(),/هم‌پوشانی‌های نیازمند تطبیق CODAL/);
  assert.match(await page.locator('#decisionBasisEvidenceV163').innerText(),/سری کل‌بازده عددی نمایش داده نمی‌شود/);
  assert.match(await page.locator('#decisionBasisEvidenceV163').innerText(),/—/);
  assert.ok(Number.isInteger(fixtureEventDate),'mocked TSETMC event date must be available to the CODAL fixture');
  const eventDateText=String(fixtureEventDate);
  const eventDateUtc=new Date(Date.UTC(+eventDateText.slice(0,4),+eventDateText.slice(4,6)-1,+eventDateText.slice(6,8)));
  const jalaliParts=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'}).formatToParts(eventDateUtc);
  const jalaliFields=Object.fromEntries(jalaliParts.filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  const codalEventDate=jalaliFields.year+'/'+jalaliFields.month+'/'+jalaliFields.day;
  let codalWindowRequests=0;
  await page.route('https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/public/codal-event-search**',async route=>{
   codalWindowRequests++;
   const requestUrl=new URL(route.request().url()),query=requestUrl.searchParams;
   const pageNumber=Number(query.get('pageNumber')),tracingNo='123456789';
   const sourceQuery=new URLSearchParams({
    Symbol:'فولاد',PageNumber:String(pageNumber),LetterType:'-1',Category:'-1',TracingNo:'-1',
    search:'true',FromDate:query.get('fromDate'),ToDate:query.get('toDate')
   });
   const raw=JSON.stringify({Total:1,Page:pageNumber,Letters:[{
    Symbol:'فولاد',Title:'تصمیمات مجمع عمومی فوق العاده و عادی سالیانه',
    TracingNo:tracingNo,PublishDateTime:codalEventDate+' 12:00:00',
    Url:'/Reports/Decision.aspx?LetterSerial='+tracingNo,HasPdf:true,HasExcel:false
   }]});
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
    source:'CODAL_DIRECT',sourceUrl:'https://search.codal.ir/api/search/v2/q?'+sourceQuery.toString(),
    contentType:'application/json',raw,directCodal:true,originVerified:true,fallbackUsed:false
   })});
  });
  await page.locator('#decisionCodalSearchV163').click();
  await page.waitForFunction(()=>document.getElementById('decisionCodalStatusV163')?.textContent.includes('جست‌وجوی رویدادمحور تمام شد'));
  assert.equal(codalWindowRequests,1);
  const codalWindowText=await page.locator('#decisionCodalResultsV163').innerText();
  assert.match(codalWindowText,/CODAL مستقیم/);
  assert.match(codalWindowText,/شناسه رهگیری ۱۲۳۴۵۶۷۸۹/);
  assert.match(codalWindowText,/انتخاب برای بررسی اصل سند/);
  assert.match(codalWindowText,/آینه TSETMC/);
  assert.match(codalWindowText,/شناسه رهگیری ۱۲۳۴۵۶۷۸۹۰/);
  assert.match(codalWindowText,/شناسه رهگیری ۱۲۳۴۵۶۷۸۹۱/);
  assert.match(codalWindowText,/منشأ رسمی تأیید نشده است/);
  assert.match(codalWindowText,/فاصله تا رویداد: ۰ روز/);
  assert.match(codalWindowText,/پنجره‌های مرتبط/);
  assert.match(await page.locator('#decisionCodalStatusV163').innerText(),/۱\/۱ پنجره کامل/);

  await page.locator('#decisionRunV129').click();
  assert.equal(await page.locator('#decisionTableV129 tbody tr').count(),1);
  assert.match(await page.locator('#decisionDetailV129').innerText(),/سه حالت TSETMC دریافت و تطبیق خام\/حالت صفر انجام شد/);
  assert.match(await page.locator('#decisionDetailV129').innerText(),/مبنای قیمت تأییدنشده/);
  console.log('PASS v163: direct TSETMC endpoints produce raw/total-return/capital-only fixture series; decision gate remains closed without CODAL attestation');

  await page.evaluate(()=>{location.hash='';});
  await page.waitForFunction(()=>document.getElementById('sahambanHubV87')?.hidden===false);

  // v100: fast task-first navigation uses existing routes, not portfolio data.
  assert.equal(await page.locator('.sb100-path a').count(),3);
  assert.equal(await page.locator('.sb100-path a').nth(0).getAttribute('href'),'#brokerImportSection');
  assert.equal(await page.locator('.sb100-path a').nth(1).getAttribute('href'),'#livePortfolioSection');
  assert.equal(await page.locator('.sb100-path a').nth(2).getAttribute('href'),'#portfolioSection');
  // v96: shared card rhythm and touch targets apply without hiding modules.
  assert.equal(await page.locator('main>section.card').first().evaluate(el=>getComputedStyle(el).borderRadius!=='0px'),true);
  assert.equal(await page.locator('main>section.card button').first().evaluate(el=>parseFloat(getComputedStyle(el).minHeight)>=44),true);
  // v97: verify 320/390/768px viewports and the original sticky symbol column.
  for(const width of [320,390,768]){
   await page.setViewportSize({width,height:800});
   const status=await page.evaluate(()=>{
    const scroll=document.querySelector('#livePortfolioTable .portfolio-v61-scroll');
    const symbol=document.querySelector('#livePortfolioTable .portfolio-v61-table th:first-child');
    const grid=document.getElementById('sahambanModulesV87');
    return {overflow:getComputedStyle(scroll).overflowX,sticky:getComputedStyle(symbol).position,columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length};
   });
   assert.equal(status.overflow,'auto');
   assert.equal(status.sticky,'sticky');
   assert.equal(status.columns,width>=720?5:2);
  }
  await page.setViewportSize({width:1280,height:800});
  assert.equal(await page.locator('#sb92Tour').isVisible(),false);
  // v94: search is UI-only and restores all eighteen modules when cleared.
  await page.locator('#sb94ModuleSearch').fill('nav');
  assert.equal(await page.locator('#sahambanModulesV87 .sahamban-module-v87:visible').count(),1);
  await page.locator('#sb94ModuleSearch').fill('بدون تطابق');
  assert.equal(await page.locator('#sahambanModulesV87 .sahamban-module-v87:visible').count(),0);
  assert.match(await page.locator('#sb94ModuleSearchStatus').innerText(),/پیدا نشد/);
  await page.getByRole('button',{name:'پاک کردن'}).click();
  assert.equal(await page.locator('#sahambanModulesV87 .sahamban-module-v87:visible').count(),18);
  await page.getByRole('button',{name:'آموزش اولین استفاده (۴ قدم)'}).click();
  assert.equal(await page.locator('#sb92Tour').isVisible(),true);
  assert.match(await page.locator('#sb92TourTitle').innerText(),/سبدتان/);
  await page.locator('#sb92Tour .sb92-tour-actions button').last().click();
  assert.match(await page.locator('#sb92TourTitle').innerText(),/قیمت‌ها/);
  await page.getByRole('button',{name:'بستن راهنما'}).click();
  assert.equal(await page.locator('#sb92Tour').isVisible(),false);
  await page.getByRole('button',{name:'آموزش سبد من'}).click();
  assert.equal(await page.locator('#sahambanGuideStepsV87 li').count(),3);
  await page.evaluate(()=>{location.hash='livePortfolioSection'});
  await page.waitForFunction(()=>document.querySelector('#sb88-tab-overview')?.getAttribute('aria-selected')==='true');
  assert.equal(await page.locator('#sb88-panel-prices').isVisible(),false);
  // v95: guidance stays independent from portfolio calculations and navigation.
  assert.equal(await page.locator('#sb88-panel-overview .sb95-reading-note').count(),1);
  assert.equal(await page.locator('#sb88-panel-help .sb95-reading-detail').count(),4);
  await page.locator('#sb88-panel-overview .sb95-reading-link').click();
  await page.waitForFunction(()=>document.querySelector('#sb88-tab-prices')?.getAttribute('aria-selected')==='true');
  await page.locator('#sb88-tab-overview').click();
  await page.locator('#sb88-tab-help').click();
  assert.equal(await page.locator('#sb88-panel-help').isVisible(),true);
  assert.equal(await page.locator('#sb88-panel-help .sb88-steps li').count(),3);
  await page.locator('#sb88-tab-prices').click();
  assert.equal(await page.locator('#sb88-panel-prices').isVisible(),true);
  assert.equal(await page.locator('#livePortfolioTable').count(),1);
  // v116: a new-page visit to the price tab must explain why cards are not visible.
  assert.equal(await page.locator('#sb116PriceEmpty').isVisible(),true);
  assert.match(await page.locator('#sb116PriceEmpty').innerText(),/ارزش‌گذاری با قیمت فایل/);
  assert.equal(await page.locator('#livePortfolioTable').isVisible(),false);
  await page.locator('#sb116PriceEmpty button').click();
  assert.equal(await page.locator('#sb88-tab-overview').getAttribute('aria-selected'),'true');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'sb88-tab-overview');
  await page.locator('#sb88-tab-prices').click();
  // v115: synthetic wide insight tables stay readable at 320px without modifying cells.
  await page.setViewportSize({width:320,height:800});
  await page.locator('#livePortfolioTable').evaluate(el=>{el.hidden=false;});
  await page.waitForFunction(()=>document.getElementById('sb116PriceEmpty')?.hidden===true);
  assert.equal(await page.locator('#sb116PriceEmpty').isVisible(),false);
  await page.locator('#portfolioInsightsV613').evaluate(panel=>{
   const heading=document.createElement('strong');
   heading.textContent='گزارش آزمایشی';
   const table=document.createElement('table');
   table.style.cssText='width:100%;border-collapse:collapse;font-size:13px';
   const head=document.createElement('tr'),data=document.createElement('tr');
   for(let i=0;i<7;i++){
    const th=document.createElement('th');th.textContent='ستون آزمایشی '+i;head.append(th);
    const td=document.createElement('td');td.textContent='مقدار آزمایشی '+i;data.append(td);
   }
   table.append(head,data);
   panel.replaceChildren(heading,table);
   panel.hidden=false;
  });
  await page.waitForFunction(()=>document.querySelector('#portfolioInsightsV613 .sb115-insight-scroll > table'));
  const insightLayout=await page.locator('#portfolioInsightsV613 .sb115-insight-scroll').evaluate(region=>{
   const table=region.querySelector('table');
   return {
    scrollWidth:region.scrollWidth,clientWidth:region.clientWidth,
    regionWidth:region.getBoundingClientRect().width,
    role:region.getAttribute('role'),tabindex:region.tabIndex,
    name:region.getAttribute('aria-label'),cols:table.querySelectorAll('tr:first-child th').length,
    cells:table.querySelectorAll('tr:last-child td').length,
    sticky:getComputedStyle(table.querySelector('td')).position,
    overflow:getComputedStyle(region).overflowX,
    text:table.innerText
   };
  });
  assert.ok(insightLayout.scrollWidth>insightLayout.clientWidth,'v115 insight table should scroll horizontally on 320px');
  assert.ok(insightLayout.regionWidth<=320,'v115 insight region must fit 320px viewport');
  assert.equal(insightLayout.role,'region');
  assert.equal(insightLayout.tabindex,0);
  assert.match(insightLayout.name,/گزارش آزمایشی/);
  assert.equal(insightLayout.cols,7);
  assert.equal(insightLayout.cells,7);
  assert.equal(insightLayout.sticky,'sticky');
  assert.equal(insightLayout.overflow,'auto');
  assert.match(insightLayout.text,/مقدار آزمایشی [۶6]/);
  await page.locator('#portfolioInsightsV613 .sb115-insight-scroll').focus();
  assert.equal(await page.evaluate(()=>document.activeElement?.classList.contains('sb115-insight-scroll')),true);
  // The real portfolio renderer owns this panel; remove synthetic test fixtures only.
  await page.locator('#portfolioInsightsV613').evaluate(panel=>{panel.replaceChildren();panel.hidden=true;});
  await page.setViewportSize({width:1280,height:800});
  // v98: mobile-friendly compact view affects only the visibility of table columns.
  await page.locator('#livePortfolioTable').evaluate(el=>{el.hidden=false;});
  assert.equal(await page.locator('#livePortfolioTable .portfolio-v61-table thead th:visible').count(),15);
  await page.locator('#livePortfolioTable .sb98-view-button').first().click();
  assert.equal(await page.locator('#livePortfolioTable .portfolio-v61-table thead th:visible').count(),4);
  assert.equal(await page.locator('#livePortfolioTable .sb98-view-button').first().getAttribute('aria-pressed'),'true');
  await page.locator('#livePortfolioTable .sb98-view-button').last().click();
  assert.equal(await page.locator('#livePortfolioTable .portfolio-v61-table thead th:visible').count(),15);
  // v99: a synthetic rendered row is mirrored as one card without changing values.
  await page.locator('#livePortfolioRows').evaluate(body=>{
   const tr=document.createElement('tr');
   for(let i=0;i<15;i++){const td=document.createElement('td');td.textContent=i===0?'نماد آزمایشی':String(i);tr.append(td);}
   body.append(tr);
  });
  // v101: while in table mode, duplicate card elements are not constructed.
  assert.equal(await page.locator('#livePortfolioTable .sb99-card').count(),0);
  await page.locator('#livePortfolioTable .sb99-mode').first().click();
  await page.waitForFunction(()=>document.querySelectorAll('#livePortfolioTable .sb99-card').length===1);
  assert.equal(await page.locator('#livePortfolioTable .sb98-view-controls').isVisible(),false);
  assert.equal(await page.locator('#livePortfolioTable .sb99-card:visible').count(),1);
  assert.equal(await page.locator('#livePortfolioTable .sb99-fields:not(.sb99-extra) dd').count(),4);
  await page.locator('#livePortfolioTable .sb99-more summary').click();
  assert.equal(await page.locator('#livePortfolioTable .sb99-extra dd:visible').count(),11);
  assert.equal(await page.locator('#livePortfolioTable .portfolio-v61-table th').count(),15);
  await page.locator('#livePortfolioTable .sb99-mode').last().click();
  assert.equal(await page.locator('#livePortfolioTable .sb99-card').count(),0);
  assert.equal(await page.locator('#sb104CardSearch').isVisible(),false);
  assert.equal(await page.locator('#livePortfolioTable .sb98-view-controls').isVisible(),true);
  assert.equal(await page.locator('#livePortfolioTable .portfolio-v61-scroll').isVisible(),true);
  // v102: verify the maximum 100-row UI report and a burst of replacements.
  await page.locator('#livePortfolioRows').evaluate(body=>{
   const fragment=document.createDocumentFragment();
   for(let i=0;i<100;i++){
    const row=document.createElement('tr');
    for(let j=0;j<15;j++){
     const cell=document.createElement('td');
     cell.textContent=j===0?'نماد '+i:String(i)+'-'+j;
     row.append(cell);
    }
    fragment.append(row);
   }
   body.replaceChildren(fragment);
  });
  assert.equal(await page.locator('#livePortfolioTable .sb99-card').count(),0);
  const start100=Date.now();
  await page.locator('#livePortfolioTable .sb99-mode').first().click();
  await page.waitForFunction(()=>document.querySelectorAll('#livePortfolioTable .sb99-card').length===100);
  console.log('INFO: 100-card Chromium UI roundtrip '+(Date.now()-start100)+' ms (CI diagnostic, not a device benchmark)');
  assert.equal(await page.locator('#livePortfolioTable .sb99-fields:not(.sb99-extra) dd').count(),400);
  assert.equal(await page.locator('#livePortfolioTable .sb99-extra dd').count(),1100);
  assert.match(await page.locator('#livePortfolioTable .sb99-card').last().locator('h4').innerText(),/^نماد [۹9]{2}$/);
  // v104: filter only displayed symbols; all 100 rows in the source table remain.
  assert.equal(await page.locator('#sb104CardSearch').isVisible(),true);
  await page.locator('#sb104CardSearch').fill('نماد 99');
  assert.equal(await page.locator('#livePortfolioTable .sb99-card:visible').count(),1);
  assert.equal(await page.locator('#livePortfolioRows tr').count(),100);
  await page.locator('#sb104CardSearch').fill('نماد ناشناخته');
  assert.equal(await page.locator('#livePortfolioTable .sb99-card:visible').count(),0);
  assert.match(await page.locator('#sb104CardSearchStatus').innerText(),/پیدا نشد/);
  await page.locator('#sb104CardSearch').press('Escape');
  assert.equal(await page.locator('#livePortfolioTable .sb99-card:visible').count(),100);
  await page.locator('#sb104CardSearch').fill('نماد 99');
  await page.locator('#livePortfolioTable .sb104-filter-row button').click();
  assert.equal(await page.locator('#sb104CardSearch').inputValue(),'');
  assert.equal(await page.locator('#livePortfolioTable .sb99-card:visible').count(),100);
  await page.locator('#livePortfolioRows').evaluate(body=>{
   body.replaceChildren();
   const row=document.createElement('tr');
   for(let i=0;i<15;i++){const td=document.createElement('td');td.textContent=i===0?'آخرین تغییر':String(i);row.append(td);}
   body.append(row);
  });
  await page.waitForFunction(()=>document.querySelectorAll('#livePortfolioTable .sb99-card').length===1);
  assert.equal(await page.locator('#livePortfolioTable .sb99-card h4').innerText(),'آخرین تغییر');
  await page.locator('#livePortfolioRows').evaluate(body=>body.replaceChildren());
  await page.waitForFunction(()=>document.querySelectorAll('#livePortfolioTable .sb99-card').length===0);
  await page.locator('#livePortfolioTable .sb99-mode').last().click();
  assert.equal(await page.locator('#livePortfolioTable .sb99-card').count(),0);
  await page.locator('#livePortfolioTable').evaluate(el=>{el.hidden=true;});
  await page.locator('#sb88-tab-overview').click();
  assert.equal(await page.locator('#sb88-tab-overview').getAttribute('aria-selected'),'true');
  await page.evaluate(()=>{location.hash='brokerImportSection'});
  // Broker imports are staged independently and never overwrite the analytical portfolio.
  const portfolioBeforeImport=await page.locator('#portfolioData').inputValue();
  await page.locator('#brokerFile').setInputFiles({name:'brokers.csv',mimeType:'text/csv',buffer:Buffer.from(
    'نام نماد,تعداد دارایی,قیمت میانگین خرید در آخرین دوره با لحاظ کارمزد,قیمت پایانی\n' +
    'فولاد,100,2500,3000\nوملل,1842,6975,2282\nوملل,1842,0,1000\n', 'utf8')});
  await page.locator('#brokerMapping').waitFor({state:'visible'});
  await page.locator('#brokerPreview').click();
  assert.match(await page.locator('#brokerReviewStatus').innerText(),/۳ ردیف/);
  assert.equal(await page.locator('#brokerApply').isDisabled(),false);
  await page.locator('#brokerApply').click();
  const importedCSV=await page.evaluate(()=>JSON.parse(localStorage.getItem('sahamban-broker-holdings-v1')));
  assert.equal(importedCSV.holdings.length,2);
  assert.equal(importedCSV.holdings[0].buy,2500);
  assert.equal(importedCSV.holdings[1].symbol,'وملل');
  assert.equal(await page.locator('#portfolioData').inputValue(),portfolioBeforeImport);
  console.log('PASS: generic CSV mapping, rial prices, duplicate and zero-price exclusion, no portfolio overwrite');

  // Generate a minimal compressed XLSX in-memory; no personal brokerage file in test artifacts.
  function zip(files){
   const {deflateRawSync}=require('node:zlib');
   const parts=[],directory=[];let offset=0;
   for(const [name,content] of Object.entries(files)){
    const data=Buffer.from(content,'utf8'),packed=deflateRawSync(data),filename=Buffer.from(name);
    const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(8,8);header.writeUInt32LE(packed.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(filename.length,26);
    parts.push(header,filename,packed);
    const entry=Buffer.alloc(46);entry.writeUInt32LE(0x02014b50,0);entry.writeUInt16LE(20,4);entry.writeUInt16LE(20,6);entry.writeUInt16LE(8,10);entry.writeUInt32LE(packed.length,20);entry.writeUInt32LE(data.length,24);entry.writeUInt16LE(filename.length,28);entry.writeUInt32LE(offset,42);
    directory.push(entry,filename);offset+=header.length+filename.length+packed.length;
   }
   const central=Buffer.concat(directory),eocd=Buffer.alloc(22);eocd.writeUInt32LE(0x06054b50,0);
   const count=Object.keys(files).length;eocd.writeUInt16LE(count,8);eocd.writeUInt16LE(count,10);eocd.writeUInt32LE(central.length,12);eocd.writeUInt32LE(offset,16);
   return Buffer.concat([...parts,central,eocd]);
  }
  const xlsx=zip({
   'xl/workbook.xml':'<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Holdings" sheetId="1" r:id="rId1"/></sheets></workbook>',
   'xl/_rels/workbook.xml.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
   'xl/sharedStrings.xml':'<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>نام نماد</t></si><si><t>تعداد دارایی</t></si><si><t>قیمت میانگین خرید در آخرین دوره با لحاظ کارمزد</t></si><si><t>قیمت پایانی</t></si><si><t>خودرو</t></si></sst>',
   'xl/worksheets/sheet1.xml':'<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row><row r="2"><c r="A2" t="s"><v>4</v></c><c r="B2"><v>200</v></c><c r="C2"><v>5000</v></c><c r="D2"><v>4500</v></c></row></sheetData></worksheet>'
  });
  await page.locator('#brokerFile').setInputFiles({name:'sample.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:xlsx});
  await page.locator('#brokerMapping').waitFor({state:'visible'});
  await page.locator('#brokerPreview').click();
  assert.match(await page.locator('#brokerReviewStatus').innerText(),/۱ ردیف/);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#brokerApply').click();
  const importedExcel=await page.evaluate(()=>JSON.parse(localStorage.getItem('sahamban-broker-holdings-v1')));
  const previousExcel=await page.evaluate(()=>JSON.parse(localStorage.getItem('sahamban-broker-holdings-v1-previous')));
  assert.equal(importedExcel.holdings.length,1);
  assert.equal(importedExcel.holdings[0].symbol,'خودرو');
  assert.equal(importedExcel.holdings[0].buy,5000);
  assert.equal(previousExcel.holdings.length,2);
  assert.equal(await page.locator('#portfolioData').inputValue(),portfolioBeforeImport);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-recorded-alert')),voiceBeforeBrokerImport);
  console.log('PASS: offline compressed XLSX, local backup on replacement, no analytical portfolio changes');
  // Simulate an existing user recording; portfolio actions must never overwrite it.
  await page.evaluate(()=>localStorage.setItem('sahamban-recorded-alert','data:audio/webm;base64,VEVTVA=='));
  const recordedBefore=await page.evaluate(()=>localStorage.getItem('sahamban-recorded-alert'));
  await page.evaluate(()=>{location.hash='portfolioSection'});
  // Seed the report explicitly; prior storage/import scenarios must not determine this test's input.
  await page.locator('#portfolioData').fill('فولاد,1000,5000,5400,4700,6500\nخودرو,2000,2800,2600,2350,3200');
  await page.locator('#portfolioAnalyze').click();
  assert.match(await page.locator('#portfolioSummary').innerText(),/ارزش روز سبد/u);
  console.log('PASS: portfolio report renders in Chromium');

  await page.locator('#portfolioData').fill('آلفا,10,100,120,90,180');
  assert.match(await page.locator('#portfolioSummary').innerText(),/تغییر کرده/);
  await page.locator('#portfolioAnalyze').click();
  assert.match(await page.locator('#portfolioSummary').innerText(),/آلفا/);
  console.log('PASS: changes invalidate report and recalculation succeeds');

  await page.locator('#pfSymbol').fill('بتا');
  for(const [id,value] of Object.entries({pfQty:'20',pfBuy:'100',pfCurrent:'110',pfStop:'90',pfTarget:'150'}))await page.locator('#'+id).fill(value);
  await page.locator('#pfAdd').click();
  assert.match(await page.locator('#portfolioData').inputValue(),/بتا,۲۰,۱۰۰,۱۱۰,۹۰,۱۵۰/);
  console.log('PASS: add holding via form');

  await page.locator('#pfExisting').selectOption('بتا');
  await page.locator('#pfEdit').click();
  await page.locator('#pfQty').fill('30');
  await page.locator('#pfAdd').click();
  assert.match(await page.locator('#portfolioData').inputValue(),/بتا,۳۰,۱۰۰,۱۱۰,۹۰,۱۵۰/);
  console.log('PASS: edit existing holding');

  await page.locator('#pfExisting').selectOption('بتا');
  const before=await page.locator('#portfolioData').inputValue();
  await page.locator('#pfDelete').click();
  assert.equal(await page.locator('#portfolioData').inputValue(),before);
  await page.locator('#pfDelete').click();
  assert.doesNotMatch(await page.locator('#portfolioData').inputValue(),/بتا,/);
  await page.locator('#pfUndo').click();
  assert.equal(await page.locator('#portfolioData').inputValue(),before);
  console.log('PASS: two-step delete and undo');

  await page.locator('#portfolioSave').click();
  assert.match(await page.locator('#portfolioSaveState').innerText(),/ذخیره شده‌اند/);
  await page.locator('#portfolioData').fill('آلفا,10,100,120,90,180');
  assert.match(await page.locator('#portfolioSaveState').innerText(),/هنوز ذخیره نشده‌اند/);
  await page.locator('#portfolioLoad').click();
  assert.equal(await page.locator('#portfolioData').inputValue(),before);
  console.log('PASS: on-device save, unsaved warning, restore');

  // Import is deliberately a two-step operation; the stored copy must remain untouched.
  const backup={format:'sahamban-portfolio',version:1,data:'گاما,7,100,120,90,170',capital:'10000',riskCap:'5',stress:'10',concentration:'40'};
  const savedBeforeImport=await page.evaluate(()=>localStorage.getItem('sahamban-portfolio-local-v1'));
  await page.locator('#portfolioBackupFile').setInputFiles({
   name:'valid-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))
  });
  await page.locator('#portfolioBackupApply').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.getElementById('portfolioBackupApply').disabled);
  assert.equal(await page.locator('#portfolioData').inputValue(),before);
  console.log('PASS: selecting a valid backup never overwrites current holdings');
  await page.locator('#portfolioBackupApply').click();
  assert.equal(await page.locator('#portfolioData').inputValue(),'گاما,۷,۱۰۰۰,۱۲۰۰,۹۰۰,۱۷۰۰');
  assert.equal(await page.locator('#portfolioCapital').inputValue(),'۱۰۰۰۰۰');
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-portfolio-local-v1')),savedBeforeImport);
  console.log('PASS: confirmed JSON backup restores screen fields without replacing saved copy');

  await page.locator('#portfolioBackupFile').setInputFiles({
   name:'corrupted-backup.json',mimeType:'application/json',
   buffer:Buffer.from(JSON.stringify({...backup,riskCap:'150',data:'نامعتبر,0,100,120,90,170'}))
  });
  await page.getByText('فایل پذیرفته نشد:',{exact:false}).waitFor({timeout:10000});
  assert.equal(await page.locator('#portfolioBackupApply').isDisabled(),true);
  assert.equal(await page.locator('#portfolioData').inputValue(),'گاما,۷,۱۰۰۰,۱۲۰۰,۹۰۰,۱۷۰۰');
  console.log('PASS: invalid JSON backup rejected without changing current holdings');

  // Matching the built-in example must never silently discard those holdings.
  await page.locator('#portfolioData').fill('فولاد,1000,500,540,470,650\nخودرو,2000,280,260,235,320');
  await page.locator('#pfSymbol').fill('آزمایش');
  for(const [id,value] of Object.entries({pfQty:'5',pfBuy:'100',pfCurrent:'110',pfStop:'90',pfTarget:'130'}))await page.locator('#'+id).fill(value);
  await page.locator('#pfAdd').click();
  const retainedRows=await page.locator('#portfolioData').inputValue();
  assert.match(retainedRows,/فولاد,۱۰۰۰,۵۰۰,۵۴۰,۴۷۰,۶۵۰/);
  assert.match(retainedRows,/خودرو,۲۰۰۰,۲۸۰,۲۶۰,۲۳۵,۳۲۰/);
  assert.match(retainedRows,/آزمایش,۵,۱۰۰,۱۱۰,۹۰,۱۳۰/);
  console.log('PASS: adding a holding never silently removes example-shaped existing positions');

  // Mock market responses: no request is sent to the real exchange.
  // Use a known Tehran trading session (Wednesday) so the freshness gate is deterministic,
  // independent of the CI runner's weekday and timezone.
  const marketTestInstant=new Date('2026-12-16T07:30:00.000Z'); // 11:00 Asia/Tehran
  await page.clock.install({time:marketTestInstant});
  const currentDate=marketTestInstant;
  const date=[currentDate.getUTCFullYear(),String(currentDate.getUTCMonth()+1).padStart(2,'0'),String(currentDate.getUTCDate()).padStart(2,'0')].join('');
  const previousDate=new Date(currentDate);previousDate.setDate(previousDate.getDate()-1);
  const yesterday=[previousDate.getFullYear(),String(previousDate.getMonth()+1).padStart(2,'0'),String(previousDate.getDate()).padStart(2,'0')].join('');
  let sameDate=false;
  await page.evaluate(()=>{window.__sahambanTestSpeechCalls=0;window.speak=()=>{window.__sahambanTestSpeechCalls++;};});
  await page.route('https://cdn.tsetmc.com/api/ClosingPrice/**',async route=>{
   const endpoint=route.request().url();
   let body;
   if(endpoint.includes('GetClosingPriceDailyList'))body={closingPriceDaily:[{dEven:sameDate?Number(date):Number(yesterday),pClosing:2100}]};
   else if(endpoint.includes('GetClosingPriceInfo'))body={closingPriceInfo:{insCode:endpoint.split('/').pop().split('?')[0],dEven:Number(date),pClosing:2100,lastHEven:105900}};
   else throw Error('Unexpected market API route: '+endpoint);
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.evaluate(()=>{location.hash='marketSection'});
  await page.locator('#marketSymbol').fill('فولاد');
  await page.locator('#marketCode').fill('46348559193224090');
  await page.locator('#liveStop').fill('2000');
  await page.locator('#liveTarget').fill('2050'); // price crosses upper threshold, but history is mismatched
  await page.locator('#marketQuote').click();
  await assert.doesNotReject(async()=>{await page.getByText('وضعیت اعتبار: در انتظار تطبیق',{exact:false}).waitFor({timeout:10000});});
  assert.equal(await page.locator('#quoteStatus').evaluate(el=>el.classList.contains('alarm')),false);
  assert.equal(await page.evaluate(()=>window.__sahambanTestSpeechCalls),0);
  console.log('PASS: mismatch between daily quote and history blocks market alarm');

  sameDate=true;
  await page.locator('#liveTarget').fill('2300'); // no crossing when history is valid
  await page.locator('#marketQuote').click();
  await page.getByText('وضعیت اعتبار: تأییدشده',{exact:false}).waitFor({timeout:10000});
  assert.equal(await page.locator('#quoteStatus').evaluate(el=>el.classList.contains('alarm')),false);
  assert.equal(await page.evaluate(()=>window.__sahambanTestSpeechCalls),0);
  console.log('PASS: matching market quote and history confirm validity without out-of-range alarm');
  await page.locator('#liveTarget').fill('2050'); // valid closing price 2100 crosses upper limit
  await page.locator('#marketQuote').click();
  await page.locator('#quoteStatus.alarm').waitFor({timeout:10000});
  assert.equal(await page.evaluate(()=>window.__sahambanTestSpeechCalls),1);
  console.log('PASS: verified quote crossing upper limit triggers exactly one speech alert');

  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-recorded-alert')),recordedBefore);
  console.log('PASS: portfolio, backup and market checks preserve recorded user voice');

  // Integrated main-page regression: nineteen imported holdings must be read-only,
  // and must never be confused with the editable risk-analysis/demo portfolio.
  const nineteen=Array.from({length:19},(_,i)=>({symbol:'سبد'+(i+1),quantity:i+1,buy:1200+i,current:1300+i}));
  const beforeNineteen=JSON.stringify({version:2,created:new Date().toISOString(),holdings:nineteen});
  await page.evaluate(data=>localStorage.setItem('sahamban-broker-holdings-v1',data),beforeNineteen);
  await page.reload({waitUntil:'load'});
  await page.evaluate(()=>{location.hash='livePortfolioSection'});
  const analysisBeforeIntegrated=await page.locator('#portfolioData').inputValue();
  await page.getByText('۱۹ نماد',{exact:false}).first().waitFor({timeout:10000});
  await page.evaluate(()=>{location.hash='livePortfolioSection'});
  await page.locator('#livePortfolioImported').click();
  assert.match(await page.locator('#livePortfolioSummary').innerText(),/ارزش بر اساس قیمت فایل/);
  assert.match(await page.locator('#livePortfolioMeta').innerText(),/قیمت روز یا به‌روزرسانی خودکار نیست/);
  assert.equal(await page.locator('#livePortfolioRows tr').count(),19);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1')),beforeNineteen);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-live-quotes-v1')),null);
  assert.equal(await page.locator('#portfolioData').inputValue(),analysisBeforeIntegrated);
  console.log('PASS: integrated main page reads a 19-position broker portfolio without mutations or demo-portfolio mixing');
  // Variable-size portfolios: support both fewer and more holdings than this user's 19.
  for(const count of [1,7,19,35,100]){
   const sample=Array.from({length:count},(_,i)=>({symbol:'تعداد'+count+'_'+(i+1),quantity:i+1,buy:900+i,current:1000+i}));
   const snapshot=JSON.stringify({version:2,created:new Date().toISOString(),holdings:sample});
   await page.evaluate(data=>localStorage.setItem('sahamban-broker-holdings-v1',data),snapshot);
   await page.reload({waitUntil:'load'});
   await page.evaluate(()=>{location.hash='livePortfolioSection'});
   await page.locator('#livePortfolioImported').click();
   assert.equal(await page.locator('#livePortfolioRows tr').count(),count);
   const persianCount=String(count).replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
   assert.ok((await page.locator('#livePortfolioMeta').innerText()).includes('تعداد دارایی: '+persianCount));
   assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1')),snapshot);
   assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-live-quotes-v1')),null);
  }
  console.log('PASS: variable portfolio sizes 1, 7, 19, 35 and 100 render without storage mutations');
  const restoreNineteen=JSON.stringify({version:2,created:new Date().toISOString(),holdings:nineteen});
  await page.evaluate(data=>localStorage.setItem('sahamban-broker-holdings-v1',data),restoreNineteen);
  await page.reload({waitUntil:'load'});

  await page.evaluate(()=>{location.hash='brokerImportSection'});
  const beforeDownload=await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1'));
  const pendingBackup=page.waitForEvent('download');
  await page.locator('#brokerExportBackup').click();
  const downloadedBrokerBackup=await pendingBackup;
  assert.equal(downloadedBrokerBackup.suggestedFilename(),'sahamban-broker-holdings-backup.json');
  assert.equal(await page.evaluate(()=>localStorage.getItem('sahamban-broker-holdings-v1')),beforeDownload);
  console.log('PASS: mobile real-holdings JSON backup download does not mutate 19-position storage');

  assert.deepEqual(errors,[],errors.join('\n'));
  console.log('SUCCESS: Chromium browser integration tests');
 }catch(error){
  try{
   const output=process.env.GITHUB_WORKSPACE?path.join(process.env.GITHUB_WORKSPACE,'test-artifacts'):path.join(os.tmpdir(),'sahamban-browser-artifacts');
   fs.mkdirSync(output,{recursive:true});
   if(page){await page.screenshot({path:path.join(output,'browser-failure.png'),fullPage:true,timeout:5000}).catch(()=>{});fs.writeFileSync(path.join(output,'browser-page.txt'),(await page.locator('body').innerText().catch(()=>'' )).slice(0,20000));}
   fs.writeFileSync(path.join(output,'error.txt'),String(error.stack||error));
   console.error('Browser failure evidence: '+output);
  }catch(e){console.error('Could not save browser artifacts:',e.message);}
  throw error;
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
