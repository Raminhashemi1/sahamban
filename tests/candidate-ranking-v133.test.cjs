'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {rank:rankApi,quality:qualityApi}=require('../candidate-ranking-v133.js');
globalThis.SahambanDecisionV129=require('../decision-support-v129.js');
// TEST-ONLY verifier for synthetic candidate fixtures.
const syntheticBasisVerifier=()=>true;
function rankWithSyntheticBasis(rows,options={}){return rankApi(rows,{...options,verifyHistoryPriceBasis:syntheticBasisVerifier});}
function qualityWithSyntheticBasis(item,options={}){return qualityApi(item,{...options,verifyHistoryPriceBasis:syntheticBasisVerifier});}
const make=(symbol,score,median=1000000,risk=8,code='ENTRY_CANDIDATE',count=20)=>({ok:true,symbol,report:{code,score,last:1000,stop:1000*(1-risk/100)},quote:{history:Array.from({length:100},(_,i)=>({date:String(i),close:1000,tradedValue:i>=100-count?median:null})),historyPriceBasis:'UNKNOWN_NOT_ATTESTED',historyPriceBasisEvidence:{status:'NOT_ESTABLISHED'}}});
test('requires verified traded-value coverage, candidate status and structural stop',()=>{
 assert.match(qualityWithSyntheticBasis(make('کم‌داده',90,1e6,8,'ENTRY_CANDIDATE',14)).reason,/پوشش کافی/);
 assert.equal(qualityWithSyntheticBasis(make('کافی',90,1e6,8,'ENTRY_CANDIDATE',15)).eligible,true);
 assert.equal(qualityWithSyntheticBasis(make('صبر',100,1e6,8,'WAIT')).eligible,false);
 const noStop=make('بدون حد',90);noStop.report.stop=1500;assert.equal(qualityWithSyntheticBasis(noStop).eligible,false);
 assert.equal(qualityWithSyntheticBasis({ok:false,symbol:'خطا'}).eligible,false);
});
test('ordering uses technical score then lower stop distance then median traded value; no historical performance input',()=>{
 const rows=[make('ب',90,20e6,12),make('الف',95,1e6,17),make('د',90,80e6,7),make('ج',90,10e6,7),make('ناقص',99,1e6,5,'ENTRY_CANDIDATE',3)];
 const output=rankWithSyntheticBasis(rows);
 assert.deepEqual(output.ranked.map(x=>x.symbol),['الف','د','ج','ب']);
 assert.equal(output.excluded.length,1);assert.equal(output.ranked[0].rank,1);
 rows[0].historical={meanNetReturnPct:9000};assert.deepEqual(rankWithSyntheticBasis(rows).ranked.map(x=>x.symbol),['الف','د','ج','ب']);
});
test('missing market values does not fabricate eligible ranks and input size is bounded',()=>{
 const rows=Array.from({length:5},(_,i)=>make('نماد'+i,100,1e6,5,'ENTRY_CANDIDATE',0));
 const r=rankWithSyntheticBasis(rows);assert.equal(r.ranked.length,0);assert.equal(r.excluded.length,5);
 assert.throws(()=>rankWithSyntheticBasis(Array(41).fill(rows[0])),/۴۰/);
});

test('ranking excludes an otherwise-qualified row when no verifier is supplied',()=>{
 const out=rankApi([make('بدون‌تأیید',99)]);
 assert.equal(out.ranked.length,0);assert.match(out.excluded[0].reason,/مبنای قیمت/);
});
