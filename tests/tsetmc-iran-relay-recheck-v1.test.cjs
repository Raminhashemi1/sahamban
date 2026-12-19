'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {assessRecheck,assessTrades,run}=require('./tsetmc-iran-relay-capture-v1.cjs');
const code='46348559193224090';
const sample={dEven:20261219,hEven:121003,pClosing:6180,pDrCotVal:6160,priceYesterday:6000,zTotTran:26885,qTotTran5J:2609832043};
function fixture(){
  return {instrument:{insCode:code,lVal18AFC:'فولاد',instrumentID:'IRO1FOLD0001'},
    'daily-20261219':{insCode:code,dEven:20261219,pClosing:6190,zTotTran:30000},
    'intraday-20261219':[{insCode:code,...sample}]};
}
test('exact separately identified historical observations corroborate only archived fields, not live acceptance',()=>{
  const r=assessRecheck(fixture());
  assert.equal(r.snapshotCorroboration,'EXACT_FIELDS_CORROBORATED_BY_SEPARATE_ENDPOINTS');
  assert.equal(r.datedCloseRial,6190);
  assert.equal(r.quoteAcceptance,'UNVERIFIED');
  for(const k of ['liveAcceptance','physicalDeviceAccepted','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(r[k],false);
});
test('sentinels, unsafe numbers, wrong instrument/date/time, duplicate rows and differing fields fail closed',()=>{
  for(const change of [
    p=>p.instrument.insCode='0',p=>p.instrument.insCode=Number(code),p=>p.instrument.instrumentID='OTHER',
    p=>p['daily-20261219'].insCode='0',p=>p['daily-20261219'].dEven=20261220,
    p=>p['intraday-20261219'][0].insCode=Number(code),p=>p['intraday-20261219'][0].insCode='0',
    p=>p['intraday-20261219'][0].pClosing=6181,p=>p['intraday-20261219'][0].hEven=121004,
    p=>p['intraday-20261219'][0].dEven=20261218,
    p=>p['intraday-20261219'].push({...p['intraday-20261219'][0]}),
    p=>delete p['intraday-20261219']
  ]){
    const p=fixture();change(p);
    assert.equal(assessRecheck(p).snapshotCorroboration,'UNVERIFIED');
  }
  assert.equal(assessRecheck({}).quoteAcceptance,'UNVERIFIED');
});


test('trade time-price pair never authenticates the archived quote or live market',()=>{
 const row={insCode:code,dEven:20261219,hEven:121003,pTran:6160,qTitTran:50,canceled:false};
 const r=assessTrades([row]);assert.equal(r.candidatePairStatus,'IDENTIFIED_NONCANCELED_TIME_PRICE_PAIR_PRESENT');assert.equal(r.explicitlyIdentifiedSampleRows,1);
 for(const key of ['completeTradeSequenceVerified','quoteSnapshotVerified','liveAcceptance','physicalDeviceAccepted','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(r[key],false);
 for(const change of [{insCode:'0'},{insCode:null},{insCode:Number(code)},{dEven:20261220},{canceled:true},{canceled:null},{qTitTran:0}]){
  const x=assessTrades([{...row,...change}]);assert.equal(x.explicitlyIdentifiedSampleRows,0);assert.equal(x.candidatePairStatus,'TIME_PRICE_PAIR_WITHOUT_COMPLETE_IDENTITY_DATE_OR_CANCELLATION');
 }
 assert.equal(assessTrades([]).candidatePairStatus,'PAIR_NOT_FOUND');
});
test('one fixed trade GET preserves raw numeric ID and never promotes historical observations',async()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'folad-trade-'));let calls=0;
 const raw='{"tradeHistory":[{"insCode":46348559193224090,"dEven":20261219,"hEven":121003,"pTran":6160,"qTitTran":50,"canceled":false}]}';
 try{
  const r=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',mode:'trades',outputDir:dir,fetchImpl:async url=>{
   calls++;assert.equal(new URL(url).pathname,'/v1/tsetmc/folad/trades-20261219');
   return new Response(raw,{headers:{'content-type':'application/json','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'TSETMC_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':'https://cdn.tsetmc.com/api/Trade/GetTradeHistory/46348559193224090/20261219/true','x-sahamban-relay-payload-sha256':crypto.createHash('sha256').update(raw).digest('hex')}});
  }});
  assert.equal(calls,1);assert.equal(r.transportStatus,'DATED_TRADE_PAYLOAD_CAPTURED');assert.equal(r.tradeDiagnostic.explicitlyIdentifiedSampleRows,1);assert.equal(r.quoteAcceptance,'UNVERIFIED');assert.equal(fs.readFileSync(path.join(dir,'trades-20261219.json'),'utf8'),raw);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
