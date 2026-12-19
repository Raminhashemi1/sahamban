'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {assessRecheck}=require('./tsetmc-iran-relay-capture-v1.cjs');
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
