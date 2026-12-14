'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const live=require('../decision-support-tsetmc-live-v163.js');

const symbol='فولاد',insCode='12345678901234567';
const raw=[
 {insCode,dEven:20200102,pClosing:1000},
 {insCode,dEven:20200103,pClosing:1010},
 {insCode,dEven:20200104,pClosing:1020}
];
const modes={0:[1000,1010,1020],1:[900,910,920],2:[950,960,970]};
function fixture({ambiguous=false,rawMismatch=false,invalidRatio=false}={}){
 const calls=[];
 const tseClient={
  async getInstruments(){return [{InsCode:insCode,Symbol:symbol,Name:'Synthetic issuer'},
   ...(ambiguous?[{InsCode:'12345678901234568',Symbol:symbol,Name:'Duplicate'}]:[])];},
  async getPrices(symbols,settings){
   calls.push({symbols,settings:{...settings}});
   const m=settings.adjustPrices;
   return {data:[{symbol:[symbol,symbol,symbol],date:[20200102,20200103,20200104],
    close:m===0&&rawMismatch?[1000,1011,1020]:modes[m],
    adjustInfo:{validGPLRatio:!(invalidRatio&&m===1),events:[{date:'20200103',type:'capital increase'}]}}]};
  }
 };
 const fetchImpl=async url=>({ok:true,status:200,headers:{get:()=> 'application/json'},
  async json(){assert.match(url,/GetClosingPriceDailyList/);return {closingPriceDaily:raw};}});
 return {tseClient,calls,fetchImpl};
}
test('live browser bridge requests modes 0/1/2 with pinned settings and returns review-only adjusted history',async()=>{
 const f=fixture(),q=await live.fetchSymbol({tseClient:f.tseClient,symbol,fetchImpl:f.fetchImpl});
 assert.equal(q.priceBasisStatus,'THREE_MODE_FETCHED_FOR_REVIEW');
 assert.deepEqual(q.history.map(x=>x.close),modes[1]);
 assert.equal(q.priceBasisEvidence.instrument.insCode,insCode);
 assert.deepEqual(q.priceBasisEvidence.requestContract.modes,[0,1,2]);
 assert.deepEqual(q.priceBasisEvidence.checks,{rawModeExactMatch:true,threeModeDateCoverage:true,adjustmentRatioValid:true});
 assert.equal(q.priceBasisEvidence.attestation.codalReconciled,false);
 assert.equal(q.priceBasisEvidence.attestation.tradingSignalsEnabled,false);
 assert.equal(f.calls.length,3);
 assert.deepEqual(f.calls.map(x=>x.settings.adjustPrices),[0,1,2]);
 for(const call of f.calls){
  assert.deepEqual(call.symbols,[symbol]);
  assert.equal(call.settings.cache,false);
  assert.equal(call.settings.mergeSimilarSymbols,false);
  assert.equal(call.settings.daysWithoutTrade,false);
  assert.equal(call.settings.startDate,'20200101');
  assert.equal(call.settings.getAdjustInfo,true);
  assert.equal(call.settings.getAdjustInfoOnly,false);
 }
});
test('live bridge rejects ambiguous symbol identity before fetching prices',async()=>{
 const f=fixture({ambiguous:true});
 await assert.rejects(()=>live.fetchSymbol({tseClient:f.tseClient,symbol,fetchImpl:f.fetchImpl}),/TSETMC_SYMBOL_AMBIGUOUS/);
 assert.equal(f.calls.length,0);
});
test('live bridge rejects raw history mismatch and does not return adjusted history',async()=>{
 const f=fixture({rawMismatch:true});
 await assert.rejects(()=>live.fetchSymbol({tseClient:f.tseClient,symbol,fetchImpl:f.fetchImpl}),/RAW_MODE_CLOSE_MISMATCH/);
});
test('live bridge rejects invalid adjustment ratio metadata',async()=>{
 const f=fixture({invalidRatio:true});
 await assert.rejects(()=>live.fetchSymbol({tseClient:f.tseClient,symbol,fetchImpl:f.fetchImpl}),/TSE_CLIENT_ADJUSTMENT_RATIO_INVALID_1/);
});
test('raw history validator rejects duplicate dates, bad prices and wrong instrument identity',()=>{
 assert.throws(()=>live.rowsFromRaw([...raw,{...raw[0]}],insCode),/DUPLICATE/);
 assert.throws(()=>live.rowsFromRaw([{...raw[0],pClosing:0}],insCode),/ROW_INVALID/);
 assert.throws(()=>live.rowsFromRaw([{...raw[0],insCode:'12345678901234568'}],insCode),/INSCODE_MISMATCH/);
});
