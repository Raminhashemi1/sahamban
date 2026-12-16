'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const audit=require('../signal-audit-v131.js');
globalThis.SahambanDecisionV129={requireHistoryPriceBasis(q,v){if(typeof v!=='function'||v(q)!==true)throw Object.assign(new Error('مبنای قیمت تاریخچه تأیید نشده است.'),{code:'DATA_BASIS_UNVERIFIED'});},analyze(q){return {code:q.history.length===60||q.history.length===82?'ENTRY_CANDIDATE':'WAIT',score:88};}};
function history(){const end=new Date(Date.UTC(2026,10,3));return Array.from({length:150},(_,i)=>{const d=new Date(end);d.setUTCDate(d.getUTCDate()-(149-i));return {date:d.toISOString().slice(0,10).replaceAll('-',''),close:1000+i*2};});}
const syntheticBasisVerifier=()=>true;
function auditWithSyntheticBasis(q,options={}){return audit.audit(q,{...options,verifyHistoryPriceBasis:syntheticBasisVerifier});}
test('cost-aware event study reports gross, net, stress and drawdown consistently',()=>{
 const r=auditWithSyntheticBasis({symbol:'نماد',history:history()});
 assert.equal(r.count,2);assert.equal(r.roundTripCostPct,1);
 assert.ok(Math.abs(r.events[0].grossReturnPct-((r.events[0].exit/r.events[0].entry)-1)*100)<1e-10);
 assert.equal(r.events[0].netReturnPct,r.events[0].grossReturnPct-1);
 assert.ok(Math.abs(r.meanNetReturnPct-(r.meanGrossReturnPct-1))<1e-10);
 assert.ok(Math.abs(r.stressMeanNetReturnPct-(r.meanGrossReturnPct-2))<1e-10);
 assert.ok(r.stressNetWinRatePct<=r.netWinRatePct);
 assert.equal(r.adequateSample,false);
});
test('cost assumptions are bounded and drawdown compounds sequential event returns',()=>{
 assert.throws(()=>auditWithSyntheticBasis({symbol:'x',history:history()},{roundTripCostPct:-1}),/بین صفر/);
 assert.throws(()=>auditWithSyntheticBasis({symbol:'x',history:history()},{roundTripCostPct:6}),/بین صفر/);
 assert.ok(Math.abs(audit.maxDrawdown([10,-20,10])+20)<1e-10);
});
test('audit refuses to run if the decision engine is unavailable',()=>{
 const engine=globalThis.SahambanDecisionV129;delete globalThis.SahambanDecisionV129;
 try{assert.throws(()=>auditWithSyntheticBasis({symbol:'x',history:history()}),/بارگذاری نشده/);}finally{globalThis.SahambanDecisionV129=engine;}
});


test('audit rejects impossible Gregorian dates even when their text is eight digits and ordered',()=>{
 for(const invalid of ['20261131','20261301']){
  const h=history();h[h.length-1].date=invalid;
  assert.throws(()=>auditWithSyntheticBasis({symbol:'x',history:h}),/تاریخچه نامعتبر/);
 }
});

test('audit accepts a real Gregorian leap day in an otherwise ordered history',()=>{
 const end=new Date(Date.UTC(2024,1,29));
 const h=Array.from({length:150},(_,i)=>{const d=new Date(end);d.setUTCDate(d.getUTCDate()-(149-i));return {date:d.toISOString().slice(0,10).replaceAll('-',''),close:1000+i*2};});
 assert.doesNotThrow(()=>auditWithSyntheticBasis({symbol:'x',history:h}));
});

test('audit rejects a non-leap February 29 even when history remains ordered',()=>{
 const end=new Date(Date.UTC(2026,1,28));
 const h=Array.from({length:150},(_,i)=>{const d=new Date(end);d.setUTCDate(d.getUTCDate()-(149-i));return {date:d.toISOString().slice(0,10).replaceAll('-',''),close:1000+i*2};});
 h[h.length-1].date='20260229';
 assert.throws(()=>auditWithSyntheticBasis({symbol:'x',history:h}),/تاریخچه نامعتبر/);
});

test('signal audit refuses unverified history before evaluating or publishing events',()=>{
 assert.throws(()=>audit.audit({symbol:'نماد',history:history()}),e=>e.code==='DATA_BASIS_UNVERIFIED');
});


test('signal audit inherits verification only for internally-created prefixes of the attested source quote',()=>{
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
  const quote={symbol:'TEST',history:history()};
  const result=audit.audit(quote,{verifyHistoryPriceBasis:candidate=>candidate===quote});
  assert.ok(result.testedSignals>0);
  assert.equal(result.skipped,0);
 }finally{globalThis.SahambanDecisionV129=old;}
});
