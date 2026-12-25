'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

globalThis.SahambanTechnicalV50=require('../technical-indicators-v50.js');
const decision=require('../decision-support-v129.js');
const uiSource=fs.readFileSync('decision-support-ui-v129.js','utf8');

function tehranToday(){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{
  timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'
 }).formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
 return p.year+p.month+p.day;
}
function syntheticHistory(){
 const today=tehranToday(),end=new Date(Date.UTC(+today.slice(0,4),+today.slice(4,6)-1,+today.slice(6,8)));
 return Array.from({length:100},(_,i)=>{
  const d=new Date(end);d.setUTCDate(d.getUTCDate()-(99-i));
  return {date:d.toISOString().slice(0,10).replaceAll('-',''),
   close:1000+i*2+Math.sin(i*1.7)*18,tradedValue:100000+i*1000};
 });
}
class FakeElement{
 constructor(id=''){this.id=id;this.children=[];this.listeners={};this.textContent='';this.value='';this.disabled=false;this.checked=false;this.files=[];this.attributes={};this.style={};}
 addEventListener(name,fn){this.listeners[name]=fn;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];}
 setAttribute(name,value){this.attributes[name]=String(value);}
 removeAttribute(name){delete this.attributes[name];}
 remove(){this.removed=true;}
 click(){this.clicked=true;}
}
function setup({verifier}={}){
 const elements=new Map();
 for(const match of uiSource.matchAll(/\$\('([^']+)'\)/g))elements.set(match[1],new FakeElement(match[1]));
 const document={
  getElementById:id=>elements.get(id)||null,
  createElement:tag=>new FakeElement(tag),
  body:new FakeElement('body')
 };
 const windowHandlers={},holdoutCalls=[];
 const window={
  addEventListener:(name,fn)=>{windowHandlers[name]=fn;},
  SahambanDecisionV129:decision,
  SahambanHoldoutV134:{
   evaluate(quote,options){
    holdoutCalls.push({quote,options});
    return {holdout:{count:0,adequateSample:false},costPct:1,
     passiveComparison:{count:0,meanNetReturnPct:null,excessMeanNetReturnPct:null}};
   }
  },
  SahambanFundamentalEvidenceV150:{
   normalizeSymbol:s=>String(s??'').replace(/\s/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک')
  }
 };
 if(verifier!==undefined)window.SahambanHistoryPriceBasisVerifier=verifier;
 vm.runInNewContext(uiSource,{
  document,window,Intl,Number,String,Map,Date,Object,Array,Math,Set,Error,RegExp,
  Blob:class Blob{constructor(parts,options){this.parts=parts;this.options=options;}},
  URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},
  setTimeout:()=>0
 });
 return {elements,window,windowHandlers,holdoutCalls};
}
function emitQuotes(app,quotes){
 app.windowHandlers['sahamban:three-mode-price-history-v163']({detail:{quotes}});
}
function click(app,id){
 const fn=app.elements.get(id)?.listeners.click;
 assert.equal(typeof fn,'function','missing click handler for '+id);
 fn();
}
function textOf(node){
 return String(node?.textContent??'')+(node?.children||[]).map(textOf).join(' ');
}

test('module 3 stays fail-closed when no app-owned history-basis verifier is installed',()=>{
 const app=setup();
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory()}]);
 click(app,'decisionRunV129');
 assert.equal(app.elements.get('decisionExportV129').disabled,true);
 assert.match(textOf(app.elements.get('decisionTableV129')),/مبنای قیمت تأییدنشده/);
 assert.match(textOf(app.elements.get('decisionDetailV129')),/امتیاز، سیگنال خرید یا فروش، حد ضرر، هدف و حجم معامله محاسبه نشده‌اند/);
 assert.match(app.elements.get('decisionStatusV129').textContent,/هیچ امتیاز، نامزد ورود، حد ضرر یا هدفی تولید نشد/);
 assert.equal(app.holdoutCalls.length,0);
 click(app,'decisionSizeV129');
 assert.match(app.elements.get('decisionSizeResultV129').textContent,/فقط برای نامزد ورود/);
});

test('module 3 passes the exact app-owned verifier to both decision analysis and temporal holdout',()=>{
 const verified=[];
 const verifier=quote=>{verified.push(quote.symbol);return true;};
 const app=setup({verifier});
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory()}]);
 click(app,'decisionRunV129');
 assert.deepEqual(verified,['TEST']);
 assert.equal(app.elements.get('decisionExportV129').disabled,false);
 assert.equal(app.holdoutCalls.length,1);
 assert.equal(app.holdoutCalls[0].quote.symbol,'TEST');
 assert.equal(app.holdoutCalls[0].options.verifyHistoryPriceBasis,verifier);
 assert.match(app.elements.get('decisionStatusV129').textContent,/فقط تاریخچه دارای تأیید مستقل مبنای قیمت تحلیل شد/);
});

test('module 3 blocks a verifier rejection and never runs the holdout on rejected history',()=>{
 const app=setup({verifier:()=>false});
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory()}]);
 click(app,'decisionRunV129');
 assert.equal(app.elements.get('decisionExportV129').disabled,true);
 assert.match(textOf(app.elements.get('decisionTableV129')),/مبنای قیمت تأییدنشده/);
 assert.equal(app.holdoutCalls.length,0);
});

test('fundamental review UI displays liquidity ratios and missing input coverage',()=>{
 assert.match(uiSource,/نسبت جاری/);
 assert.match(uiSource,/نسبت آنی/);
 assert.match(uiSource,/نسبت نقد/);
 assert.match(uiSource,/missingInputs/);
});
test('fundamental trend review is bounded, local and symbol-bound',()=>{
 assert.match(uiSource,/fundamentalTrendEvidenceFileV151/);
 assert.match(uiSource,/const trendFile=/);
 assert.match(uiSource,/analyzeFinancialTrends\(periods,expected\)/);
 assert.match(uiSource,/fundamentalTrendRevision/);
 assert.match(uiSource,/fundamentalTrendOriginalAttestationV151/);
 assert.match(uiSource,/trendAttestation.checked=false/);
 assert.match(uiSource,/comparison.balanceSheetChanges/);
 assert.match(uiSource,/cashFlowQuality.freeCashFlowRial/);
 assert.match(uiSource,/free_cash_flow/);
 assert.match(uiSource,/earningsQuality\.accrualQuality/);
 assert.match(uiSource,/اقلام تعهدی به متوسط دارایی‌ها/);
 assert.match(uiSource,/freeCashFlowToNetIncomePct/);
 assert.match(uiSource,/دارایی کل/);
 assert.match(uiSource,/fundamentalTrendReviewRunV151/);
 assert.match(uiSource,/periods.length>12/);
 assert.match(uiSource,/نماد فایل روند با نماد انتخاب‌شده/);
});
test('module 3 explicitly selects adjusted TSETMC mode 1 and requires CODAL reconciliation before signals',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const policy=fs.readFileSync('MODULE-3-ADJUSTED-PRICE-BASIS-POLICY-2026-12-14.md','utf8');
 assert.match(html,/تاریخچه تعدیل‌شده TSETMC با افزایش سرمایه و سود نقدی \(حالت ۱\)/);
 assert.match(html,/اصل سند CODAL/);
 assert.match(html,/تا تکمیل تطبیق و تأیید مستقل/);
 assert.match(policy,/\`adjustPrices=1\`/);
 assert.match(policy,/\`adjustPrices=0\`/);
 assert.match(policy,/\`adjustPrices=2\`/);
 assert.match(policy,/PRICE_BASIS_ATTESTED/);
 assert.match(policy,/trust anchor/);
 assert.match(policy,/entryEligible=false/);
});


test("three-mode fetched history remains blocked without CODAL-attested verifier",()=>{
 const app=setup();
 emitQuotes(app,[{symbol:"TEST",history:syntheticHistory(),priceBasisStatus:"THREE_MODE_FETCHED_FOR_REVIEW",priceBasisEvidence:{attestation:{codalReconciled:false}}}]);
 click(app,"decisionRunV129");
 assert.equal(app.elements.get("decisionExportV129").disabled,true);
 assert.match(textOf(app.elements.get("decisionTableV129")),/مبنای قیمت تأییدنشده/);
 assert.equal(app.holdoutCalls.length,0);
});


test('fundamental trend review exposes report identity and PDF/XLSX source locators',()=>{
 assert.match(uiSource,/period\.tracingNo/);
 assert.match(uiSource,/period\.letterSerial/);
 assert.match(uiSource,/period\.documentSha256/);
 assert.match(uiSource,/metric\.source/);
 assert.match(uiSource,/source\.sheetName/);
 assert.match(uiSource,/source\.labelCell/);
 assert.match(uiSource,/source\.valueCell/);
 assert.match(uiSource,/نسبت جاری/);
 assert.match(uiSource,/نسبت آنی/);
 assert.match(uiSource,/نسبت نقد/);
});
