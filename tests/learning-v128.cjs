'use strict';
// v128 guide acceptance: synthetic browser context only, never real holdings.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
async function main(){
 const root=process.cwd(),server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(err,data)=>err?res.writeHead(404).end():res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html;charset=utf-8'}).end(data));
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 let browser;
 try{
  const source=fs.readFileSync('learning-v128.js','utf8');
  assert.doesNotMatch(source,/localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|sendBeacon/);
  const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
  assert.match(html,/lang="fa"/);
  assert.match(html,/learning-v128.js\?v=130\.6/);
  assert.match(sw,/learning-v128.js\?v=130\.6/);
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:390,height:790},locale:'fa-IR',serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const base='http://127.0.0.1:'+server.address().port;
  await page.goto(base+'/index.html',{waitUntil:'load'});
  const storageBefore=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
  const link=page.locator('#sahambanModulesV87 a[href="#educationSectionV128"]');
  assert.equal(await link.count(),1);
  await link.click();
  await page.waitForFunction(()=>document.getElementById('educationSectionV128')&&!document.getElementById('educationSectionV128').hidden);
  const tutorials=page.locator('#sahambanLearningChaptersV128 details');
  assert.equal(await tutorials.count(),20);
  assert.equal(await page.locator('#sahambanLearningChaptersV128 details summary').count(),20);
  for(let i=0;i<20;i++){
   const chapter=tutorials.nth(i);
   assert.ok((await chapter.locator('summary').innerText()).trim().length>0,'chapter '+(i+1)+' needs a title');
   assert.ok(((await chapter.locator('p').first().textContent())||'').trim().length>0,'chapter '+(i+1)+' needs an introduction');
   const steps=await chapter.locator('ol li').allTextContents();
   const notes=await chapter.locator('.sb128-notes li').allTextContents();
   assert.ok(steps.length>=5&&steps.every(text=>text.trim()),'chapter '+(i+1)+' needs at least five non-empty steps');
   assert.ok(notes.length>=3&&notes.every(text=>text.trim()),'chapter '+(i+1)+' needs at least three non-empty safety/usage notes');
  }
  await page.locator('#sahambanLearningIndexV128 button').nth(2).focus();
  await page.keyboard.press('Enter');
  assert.equal(await tutorials.nth(2).getAttribute('open'),'','chapter index must work with Enter');
  assert.equal(await tutorials.nth(1).getAttribute('open'),null);
  const chapterJumps=page.locator('#sahambanLearningIndexV128 button');
  assert.equal(await chapterJumps.count(),20,'chapter index must contain all twenty jump buttons');
  for(let i=0;i<20;i++){
   // Exercise every index mapping without re-running the separate disclosure open/close test.
   await chapterJumps.nth(i).evaluate(button=>button.click());
   assert.equal(await tutorials.nth(i).getAttribute('open'),'','chapter jump '+(i+1)+' must open its matching chapter');
   assert.equal(await page.locator('#sahambanLearningChaptersV128 details[open]').count(),1,'chapter jump '+(i+1)+' must leave only its target open');
   assert.equal(await tutorials.nth(i).locator('summary').evaluate(el=>el===document.activeElement),true,'chapter jump '+(i+1)+' must focus its matching heading');
  }
  const valueChapter=page.locator('#sb128-sahminoValue');
  await valueChapter.locator('summary').focus();
  await page.keyboard.press('Enter');
  assert.equal(await valueChapter.getAttribute('open'),'','native chapter disclosure must open from keyboard');
  await page.keyboard.press('Enter');
  assert.equal(await valueChapter.getAttribute('open'),null,'native chapter disclosure must close from keyboard');
  await page.locator('#sb128ExpandAll').click();
  assert.equal(await page.locator('#sahambanLearningChaptersV128 details[open]').count(),20);
  await page.locator('#sb128CollapseAll').click();
  assert.equal(await page.locator('#sahambanLearningChaptersV128 details[open]').count(),0);
  await valueChapter.locator('summary').click();
  const valueText=await valueChapter.innerText();
  assert.match(valueText,/چه کمکی به مسیر سهامداری/);
  assert.match(valueText,/کارگزاری یا سامانه سفارش‌گذاری نیست/);
  assert.match(valueText,/سبد من/);
  assert.match(valueText,/تحلیل تکنیکال تاریخی/);
  assert.match(valueText,/بررسی بنیادی مستند/);
  assert.match(valueText,/هر ۵ دقیقه/);
  assert.match(valueText,/OCR/);
  const watchChapter=page.locator('#sb128-watchlistSection');
  await watchChapter.locator('summary').click();
  const watchText=await watchChapter.innerText();
  assert.match(watchText,/هر ۵ دقیقه/);
  assert.match(watchText,/صفحه قابل مشاهده/);
  const historyChapter=page.locator('#sb128-historicalSectionV87');
  await historyChapter.locator('summary').click();
  const historyText=await historyChapter.innerText();
  assert.match(historyText,/فایل CSV/);
  assert.match(historyText,/آفلاین/);
  assert.match(historyText,/داده نمایشی/);
  const decisionChapter=page.locator('#sb128-decisionSupportV129');
  await decisionChapter.locator('summary').click();
  const decisionText=await decisionChapter.innerText();
  assert.match(decisionText,/۶۰ قیمت پایانی/);
  assert.match(decisionText,/سود هر سهم مثبت/);
  assert.match(decisionText,/اصالت سند/);
  assert.match(decisionText,/OCR/);
  const externalChapter=page.locator('#sb128-externalScreenerV130');
  await externalChapter.locator('summary').click();
  const externalText=await externalChapter.innerText();
  assert.match(externalText,/نمونه ۶ نماد پربازدید/);
  assert.match(externalText,/بهترین سهم یا پیشنهاد خرید نیست/);
  const codalSearchChapter=page.locator('#sb128-codalEvidenceV137');
  await codalSearchChapter.locator('summary').click();
  const codalSearchText=await codalSearchChapter.innerText();
  assert.match(codalSearchText,/نام حقوقی ناشر/);
  assert.match(codalSearchText,/شماره رهگیری/);
  assert.match(codalSearchText,/SEARCH_METADATA_VALIDATED/);
  assert.match(codalSearchText,/سبد، فایل کارگزاری/);
  const codalOriginalChapter=page.locator('#sb128-codalOriginalV138');
  await codalOriginalChapter.locator('summary').click();
  const codalOriginalText=await codalOriginalChapter.innerText();
  assert.match(codalOriginalText,/SHA-(?:256|۲۵۶)/);
  assert.match(codalOriginalText,/۱۵ مگابایت/);
  assert.match(codalOriginalText,/LOCAL_FILE_FINGERPRINT_ONLY/);
  assert.match(codalOriginalText,/اصالت صادرکننده/);
  const codalRowsChapter=page.locator('#sb128-codalRowsV139');
  await codalRowsChapter.locator('summary').click();
  const codalRowsText=await codalRowsChapter.innerText();
  assert.match(codalRowsText,/LOCAL_ROW_REFERENCES_UNVERIFIED/);
  assert.match(codalRowsText,/شماره صفحه PDF/);
  assert.match(codalRowsText,/نام کاربرگ/);
  assert.match(codalRowsText,/حافظه همان صفحه/);
  const fundamentalChapter=page.locator('#sb128-fundamentalAnalysisModuleV1');
  await fundamentalChapter.locator('summary').click();
  const fundamentalText=await fundamentalChapter.innerText();
  assert.match(fundamentalText,/۴۰ فیلدی/);
  assert.match(fundamentalText,/نام قانونی شرکت/);
  assert.match(fundamentalText,/۲ تا ۱۲ گزارش/);
  assert.match(fundamentalText,/۳۶۵\/۳۶۶ روزه/);
  assert.match(fundamentalText,/P\/E، P\/B و P\/S/);
  assert.match(fundamentalText,/مقایسه هم‌گروه/);
  const candlestickChapter=page.locator('#sb128-candlestickAnalysisV1');
  await candlestickChapter.locator('summary').click();
  const candlestickText=await candlestickChapter.innerText();
  assert.match(candlestickText,/sahamban\.candlestick\.daily-ohlcv\.v۲/);
  assert.match(candlestickText,/۱۵ شناسه الگو/);
  assert.match(candlestickText,/تقویم معاملاتی تهران/);
  assert.match(candlestickText,/تأیید کندل بعدی/);
  assert.match(candlestickText,/هشدار، اعلان، سیگنال/);
  const chapterRoutes=[
   ['brokerImportSection','brokerImportSection'],
   ['livePortfolioSection','livePortfolioSection'],
   ['marketSection','marketSection'],
   ['codalEvidenceV137','codalEvidenceV137'],
   ['codalOriginalV138','codalOriginalV138'],
   ['codalRowsV139','codalRowsV139'],
   ['fundamentalAnalysisModuleV1','fundamentalAnalysisModuleV1'],
   ['technicalAnalysisV50','technicalAnalysisV50'],
   ['candlestickAnalysisV1','candlestickAnalysisV1'],
   ['historicalSectionV87','historicalSectionV87'],
   ['watchlistSection','watchlistSection'],
   ['manualAlertsSectionV87','manualAlertsSectionV87'],
   ['positionSizeSectionV87','positionSizeSectionV87'],
   ['portfolioSection','portfolioSection'],
   ['professionalRiskV49','professionalRiskV49'],
   ['decisionSupportV129','decisionSupportV129'],
   ['externalScreenerV130','externalScreenerV130']
  ];
  for(const [chapterId,targetId] of chapterRoutes){
   const route=page.locator('#sb128-'+chapterId+' a.sb128-open[href="#'+targetId+'"]');
   assert.equal(await route.count(),1,'missing direct module route from chapter '+chapterId);
  }
  const valueLinks=await valueChapter.locator('a.sb128-open').evaluateAll(nodes=>nodes.map(a=>({href:a.getAttribute('href'),label:a.textContent.trim()})));
  assert.equal(valueLinks.length,11);
  assert.equal(new Set(valueLinks.map(x=>x.href)).size,11,'the eleven module links must have unique targets');
  const homeControl=page.locator('#sahambanHomeControlV87');
  for(const id of ['codalEvidenceV137','codalOriginalV138','codalRowsV139','fundamentalAnalysisModuleV1','candlestickAnalysisV1']){
   const chapter=page.locator('#sb128-'+id);
   await chapter.evaluate(el=>{el.open=true;});
   await chapter.locator('a.sb128-open[href="#'+id+'"]').click();
   await page.waitForFunction(target=>document.getElementById(target)?.hidden===false,id);
   await homeControl.click();
   await page.waitForFunction(()=>document.getElementById('sahambanHubV87')?.hidden===false);
   await page.locator('#sahambanModulesV87 a[href="#educationSectionV128"]').click();
   await page.waitForFunction(()=>document.getElementById('educationSectionV128')?.hidden===false);
  }
  for(const item of valueLinks){
   const targetId=item.href.slice(1);
   assert.ok(item.label.length>0,'module link needs a visible label');
   assert.equal(await page.locator(item.href).count(),1,'missing linked module '+item.href);
   await valueChapter.locator('a[href="'+item.href+'"]').click();
   await page.waitForFunction(id=>{
    const target=document.getElementById(id),section=target?.closest('section.card');
    return !!section&&section.id===id&&!section.hidden;
   },targetId);
   assert.equal(await page.locator('#sahambanHubV87').isHidden(),true);
   assert.equal(await page.locator('#educationSectionV128').isHidden(),true);
   assert.equal(await page.evaluate(id=>document.getElementById(id)?.closest('section.card')?.id,targetId),targetId);
   await homeControl.click();
   await page.waitForFunction(()=>document.getElementById('sahambanHubV87')?.hidden===false);
   await page.locator('#sahambanModulesV87 a[href="#educationSectionV128"]').click();
   await page.waitForFunction(()=>document.getElementById('educationSectionV128')?.hidden===false);
  }
  const brokerChapter=page.locator('#sb128-brokerImportSection');
  await brokerChapter.locator('summary').click();
  await brokerChapter.locator('a.sb128-open').click();
  await page.waitForFunction(()=>document.getElementById('brokerImportSection')?.hidden===false);
  await homeControl.click();
  await page.waitForFunction(()=>document.getElementById('sahambanHubV87')?.hidden===false);
  await page.locator('#sahambanModulesV87 a[href="#educationSectionV128"]').click();
  await page.waitForFunction(()=>document.getElementById('educationSectionV128')?.hidden===false);
  for(const width of [320,390,768]){
   await page.setViewportSize({width,height:790});
   const size=await page.locator('#educationSectionV128').evaluate(el=>({scrollWidth:el.scrollWidth,clientWidth:el.clientWidth}));
   assert.ok(size.scrollWidth<=size.clientWidth+1,'education content overflows horizontally at '+width+'px: '+JSON.stringify(size));
  }
  assert.deepEqual(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage))),storageBefore);
  assert.deepEqual(errors,[]);
  console.log('PASS Persian tutorial: 20 complete chapters, keyboard navigation, 17 module routes, 11 cross-module routes, responsive mobile/tablet layout, audit/OCR safeguards, no holdings mutation');
  await context.close();
 }finally{await browser?.close();await new Promise(ok=>server.close(ok));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
