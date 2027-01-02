'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

globalThis.SahambanTechnicalV50=require('../technical-indicators-v50.js');
const decision=require('../decision-support-v129.js');
const uiSource=fs.readFileSync('decision-support-ui-v129.js','utf8');
test('fundamental UI requires an explicit share price basis and never infers quote basis from it',()=>{
 assert.ok(uiSource.includes("if(!['RAW','ADJUSTED'].includes(basis.priceBasis))"));
 assert.ok(!uiSource.includes('marketPriceEvidence.priceBasis=basis.priceBasis'));
 assert.ok(uiSource.includes('مبنای مظنه بازار جداگانه و مستقل احراز می‌شود'));
});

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

test('fundamental review UI exposes the three DuPont components and reconciliation',()=>{
 assert.match(uiSource,/تجزیه سه‌عاملی دوپونت/);
 assert.match(uiSource,/حاشیه سود مبنای دوپونت/);
 assert.match(uiSource,/گردش دارایی‌ها/);
 assert.match(uiSource,/ضریب حقوق مالکانه/);
 assert.match(uiSource,/ROE حاصل از دوپونت/);
 assert.match(uiSource,/reconciliationDifferencePctPoints/);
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
 assert.match(uiSource,/period\.sources/);
 assert.match(uiSource,/source\.metric/);
 assert.match(uiSource,/source\.sheetName/);
 assert.match(uiSource,/source\.sheetIndex/);
 assert.match(uiSource,/ارجاعات منبع صفحه\/سلول \('/);
 assert.doesNotMatch(uiSource,/slice\(0,20\)/);
 assert.match(uiSource,/ردیابی منابع/);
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


test('fundamental review never promotes three-mode TSETMC history to verified valuation quote evidence',async()=>{
 const app=setup();
 const gateCalls=[];
 app.window.SahambanFundamentalGateV150={
  evaluateFundamentalGate(data,symbol,options){
   gateCalls.push({data,symbol,options});
   return {status:'FUNDAMENTAL_REVIEW_READY',symbol,periodEnd:'1405/09/30',statementBasis:'STANDALONE',
    auditStatus:'AUDITED',assuranceConclusion:'UNMODIFIED',epsRialPerShare:1,capitalAdjustmentCount:0,
    ratioStatus:'FINANCIAL_RATIOS_READY_FOR_REVIEW',entryEligible:false,
    entryBlockReasons:['CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'],
    financialRatios:{ratios:{},liquidity:{status:'INSUFFICIENT_EVIDENCE',missingInputs:[]},
     cashFlowQuality:{},earningsQuality:{},debtAnalysis:{status:'READY_FOR_REVIEW',grossDebtIncludingLeaseRial:650000000,
      currentClassifiedDebtRial:250000000,nonCurrentClassifiedDebtRial:400000000,grossDebtToEquity:0.65,
      grossDebtToAssetsPct:32.5,currentClassifiedDebtSharePct:38.46153846153846,netDebtCashOffsetProxyRial:450000000,missingInputs:[],note:'طبقه‌بندی جاری/غیرجاری، جدول سررسید قراردادی نیست.'},
     valuation:{status:'NOT_PROVIDED',pe:null,pb:null,ps:null},flags:[]}};
  }
 };
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory(),priceBasisStatus:'THREE_MODE_FETCHED_FOR_REVIEW',
  priceBasisEvidence:{attestation:{codalReconciled:false}}}]);
 const file=app.elements.get('fundamentalEvidenceFileV150');
 file.files=[{size:10,text:async()=>JSON.stringify({symbol:'TEST'})}];
 app.elements.get('fundamentalOriginalAttestationV150').checked=true;
 await app.elements.get('fundamentalReviewRunV150').listeners.click();
 assert.equal(gateCalls.length,1);
 assert.equal(Object.hasOwn(gateCalls[0].options,'marketPriceEvidence'),false);
 assert.equal(Object.hasOwn(gateCalls[0].options,'asOfDate'),false);
 assert.match(app.elements.get('fundamentalReviewDetailV150').textContent,/مبنای مظنه بازار به‌طور مستقل احراز نشده است/);
 assert.match(app.elements.get('fundamentalReviewDetailV150').textContent,/بدهی ناخالص بهره‌دار و اجاره‌ای/);
 assert.match(app.elements.get('fundamentalReviewDetailV150').textContent,/سهم طبقه جاری/);
});

test('fundamental trend UI displays reconciled DuPont factor changes and Shapley attribution',()=>{
 assert.match(uiSource,/comparison\.dupontChanges/);
 assert.match(uiSource,/componentChanges/);
 assert.match(uiSource,/profitMarginPct/);
 assert.match(uiSource,/contributionsPctPoints/);
 assert.match(uiSource,/Shapley/);
 assert.match(uiSource,/تخصیص متقارن تغییر ROE به روش Shapley/);
 assert.match(uiSource,/نه رابطه علّی/);
 assert.match(uiSource,/period\.dupontAnalysis/);
});

test('fundamental review UI exposes dated DIO and cash-conversion-cycle proxy limitations',()=>{
 assert.match(uiSource,/daysInventoryOutstandingCostOfRevenueProxy/);
 assert.match(uiSource,/cashConversionCycleProxyDays/);
 assert.match(uiSource,/روزهای نگهداری موجودی/);
 assert.match(uiSource,/چرخه تبدیل وجه نقد/);
 assert.match(uiSource,/نمایه بهای تمام‌شده/);
});

test('fundamental UI distinguishes reviewable financial calculations from a blocked entry gate',()=>{
 assert.match(uiSource,/review\.financialAnalysisStatus/);
 assert.match(uiSource,/محاسبات مالی برای بررسی آماده است؛ گیت ورود مسدود است/);
 assert.match(uiSource,/وضعیت محاسبات:/);
 assert.match(uiSource,/وضعیت گیت ورود:/);
});

test('debt-risk UI displays the page or worksheet/cell provenance retained by the evidence engine',()=>{
 assert.match(uiSource,/formatDebtSource/);
 assert.match(uiSource,/source\.sheetName/);
 assert.match(uiSource,/source\.labelCell/);
 assert.match(uiSource,/source\.sheetIndex/);
 assert.match(uiSource,/source\.valueCells/);
 assert.match(uiSource,/ارجاعات منبع صفحه\/سلول/);
 assert.match(uiSource,/اصالت سند را مستقلاً احراز نمی‌کنند/);
});

test('debt-stress UI renders page or worksheet/cell provenance and its non-authentication warning',()=>{
 assert.match(uiSource,/result\.base\.sourceReferences/);
 assert.match(uiSource,/ارجاع منبع مفروضات تنش/);
 assert.match(uiSource,/floatingRateExposure/);
 assert.match(uiSource,/openingUnrestrictedCash/);
 assert.match(uiSource,/cashInterestTreatment/);
 assert.match(uiSource,/اصالت فایل، محتوا یا مبالغ را مستقلاً احراز نمی‌کنند/);
});

test('fundamental row-packet import retains declared issuer metadata for the audit link gate',()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','decision-support-ui-v129.js'),'utf8');
 assert.ok(source.includes('issuer_name:doc.issuerName'));
 assert.ok(source.includes('expected_issuer_name:doc.expectedIssuerName'));
});

test('fundamental UI renders exact large-number preview while keeping entry blocked',async()=>{
 const app=setup(),gateCalls=[];
 const exact={status:'EXACT_FINANCIAL_SUMMARY_READY_FOR_REVIEW',
  moneyRial:{total_assets:'9580000000000000',total_liabilities:'4450000000000000',equity:'5130000000000000'},
  ratios:{currentRatio:{numerator:'249',denominator:'178'},liabilitiesToAssetsPct:{numerator:'22250',denominator:'479'},
   netMarginPct:{numerator:'1420',denominator:'5000'},roaPct:{numerator:'142',denominator:'9'},roePct:{numerator:'1240',denominator:'4600'}},
  eps:{incomeMetric:'net_income_attributable_to_parent',valueRialPerShare:{numerator:'620',denominator:'1'}},
  freeCashFlowRial:'700000000000000',grossDebtIncludingLeaseRial:null,
  accountingCheck:{status:'PASS_WITH_ROUNDING_TOLERANCE'},incomeStatementCheck:null,
  limitations:['NOT_USED_BY_LEGACY_NUMBER_CALCULATION_PATH','NO_VALUATION_OR_DEBT_STRESS']};
 app.window.SahambanFundamentalGateV150={evaluateFundamentalGate(data,symbol,options){
  gateCalls.push({data,symbol,options});
  return {status:'FUNDAMENTAL_REVIEW_BLOCKED',symbol,periodEnd:'1405/06/31',statementBasis:'CONSOLIDATED',
   auditStatus:'AUDITED',assuranceConclusion:'UNMODIFIED',financialEvidence:'INSUFFICIENT_EVIDENCE',
   financialAnalysisStatus:'EXACT_REVIEW_READY_NOT_LEGACY',ratioStatus:'EXACT_REVIEW_ONLY',
   reasons:['UNSAFE_NORMALIZED_FINANCIAL_AMOUNT'],entryEligible:false,exactFinancialSummary:exact};
 }};
 const file=app.elements.get('fundamentalEvidenceFileV150');
 file.files=[{size:10,text:async()=>JSON.stringify({symbol:'TEST'})}];
 app.elements.get('fundamentalOriginalAttestationV150').checked=true;
 await app.elements.get('fundamentalReviewRunV150').listeners.click();
 assert.equal(gateCalls.length,1);
 assert.match(app.elements.get('fundamentalReviewStatusV150').textContent,/گیت ورود و معامله همچنان مسدود است/);
 const detail=app.elements.get('fundamentalReviewDetailV150').textContent;
 assert.match(detail,/پیش‌نمایش مستقل محاسبات دقیق اعداد بزرگ/);
 assert.match(detail,/۹٬۵۸۰٬۰۰۰٬۰۰۰٬۰۰۰٬۰۰۰/);
 assert.match(detail,/۶۲۰٫۰۰ ریال\/سهم/);
 assert.match(detail,/اصالت سند، صحت رقم/);
 assert.match(detail,/مبالغ از نمایش ده‌دهی گزارش‌شده به ریال صحیح نرمال شده‌اند/);
 assert.equal(gateCalls[0].symbol,'TEST');
});
