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
function setup({attestor}={}){
 const elements=new Map();
 for(const match of uiSource.matchAll(/\$\('([^']+)'\)/g))elements.set(match[1],new FakeElement(match[1]));
 const document={
  getElementById:id=>elements.get(id)||null,
  createElement:tag=>new FakeElement(tag),
  body:new FakeElement('body')
 };
 const windowHandlers={},holdoutCalls=[],verifyCalls=[],trustLoadCalls=[];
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
 if(attestor){
  window.SahambanPriceBasisAttestationV1={
   loadProductionRegistry:async()=>{trustLoadCalls.push(true);return {schema:'sahamban.price-basis-trust-anchors.v1',status:'NOT_CONFIGURED',policy:'Synthetic UI test registry is deliberately not trusted.',algorithm:'Ed25519',keys:[]};},
   createVerifier:()=>({verify:async quote=>{verifyCalls.push(quote);return attestor.verify(quote);}}),
   attachPack:attestor.attachPack
  };
 }
 vm.runInNewContext(uiSource,{
  document,window,Intl,Number,String,Map,Date,Object,Array,Math,Set,Error,RegExp,
  Blob:class Blob{constructor(parts,options){this.parts=parts;this.options=options;}},
  URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},
  setTimeout:()=>0
 });
 return {elements,window,windowHandlers,holdoutCalls,verifyCalls,trustLoadCalls};
}
function emitQuotes(app,quotes){
 app.windowHandlers['sahamban:three-mode-price-history-v163']({detail:{quotes}});
}
async function click(app,id){
 const fn=app.elements.get(id)?.listeners.click;
 assert.equal(typeof fn,'function','missing click handler for '+id);
 return fn();
}
function textOf(node){
 return String(node?.textContent??'')+(node?.children||[]).map(textOf).join(' ');
}
const approvedAttestor={
 verify:async quote=>quote.symbol==='TEST'
  ?{verified:true,status:'PRICE_BASIS_ATTESTED',priceBasis:'TSETMC_ADJUSTED_PRICES_1'}
  :{verified:false,status:'REJECTED',reason:'TEST_ONLY_UNTRUSTED'},
 attachPack:(quotes,pack)=>quotes.map(quote=>({...quote,priceBasisAttestation:pack.attestations[0].attestation}))
};

test('module 3 stays fail-closed when no signed-attestation verifier is installed',async()=>{
 const app=setup();
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory()}]);
 await click(app,'decisionRunV129');
 assert.equal(app.elements.get('decisionExportV129').disabled,true);
 assert.match(textOf(app.elements.get('decisionTableV129')),/مبنای قیمت تأییدنشده/);
 assert.match(textOf(app.elements.get('decisionDetailV129')),/امتیاز، سیگنال خرید یا فروش، حد ضرر، هدف و حجم معامله محاسبه نشده‌اند/);
 assert.match(app.elements.get('decisionStatusV129').textContent,/هیچ امتیاز، نامزد ورود، حد ضرر یا هدفی تولید نشد/);
 assert.equal(app.holdoutCalls.length,0);
 await click(app,'decisionSizeV129');
 assert.match(app.elements.get('decisionSizeResultV129').textContent,/فقط برای نامزد ورود/);
});

test('module 3 verifies the exact quote before decision analysis and holdout evaluation',async()=>{
 const app=setup({attestor:approvedAttestor});
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory()}]);
 await click(app,'decisionRunV129');
 assert.equal(app.verifyCalls.length,1);
 assert.equal(app.verifyCalls[0].symbol,'TEST');
 assert.equal(Object.isFrozen(app.verifyCalls[0]),true);
 assert.equal(Object.isFrozen(app.verifyCalls[0].history),true);
 assert.equal(Object.isFrozen(app.verifyCalls[0].history[0]),true);
 assert.equal(app.elements.get('decisionExportV129').disabled,false);
 assert.equal(app.holdoutCalls.length,1);
 assert.equal(app.holdoutCalls[0].quote.symbol,'TEST');
 assert.equal(app.holdoutCalls[0].options.verifyHistoryPriceBasis(app.holdoutCalls[0].quote),true);
 assert.match(app.elements.get('decisionStatusV129').textContent,/فقط برای تاریخچه دارای گواهی امضاشده معتبر/);
});

test('module 3 blocks a rejected signature and never runs holdout on rejected history',async()=>{
 const app=setup({attestor:approvedAttestor});
 emitQuotes(app,[{symbol:'OTHER',history:syntheticHistory()}]);
 await click(app,'decisionRunV129');
 assert.equal(app.elements.get('decisionExportV129').disabled,true);
 assert.match(textOf(app.elements.get('decisionTableV129')),/مبنای قیمت تأییدنشده/);
 assert.equal(app.holdoutCalls.length,0);
 assert.match(textOf(app.elements.get('decisionDetailV129')),/TEST_ONLY_UNTRUSTED/);
});

test('module 3 imports a local attestation pack and then verifies it against the current quote',async()=>{
 const app=setup({attestor:approvedAttestor});
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory()}]);
 const input=app.elements.get('decisionPriceBasisAttestationFileV1');
 const pack={schema:'sahamban.price-basis-attestation-pack.v1',attestations:[{
  symbol:'TEST',insCode:'12345678901234567',
  attestation:{schema:'sahamban.price-basis-attestation.v1',algorithm:'Ed25519',keyId:'synthetic-key',payload:{},signature:'test'}
 }]};
 input.files=[{size:100,text:async()=>JSON.stringify(pack)}];
 await input.listeners.change();
 assert.match(app.elements.get('decisionStatusV129').textContent,/فقط در حافظه همین نشست/);
 assert.equal(app.elements.get('decisionExportV129').disabled,true);
 await click(app,'decisionRunV129');
 assert.equal(app.verifyCalls.length,1);
 assert.ok(app.verifyCalls[0].priceBasisAttestation);
 assert.equal(app.elements.get('decisionExportV129').disabled,false);
});

test('a new TSETMC snapshot cancels an older asynchronous verification result',async()=>{
 let resolveOld;
 const attestor={
  verify:quote=>quote.symbol==='OLD'
   ?new Promise(resolve=>{resolveOld=resolve;})
   :Promise.resolve({verified:false,reason:'NOT_TRUSTED'}),
  attachPack:approvedAttestor.attachPack
 };
 const app=setup({attestor});
 emitQuotes(app,[{symbol:'OLD',history:syntheticHistory()}]);
 const pending=click(app,'decisionRunV129');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(typeof resolveOld,'function');
 emitQuotes(app,[{symbol:'NEW',history:syntheticHistory()}]);
 resolveOld({verified:true,status:'PRICE_BASIS_ATTESTED'});
 await pending;
 assert.equal(app.elements.get('decisionExportV129').disabled,true);
 assert.match(app.elements.get('decisionStatusV129').textContent,/بسته گواهی قبلی باطل شد/);
 assert.equal(app.holdoutCalls.length,0);
});

test('module 3 explicitly selects adjusted TSETMC mode 1 and requires original CODAL review',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const policy=fs.readFileSync('MODULE-3-ADJUSTED-PRICE-BASIS-POLICY-2026-12-14.md','utf8');
 assert.match(html,/تاریخچه تعدیل‌شده TSETMC با افزایش سرمایه و سود نقدی \(حالت ۱\)/);
 assert.match(html,/اصل سند CODAL/);
 assert.match(html,/تا تکمیل تطبیق و تأیید مستقل/);
 assert.match(html,/decisionPriceBasisAttestationFileV1/);
 assert.ok(policy.includes('adjustPrices=1'));
 assert.ok(policy.includes('adjustPrices=0'));
 assert.ok(policy.includes('adjustPrices=2'));
 assert.match(policy,/PRICE_BASIS_ATTESTED/);
 assert.match(policy,/trust anchor/);
 assert.match(policy,/entryEligible=false/);
});

test('three-mode fetched history remains blocked without a signed attestation and trusted key',async()=>{
 const app=setup();
 emitQuotes(app,[{symbol:'TEST',history:syntheticHistory(),priceBasisStatus:'THREE_MODE_FETCHED_FOR_REVIEW',priceBasisEvidence:{attestation:{codalReconciled:false}}}]);
 await click(app,'decisionRunV129');
 assert.equal(app.elements.get('decisionExportV129').disabled,true);
 assert.match(textOf(app.elements.get('decisionTableV129')),/مبنای قیمت تأییدنشده/);
 assert.equal(app.holdoutCalls.length,0);
});


test('decision run loads one fresh trust snapshot and reuses it across the symbol batch',async()=>{
 const app=setup({attestor:approvedAttestor});
 emitQuotes(app,[
  {symbol:'TEST',history:syntheticHistory()},
  {symbol:'OTHER',history:syntheticHistory()}
 ]);
 await click(app,'decisionRunV129');
 assert.equal(app.trustLoadCalls.length,1);
 assert.equal(app.verifyCalls.length,2);
});
