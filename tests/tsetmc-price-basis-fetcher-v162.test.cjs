'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {fetchTsetmcThreeModeEvidence}=require('../tsetmc-price-basis-fetcher-v162.js');

const symbol='غشهداب',insCode='12345678901234567',startDate='20200301';
const raw=[
 {insCode,dEven:20200228,pClosing:300000},
 {insCode,dEven:20200303,pClosing:338000},
 {insCode,dEven:20200304,pClosing:340076}
];
const adjusted={
 0:[338000,340076],
 1:[337000,340076],
 2:[339000,340076]
};
function fakeClient({ambiguous=false,rawMismatch=false,modeError=null}={}){
 const calls=[];
 return {calls,client:{
  async getInstruments(){return [
   {InsCode:insCode,Symbol:symbol,Name:'Synthetic instrument'},
   ...(ambiguous?[{InsCode:'12345678901234568',Symbol:symbol,Name:'Duplicate'}]:[])
  ];},
  async getPrices(symbols,settings){
   calls.push({symbols,settings:{...settings}});
   if(modeError===settings.adjustPrices)return {error:{code:1,title:'synthetic failure'}};
   const prices=settings.adjustPrices===0&&rawMismatch?[338001,340076]:adjusted[settings.adjustPrices];
   return {data:[{
    symbol:[symbol,symbol],date:[20200303,20200304],close:prices,
    adjustInfo:{validGPLRatio:true,events:[]}
   }]};
  }
 }};
}
function fetcher({adjustments=[]}={}){
 return async url=>({
  ok:true,status:200,headers:{get:()=> 'application/json'},
  async json(){
   if(url.includes('GetClosingPriceDailyList'))return {closingPriceDaily:raw};
   if(url.includes('GetPriceAdjustList'))return {priceAdjust:adjustments};
   throw Error('unexpected URL '+url);
  }
 });
}
test('fetches all three modes with identical settings except adjustPrices and cross-checks raw history',async()=>{
 const fake=fakeClient();
 const result=await fetchTsetmcThreeModeEvidence({
  tseClient:fake.client,symbol,insCode,startDate,fetchImpl:fetcher()
 });
 assert.equal(result.status,'THREE_MODE_FETCHED_FOR_REVIEW');
 assert.deepEqual(fake.calls.map(x=>x.settings.adjustPrices),[0,1,2]);
 for(const call of fake.calls){
  assert.deepEqual(call.symbols,[symbol]);
  assert.equal(call.settings.cache,false);
  assert.equal(call.settings.mergeSimilarSymbols,false);
  assert.equal(call.settings.startDate,startDate);
  assert.equal(call.settings.daysWithoutTrade,false);
  assert.equal(call.settings.getAdjustInfo,true);
  assert.equal(call.settings.getAdjustInfoOnly,false);
 }
 assert.deepEqual(result.series.dailyHistory.map(x=>x.close),[338000,340076]);
 assert.deepEqual(result.series.capitalPlusDividends.map(x=>x.close),[337000,340076]);
 assert.deepEqual(result.series.capitalOnly.map(x=>x.close),[339000,340076]);
 assert.equal(result.evidence.checks.rawModeMatchesDailyHistory,true);
 assert.equal(result.evidence.adjustmentMetadata.publicPriceAdjustListEmpty,true);
 assert.equal(result.evidence.adjustmentMetadata.corroboration,'NOT_INDEPENDENTLY_VERIFIED');
 assert.equal(result.providerAuthenticated,false);
 assert.equal(result.corporateActionsVerified,false);
 assert.equal(result.priceBasisAttested,false);
 assert.equal(result.capitalAdjustmentAllowed,false);
 assert.equal(result.entryEligible,false);
 assert.equal(result.tradingSignalsEnabled,false);
 assert.equal(result.historyMutated,false);
});
test('does not reject valid adjusted prices merely because they differ from raw prices',async()=>{
 const result=await fetchTsetmcThreeModeEvidence({tseClient:fakeClient().client,symbol,insCode,startDate,fetchImpl:fetcher()});
 assert.equal(result.status,'THREE_MODE_FETCHED_FOR_REVIEW');
});
test('rejects duplicate exact symbol identities',async()=>{
 const result=await fetchTsetmcThreeModeEvidence({tseClient:fakeClient({ambiguous:true}).client,symbol,insCode,startDate,fetchImpl:fetcher()});
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.reason,'INSTRUMENT_SYMBOL_NOT_UNIQUE');
});
test('rejects wrong raw history even when adjusted data is present',async()=>{
 const result=await fetchTsetmcThreeModeEvidence({tseClient:fakeClient({rawMismatch:true}).client,symbol,insCode,startDate,fetchImpl:fetcher()});
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.reason,'RAW_PRICE_HISTORY_VALUE_MISMATCH');
});
test('rejects an upstream failure in any adjustment mode',async()=>{
 const result=await fetchTsetmcThreeModeEvidence({tseClient:fakeClient({modeError:2}).client,symbol,insCode,startDate,fetchImpl:fetcher()});
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.reason,'TSE_CLIENT_MODE_FETCH_FAILED');
});
test('rejects empty or invalid raw daily history',async()=>{
 const result=await fetchTsetmcThreeModeEvidence({tseClient:fakeClient().client,symbol,insCode,startDate,
  fetchImpl:async url=>({ok:true,headers:{get:()=> 'application/json'},json:async()=>url.includes('GetClosingPriceDailyList')?{closingPriceDaily:[]}:{priceAdjust:[]}})});
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.reason,'INVALID_OR_EMPTY_RAW_DAILY_HISTORY');
});
test('does not accept an invalid instrument code or malformed date',async()=>{
 const client=fakeClient().client;
 const a=await fetchTsetmcThreeModeEvidence({tseClient:client,symbol,insCode:'bad',startDate,fetchImpl:fetcher()});
 const b=await fetchTsetmcThreeModeEvidence({tseClient:client,symbol,insCode,startDate:'20200230',fetchImpl:fetcher()});
 assert.equal(a.reason,'INVALID_INSTRUMENT_CODE');
 assert.equal(b.reason,'INVALID_START_DATE');
});

test('unquoted exact ID in raw JSON survives parsing; adjacent rounded IDs never pass',async()=>{
 const real='46348559193224090',near='46348559193224089';
 assert.equal(String(JSON.parse(real)),String(JSON.parse(near)));
 const client=fakeClient().client;
 client.getInstruments=async()=>[{InsCode:real,Symbol:symbol,Name:'Synthetic issuer'}];
 for(const [id,expected] of [[real,'THREE_MODE_FETCHED_FOR_REVIEW'],[near,'INSUFFICIENT_EVIDENCE']]){
  const fetchImpl=async url=>{
   const text=url.includes('GetClosingPriceDailyList')?JSON.stringify({closingPriceDaily:raw.map(r=>({...r,insCode:real}))}):
    '{"priceAdjust":[{"insCode":'+id+',"dEven":20200303,"pClosing":100,"pClosingNotAdjusted":110}]}';
   return new Response(text,{headers:{'content-type':'application/json'}});
  };
  const result=await fetchTsetmcThreeModeEvidence({tseClient:client,symbol,insCode:real,startDate,fetchImpl});
  assert.equal(result.status,expected);
  if(id===near)assert.equal(result.reason,'PRICE_ADJUSTMENT_INSTRUMENT_MISMATCH');
  else assert.equal(result.priceBasisAttested,false);
 }
});
test('already-rounded numeric IDs from object-only adapters fail closed',async()=>{
 const result=await fetchTsetmcThreeModeEvidence({tseClient:fakeClient().client,symbol,insCode,startDate,
  fetchImpl:fetcher({adjustments:[{insCode:Number(insCode),dEven:20200303}]})});
 assert.equal(result.status,'INSUFFICIENT_EVIDENCE');
 assert.equal(result.details.message,'TSETMC_NUMERIC_ID_SOURCE_UNAVAILABLE');
});
test('archive exact instrument identity and strict numeric syntax',()=>{
 const {parseExactIdentityJson,exactCode}=require('../tsetmc-exact-identity-v1.js');
 const {execFileSync}=require('node:child_process');
 const {join}=require('node:path');
 const bytes=execFileSync('python3',['-c','import sys,zipfile;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read("adjustments.json"))',join(__dirname,'../docs/evidence/2026-12-19/sahamban-tsetmc-iran-folad-evidence-v1.zip')]);
 const parsed=parseExactIdentityJson(bytes.toString('utf8'));
 assert.equal(parsed.priceAdjust.length,23);
 assert.ok(parsed.priceAdjust.every(row=>row.insCode==='46348559193224090'));
 for(const token of ['4.634855919322409e16','46348559193224090.0','-46348559193224090']){
  assert.throws(()=>parseExactIdentityJson('{"insCode":'+token+'}'),/TSETMC_NUMERIC_ID_TOKEN_INVALID/);
 }
 assert.equal(exactCode(Number('46348559193224090')),null);
 assert.equal(exactCode(['46348559193224090']),null);
});
