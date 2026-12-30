'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),src=fs.readFileSync('module-hub-v87.js','utf8'),sw=fs.readFileSync('sw.js','utf8');
function elt(id){
 return {id,hidden:false,children:[],textContent:'',href:'',handlers:{},
  append(...x){this.children.push(...x)},prepend(...x){this.children.unshift(...x)},replaceChildren(...x){this.children=x},
  addEventListener(name,fn){this.handlers[name]=fn},setAttribute(k,v){this[k]=v},
  scrollIntoView(){this.scrolled=true},closest(){return null}};
}
function boot(initialHash=''){
 const ids={};for(const id of ['sahambanHubV87','sahambanGuideV87','sahambanGuideTitleV87','sahambanGuideStepsV87','sahambanGuideOpenV87','sahambanModulesV87','sahambanHomeControlV87','sahambanActiveTitleV87','calculate','check'])ids[id]=elt(id);
 const keys=['fundamentalAnalysisModuleV1','candlestickAnalysisV1','portfolio-live-entry','positionSizeSectionV87','manualAlertsSectionV87','marketSection','watchlistSection','historicalSectionV87','brokerImportSection','livePortfolioSection','portfolioSection','professionalRiskV49','premiumArea','technicalAnalysisV50','educationSectionV128','decisionSupportV129','externalScreenerV130','codalEvidenceV137','codalOriginalV138','codalRowsV139'];
 const sections=keys.map(id=>{const e=elt(id);e.closest=()=>e;e.querySelector=()=>null;ids[id]=e;return e});
 ids.calculate.closest=()=>ids.positionSizeSectionV87;ids.check.closest=()=>ids.manualAlertsSectionV87;
 const host={querySelectorAll:()=>sections},listeners={},location={hash:initialHash};
 const document={getElementById:id=>ids[id]??null,querySelector:s=>s==='main'?host:null,createElement:tag=>{const e=elt('');e.tag=tag;return e}};
 vm.runInNewContext(src,{document,location,window:{addEventListener:(n,fn)=>listeners[n]=fn},requestAnimationFrame:fn=>fn()});
 return {ids,sections,location,change:hash=>{location.hash=hash;listeners.hashchange()},buttons:ids.sahambanModulesV87.children};
}
test('v87 creates an at-a-glance 18 module home and guides with no extra traffic',()=>{
 const a=boot();assert.equal(a.buttons.length,18);assert.equal(a.ids.sahambanHubV87.hidden,false);
 assert.ok(a.sections.every(x=>x.hidden));assert.equal(a.ids.sahambanHomeControlV87.hidden,true);
  const expected=[['#educationSectionV128','آموزش کامل سهمینو'],['#brokerImportSection','ورود دارایی‌ها'],['#livePortfolioSection','سبد من'],['#marketSection','اطلاعات بورس'],['#codalEvidenceV137','جست‌وجوی کدال'],['#codalOriginalV138','اثر انگشت گزارش کدال'],['#codalRowsV139','ردیف‌های مالی کدال'],['#fundamentalAnalysisModuleV1','تحلیل بنیادی'],['#technicalAnalysisV50','تحلیل تکنیکال'],['#candlestickAnalysisV1','کندل‌شناسی'],['#historicalSectionV87','تاریخچه بازار'],['#watchlistSection','هشدار چند نماد'],['#manualAlertsSectionV87','هشدار قیمت'],['#positionSizeSectionV87','حجم معامله'],['#portfolioSection','ریسک سبد'],['#professionalRiskV49','کنترل ریسک پیشرفته'],['#decisionSupportV129','دستیار تصمیم‌گیری خرید و فروش'],['#externalScreenerV130','جست‌وجوی نمادهای جدید']];
  assert.deepEqual(a.buttons.map(card=>[card.children[0].href,card.children[0].children[1].textContent]),expected);
  assert.deepEqual(a.buttons.map(card=>card.children[0].children[3].textContent),expected.map((_,i)=>'ماژول '+String(i+1).padStart(2,'0').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)])));
  assert.deepEqual(a.buttons.map(card=>card['data-module-number']),expected.map((_,i)=>String(i+1)));
  assert.equal(a.buttons[2].children[0]['aria-label'],'ورود به سبد من');
  assert.equal(a.buttons[2].children[1]['aria-label'],'آموزش سبد من');
 assert.doesNotMatch(src,/localStorage|sessionStorage|fetch\(|XMLHttpRequest|navigator\.sendBeacon/);
});
test('v87 opens only selected module and returns home',()=>{
 const a=boot();a.change('#livePortfolioSection');
 assert.equal(a.ids.livePortfolioSection.hidden,false);
  assert.equal(a.ids.livePortfolioSection['data-module-number'],'3');
  assert.equal(a.ids.livePortfolioSection.children[0].textContent,'شماره ماژول ۰۳');
 assert.equal(a.ids.portfolioSection.hidden,true);
 assert.equal(a.ids.sahambanHubV87.hidden,true);
 assert.equal(a.ids.sahambanHomeControlV87.hidden,false);
 a.ids.sahambanHomeControlV87.handlers.click();assert.equal(a.location.hash,'home');
 a.change('#home');assert.equal(a.ids.sahambanHubV87.hidden,false);
});
test('v87 shows contextual guidance, step list, and a link to selected module',()=>{
 const a=boot(),button=a.buttons.find(card=>card.children[0].children[1].textContent==='سبد من').children[1];
 button.handlers.click();
 assert.equal(a.ids.sahambanGuideV87.hidden,false);
 assert.equal(a.ids.sahambanGuideStepsV87.children.length,3);
 assert.equal(a.ids.sahambanGuideOpenV87.href,'#livePortfolioSection');
 assert.match(a.ids.sahambanGuideTitleV87.textContent,/سبد من/);
});
test('v87 supports deep links directly and all module ids are backed by HTML',()=>{
 const a=boot('#professionalRiskV49');assert.equal(a.ids.professionalRiskV49.hidden,false);
 assert.match(html,/id="sahambanHubV87"/);assert.match(html,/id="sahambanModulesV87"/);
 assert.match(html,/module-hub-v87\.js\?v=130\.7/);
 for(const id of ['fundamentalAnalysisModuleV1','candlestickAnalysisV1','livePortfolioSection','brokerImportSection','portfolioSection','technicalAnalysisV50','marketSection','watchlistSection','professionalRiskV49'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(sw,/module-hub-v87\.js\?v=130\.7/);assert.match(sw,/const CACHE='sahamban-static-v150-183'/);
});

test('fundamental and candlestick are independent top-level cards with direct navigation',()=>{
 const a=boot();
 const names=a.buttons.map(card=>card.children[0].children[1].textContent);
 assert.ok(names.includes('تحلیل بنیادی'));
 assert.ok(names.includes('کندل‌شناسی'));
 assert.equal(a.buttons.length,18);
 a.change('#fundamentalAnalysisModuleV1');
 assert.equal(a.ids.fundamentalAnalysisModuleV1.hidden,false);
  assert.equal(a.ids.fundamentalAnalysisModuleV1['data-module-number'],'8');
  assert.equal(a.ids.fundamentalAnalysisModuleV1.children[0].textContent,'شماره ماژول ۰۸');
 assert.equal(a.ids.decisionSupportV129.hidden,true);
 a.change('#candlestickAnalysisV1');
 assert.equal(a.ids.candlestickAnalysisV1.hidden,false);
  assert.equal(a.ids.candlestickAnalysisV1['data-module-number'],'10');
 assert.equal(a.ids.technicalAnalysisV50.hidden,true);
 const fundamentalCard=a.buttons.find(card=>card.children[0].children[1].textContent==='تحلیل بنیادی');
 fundamentalCard.children[1].handlers.click();
 assert.equal(a.ids.sahambanGuideOpenV87.href,'#fundamentalAnalysisModuleV1');
 assert.match(a.ids.sahambanGuideTitleV87.textContent,/تحلیل بنیادی/);
 const candleCard=a.buttons.find(card=>card.children[0].children[1].textContent==='کندل‌شناسی');
 candleCard.children[1].handlers.click();
 assert.equal(a.ids.sahambanGuideOpenV87.href,'#candlestickAnalysisV1');
 assert.match(a.ids.sahambanGuideTitleV87.textContent,/کندل‌شناسی/);
});
test('CODAL lookup and original intake are independently accessible from home',()=>{
 const a=boot();
 a.change('#codalEvidenceV137');assert.equal(a.ids.codalEvidenceV137.hidden,false);
 assert.equal(a.ids.codalOriginalV138.hidden,true);
 a.change('#codalOriginalV138');assert.equal(a.ids.codalOriginalV138.hidden,false);
 assert.equal(a.ids.codalEvidenceV137.hidden,true);
 a.change('#codalRowsV139');assert.equal(a.ids.codalRowsV139.hidden,false);
 assert.equal(a.ids.codalOriginalV138.hidden,true);
});

test('v87 reserves a separate top row for module number badges on narrow cards',()=>{
 assert.match(html,/\.sahamban-module-link-v87\{position:relative;min-height:97px;[^}]*padding:31px 12px 8px\}/);
 assert.match(html,/\.sahamban-module-number-v87\{position:absolute;top:5px;inset-inline-start:10px;/);
 assert.match(html,/@media\(max-width:360px\)\{\.sahamban-module-link-v87\{min-height:103px;padding:31px 8px 8px\}/);
});

test('new modules are explicitly preview-only and have no analysis inputs in this candidate',()=>{for(const id of ['fundamentalAnalysisModuleV1','candlestickAnalysisV1']){const section=html.match(new RegExp('<section class="card" id="'+id+'"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];assert.ok(section);assert.match(section,/data-preview-only="true"/);assert.doesNotMatch(section,/<(?:input|button|textarea|select)\b/);assert.match(section,/غیرفعال|فعال نیست/);}});
