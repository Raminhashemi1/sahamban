'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {evaluate}=require('../temporal-holdout-v134.js');
// TEST-ONLY verifier for synthetic price series; not market-data attestation.
const syntheticBasisVerifier=()=>true;
function evaluateWithSyntheticBasis(q,options={}){return evaluate(q,{...options,verifyHistoryPriceBasis:syntheticBasisVerifier});}
function history(n=250){
 const d=Date.UTC(2026,10,3);
 return Array.from({length:n},(_,i)=>{const day=new Date(d-(n-1-i)*86400000);return {date:day.toISOString().slice(0,10).replaceAll('-',''),close:1000+i*2};});
}
test('chronological 60/40 split only uses history available on signal date',()=>{
 const seen=[],old=globalThis.SahambanDecisionV129;
 globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(q,{today}){const last=q.history.at(-1);assert.equal(today,last.date);seen.push(q.history.length);return {code:q.history.length%17===0?'ENTRY_CANDIDATE':'WAIT'};}};
 try{
  const out=evaluateWithSyntheticBasis({symbol:'تست',history:history()});
  assert.equal(out.splitIndex,150);assert.equal(out.splitDate,history()[150].date);
  assert.ok(out.training.count>0);assert.ok(out.holdout.count>0);
  assert.ok(out.training.events.every(e=>e.exitIndex<out.splitIndex));
  assert.ok(out.holdout.events.every(e=>e.signalIndex>=out.splitIndex));
  assert.ok(out.embargoedSignalDays>0);
  assert.ok(seen.every(n=>n>=60&&n<=239));
  assert.equal(out.sufficientToClaimSkill,false);
  for(const part of [out.training,out.holdout]){
   assert.ok(part.events.every(e=>Math.abs(e.netReturnPct-(e.grossReturnPct-1))<1e-8));
  }
 }finally{globalThis.SahambanDecisionV129=old;}
});
test('holdout fails closed on too-short, unordered or malformed histories',()=>{
 const old=globalThis.SahambanDecisionV129;globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'WAIT'};}};
 try{
  assert.throws(()=>evaluateWithSyntheticBasis({symbol:'نماد',history:history(150)}),/۲۰۰/);
  const duplicate=history();duplicate[40].date=duplicate[39].date;
  assert.throws(()=>evaluateWithSyntheticBasis({symbol:'نماد',history:duplicate}),/نامعتبر/);
  const zero=history();zero[70].close=0;assert.throws(()=>evaluateWithSyntheticBasis({symbol:'نماد',history:zero}),/نامعتبر/);
  assert.throws(()=>evaluateWithSyntheticBasis({symbol:'نماد',history:history()},{costPct:8}),/بین صفر/);
  assert.throws(()=>evaluateWithSyntheticBasis({symbol:'نماد',history:history()},{trainingShare:.8}),/۶۰/);
 }finally{globalThis.SahambanDecisionV129=old;}
});
test('no candidate signals yield explicit null metrics, not fabricated zero profitability',()=>{
 const old=globalThis.SahambanDecisionV129;globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'WAIT'};}};
 try{
  const r=evaluateWithSyntheticBasis({symbol:'نماد',history:history()});
  assert.equal(r.holdout.count,0);assert.equal(r.holdout.meanNetReturnPct,null);assert.equal(r.holdout.netPositivePct,null);assert.equal(r.holdout.adequateSample,false);
 }finally{globalThis.SahambanDecisionV129=old;}
});

test('independent holdout exposes higher-cost stress without claiming predictive skill',()=>{
 const old=globalThis.SahambanDecisionV129;
 globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'ENTRY_CANDIDATE'};}};
 try{
  const out=evaluateWithSyntheticBasis({symbol:'نماد',history:history(480)},{costPct:1});
  assert.ok(out.holdout.count>=10);
  assert.equal(out.holdout.stressCostPct,2);
  assert.ok(Math.abs(out.holdout.stressMeanNetReturnPct-(out.holdout.meanNetReturnPct-1))<1e-10);
  assert.ok(['FRAGILE_TO_COSTS','NONPOSITIVE_NET_RETURN','DIAGNOSTIC_ONLY_NOT_VALIDATED'].includes(out.holdout.evidenceStatus));
  assert.equal(out.sufficientToClaimSkill,false);
  const extra=evaluateWithSyntheticBasis({symbol:'نماد',history:history(480)},{costPct:4.5});
  assert.equal(extra.holdout.stressCostPct,5);
  assert.equal(extra.sufficientToClaimSkill,false);
 }finally{globalThis.SahambanDecisionV129=old;}
});
test('zero trade holdout stays null under stress rather than displaying invented returns',()=>{
 const old=globalThis.SahambanDecisionV129;
 globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'WAIT'};}};
 try{
  const out=evaluateWithSyntheticBasis({symbol:'نماد',history:history(260)});
  assert.equal(out.holdout.evidenceStatus,'INSUFFICIENT_EVENTS');
  assert.equal(out.holdout.stressMeanNetReturnPct,null);
  assert.equal(out.holdout.stressPositivePct,null);
 }finally{globalThis.SahambanDecisionV129=old;}
});

test('fixed-grid passive benchmark ignores signal timing and stays in holdout',()=>{
 const old=globalThis.SahambanDecisionV129;
 try{
  globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(q){return {code:q.history.length%19===0?'ENTRY_CANDIDATE':'WAIT'};}};
  const a=evaluateWithSyntheticBasis({symbol:'TEST',history:history(480)},{costPct:1});
  globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'WAIT'};}};
  const b=evaluateWithSyntheticBasis({symbol:'TEST',history:history(480)},{costPct:1});
  assert.deepEqual(a.passiveComparison.events,b.passiveComparison.events);
  assert.ok(a.passiveComparison.count>0);
  assert.ok(a.passiveComparison.events.every(x=>x.entryIndex>a.splitIndex&&x.exitIndex<480));
  assert.equal(b.passiveComparison.excessMeanNetReturnPct,null);
  assert.ok(a.passiveComparison.excessMeanNetReturnPct!==null);
  assert.match(a.passiveComparison.method,/different market exposure/);
  assert.equal(a.sufficientToClaimSkill,false);
 }finally{globalThis.SahambanDecisionV129=old;}
});
test('passive benchmark returns match fixed windows and stated round-trip cost',()=>{
 const old=globalThis.SahambanDecisionV129;
 globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'ENTRY_CANDIDATE'};}};
 try{
  const q={symbol:'نماد',history:history(480)},out=evaluateWithSyntheticBasis(q,{costPct:1.5});
  const e=out.passiveComparison.events[0];
  assert.ok(Math.abs(e.grossReturnPct-(q.history[e.exitIndex].close/q.history[e.entryIndex].close-1)*100)<1e-10);
  assert.ok(Math.abs(e.netReturnPct-(e.grossReturnPct-1.5))<1e-10);
  assert.ok(out.passiveComparison.events.every((x,i,a)=>i===0||x.entryIndex>a[i-1].exitIndex));
 }finally{globalThis.SahambanDecisionV129=old;}
});

test('descriptive Wilson uncertainty is null for no events and bounded for small samples',()=>{
 const old=globalThis.SahambanDecisionV129;
 try{
  globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'WAIT'};}};
  const none=evaluateWithSyntheticBasis({symbol:'نماد',history:history(260)});
  assert.equal(none.holdout.positiveRateUncertainty.lowerPct,null);
  assert.equal(none.holdout.positiveRateUncertainty.upperPct,null);
  globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'ENTRY_CANDIDATE'};}};
  const many=evaluateWithSyntheticBasis({symbol:'نماد',history:history(480)},{costPct:1});
  const part=many.holdout,range=part.positiveRateUncertainty;
  assert.ok(part.count>=10);
  assert.ok(range.lowerPct>=0&&range.upperPct<=100);
  assert.ok(range.lowerPct<=part.netPositivePct&&range.upperPct>=part.netPositivePct);
  assert.ok(range.lowerPct<range.upperPct);
  assert.match(range.method,/NON_IID_NOT_VALIDATED/);
  assert.equal(many.sufficientToClaimSkill,false);
  assert.equal(many.training.positiveRateUncertainty.method,range.method);
  assert.equal(many.passiveComparison.positiveRateUncertainty.method,range.method);
 }finally{globalThis.SahambanDecisionV129=old;}
});
test('Wilson interval for a single positive result never claims certainty',()=>{
 const old=globalThis.SahambanDecisionV129;
 try{
  globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(q){return {code:q.history.length===200?'ENTRY_CANDIDATE':'WAIT'};}};
  const result=evaluateWithSyntheticBasis({symbol:'نماد',history:history(250)},{costPct:0});
  assert.equal(result.holdout.count,1);
  assert.equal(result.holdout.netPositivePct,100);
  assert.ok(result.holdout.positiveRateUncertainty.lowerPct<25);
  assert.equal(result.holdout.positiveRateUncertainty.upperPct,100);
  assert.equal(result.holdout.evidenceStatus,'INSUFFICIENT_EVENTS');
 }finally{globalThis.SahambanDecisionV129=old;}
});

test('isolated analysis failures are counted without aborting the holdout',()=>{
 const old=globalThis.SahambanDecisionV129;
 globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(q){if(q.history.length===200)throw Error('invalid indicator');return {code:'WAIT'};}};
 try{const out=evaluateWithSyntheticBasis({symbol:'TEST',history:history(250)});assert.equal(out.skipped,1);assert.ok(out.holdout.signalDaysEvaluated>0);assert.equal(out.sufficientToClaimSkill,false);}finally{globalThis.SahambanDecisionV129=old;}
});

test('holdout does not count zero-trade or unknown records as evaluation sessions',()=>{
 const old=globalThis.SahambanDecisionV129,oldTechnical=globalThis.SahambanTechnicalV50;
 globalThis.SahambanTechnicalV50=require('../technical-indicators-v50.js');
 globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(q){assert.ok(q.history.every(x=>x.tradeActivity==='TRADED'));return {code:'WAIT'};}};
 try{
  const sparse=history(250).map((x,i)=>({...x,tradeActivity:i<51?'NO_TRADE':'TRADED'}));
  assert.throws(()=>evaluateWithSyntheticBasis({symbol:'TEST',history:sparse}),/۲۰۰/);
  const h=history(250).map((x,i)=>({...x,tradeActivity:i<40?'UNKNOWN':'TRADED'}));
  const result=evaluateWithSyntheticBasis({symbol:'TEST',history:h});assert.equal(result.historyCount,210);assert.equal(h.length,250);
 }finally{globalThis.SahambanDecisionV129=old;globalThis.SahambanTechnicalV50=oldTechnical;}
});

test('holdout refuses unknown price basis before computing signal or passive metrics',()=>{
 const old=globalThis.SahambanDecisionV129;
 globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(){return {code:'WAIT'};}};
 try{assert.throws(()=>evaluate({symbol:'نماد',history:history()}),e=>e.code==='DATA_BASIS_UNVERIFIED');}
 finally{globalThis.SahambanDecisionV129=old;}
});


test('holdout inherits verification only for internally-derived prefixes of the attested source quote',()=>{
 const old=globalThis.SahambanDecisionV129;
 globalThis.SahambanDecisionV129={
  requireHistoryPriceBasis(q,verify){
   if(typeof verify!=='function'||verify(q)!==true)
    throw Object.assign(new Error('basis blocked'),{code:'DATA_BASIS_UNVERIFIED'});
  },
  analyze(q,options){
   this.requireHistoryPriceBasis(q,options.verifyHistoryPriceBasis);
   return {code:'WAIT'};
  }
 };
 try{
  const quote={symbol:'TEST',history:history(250)};
  const result=evaluate(quote,{verifyHistoryPriceBasis:candidate=>candidate===quote});
  assert.equal(result.skipped,0);
  assert.ok(result.training.signalDaysEvaluated>0);
  assert.ok(result.holdout.signalDaysEvaluated>0);
 }finally{globalThis.SahambanDecisionV129=old;}
});
